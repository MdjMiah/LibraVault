package com.example.core.player

import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

/**
 * Immutable snapshot of the active video player state surfaced to [AudioPlaybackService]
 * so background & lock-screen playback always displays a transparent, Google Play-compliant
 * media playback notification with transport controls.
 */
data class VideoNotificationState(
    val isActive: Boolean = false,
    val isPlaying: Boolean = false,
    val isBuffering: Boolean = false,
    val title: String = "",
    val creator: String = "",
    val currentPositionMs: Long = 0L,
    val totalDurationMs: Long = 0L
)

/**
 * Lightweight bridge connecting the active video screen's ExoPlayer instance to the
 * `mediaPlayback` foreground service without leaking Activity or Composable references.
 */
object VideoPlaybackNotificationBridge {

    private val _state = MutableStateFlow(VideoNotificationState())
    val state: StateFlow<VideoNotificationState> = _state.asStateFlow()

    @Volatile
    private var togglePlayPauseCallback: (() -> Unit)? = null

    @Volatile
    private var rewind10Callback: (() -> Unit)? = null

    @Volatile
    private var forward10Callback: (() -> Unit)? = null

    @Volatile
    private var stopAndCloseCallback: (() -> Unit)? = null

    fun registerCallbacks(
        onTogglePlayPause: () -> Unit,
        onRewind10: () -> Unit,
        onForward10: () -> Unit,
        onStopAndClose: () -> Unit
    ) {
        togglePlayPauseCallback = onTogglePlayPause
        rewind10Callback = onRewind10
        forward10Callback = onForward10
        stopAndCloseCallback = onStopAndClose
    }

    fun updateState(
        isActive: Boolean,
        isPlaying: Boolean,
        isBuffering: Boolean,
        title: String,
        creator: String,
        currentPositionMs: Long,
        totalDurationMs: Long
    ) {
        _state.value = VideoNotificationState(
            isActive = isActive,
            isPlaying = isPlaying,
            isBuffering = isBuffering,
            title = title,
            creator = creator,
            currentPositionMs = currentPositionMs.coerceAtLeast(0L),
            totalDurationMs = totalDurationMs.coerceAtLeast(0L)
        )
    }

    fun togglePlayPause() {
        togglePlayPauseCallback?.invoke()
    }

    fun rewind10() {
        rewind10Callback?.invoke()
    }

    fun forward10() {
        forward10Callback?.invoke()
    }

    fun stopAndClose() {
        stopAndCloseCallback?.invoke()
        _state.value = VideoNotificationState()
    }

    fun clear() {
        togglePlayPauseCallback = null
        rewind10Callback = null
        forward10Callback = null
        stopAndCloseCallback = null
        _state.value = VideoNotificationState()
    }
}
