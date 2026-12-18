package com.example.presentation.player

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.view.ViewGroup
import android.widget.FrameLayout
import android.widget.Toast
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.annotation.OptIn
import androidx.core.content.ContextCompat
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Audiotrack
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Download
import androidx.compose.material.icons.filled.Fullscreen
import androidx.compose.material.icons.filled.FullscreenExit
import androidx.compose.material.icons.filled.GraphicEq
import androidx.compose.material.icons.filled.KeyboardArrowDown
import androidx.compose.material.icons.filled.OpenInBrowser
import androidx.compose.material.icons.filled.Share
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.common.VideoSize
import androidx.media3.common.util.UnstableApi
import androidx.media3.exoplayer.ExoPlayer
import com.example.ArchiveMelaApplication
import com.example.core.player.AudioPlaybackService
import com.example.core.player.GlobalAudioPlayerManager
import com.example.core.player.VideoPlaybackNotificationBridge
import com.example.domain.model.ArchiveFile
import com.example.domain.model.ArchiveItem
import com.example.domain.model.FileCategory
import com.example.domain.model.GroupedArchiveFile
import com.example.domain.model.MediaTypeFilter
import com.example.domain.model.SearchQuery
import com.example.domain.model.SortOrder
import com.example.domain.model.groupVariants
import com.example.presentation.components.LocalBottomBarVisibility
import com.example.ui.theme.StudioStatusBarStyle
import com.example.util.DynamicImmersiveMode
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.flowOf
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

@OptIn(UnstableApi::class)
@ExperimentalMaterial3Api
@Composable
fun MediaPlaybackScreen(
    identifier: String,
    title: String,
    mediaUrl: String,
    isVideo: Boolean,
    onNavigateBack: () -> Unit,
    onCreatorClick: ((creatorName: String) -> Unit)? = null
) {
    val context = LocalContext.current
    val app = context.applicationContext as ArchiveMelaApplication
    val autoPlayEnabled = app.settingsRepository.settings.value.isAutoPlayMedia

    // Shared global audio state (used when !isVideo)
    val globalAudioState by GlobalAudioPlayerManager.state.collectAsStateWithLifecycle()
    val downloadedLocalUris by app.downloadHelper.downloadedLocalUris.collectAsStateWithLifecycle()

    // Dedicated video state (only instantiated when isVideo == true)
    var videoIsPlaying by remember { mutableStateOf(false) }
    var videoIsLoading by remember { mutableStateOf(isVideo) }
    var videoIsEnded by remember { mutableStateOf(false) }
    var videoHasError by remember { mutableStateOf(false) }
    var videoErrorMessage by remember { mutableStateOf<String?>(null) }
    var videoResolutionLabel by remember { mutableStateOf<String?>(null) }
    var activeVideoIdentifier by remember(identifier, isVideo) { mutableStateOf(identifier) }
    var currentVideoItem by remember(identifier, isVideo) { mutableStateOf<ArchiveItem?>(null) }
    var videoGroupedPlaylist by remember(identifier, isVideo) { mutableStateOf<List<GroupedArchiveFile>>(emptyList()) }
    var videoPlaylist by remember(identifier, isVideo) { mutableStateOf<List<ArchiveFile>>(emptyList()) }
    var videoQualityOptions by remember(identifier, isVideo) { mutableStateOf<List<ArchiveFile>>(emptyList()) }
    var currentVideoIndex by remember(identifier, mediaUrl, isVideo) { mutableIntStateOf(0) }
    var activeVideoUrl by remember(mediaUrl, isVideo) { mutableStateOf(mediaUrl) }
    var activeVideoTitle by remember(title, isVideo) { mutableStateOf(title) }
    var pendingQualitySeekMs by remember(isVideo) { mutableStateOf(0L) }
    var suggestedVideos by remember(isVideo) { mutableStateOf<List<ArchiveItem>>(emptyList()) }
    var isLoadingSuggested by remember(isVideo) { mutableStateOf(isVideo) }
    var loadingSuggestedId by remember(isVideo) { mutableStateOf<String?>(null) }
    val coroutineScope = rememberCoroutineScope()

    val isCurrentVideoBookmarked by remember(activeVideoIdentifier, isVideo) {
        if (isVideo && activeVideoIdentifier.isNotBlank()) {
            app.bookmarkUseCases.isBookmarked(activeVideoIdentifier)
        } else {
            flowOf(false)
        }
    }.collectAsStateWithLifecycle(initialValue = false)

    val watchLaterIds by app.settingsRepository.watchLaterIds.collectAsStateWithLifecycle()
    val isCurrentVideoWatchLater = remember(watchLaterIds, activeVideoIdentifier) {
        activeVideoIdentifier.isNotBlank() && watchLaterIds.contains(activeVideoIdentifier.trim())
    }

    val followedCreators by app.settingsRepository.followedCreators.collectAsStateWithLifecycle()
    val cleanActiveCreatorName = remember(currentVideoItem?.creator, currentVideoItem?.collection) {
        cleanWatchCreatorName(
            rawCreator = currentVideoItem?.creator,
            fallbackCollections = currentVideoItem?.collection.orEmpty()
        )
    }
    val isFollowingActiveCreator = remember(followedCreators, cleanActiveCreatorName) {
        followedCreators.contains(cleanActiveCreatorName.trim().lowercase())
    }

    val videoExoPlayer = remember(isVideo) {
        if (isVideo) {
            GlobalAudioPlayerManager.pause()
            val audioAttrs = AudioAttributes.Builder()
                .setUsage(C.USAGE_MEDIA)
                .setContentType(C.AUDIO_CONTENT_TYPE_MOVIE)
                .build()
            ExoPlayer.Builder(context)
                .setAudioAttributes(audioAttrs, true)
                .setHandleAudioBecomingNoisy(true)
                .build()
        } else {
            null
        }
    }

    // Load active video URL into ExoPlayer whenever activeVideoUrl changes (instant local playback if downloaded!)
    LaunchedEffect(videoExoPlayer, activeVideoUrl, isVideo) {
        if (isVideo && videoExoPlayer != null && activeVideoUrl.isNotBlank()) {
            val effectiveVideoUri = app.downloadHelper.resolvePlaybackUri(activeVideoUrl)
            val isLocalVideo = !effectiveVideoUri.startsWith("http", ignoreCase = true)
            val seekTarget = pendingQualitySeekMs
            pendingQualitySeekMs = 0L
            videoHasError = false
            videoErrorMessage = null
            videoIsEnded = false
            videoIsLoading = !isLocalVideo
            videoResolutionLabel = null
            videoExoPlayer.setMediaItem(MediaItem.fromUri(effectiveVideoUri))
            videoExoPlayer.prepare()
            if (seekTarget > 0L) {
                videoExoPlayer.seekTo(seekTarget)
            }
            videoExoPlayer.playWhenReady = autoPlayEnabled
        }
    }

    val notificationPermissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission()
    ) { /* Playback works regardless; permission enables lock-screen notification controls on Android 13+ */ }

    LaunchedEffect(Unit) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val granted = ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
            if (!granted) {
                notificationPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
            }
        }
    }

    // Start or resume audio through GlobalAudioPlayerManager, or load video playlist for multi-video items
    LaunchedEffect(identifier, title, mediaUrl, isVideo) {
        if (!isVideo && mediaUrl.isNotBlank()) {
            GlobalAudioPlayerManager.playTrack(
                identifier = identifier,
                title = title,
                mediaUrl = mediaUrl
            )
            if (identifier.isNotBlank()) {
                withContext(Dispatchers.IO) {
                    val result = app.detailsUseCase(identifier)
                    result.onSuccess { (_, files) ->
                        val audios = files.filter { it.category == FileCategory.AUDIO && it.isPlayable }
                        if (audios.isNotEmpty()) {
                            val groupedAudios = audios.groupVariants()
                            val canonicalAudios = groupedAudios.map { it.defaultFile }
                            val activeUrl = GlobalAudioPlayerManager.state.value.mediaUrl
                            val foundIndex = canonicalAudios.indexOfFirst { it.url == activeUrl }
                                .takeIf { it >= 0 }
                                ?: groupedAudios.indexOfFirst { grp -> grp.variants.any { it.url == activeUrl } }
                                    .coerceAtLeast(0)
                            withContext(Dispatchers.Main) {
                                GlobalAudioPlayerManager.setPlaylist(identifier, canonicalAudios, foundIndex)
                            }
                        }
                    }
                }
            }
        }
    }

    // Load video item metadata, multi-file playlist, and cascading suggested videos for YouTube-style Watch Page
    LaunchedEffect(activeVideoIdentifier, isVideo) {
        if (!isVideo) return@LaunchedEffect

        isLoadingSuggested = true
        val resolvedItem: ArchiveItem? = if (activeVideoIdentifier.isNotBlank()) {
            if (currentVideoItem?.identifier == activeVideoIdentifier) {
                currentVideoItem
            } else {
                withContext(Dispatchers.IO) {
                    val result = app.detailsUseCase(activeVideoIdentifier)
                    result.getOrNull()?.let { (item, files) ->
                        val videos = files.filter { it.category == FileCategory.VIDEO && it.isPlayable }
                        val groupedVideos = videos.groupVariants()
                        val canonicalVideos = groupedVideos.map { it.defaultFile }
                        val foundIndex = canonicalVideos.indexOfFirst { it.url == activeVideoUrl }
                            .takeIf { it >= 0 }
                            ?: groupedVideos.indexOfFirst { grp -> grp.variants.any { it.url == activeVideoUrl } }
                                .coerceAtLeast(0)
                        val qualityCandidates = extractQualityVariants(
                            allVideos = videos,
                            activeGroupVariants = groupedVideos.getOrNull(foundIndex)?.variants.orEmpty()
                        )
                        withContext(Dispatchers.Main) {
                            currentVideoItem = item
                            videoGroupedPlaylist = groupedVideos
                            videoQualityOptions = qualityCandidates
                            if (canonicalVideos.size > 1) {
                                videoPlaylist = canonicalVideos
                                currentVideoIndex = foundIndex
                            } else {
                                videoPlaylist = emptyList()
                                currentVideoIndex = 0
                            }
                        }
                        item
                    }
                }
            }
        } else {
            null
        }

        val fetchedSuggestions = withContext(Dispatchers.IO) {
            fetchSuggestedVideosForWatchPage(
                app = app,
                excludeIdentifier = activeVideoIdentifier,
                currentItem = resolvedItem
            )
        }
        suggestedVideos = fetchedSuggestions
        isLoadingSuggested = false
    }

    // Lifecycle listener for video ExoPlayer only
    DisposableEffect(videoExoPlayer) {
        if (videoExoPlayer == null) {
            onDispose { }
        } else {
            val listener = object : Player.Listener {
                override fun onIsPlayingChanged(playing: Boolean) {
                    videoIsPlaying = playing
                    if (playing) videoIsEnded = false
                }

                override fun onPlaybackStateChanged(playbackState: Int) {
                    when (playbackState) {
                        Player.STATE_BUFFERING -> videoIsLoading = true
                        Player.STATE_READY -> {
                            videoIsLoading = false
                            videoIsEnded = false
                        }
                        Player.STATE_ENDED -> {
                            videoIsLoading = false
                            videoIsPlaying = false
                            videoIsEnded = true
                        }
                        Player.STATE_IDLE -> {}
                    }
                }

                override fun onVideoSizeChanged(videoSize: VideoSize) {
                    val h = videoSize.height
                    if (h > 0) {
                        videoResolutionLabel = when {
                            h >= 2160 -> "4K"
                            h >= 1440 -> "1440p"
                            h >= 1080 -> "1080p"
                            h >= 720 -> "720p"
                            h >= 480 -> "480p"
                            else -> "${h}p"
                        }
                    }
                }

                override fun onPlayerError(error: PlaybackException) {
                    videoIsLoading = false
                    videoHasError = true
                    videoErrorMessage = error.localizedMessage
                }
            }
            videoExoPlayer.addListener(listener)
            VideoPlaybackNotificationBridge.registerCallbacks(
                onTogglePlayPause = {
                    if (videoExoPlayer.isPlaying) {
                        videoExoPlayer.pause()
                    } else {
                        if (videoExoPlayer.playbackState == Player.STATE_ENDED) {
                            videoExoPlayer.seekTo(0L)
                        }
                        videoExoPlayer.play()
                    }
                },
                onRewind10 = {
                    val target = (videoExoPlayer.currentPosition - 10_000L).coerceAtLeast(0L)
                    videoExoPlayer.seekTo(target)
                },
                onForward10 = {
                    val dur = videoExoPlayer.duration
                    val maxPos = if (dur > 0L) dur else Long.MAX_VALUE
                    val target = (videoExoPlayer.currentPosition + 10_000L).coerceAtMost(maxPos)
                    videoExoPlayer.seekTo(target)
                },
                onStopAndClose = {
                    videoExoPlayer.pause()
                    videoExoPlayer.playWhenReady = false
                }
            )
            onDispose {
                VideoPlaybackNotificationBridge.clear()
                videoExoPlayer.removeListener(listener)
                videoExoPlayer.release()
            }
        }
    }

    val rawActiveTitle = if (isVideo) activeVideoTitle else globalAudioState.title.ifBlank { title }
    val activeTitle = remember(rawActiveTitle, isVideo) {
        if (isVideo) cleanWatchVideoTitle(rawActiveTitle) else formatStudioTrackTitle(rawActiveTitle)
    }

    // Keep Google Play-compliant background video playback notification synced while watching video
    LaunchedEffect(
        isVideo,
        videoExoPlayer,
        videoIsPlaying,
        videoIsLoading,
        activeTitle,
        cleanActiveCreatorName
    ) {
        if (!isVideo || videoExoPlayer == null) return@LaunchedEffect

        fun pushSnapshot() {
            VideoPlaybackNotificationBridge.updateState(
                isActive = true,
                isPlaying = videoIsPlaying,
                isBuffering = videoIsLoading,
                title = activeTitle,
                creator = cleanActiveCreatorName,
                currentPositionMs = videoExoPlayer.currentPosition.coerceAtLeast(0L),
                totalDurationMs = videoExoPlayer.duration.coerceAtLeast(0L)
            )
        }

        val shouldShowNotification = videoIsPlaying || VideoPlaybackNotificationBridge.state.value.isActive
        if (!shouldShowNotification) return@LaunchedEffect

        pushSnapshot()
        if (videoIsPlaying) {
            AudioPlaybackService.start(context)
            while (true) {
                delay(2000L)
                if (!VideoPlaybackNotificationBridge.state.value.isActive) break
                pushSnapshot()
            }
        }
    }
    val activeUrl = if (isVideo) activeVideoUrl else globalAudioState.mediaUrl.ifBlank { mediaUrl }
    val activeHasError = if (isVideo) videoHasError else globalAudioState.hasError
    val activeErrorMessage = if (isVideo) videoErrorMessage else globalAudioState.errorMessage

    var isImmersiveFullscreen by remember { mutableStateOf(false) }
    var showPlaylistSheet by remember { mutableStateOf(false) }
    var showSleepTimerSheet by remember { mutableStateOf(false) }

    val bottomBarVisibility = LocalBottomBarVisibility.current
    LaunchedEffect(isVideo, isImmersiveFullscreen) {
        if (isVideo) {
            if (isImmersiveFullscreen) {
                bottomBarVisibility.hide()
            } else {
                bottomBarVisibility.show()
            }
        }
    }
    DisposableEffect(Unit) {
        onDispose {
            bottomBarVisibility.show()
        }
    }

    DynamicImmersiveMode(enabled = isImmersiveFullscreen)

    if (showPlaylistSheet && globalAudioState.playlist.isNotEmpty()) {
        AudioPlaylistBottomSheet(
            playlist = globalAudioState.playlist,
            currentTrackIndex = globalAudioState.currentTrackIndex,
            onSelectTrack = { idx -> GlobalAudioPlayerManager.playTrackAt(idx) },
            onDismiss = { showPlaylistSheet = false }
        )
    }

    if (showSleepTimerSheet) {
        SleepTimerBottomSheet(
            remainingMs = globalAudioState.sleepTimerRemainingMs,
            stopAfterCurrentTrack = globalAudioState.stopAfterCurrentTrack,
            onSelectMinutes = { mins -> GlobalAudioPlayerManager.setSleepTimerMinutes(mins) },
            onSelectEndOfTrack = { GlobalAudioPlayerManager.setStopAfterCurrentTrack(true) },
            onDismiss = { showSleepTimerSheet = false }
        )
    }

    StudioStatusBarStyle(darkIcons = false)

    if (isVideo && videoExoPlayer != null) {
        val isRemoteVideo = activeUrl.startsWith("http")
        val isActiveVideoDownloaded = remember(activeUrl, downloadedLocalUris) {
            !isRemoteVideo || app.downloadHelper.resolveLocalUri(activeUrl) != null
        }
        StudioVideoPlayerContent(
            exoPlayer = videoExoPlayer,
            title = activeTitle,
            activeUrl = activeUrl,
            currentItem = currentVideoItem,
            isBookmarked = isCurrentVideoBookmarked,
            isWatchLater = isCurrentVideoWatchLater,
            isDownloaded = isActiveVideoDownloaded,
            isFollowingCreator = isFollowingActiveCreator,
            isPlaying = videoIsPlaying,
            isLoading = videoIsLoading,
            isEnded = videoIsEnded,
            hasError = videoHasError,
            errorMessage = videoErrorMessage,
            videoResolutionLabel = videoResolutionLabel,
            videoQualityOptions = videoQualityOptions,
            videoPlaylist = videoPlaylist,
            currentVideoIndex = currentVideoIndex,
            suggestedVideos = suggestedVideos,
            isLoadingSuggested = isLoadingSuggested,
            loadingSuggestedId = loadingSuggestedId,
            isLandscapeFullscreen = isImmersiveFullscreen,
            onToggleLandscapeFullscreen = { isImmersiveFullscreen = !isImmersiveFullscreen },
            onSelectVideoIndex = { idx ->
                val target = videoPlaylist.getOrNull(idx)
                if (target != null) {
                    currentVideoIndex = idx
                    activeVideoUrl = target.url
                    activeVideoTitle = target.title ?: target.name
                    val groupVariants = videoGroupedPlaylist.getOrNull(idx)?.variants.orEmpty()
                    if (groupVariants.isNotEmpty()) {
                        videoQualityOptions = extractQualityVariants(
                            allVideos = groupVariants,
                            activeGroupVariants = groupVariants
                        )
                    }
                }
            },
            onSelectQualityFile = { qualityFile ->
                if (qualityFile.url != activeVideoUrl) {
                    pendingQualitySeekMs = videoExoPlayer.currentPosition.coerceAtLeast(0L)
                    activeVideoUrl = qualityFile.url
                    Toast.makeText(
                        context,
                        "Switched to ${formatVideoQualityLabel(qualityFile)}",
                        Toast.LENGTH_SHORT
                    ).show()
                }
            },
            onSelectSuggestedVideo = { suggestedItem ->
                if (loadingSuggestedId != null) return@StudioVideoPlayerContent
                loadingSuggestedId = suggestedItem.identifier
                coroutineScope.launch {
                    val resolution = withContext(Dispatchers.IO) {
                        app.detailsUseCase(suggestedItem.identifier).getOrNull()?.let { (resolvedItem, files) ->
                            val rawVideos = files.filter { it.category == FileCategory.VIDEO && it.isPlayable }
                            val grouped = rawVideos.groupVariants()
                            val playableVideos = grouped.map { it.defaultFile }
                            if (playableVideos.isNotEmpty()) {
                                runCatching { app.historyUseCases.recordRecentlyViewed(resolvedItem) }
                                val qualityList = extractQualityVariants(
                                    allVideos = rawVideos,
                                    activeGroupVariants = grouped.firstOrNull()?.variants.orEmpty()
                                )
                                Triple(resolvedItem, grouped, qualityList)
                            } else {
                                null
                            }
                        }
                    }
                    if (resolution != null) {
                        val (resolvedItem, groupedVideos, qualityList) = resolution
                        val canonicalVideos = groupedVideos.map { it.defaultFile }
                        val firstVideo = canonicalVideos.first()
                        currentVideoItem = resolvedItem
                        videoGroupedPlaylist = groupedVideos
                        videoPlaylist = if (canonicalVideos.size > 1) canonicalVideos else emptyList()
                        videoQualityOptions = qualityList
                        currentVideoIndex = 0
                        activeVideoIdentifier = resolvedItem.identifier
                        activeVideoUrl = firstVideo.url
                        activeVideoTitle = firstVideo.title ?: resolvedItem.title
                        loadingSuggestedId = null
                    } else {
                        loadingSuggestedId = null
                        Toast.makeText(
                            context,
                            "No playable video stream in this item",
                            Toast.LENGTH_SHORT
                        ).show()
                    }
                }
            },
            onToggleFollowCreator = {
                val nowFollowing = app.settingsRepository.toggleFollowCreator(cleanActiveCreatorName)
                Toast.makeText(
                    context,
                    if (nowFollowing) "Following $cleanActiveCreatorName" else "Unfollowed $cleanActiveCreatorName",
                    Toast.LENGTH_SHORT
                ).show()
            },
            onCreatorClick = onCreatorClick,
            onToggleWatchLater = activeVideoIdentifier.takeIf { it.isNotBlank() }?.let { id ->
                {
                    val added = app.settingsRepository.toggleWatchLater(id)
                    Toast.makeText(
                        context,
                        if (added) "Added to Watch Later" else "Removed from Watch Later",
                        Toast.LENGTH_SHORT
                    ).show()
                }
            },
            onToggleBookmark = currentVideoItem?.let { item ->
                {
                    coroutineScope.launch(Dispatchers.IO) {
                        if (isCurrentVideoBookmarked) {
                            app.bookmarkUseCases.removeBookmark(item.identifier)
                        } else {
                            app.bookmarkUseCases.addBookmark(item)
                        }
                    }
                }
            },
            onRetry = {
                val effectiveRetryUri = app.downloadHelper.resolvePlaybackUri(activeUrl)
                videoHasError = false
                videoErrorMessage = null
                videoIsLoading = effectiveRetryUri.startsWith("http", ignoreCase = true)
                videoExoPlayer.setMediaItem(MediaItem.fromUri(effectiveRetryUri))
                videoExoPlayer.prepare()
                videoExoPlayer.play()
            },
            onDownload = if (isRemoteVideo) {
                {
                    val filename = Uri.decode(activeUrl.substringAfterLast('/'))
                        .ifBlank { "${activeTitle.take(40)}.mp4" }
                    app.downloadHelper.enqueueDownload(
                        title = activeTitle,
                        url = activeUrl,
                        filename = filename
                    )
                }
            } else null,
            onShare = if (isRemoteVideo) {
                {
                    val share = Intent(Intent.ACTION_SEND).apply {
                        type = "text/plain"
                        putExtra(Intent.EXTRA_TEXT, "$activeTitle\n$activeUrl")
                    }
                    context.startActivity(Intent.createChooser(share, "Share Video"))
                }
            } else null,
            onOpenExternal = {
                val intent = Intent(Intent.ACTION_VIEW, Uri.parse(activeUrl))
                context.startActivity(intent)
            },
            onNavigateBack = onNavigateBack
        )
    } else {
        // Full-bleed Studio Audio Player with floating frosted header
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(
                    Brush.verticalGradient(
                        colors = listOf(Color(0xFF0A0D13), Color(0xFF131823), Color(0xFF0A0D13))
                    )
                )
        ) {
            if (activeHasError) {
                PlaybackErrorView(
                    errorMessage = activeErrorMessage,
                    activeUrl = activeUrl,
                    onOpenExternal = {
                        val intent = Intent(Intent.ACTION_VIEW, Uri.parse(activeUrl))
                        context.startActivity(intent)
                    },
                    modifier = Modifier.align(Alignment.Center)
                )
            } else {
                StudioAudioPlayerContent(
                    identifier = globalAudioState.identifier.ifBlank { identifier },
                    rawTitle = rawActiveTitle,
                    activeUrl = activeUrl,
                    isPlaying = globalAudioState.isPlaying,
                    isLoading = globalAudioState.isLoading,
                    currentPosition = globalAudioState.currentPosition,
                    totalDuration = globalAudioState.totalDuration,
                    playbackSpeed = globalAudioState.playbackSpeed,
                    hasPrevious = globalAudioState.hasPrevious,
                    hasNext = globalAudioState.hasNext,
                    currentTrackIndex = globalAudioState.currentTrackIndex,
                    playlistCount = globalAudioState.playlist.size,
                    sleepTimerRemainingMs = globalAudioState.sleepTimerRemainingMs,
                    stopAfterCurrentTrack = globalAudioState.stopAfterCurrentTrack,
                    isAudioWaveEnabled = globalAudioState.isAudioWaveEnabled,
                    onSeek = { target -> GlobalAudioPlayerManager.seekTo(target) },
                    onTogglePlay = { GlobalAudioPlayerManager.togglePlayPause() },
                    onPreviousTrack = { GlobalAudioPlayerManager.playPrevious() },
                    onNextTrack = { GlobalAudioPlayerManager.playNext() },
                    onRewind10 = { GlobalAudioPlayerManager.rewind10() },
                    onForward10 = { GlobalAudioPlayerManager.forward10() },
                    onSpeedChange = { speed -> GlobalAudioPlayerManager.setPlaybackSpeed(speed) },
                    onOpenPlaylist = { showPlaylistSheet = true },
                    onOpenSleepTimer = { showSleepTimerSheet = true }
                )
            }

            // Floating Frosted Top Controls Bar (cleanly below Status Bar icons)
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .statusBarsPadding()
                    .padding(start = 16.dp, end = 16.dp, top = 12.dp, bottom = 10.dp)
                    .align(Alignment.TopCenter),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                IconButton(
                    onClick = onNavigateBack,
                    modifier = Modifier
                        .size(42.dp)
                        .clip(CircleShape)
                        .background(Color.White.copy(alpha = 0.09f))
                        .testTag("player_back_button")
                ) {
                    Icon(
                        imageVector = Icons.Default.KeyboardArrowDown,
                        contentDescription = "Minimize Player",
                        tint = Color.White,
                        modifier = Modifier.size(26.dp)
                    )
                }

                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    modifier = Modifier
                        .weight(1f)
                        .padding(horizontal = 10.dp)
                ) {
                    Text(
                        text = if (globalAudioState.playlist.size > 1) {
                            "NOW PLAYING • ${globalAudioState.currentTrackIndex + 1}/${globalAudioState.playlist.size}"
                        } else {
                            "NOW PLAYING"
                        },
                        style = MaterialTheme.typography.labelSmall,
                        fontWeight = FontWeight.Bold,
                        color = Color(0xFFFFBC6B),
                        letterSpacing = 1.2.sp
                    )
                    Text(
                        text = if (globalAudioState.isPlayingOffline) "OFFLINE READY • LOCAL AUDIO" else "LibraVault Audio",
                        style = MaterialTheme.typography.labelSmall,
                        color = if (globalAudioState.isPlayingOffline) Color(0xFF4ADE80) else Color.White.copy(alpha = 0.65f),
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }

                Row(
                    horizontalArrangement = Arrangement.spacedBy(2.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    // Top Bar Voice-Reactive Audio Wave Switch Icon (48.dp touch target)
                    val waveOn = globalAudioState.isAudioWaveEnabled
                    IconButton(
                        onClick = {
                            val nowOn = GlobalAudioPlayerManager.toggleAudioWave()
                            Toast.makeText(
                                context,
                                if (nowOn) "Voice Wave ON" else "Voice Wave OFF",
                                Toast.LENGTH_SHORT
                            ).show()
                        },
                        modifier = Modifier.testTag("audio_wave_toggle_button")
                    ) {
                        Box(
                            modifier = Modifier
                                .size(40.dp)
                                .clip(CircleShape)
                                .background(
                                    if (waveOn) Color(0xFFFFBC6B).copy(alpha = 0.22f)
                                    else Color.White.copy(alpha = 0.08f)
                                )
                                .border(
                                    width = 1.dp,
                                    color = if (waveOn) Color(0xFFFFBC6B).copy(alpha = 0.58f)
                                    else Color.White.copy(alpha = 0.16f),
                                    shape = CircleShape
                                ),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(
                                imageVector = Icons.Default.GraphicEq,
                                contentDescription = if (waveOn) "Disable Voice Wave" else "Enable Voice Wave",
                                tint = if (waveOn) Color(0xFFFFBC6B) else Color.White.copy(alpha = 0.50f),
                                modifier = Modifier.size(19.dp)
                            )
                        }
                    }

                    if (activeUrl.startsWith("http")) {
                        val isAudioDownloaded = remember(activeUrl, downloadedLocalUris) {
                            app.downloadHelper.resolveLocalUri(activeUrl) != null
                        }
                        IconButton(
                            onClick = {
                                val filename = Uri.decode(activeUrl.substringAfterLast('/'))
                                    .ifBlank { "${activeTitle.take(40)}.mp3" }
                                app.downloadHelper.enqueueDownload(
                                    title = activeTitle,
                                    url = activeUrl,
                                    filename = filename
                                )
                            },
                            modifier = Modifier.testTag("player_download_button")
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(40.dp)
                                    .clip(CircleShape)
                                    .background(
                                        if (isAudioDownloaded) Color(0xFF16A34A).copy(alpha = 0.24f)
                                        else Color.White.copy(alpha = 0.09f)
                                    ),
                                contentAlignment = Alignment.Center
                            ) {
                                Icon(
                                    imageVector = if (isAudioDownloaded) Icons.Default.CheckCircle else Icons.Default.Download,
                                    contentDescription = if (isAudioDownloaded) "Downloaded Offline" else "Download Audio",
                                    tint = if (isAudioDownloaded) Color(0xFF4ADE80) else Color.White,
                                    modifier = Modifier.size(19.dp)
                                )
                            }
                        }
                        IconButton(
                            onClick = {
                                val share = Intent(Intent.ACTION_SEND).apply {
                                    type = "text/plain"
                                    putExtra(Intent.EXTRA_TEXT, "$activeTitle\n$activeUrl")
                                }
                                context.startActivity(Intent.createChooser(share, "Share Audio"))
                            },
                            modifier = Modifier.testTag("player_share_button")
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(40.dp)
                                    .clip(CircleShape)
                                    .background(Color.White.copy(alpha = 0.09f)),
                                contentAlignment = Alignment.Center
                            ) {
                                Icon(
                                    imageVector = Icons.Default.Share,
                                    contentDescription = "Share Audio",
                                    tint = Color.White,
                                    modifier = Modifier.size(18.dp)
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun PlaybackErrorView(
    errorMessage: String?,
    activeUrl: String,
    onOpenExternal: () -> Unit,
    modifier: Modifier = Modifier
) {
    Column(
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(16.dp),
        modifier = modifier.padding(28.dp)
    ) {
        Surface(
            shape = CircleShape,
            color = MaterialTheme.colorScheme.errorContainer.copy(alpha = 0.3f),
            modifier = Modifier.size(64.dp)
        ) {
            Box(contentAlignment = Alignment.Center) {
                Icon(
                    imageVector = Icons.Default.Audiotrack,
                    contentDescription = null,
                    tint = MaterialTheme.colorScheme.error,
                    modifier = Modifier.size(32.dp)
                )
            }
        }
        Text(
            text = "Playback Unavailable",
            style = MaterialTheme.typography.titleLarge,
            fontWeight = FontWeight.Bold,
            color = Color.White,
            textAlign = TextAlign.Center
        )
        Text(
            text = errorMessage ?: "The media stream could not be loaded from Internet Archive.",
            style = MaterialTheme.typography.bodyMedium,
            color = Color.LightGray,
            textAlign = TextAlign.Center
        )
        if (activeUrl.startsWith("http")) {
            Button(
                onClick = onOpenExternal,
                colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFFFBC6B)),
                shape = RoundedCornerShape(14.dp)
            ) {
                Icon(Icons.Default.OpenInBrowser, contentDescription = null, tint = Color(0xFF0A0D13))
                Spacer(modifier = Modifier.width(8.dp))
                Text("Open on archive.org", color = Color(0xFF0A0D13), fontWeight = FontWeight.Bold)
            }
        }
    }
}

private suspend fun fetchSuggestedVideosForWatchPage(
    app: ArchiveMelaApplication,
    excludeIdentifier: String,
    currentItem: ArchiveItem?
): List<ArchiveItem> {
    val collected = LinkedHashMap<String, ArchiveItem>()

    fun absorb(items: List<ArchiveItem>) {
        items.forEach { candidate ->
            if (candidate.identifier != excludeIdentifier &&
                candidate.identifier.isNotBlank() &&
                !collected.containsKey(candidate.identifier)
            ) {
                collected[candidate.identifier] = candidate
            }
        }
    }

    fun sanitizeSolrClause(raw: String): String? {
        val cleaned = raw
            .replace(Regex("[\":()\\[\\]{}\\\\*?^~!]"), " ")
            .replace(Regex("\\s+"), " ")
            .trim()
        if (cleaned.length < 2) return null
        return if (cleaned.contains(' ')) "\"$cleaned\"" else cleaned
    }

    // Tier 1: Same creator's other videos
    currentItem?.creator
        ?.takeIf { it.isNotBlank() && !it.equals("unknown", ignoreCase = true) }
        ?.let { creator ->
            sanitizeSolrClause(creator)?.let { safeCreator ->
                app.searchUseCase(
                    SearchQuery(
                        mediaType = MediaTypeFilter.VIDEO,
                        creator = safeCreator,
                        sortOrder = SortOrder.MOST_DOWNLOADS,
                        rows = 12
                    )
                ).onSuccess { absorb(it) }
            }
        }

    // Tier 2: Same primary subject
    if (collected.size < 8) {
        val primarySubject = currentItem?.subject
            ?.firstOrNull { it.isNotBlank() && it.length in 3..45 }
        primarySubject?.let { subj ->
            sanitizeSolrClause(subj)?.let { safeSubject ->
                app.searchUseCase(
                    SearchQuery(
                        mediaType = MediaTypeFilter.VIDEO,
                        subject = safeSubject,
                        sortOrder = SortOrder.MOST_DOWNLOADS,
                        rows = 12
                    )
                ).onSuccess { absorb(it) }
            }
        }
    }

    // Tier 3: Same collection (prefer specific collections over fav-*)
    if (collected.size < 8) {
        val preferredCollection = currentItem?.collection
            ?.firstOrNull { it.isNotBlank() && !it.startsWith("fav-", ignoreCase = true) }
            ?: currentItem?.collection?.firstOrNull { it.isNotBlank() }
        preferredCollection?.let { coll ->
            sanitizeSolrClause(coll)?.let { safeCollection ->
                app.searchUseCase(
                    SearchQuery(
                        mediaType = MediaTypeFilter.VIDEO,
                        collection = safeCollection,
                        sortOrder = SortOrder.MOST_DOWNLOADS,
                        rows = 12
                    )
                ).onSuccess { absorb(it) }
            }
        }
    }

    // Tier 4: Popular Internet Archive videos fallback so watch feed is always rich
    if (collected.size < 10) {
        app.searchUseCase(
            SearchQuery(
                mediaType = MediaTypeFilter.VIDEO,
                sortOrder = SortOrder.MOST_DOWNLOADS,
                rows = 14
            )
        ).onSuccess { absorb(it) }
    }

    return collected.values.take(14)
}

/**
 * Extracts real playable video stream quality/format variants for the Quality Picker sheet,
 * prioritizing the active video group's format variants and sorting highest resolution / MP4 first.
 */
private fun extractQualityVariants(
    allVideos: List<ArchiveFile>,
    activeGroupVariants: List<ArchiveFile>
): List<ArchiveFile> {
    val source = if (activeGroupVariants.size > 1) activeGroupVariants else allVideos
    return source
        .distinctBy { it.url }
        .sortedWith(
            compareByDescending<ArchiveFile> { it.height ?: 0 }
                .thenByDescending { file ->
                    val lower = file.name.lowercase()
                    when {
                        lower.endsWith(".mp4") -> 3
                        lower.endsWith(".webm") -> 2
                        else -> 1
                    }
                }
                .thenByDescending { it.size ?: 0L }
        )
}

