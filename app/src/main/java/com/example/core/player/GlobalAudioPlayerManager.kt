package com.example.core.player

import android.content.Context
import android.net.Uri
import androidx.annotation.OptIn
import androidx.media3.common.MediaItem
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.common.util.UnstableApi
import androidx.media3.exoplayer.DefaultRenderersFactory
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.audio.AudioSink
import androidx.media3.exoplayer.audio.DefaultAudioSink
import com.example.core.config.AppSettingsRepository
import com.example.core.config.InternetArchiveConfig
import com.example.core.util.DownloadHelper
import com.example.domain.model.ArchiveFile
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch

/**
 * State representing playback in the global audio player.
 */
data class AudioPlaybackState(
    val isPlaying: Boolean = false,
    val isLoading: Boolean = false,
    val hasError: Boolean = false,
    val errorMessage: String? = null,
    val identifier: String = "",
    val title: String = "",
    val mediaUrl: String = "",
    val thumbnailUrl: String = "",
    val currentPosition: Long = 0L,
    val totalDuration: Long = 0L,
    val playbackSpeed: Float = 1.0f,
    val playlist: List<ArchiveFile> = emptyList(),
    val currentTrackIndex: Int = 0,
    val hasTrack: Boolean = false,
    val isVisible: Boolean = false,
    val sleepTimerRemainingMs: Long? = null,
    val stopAfterCurrentTrack: Boolean = false,
    val isPlayingOffline: Boolean = false,
    val isAudioWaveEnabled: Boolean = true
) {
    val hasPrevious: Boolean get() = currentTrackIndex > 0
    val hasNext: Boolean get() = playlist.isNotEmpty() && currentTrackIndex + 1 < playlist.size
    val hasActiveSleepTimer: Boolean get() = sleepTimerRemainingMs != null || stopAfterCurrentTrack
}

/**
 * Single source of truth for Audio Playback across the entire app,
 * powering both the full-screen Audio Player and the persistent Mini Audio Player.
 */
object GlobalAudioPlayerManager {

    private var exoPlayer: ExoPlayer? = null
    private var appContext: Context? = null
    private var settingsRepository: AppSettingsRepository? = null
    private var downloadHelper: DownloadHelper? = null
    private val scope = CoroutineScope(Dispatchers.Main + SupervisorJob())
    private var progressJob: Job? = null
    private var sleepTimerJob: Job? = null

    private val _state = MutableStateFlow(AudioPlaybackState())
    val state: StateFlow<AudioPlaybackState> = _state.asStateFlow()

    private val _voiceWaveState = MutableStateFlow(VoiceWaveSnapshot.SILENT)
    val voiceWaveState: StateFlow<VoiceWaveSnapshot> = _voiceWaveState.asStateFlow()

    @OptIn(UnstableApi::class)
    private var voiceProcessor: VoiceReactiveAudioProcessor? = null

    @OptIn(UnstableApi::class)
    fun initialize(
        context: Context,
        settingsRepo: AppSettingsRepository? = null,
        helper: DownloadHelper? = null
    ) {
        appContext = context.applicationContext
        if (settingsRepo != null) {
            settingsRepository = settingsRepo
        }
        if (helper != null) {
            downloadHelper = helper
        }
        if (exoPlayer != null) return

        val appCtx = context.applicationContext
        val processor = VoiceReactiveAudioProcessor(
            isEnabledProvider = { _state.value.isAudioWaveEnabled && _state.value.isPlaying },
            onSnapshot = { snapshot -> _voiceWaveState.value = snapshot }
        )
        voiceProcessor = processor

        val renderersFactory = object : DefaultRenderersFactory(appCtx) {
            override fun buildAudioSink(
                context: Context,
                enableFloatOutput: Boolean,
                enableAudioTrackPlaybackParams: Boolean
            ): AudioSink {
                return DefaultAudioSink.Builder(context)
                    .setEnableFloatOutput(enableFloatOutput)
                    .setEnableAudioTrackPlaybackParams(enableAudioTrackPlaybackParams)
                    .setAudioProcessors(arrayOf(processor))
                    .build()
            }
        }

        val player = ExoPlayer.Builder(appCtx, renderersFactory).build()
        exoPlayer = player

        player.addListener(object : Player.Listener {
            override fun onIsPlayingChanged(isPlaying: Boolean) {
                _state.value = _state.value.copy(isPlaying = isPlaying)
                if (isPlaying) {
                    startProgressTracker()
                    appContext?.let { AudioPlaybackService.start(it) }
                } else {
                    stopProgressTracker()
                    voiceProcessor?.resetMeters()
                }
            }

            override fun onPlaybackStateChanged(playbackState: Int) {
                when (playbackState) {
                    Player.STATE_BUFFERING -> {
                        _state.value = _state.value.copy(isLoading = true)
                    }
                    Player.STATE_READY -> {
                        _state.value = _state.value.copy(
                            isLoading = false,
                            hasError = false,
                            errorMessage = null,
                            totalDuration = player.duration.coerceAtLeast(0L),
                            currentPosition = player.currentPosition.coerceAtLeast(0L)
                        )
                    }
                    Player.STATE_ENDED -> {
                        _state.value = _state.value.copy(isLoading = false)
                        val current = _state.value
                        if (current.stopAfterCurrentTrack) {
                            _state.value = current.copy(
                                isPlaying = false,
                                stopAfterCurrentTrack = false
                            )
                            stopProgressTracker()
                        } else if (current.hasNext) {
                            playTrackAt(current.currentTrackIndex + 1)
                        } else {
                            _state.value = current.copy(isPlaying = false)
                            stopProgressTracker()
                        }
                    }
                    Player.STATE_IDLE -> {}
                }
            }

            override fun onPlayerError(error: PlaybackException) {
                _state.value = _state.value.copy(
                    isLoading = false,
                    isPlaying = false,
                    hasError = true,
                    errorMessage = error.localizedMessage ?: "Unable to stream this audio file."
                )
                stopProgressTracker()
            }
        })
    }

    /**
     * Plays a track if it is not already loaded. If the same URL is already active
     * (for example when expanding the mini-player into full screen), playback continues uninterrupted.
     */
    fun playTrack(
        identifier: String,
        title: String,
        mediaUrl: String,
        forceAutoPlay: Boolean? = null
    ) {
        val player = exoPlayer ?: return
        val current = _state.value
        if (current.hasTrack && current.mediaUrl == mediaUrl && !current.hasError) {
            _state.value = current.copy(isVisible = true)
            return
        }

        val shouldAutoPlay = forceAutoPlay ?: (settingsRepository?.settings?.value?.isAutoPlayMedia ?: true)
        val cleanTitle = cleanTitleString(title)
        val thumb = if (identifier.isNotBlank()) InternetArchiveConfig.getThumbnailUrl(identifier) else ""

        val localResolved = downloadHelper?.resolveLocalUri(mediaUrl)
        val effectiveUri = localResolved ?: mediaUrl
        val isOfflineSource = localResolved != null || !mediaUrl.startsWith("http", ignoreCase = true)

        val sameItem = current.identifier == identifier && identifier.isNotBlank()
        _state.value = current.copy(
            identifier = identifier,
            title = cleanTitle,
            mediaUrl = mediaUrl,
            thumbnailUrl = thumb,
            hasTrack = true,
            isVisible = true,
            isLoading = !isOfflineSource,
            hasError = false,
            errorMessage = null,
            currentPosition = 0L,
            totalDuration = 0L,
            playlist = if (sameItem) current.playlist else emptyList(),
            currentTrackIndex = if (sameItem) current.currentTrackIndex else 0,
            isPlayingOffline = isOfflineSource
        )

        player.stop()
        player.clearMediaItems()
        player.setMediaItem(MediaItem.fromUri(effectiveUri))
        player.setPlaybackSpeed(_state.value.playbackSpeed)
        player.prepare()
        player.playWhenReady = shouldAutoPlay
        if (shouldAutoPlay) {
            appContext?.let { AudioPlaybackService.start(it) }
        }
    }

    fun setPlaylist(identifier: String, tracks: List<ArchiveFile>, activeIndex: Int) {
        val current = _state.value
        if (current.identifier != identifier || tracks.isEmpty()) return
        val safeIndex = activeIndex.coerceIn(0, tracks.lastIndex)
        val matchedTrack = tracks[safeIndex]
        _state.value = current.copy(
            playlist = tracks,
            currentTrackIndex = safeIndex,
            title = cleanTitleString(matchedTrack.title ?: matchedTrack.name)
        )
    }

    fun playTrackAt(newIndex: Int) {
        val player = exoPlayer ?: return
        val current = _state.value
        if (newIndex !in current.playlist.indices) return
        val target = current.playlist[newIndex]
        val cleanTitle = cleanTitleString(target.title ?: target.name)

        val localResolved = downloadHelper?.resolveLocalUri(target.url)
        val effectiveUri = localResolved ?: target.url
        val isOfflineSource = localResolved != null || !target.url.startsWith("http", ignoreCase = true)

        _state.value = current.copy(
            currentTrackIndex = newIndex,
            mediaUrl = target.url,
            title = cleanTitle,
            isLoading = !isOfflineSource,
            hasError = false,
            errorMessage = null,
            currentPosition = 0L,
            totalDuration = 0L,
            isPlayingOffline = isOfflineSource
        )

        player.stop()
        player.clearMediaItems()
        player.setMediaItem(MediaItem.fromUri(effectiveUri))
        player.setPlaybackSpeed(_state.value.playbackSpeed)
        player.prepare()
        player.playWhenReady = true
    }

    fun playNext() {
        val current = _state.value
        if (current.hasNext) {
            playTrackAt(current.currentTrackIndex + 1)
        }
    }

    fun playPrevious() {
        val current = _state.value
        if (current.hasPrevious) {
            playTrackAt(current.currentTrackIndex - 1)
        } else {
            seekTo(0L)
        }
    }

    fun setPlaybackSpeed(speed: Float) {
        exoPlayer?.setPlaybackSpeed(speed)
        _state.value = _state.value.copy(playbackSpeed = speed)
    }

    @OptIn(UnstableApi::class)
    fun toggleAudioWave(): Boolean {
        val next = !_state.value.isAudioWaveEnabled
        _state.value = _state.value.copy(isAudioWaveEnabled = next)
        if (!next) {
            voiceProcessor?.resetMeters()
            _voiceWaveState.value = VoiceWaveSnapshot.SILENT
        }
        return next
    }

    fun togglePlayPause() {
        val player = exoPlayer ?: return
        if (player.isPlaying) {
            player.pause()
        } else {
            if (player.playbackState == Player.STATE_ENDED) {
                player.seekTo(0L)
            }
            player.play()
        }
    }

    fun pause() {
        exoPlayer?.pause()
    }

    fun seekTo(positionMs: Long) {
        val safePos = positionMs.coerceAtLeast(0L)
        exoPlayer?.seekTo(safePos)
        _state.value = _state.value.copy(currentPosition = safePos)
    }

    fun rewind10() {
        val player = exoPlayer ?: return
        val target = (player.currentPosition - 10000L).coerceAtLeast(0L)
        seekTo(target)
    }

    fun forward10() {
        val player = exoPlayer ?: return
        val duration = player.duration.takeIf { it > 0 } ?: Long.MAX_VALUE
        val target = (player.currentPosition + 10000L).coerceAtMost(duration)
        seekTo(target)
    }

    fun setSleepTimerMinutes(minutes: Int?) {
        sleepTimerJob?.cancel()
        sleepTimerJob = null
        if (minutes == null || minutes <= 0) {
            _state.value = _state.value.copy(
                sleepTimerRemainingMs = null,
                stopAfterCurrentTrack = false
            )
            return
        }
        val totalMs = minutes * 60_000L
        _state.value = _state.value.copy(
            sleepTimerRemainingMs = totalMs,
            stopAfterCurrentTrack = false
        )
        sleepTimerJob = scope.launch {
            var remaining = totalMs
            while (isActive && remaining > 0L) {
                delay(1000L)
                remaining = (remaining - 1000L).coerceAtLeast(0L)
                _state.value = _state.value.copy(sleepTimerRemainingMs = remaining)
            }
            if (isActive) {
                exoPlayer?.pause()
                _state.value = _state.value.copy(
                    sleepTimerRemainingMs = null,
                    isPlaying = false
                )
            }
        }
    }

    fun setStopAfterCurrentTrack(enabled: Boolean) {
        sleepTimerJob?.cancel()
        sleepTimerJob = null
        _state.value = _state.value.copy(
            sleepTimerRemainingMs = null,
            stopAfterCurrentTrack = enabled
        )
    }

    fun closeMiniPlayer() {
        sleepTimerJob?.cancel()
        sleepTimerJob = null
        exoPlayer?.pause()
        _state.value = _state.value.copy(
            isVisible = false,
            isPlaying = false,
            sleepTimerRemainingMs = null,
            stopAfterCurrentTrack = false
        )
        stopProgressTracker()
        _voiceWaveState.value = VoiceWaveSnapshot.SILENT
        appContext?.let { AudioPlaybackService.stop(it) }
    }

    private fun startProgressTracker() {
        stopProgressTracker()
        progressJob = scope.launch {
            while (isActive) {
                val player = exoPlayer ?: break
                if (player.isPlaying) {
                    _state.value = _state.value.copy(
                        currentPosition = player.currentPosition.coerceAtLeast(0L),
                        totalDuration = player.duration.coerceAtLeast(0L)
                    )
                }
                delay(400)
            }
        }
    }

    private fun stopProgressTracker() {
        progressJob?.cancel()
        progressJob = null
    }

    private fun cleanTitleString(raw: String): String {
        return try {
            val decoded = Uri.decode(raw)
            decoded.replace("+", " ").replace("_", " ").trim()
        } catch (_: Exception) {
            raw.replace("+", " ").replace("_", " ").trim()
        }
    }
}
