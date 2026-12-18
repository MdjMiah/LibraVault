package com.example.presentation.player

import android.app.Activity
import android.content.Context
import android.content.pm.ActivityInfo
import android.graphics.Bitmap
import android.media.AudioManager
import android.view.LayoutInflater
import android.view.TextureView
import android.view.ViewGroup
import android.view.WindowManager
import android.widget.FrameLayout
import androidx.activity.compose.BackHandler
import androidx.annotation.OptIn
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.scaleIn
import androidx.compose.animation.scaleOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.QueueMusic
import androidx.compose.material.icons.automirrored.filled.VolumeOff
import androidx.compose.material.icons.automirrored.filled.VolumeUp
import androidx.compose.material.icons.filled.AspectRatio
import androidx.compose.material.icons.filled.Brightness6
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Download
import androidx.compose.material.icons.filled.Forward10
import androidx.compose.material.icons.filled.Fullscreen
import androidx.compose.material.icons.filled.FullscreenExit
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.LockOpen
import androidx.compose.material.icons.filled.Movie
import androidx.compose.material.icons.filled.OpenInBrowser
import androidx.compose.material.icons.filled.Pause
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Repeat
import androidx.compose.material.icons.filled.RepeatOne
import androidx.compose.material.icons.filled.Replay
import androidx.compose.material.icons.filled.Replay10
import androidx.compose.material.icons.filled.ScreenRotation
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.Share
import androidx.compose.material.icons.filled.SkipNext
import androidx.compose.material.icons.filled.SkipPrevious
import androidx.compose.material.icons.filled.Speed
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.blur
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.media3.common.PlaybackParameters
import androidx.media3.common.Player
import androidx.media3.common.util.UnstableApi
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.ui.AspectRatioFrameLayout
import androidx.media3.ui.PlayerView
import coil.compose.AsyncImage
import com.example.R
import com.example.domain.model.ArchiveFile
import com.example.domain.model.ArchiveItem
import kotlinx.coroutines.delay
import kotlin.math.abs
import kotlin.math.roundToInt

private val CinemaGold = Color(0xFFF5B749)
private val CinemaGoldBright = Color(0xFFFFD97D)
private val CinemaGoldDeep = Color(0xFFC97A18)
private val CinemaGlassBg = Color(0xCC101520)
private val CinemaGlassBorder = Color(0x28FFFFFF)

private enum class VideoResizeOption(val label: String, val mode: Int) {
    FIT("Fit", AspectRatioFrameLayout.RESIZE_MODE_FIT),
    FILL("Fill", AspectRatioFrameLayout.RESIZE_MODE_ZOOM),
    STRETCH("Stretch", AspectRatioFrameLayout.RESIZE_MODE_FILL)
}

private enum class ActiveGestureHud {
    NONE, BRIGHTNESS, VOLUME, SEEK
}

@OptIn(UnstableApi::class)
@kotlin.OptIn(ExperimentalMaterial3Api::class)
@Composable
internal fun StudioVideoPlayerContent(
    exoPlayer: ExoPlayer,
    title: String,
    activeUrl: String,
    currentItem: ArchiveItem?,
    isBookmarked: Boolean,
    isWatchLater: Boolean = false,
    isDownloaded: Boolean = false,
    isFollowingCreator: Boolean,
    isPlaying: Boolean,
    isLoading: Boolean,
    isEnded: Boolean,
    hasError: Boolean,
    errorMessage: String?,
    videoResolutionLabel: String?,
    videoQualityOptions: List<ArchiveFile> = emptyList(),
    videoPlaylist: List<ArchiveFile>,
    currentVideoIndex: Int,
    suggestedVideos: List<ArchiveItem>,
    isLoadingSuggested: Boolean,
    loadingSuggestedId: String?,
    isLandscapeFullscreen: Boolean,
    onToggleLandscapeFullscreen: () -> Unit,
    onSelectVideoIndex: (Int) -> Unit,
    onSelectQualityFile: ((ArchiveFile) -> Unit)? = null,
    onSelectSuggestedVideo: (ArchiveItem) -> Unit,
    onToggleFollowCreator: () -> Unit,
    onCreatorClick: ((creatorName: String) -> Unit)? = null,
    onToggleWatchLater: (() -> Unit)? = null,
    onToggleBookmark: (() -> Unit)?,
    onRetry: () -> Unit,
    onDownload: (() -> Unit)?,
    onShare: (() -> Unit)?,
    onOpenExternal: () -> Unit,
    onNavigateBack: () -> Unit
) {
    val context = LocalContext.current
    val activity = context as? Activity
    val audioManager = remember(context) {
        context.getSystemService(Context.AUDIO_SERVICE) as? AudioManager
    }

    // Pressing Back while in Landscape Fullscreen returns smoothly to Portrait Watch Page
    BackHandler(enabled = isLandscapeFullscreen) {
        onToggleLandscapeFullscreen()
    }

    var showControls by remember { mutableStateOf(true) }
    var controlsTrigger by remember { mutableIntStateOf(0) }
    var isScreenLocked by remember { mutableStateOf(false) }
    var showUnlockPill by remember { mutableStateOf(false) }

    var currentPositionMs by remember { mutableLongStateOf(0L) }
    var bufferedPositionMs by remember { mutableLongStateOf(0L) }
    var durationMs by remember { mutableLongStateOf(0L) }

    var playbackSpeed by remember { mutableFloatStateOf(1.0f) }
    var resizeOption by remember(activeUrl) { mutableStateOf(VideoResizeOption.FIT) }
    var isMuted by remember { mutableStateOf(false) }
    var isLooping by remember { mutableStateOf(false) }
    var autoPlayNext by remember { mutableStateOf(true) }

    var showVideoPlaylistSheet by remember { mutableStateOf(false) }
    var showSettingsOverlay by remember { mutableStateOf(false) }

    // Live ambient top-edge video colors sampled from the playing TextureView to seamlessly tint the status bar
    var activePlayerView by remember { mutableStateOf<PlayerView?>(null) }
    var ambientLeftColor by remember(activeUrl) { mutableStateOf(Color(0xFF141923)) }
    var ambientCenterColor by remember(activeUrl) { mutableStateOf(Color(0xFF1D2433)) }
    var ambientRightColor by remember(activeUrl) { mutableStateOf(Color(0xFF141923)) }
    var hasLiveAmbientSample by remember(activeUrl) { mutableStateOf(false) }

    val smoothAmbientLeft by animateColorAsState(
        targetValue = ambientLeftColor,
        animationSpec = tween(durationMillis = 520),
        label = "status_ambient_left"
    )
    val smoothAmbientCenter by animateColorAsState(
        targetValue = ambientCenterColor,
        animationSpec = tween(durationMillis = 520),
        label = "status_ambient_center"
    )
    val smoothAmbientRight by animateColorAsState(
        targetValue = ambientRightColor,
        animationSpec = tween(durationMillis = 520),
        label = "status_ambient_right"
    )

    // Auto-Play Next countdown state when video reaches end
    var autoPlayCountdownCancelled by remember(activeUrl) { mutableStateOf(false) }
    var autoPlaySecondsLeft by remember(activeUrl) { mutableIntStateOf(5) }

    // Gesture & transient feedback overlays
    var activeGestureHud by remember { mutableStateOf(ActiveGestureHud.NONE) }
    var brightnessFraction by remember {
        mutableFloatStateOf(
            activity?.window?.attributes?.screenBrightness?.takeIf { it in 0.01f..1f } ?: 0.65f
        )
    }
    var volumeFraction by remember {
        val maxVol = (audioManager?.getStreamMaxVolume(AudioManager.STREAM_MUSIC) ?: 15).coerceAtLeast(1)
        val curVol = audioManager?.getStreamVolume(AudioManager.STREAM_MUSIC) ?: (maxVol / 2)
        mutableFloatStateOf((curVol.toFloat() / maxVol.toFloat()).coerceIn(0f, 1f))
    }
    var gestureSeekTargetMs by remember { mutableLongStateOf(0L) }
    var gestureSeekDeltaMs by remember { mutableLongStateOf(0L) }
    var isScrubbingBar by remember { mutableStateOf(false) }
    var scrubBarPositionMs by remember { mutableLongStateOf(0L) }

    var doubleTapFeedbackText by remember { mutableStateOf<String?>(null) }
    var doubleTapFeedbackOnLeft by remember { mutableStateOf(true) }
    var doubleTapFeedbackCounter by remember { mutableIntStateOf(0) }

    var quickBannerMessage by remember { mutableStateOf<String?>(null) }
    var quickBannerCounter by remember { mutableIntStateOf(0) }
    var playerStageSize by remember { mutableStateOf(IntSize.Zero) }

    fun pingControls() {
        showControls = true
        controlsTrigger++
    }

    fun showQuickBanner(msg: String) {
        quickBannerMessage = msg
        quickBannerCounter++
    }

    // Determine next up video (next episode in playlist, or first suggested related video)
    val nextPlaylistVideo = if (videoPlaylist.size > 1 && currentVideoIndex < videoPlaylist.lastIndex) {
        videoPlaylist[currentVideoIndex + 1]
    } else null
    val nextSuggestedVideo = if (nextPlaylistVideo == null) suggestedVideos.firstOrNull() else null
    val nextUpTitle: String? = when {
        nextPlaylistVideo != null -> cleanWatchVideoTitle(nextPlaylistVideo.title ?: nextPlaylistVideo.name)
        nextSuggestedVideo != null -> cleanWatchVideoTitle(nextSuggestedVideo.title)
        else -> null
    }
    val hasNextUp = nextPlaylistVideo != null || nextSuggestedVideo != null
    val showAutoPlayOverlay = isEnded && autoPlayNext && !isLooping && hasNextUp && !autoPlayCountdownCancelled && !hasError

    fun triggerPlayNextUp() {
        if (nextPlaylistVideo != null) {
            onSelectVideoIndex(currentVideoIndex + 1)
        } else if (nextSuggestedVideo != null) {
            onSelectSuggestedVideo(nextSuggestedVideo)
        }
    }

    // Countdown effect when video finishes with Auto-Play Next enabled
    LaunchedEffect(showAutoPlayOverlay, activeUrl) {
        if (showAutoPlayOverlay) {
            autoPlaySecondsLeft = 5
            while (autoPlaySecondsLeft > 0) {
                delay(1000)
                autoPlaySecondsLeft--
            }
            triggerPlayNextUp()
        }
    }

    // Reset cancel flag whenever playback starts again
    LaunchedEffect(isPlaying) {
        if (isPlaying) {
            autoPlayCountdownCancelled = false
        }
    }

    // Keep screen awake while actively watching video
    DisposableEffect(isPlaying) {
        if (isPlaying) {
            activity?.window?.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        } else {
            activity?.window?.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        }
        onDispose {
            activity?.window?.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        }
    }

    // Manage portrait <-> landscape orientation cleanly & restore default on exit
    DisposableEffect(isLandscapeFullscreen) {
        if (activity != null) {
            activity.requestedOrientation = if (isLandscapeFullscreen) {
                ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
            } else {
                ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
            }
        }
        onDispose { }
    }

    DisposableEffect(Unit) {
        onDispose {
            activity?.requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
        }
    }

    // Poll ExoPlayer playback position & buffer smoothly
    LaunchedEffect(exoPlayer) {
        while (true) {
            if (!isScrubbingBar && activeGestureHud != ActiveGestureHud.SEEK) {
                currentPositionMs = exoPlayer.currentPosition.coerceAtLeast(0L)
            }
            bufferedPositionMs = exoPlayer.bufferedPosition.coerceAtLeast(0L)
            val d = exoPlayer.duration
            if (d > 0L) durationMs = d
            delay(250)
        }
    }

    // Sample current video frame's top edge into ambient status bar colors while in Portrait Watch Mode
    LaunchedEffect(activePlayerView, isPlaying, isLoading, isLandscapeFullscreen, activeUrl) {
        if (isLandscapeFullscreen) return@LaunchedEffect
        val pv = activePlayerView ?: return@LaunchedEffect
        while (true) {
            val tv = pv.videoSurfaceView as? TextureView
            if (tv != null && tv.isAvailable && tv.width > 0 && tv.height > 0) {
                val sampled = sampleVideoTopEdgeAmbient(tv)
                if (sampled != null) {
                    ambientLeftColor = sampled.first
                    ambientCenterColor = sampled.second
                    ambientRightColor = sampled.third
                    hasLiveAmbientSample = true
                }
            }
            delay(if (isPlaying) 520L else 1200L)
        }
    }

    // Auto-hide Cinema HUD after 4 seconds while playing
    LaunchedEffect(showControls, controlsTrigger, isPlaying, isScrubbingBar, isScreenLocked, showVideoPlaylistSheet, showSettingsOverlay) {
        if (showControls && isPlaying && !isScrubbingBar && !isScreenLocked && !showVideoPlaylistSheet && !showSettingsOverlay) {
            delay(4000)
            showControls = false
        }
    }

    // Auto-hide lock unlock pill after 2.6 seconds
    LaunchedEffect(showUnlockPill) {
        if (showUnlockPill) {
            delay(2600)
            showUnlockPill = false
        }
    }

    // Auto-clear double-tap seek ripple badge
    LaunchedEffect(doubleTapFeedbackCounter) {
        if (doubleTapFeedbackText != null) {
            delay(750)
            doubleTapFeedbackText = null
        }
    }

    // Auto-clear quick status pill
    LaunchedEffect(quickBannerCounter) {
        if (quickBannerMessage != null) {
            delay(1300)
            quickBannerMessage = null
        }
    }

    val formatBadge = remember(activeUrl, videoResolutionLabel) {
        val ext = activeUrl.substringBefore('?').substringAfterLast('.', "").uppercase()
            .takeIf { it.length in 2..4 && it.all(Char::isLetterOrDigit) }
            ?: "VIDEO"
        if (!videoResolutionLabel.isNullOrBlank()) "$ext • $videoResolutionLabel" else ext
    }

    val displayedPositionMs = when {
        isScrubbingBar -> scrubBarPositionMs
        activeGestureHud == ActiveGestureHud.SEEK -> gestureSeekTargetMs
        else -> currentPositionMs
    }

    fun cycleAspectRatio() {
        val options = VideoResizeOption.entries
        resizeOption = options[(resizeOption.ordinal + 1) % options.size]
        showQuickBanner("Aspect: ${resizeOption.label}")
    }

    fun toggleLoopMode() {
        isLooping = !isLooping
        exoPlayer.repeatMode = if (isLooping) Player.REPEAT_MODE_ONE else Player.REPEAT_MODE_OFF
        showQuickBanner(if (isLooping) "Loop Enabled" else "Loop Off")
    }

    // Video Playlist / Episodes Bottom Sheet (for Fullscreen Landscape mode)
    if (showVideoPlaylistSheet && videoPlaylist.isNotEmpty()) {
        VideoPlaylistBottomSheet(
            videos = videoPlaylist,
            currentIndex = currentVideoIndex,
            onSelectVideo = { idx ->
                showVideoPlaylistSheet = false
                onSelectVideoIndex(idx)
            },
            onDismiss = { showVideoPlaylistSheet = false }
        )
    }

    // Reusable Video Stage Box (used docked 16:9 in Portrait Watch Mode OR full-bleed in Landscape Fullscreen)
    val videoStageContent: @Composable (Modifier) -> Unit = { stageModifier ->
        Box(
            modifier = stageModifier
                .background(Color.Black)
                .onSizeChanged { playerStageSize = it }
        ) {
            // 1. ExoPlayer TextureView Surface (defaults to Fit ratio & enables live ambient status bar sampling)
            if (!hasError) {
                AndroidView(
                    factory = { ctx ->
                        (LayoutInflater.from(ctx).inflate(R.layout.studio_texture_player_view, null) as PlayerView).apply {
                            player = exoPlayer
                            useController = false
                            resizeMode = resizeOption.mode
                            setShutterBackgroundColor(android.graphics.Color.BLACK)
                            layoutParams = FrameLayout.LayoutParams(
                                ViewGroup.LayoutParams.MATCH_PARENT,
                                ViewGroup.LayoutParams.MATCH_PARENT
                            )
                            activePlayerView = this
                        }
                    },
                    update = { playerView ->
                        if (activePlayerView !== playerView) {
                            activePlayerView = playerView
                        }
                        if (playerView.player !== exoPlayer) {
                            playerView.player = exoPlayer
                        }
                        if (playerView.resizeMode != resizeOption.mode) {
                            playerView.resizeMode = resizeOption.mode
                        }
                    },
                    modifier = Modifier.fillMaxSize()
                )
            }

            // 2. Pro Cinema Gesture Layer
            if (!hasError && !showAutoPlayOverlay) {
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .pointerInput(isScreenLocked, durationMs, playerStageSize) {
                            detectTapGestures(
                                onTap = {
                                    if (isScreenLocked) {
                                        showUnlockPill = !showUnlockPill
                                    } else {
                                        showControls = !showControls
                                        if (showControls) controlsTrigger++
                                    }
                                },
                                onDoubleTap = { offset ->
                                    if (isScreenLocked) {
                                        showUnlockPill = true
                                        return@detectTapGestures
                                    }
                                    val width = playerStageSize.width.coerceAtLeast(1).toFloat()
                                    val ratio = offset.x / width
                                    when {
                                        ratio < 0.38f -> {
                                            val target = (exoPlayer.currentPosition - 10_000L).coerceAtLeast(0L)
                                            exoPlayer.seekTo(target)
                                            currentPositionMs = target
                                            doubleTapFeedbackOnLeft = true
                                            doubleTapFeedbackText = "-10s"
                                            doubleTapFeedbackCounter++
                                        }
                                        ratio > 0.62f -> {
                                            val maxPos = if (durationMs > 0L) durationMs else Long.MAX_VALUE
                                            val target = (exoPlayer.currentPosition + 10_000L).coerceAtMost(maxPos)
                                            exoPlayer.seekTo(target)
                                            currentPositionMs = target
                                            doubleTapFeedbackOnLeft = false
                                            doubleTapFeedbackText = "+10s"
                                            doubleTapFeedbackCounter++
                                        }
                                        else -> {
                                            if (exoPlayer.isPlaying) exoPlayer.pause() else exoPlayer.play()
                                            pingControls()
                                        }
                                    }
                                }
                            )
                        }
                        .pointerInput(isScreenLocked, durationMs, playerStageSize) {
                            var dragMode = ActiveGestureHud.NONE
                            var startBrightness = 0.65f
                            var startVolume = 0.5f
                            var startSeekPos = 0L
                            var cumulativeX = 0f
                            var cumulativeY = 0f

                            detectDragGestures(
                                onDragStart = {
                                    if (isScreenLocked) {
                                        dragMode = ActiveGestureHud.NONE
                                        return@detectDragGestures
                                    }
                                    dragMode = ActiveGestureHud.NONE
                                    cumulativeX = 0f
                                    cumulativeY = 0f
                                    startBrightness = activity?.window?.attributes?.screenBrightness
                                        ?.takeIf { it in 0.02f..1f } ?: brightnessFraction
                                    val maxVol = (audioManager?.getStreamMaxVolume(AudioManager.STREAM_MUSIC) ?: 15).coerceAtLeast(1)
                                    val curVol = audioManager?.getStreamVolume(AudioManager.STREAM_MUSIC) ?: (maxVol / 2)
                                    startVolume = (curVol.toFloat() / maxVol.toFloat()).coerceIn(0f, 1f)
                                    startSeekPos = exoPlayer.currentPosition.coerceAtLeast(0L)
                                    brightnessFraction = startBrightness
                                    volumeFraction = startVolume
                                    gestureSeekTargetMs = startSeekPos
                                    gestureSeekDeltaMs = 0L
                                },
                                onDrag = { change, dragAmount ->
                                    if (isScreenLocked) return@detectDragGestures
                                    cumulativeX += dragAmount.x
                                    cumulativeY += dragAmount.y

                                    val width = playerStageSize.width.coerceAtLeast(1).toFloat()
                                    val height = playerStageSize.height.coerceAtLeast(1).toFloat()

                                    if (dragMode == ActiveGestureHud.NONE) {
                                        if (abs(cumulativeX) > 20f && abs(cumulativeX) > abs(cumulativeY) * 1.25f) {
                                            if (durationMs > 0L) {
                                                dragMode = ActiveGestureHud.SEEK
                                                activeGestureHud = ActiveGestureHud.SEEK
                                            }
                                        } else if (abs(cumulativeY) > 20f && abs(cumulativeY) > abs(cumulativeX) * 1.25f) {
                                            dragMode = if (change.position.x < width * 0.5f) {
                                                ActiveGestureHud.BRIGHTNESS
                                            } else {
                                                ActiveGestureHud.VOLUME
                                            }
                                            activeGestureHud = dragMode
                                        }
                                    }

                                    when (dragMode) {
                                        ActiveGestureHud.BRIGHTNESS -> {
                                            change.consume()
                                            val deltaFrac = -cumulativeY / (height * 0.65f)
                                            val nextVal = (startBrightness + deltaFrac).coerceIn(0.05f, 1.0f)
                                            brightnessFraction = nextVal
                                            activity?.window?.let { win ->
                                                val lp = win.attributes
                                                lp.screenBrightness = nextVal
                                                win.attributes = lp
                                            }
                                        }
                                        ActiveGestureHud.VOLUME -> {
                                            change.consume()
                                            val deltaFrac = -cumulativeY / (height * 0.65f)
                                            val nextVal = (startVolume + deltaFrac).coerceIn(0f, 1f)
                                            volumeFraction = nextVal
                                            audioManager?.let { am ->
                                                val maxVol = am.getStreamMaxVolume(AudioManager.STREAM_MUSIC).coerceAtLeast(1)
                                                val targetVol = (nextVal * maxVol).roundToInt().coerceIn(0, maxVol)
                                                am.setStreamVolume(AudioManager.STREAM_MUSIC, targetVol, 0)
                                            }
                                        }
                                        ActiveGestureHud.SEEK -> {
                                            change.consume()
                                            val spanMs = durationMs.coerceAtMost(90_000L).coerceAtLeast(10_000L)
                                            val deltaMs = ((cumulativeX / width) * spanMs).toLong()
                                            val target = (startSeekPos + deltaMs).coerceIn(0L, durationMs)
                                            gestureSeekTargetMs = target
                                            gestureSeekDeltaMs = target - startSeekPos
                                        }
                                        ActiveGestureHud.NONE -> {}
                                    }
                                },
                                onDragEnd = {
                                    if (dragMode == ActiveGestureHud.SEEK && durationMs > 0L) {
                                        exoPlayer.seekTo(gestureSeekTargetMs)
                                        currentPositionMs = gestureSeekTargetMs
                                    }
                                    dragMode = ActiveGestureHud.NONE
                                    activeGestureHud = ActiveGestureHud.NONE
                                },
                                onDragCancel = {
                                    dragMode = ActiveGestureHud.NONE
                                    activeGestureHud = ActiveGestureHud.NONE
                                }
                            )
                        }
                )
            }

            // 3. Atmospheric Scrims when HUD is visible
            AnimatedVisibility(
                visible = showControls && !isScreenLocked && !hasError && !showAutoPlayOverlay,
                enter = fadeIn(tween(200)),
                exit = fadeOut(tween(240))
            ) {
                Box(modifier = Modifier.fillMaxSize()) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(if (isLandscapeFullscreen) 84.dp else 64.dp)
                            .align(Alignment.TopCenter)
                            .background(
                                Brush.verticalGradient(
                                    listOf(Color.Black.copy(alpha = 0.65f), Color.Transparent)
                                )
                            )
                    )
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(if (isLandscapeFullscreen) 128.dp else 94.dp)
                            .align(Alignment.BottomCenter)
                            .background(
                                Brush.verticalGradient(
                                    listOf(Color.Transparent, Color.Black.copy(alpha = 0.84f))
                                )
                            )
                    )
                }
            }

            // 4. Error Overlay
            if (hasError) {
                VideoCinemaErrorOverlay(
                    errorMessage = errorMessage,
                    compact = !isLandscapeFullscreen,
                    onRetry = onRetry,
                    onOpenExternal = onOpenExternal,
                    onNavigateBack = onNavigateBack,
                    modifier = Modifier.align(Alignment.Center)
                )
            }

            // 5. Buffering Ring
            if (!hasError && isLoading && activeGestureHud == ActiveGestureHud.NONE && !showAutoPlayOverlay) {
                Surface(
                    shape = CircleShape,
                    color = CinemaGlassBg,
                    border = BorderStroke(1.dp, CinemaGold.copy(alpha = 0.35f)),
                    modifier = Modifier
                        .align(Alignment.Center)
                        .size(if (isLandscapeFullscreen) 64.dp else 52.dp)
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        CircularProgressIndicator(
                            color = CinemaGold,
                            trackColor = Color.White.copy(alpha = 0.14f),
                            strokeWidth = 3.dp,
                            modifier = Modifier.size(if (isLandscapeFullscreen) 34.dp else 26.dp)
                        )
                    }
                }
            }

            // 6. Auto-Play Next Countdown Overlay (when video finishes)
            AnimatedVisibility(
                visible = showAutoPlayOverlay,
                enter = fadeIn(tween(200)) + scaleIn(initialScale = 0.94f),
                exit = fadeOut(tween(180)),
                modifier = Modifier.align(Alignment.Center)
            ) {
                Surface(
                    shape = RoundedCornerShape(20.dp),
                    color = Color(0xE6101520),
                    border = BorderStroke(1.dp, CinemaGold.copy(alpha = 0.55f)),
                    modifier = Modifier
                        .padding(horizontal = 20.dp)
                        .widthIn(max = 320.dp)
                        .testTag("video_autoplay_next_overlay")
                ) {
                    Column(
                        modifier = Modifier.padding(horizontal = 18.dp, vertical = 14.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Text(
                            text = "UP NEXT IN ${autoPlaySecondsLeft}s",
                            style = MaterialTheme.typography.labelSmall,
                            fontWeight = FontWeight.ExtraBold,
                            letterSpacing = 1.sp,
                            color = CinemaGoldBright
                        )
                        Text(
                            text = nextUpTitle.orEmpty(),
                            style = MaterialTheme.typography.bodyMedium,
                            fontWeight = FontWeight.Bold,
                            color = Color.White,
                            maxLines = 2,
                            overflow = TextOverflow.Ellipsis,
                            textAlign = TextAlign.Center
                        )
                        Row(
                            horizontalArrangement = Arrangement.spacedBy(10.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            OutlinedButton(
                                onClick = {
                                    autoPlayCountdownCancelled = true
                                    pingControls()
                                },
                                border = BorderStroke(1.dp, Color.White.copy(alpha = 0.28f)),
                                contentPadding = PaddingValues(horizontal = 14.dp, vertical = 6.dp),
                                modifier = Modifier.height(36.dp)
                            ) {
                                Text("Cancel", style = MaterialTheme.typography.labelMedium, color = Color.White)
                            }
                            Button(
                                onClick = { triggerPlayNextUp() },
                                colors = ButtonDefaults.buttonColors(
                                    containerColor = CinemaGold,
                                    contentColor = Color(0xFF14110B)
                                ),
                                contentPadding = PaddingValues(horizontal = 16.dp, vertical = 6.dp),
                                modifier = Modifier
                                    .height(36.dp)
                                    .testTag("video_play_next_now_button")
                            ) {
                                Icon(Icons.Default.PlayArrow, contentDescription = null, modifier = Modifier.size(16.dp))
                                Spacer(modifier = Modifier.width(4.dp))
                                Text("Play Now", style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.Bold)
                            }
                        }
                    }
                }
            }

            // 7. Double-Tap Seek Ripple Pill
            AnimatedVisibility(
                visible = doubleTapFeedbackText != null,
                enter = fadeIn(tween(120)) + scaleIn(initialScale = 0.85f),
                exit = fadeOut(tween(260)) + scaleOut(targetScale = 0.92f),
                modifier = Modifier
                    .align(if (doubleTapFeedbackOnLeft) Alignment.CenterStart else Alignment.CenterEnd)
                    .padding(horizontal = if (isLandscapeFullscreen) 36.dp else 20.dp)
            ) {
                Surface(
                    shape = RoundedCornerShape(50),
                    color = CinemaGlassBg,
                    border = BorderStroke(1.dp, CinemaGold.copy(alpha = 0.45f))
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 14.dp, vertical = 8.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(5.dp)
                    ) {
                        Icon(
                            imageVector = if (doubleTapFeedbackOnLeft) Icons.Default.Replay10 else Icons.Default.Forward10,
                            contentDescription = null,
                            tint = CinemaGold,
                            modifier = Modifier.size(20.dp)
                        )
                        Text(
                            text = doubleTapFeedbackText.orEmpty(),
                            style = MaterialTheme.typography.labelLarge,
                            fontWeight = FontWeight.Bold,
                            color = Color.White
                        )
                    }
                }
            }

            // 8. Brightness & Volume Side Gesture Indicators
            AnimatedVisibility(
                visible = activeGestureHud == ActiveGestureHud.BRIGHTNESS,
                enter = fadeIn(tween(120)),
                exit = fadeOut(tween(220)),
                modifier = Modifier
                    .align(Alignment.CenterStart)
                    .padding(start = 16.dp)
            ) {
                StudioVerticalGesturePill(
                    icon = Icons.Default.Brightness6,
                    fraction = brightnessFraction,
                    label = "${(brightnessFraction * 100f).roundToInt()}%",
                    compact = !isLandscapeFullscreen
                )
            }

            AnimatedVisibility(
                visible = activeGestureHud == ActiveGestureHud.VOLUME,
                enter = fadeIn(tween(120)),
                exit = fadeOut(tween(220)),
                modifier = Modifier
                    .align(Alignment.CenterEnd)
                    .padding(end = 16.dp)
            ) {
                StudioVerticalGesturePill(
                    icon = if (volumeFraction <= 0.01f) Icons.AutoMirrored.Filled.VolumeOff else Icons.AutoMirrored.Filled.VolumeUp,
                    fraction = volumeFraction,
                    label = "${(volumeFraction * 100f).roundToInt()}%",
                    compact = !isLandscapeFullscreen
                )
            }

            // 9. Swipe-Seek Center Preview Capsule
            AnimatedVisibility(
                visible = activeGestureHud == ActiveGestureHud.SEEK,
                enter = fadeIn(tween(120)),
                exit = fadeOut(tween(200)),
                modifier = Modifier.align(Alignment.Center)
            ) {
                val deltaSeconds = (gestureSeekDeltaMs / 1000L)
                val deltaPrefix = if (deltaSeconds >= 0L) "+${deltaSeconds}s" else "${deltaSeconds}s"
                Surface(
                    shape = RoundedCornerShape(16.dp),
                    color = CinemaGlassBg,
                    border = BorderStroke(1.dp, CinemaGold.copy(alpha = 0.5f))
                ) {
                    Column(
                        modifier = Modifier.padding(horizontal = 16.dp, vertical = 10.dp),
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        Text(
                            text = "${formatCinemaTime(gestureSeekTargetMs)} / ${formatCinemaTime(durationMs)}",
                            style = MaterialTheme.typography.titleSmall.copy(fontFeatureSettings = "tnum"),
                            fontWeight = FontWeight.Bold,
                            color = Color.White
                        )
                        Text(
                            text = deltaPrefix,
                            style = MaterialTheme.typography.labelMedium,
                            fontWeight = FontWeight.SemiBold,
                            color = CinemaGold
                        )
                    }
                }
            }

            // 10. Transient Quick Status Pill (Aspect / Speed / Loop / Mute)
            AnimatedVisibility(
                visible = quickBannerMessage != null && activeGestureHud == ActiveGestureHud.NONE,
                enter = fadeIn(tween(150)),
                exit = fadeOut(tween(220)),
                modifier = Modifier
                    .align(Alignment.TopCenter)
                    .padding(top = if (isLandscapeFullscreen) 82.dp else 14.dp)
            ) {
                Surface(
                    shape = RoundedCornerShape(50),
                    color = CinemaGlassBg,
                    border = BorderStroke(1.dp, CinemaGold.copy(alpha = 0.45f))
                ) {
                    Text(
                        text = quickBannerMessage.orEmpty(),
                        style = MaterialTheme.typography.labelMedium,
                        fontWeight = FontWeight.Bold,
                        color = CinemaGold,
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 5.dp)
                    )
                }
            }

            // 11. Minimal Floating Top Controls (Borderless Back on left + Lock on right — zero heavy top panel)
            AnimatedVisibility(
                visible = showControls && !isScreenLocked && !hasError && !showAutoPlayOverlay,
                enter = fadeIn(tween(180)),
                exit = fadeOut(tween(220)),
                modifier = Modifier
                    .align(Alignment.TopCenter)
                    .fillMaxWidth()
                    .then(if (isLandscapeFullscreen) Modifier.statusBarsPadding() else Modifier)
                    .padding(horizontal = if (isLandscapeFullscreen) 16.dp else 10.dp, vertical = 8.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    CinemaFrostedCircleButton(
                        icon = Icons.AutoMirrored.Filled.ArrowBack,
                        contentDescription = if (isLandscapeFullscreen) "Exit Fullscreen" else "Back",
                        onClick = {
                            if (isLandscapeFullscreen) onToggleLandscapeFullscreen() else onNavigateBack()
                        },
                        sizeDp = if (isLandscapeFullscreen) 38 else 34,
                        testTag = "player_back_button"
                    )

                    CinemaFrostedCircleButton(
                        icon = Icons.Default.Lock,
                        contentDescription = "Lock controls",
                        onClick = {
                            isScreenLocked = true
                            showControls = false
                            showUnlockPill = true
                        },
                        sizeDp = if (isLandscapeFullscreen) 38 else 34,
                        testTag = "video_lock_button"
                    )
                }
            }

            // 12. Center Playback Controls (-10s | Glowing Sovereign Gold Play/Pause | +10s | Next)
            AnimatedVisibility(
                visible = showControls && !isScreenLocked && !hasError && !isLoading && activeGestureHud == ActiveGestureHud.NONE && !showAutoPlayOverlay && !showSettingsOverlay,
                enter = fadeIn(tween(160)) + scaleIn(initialScale = 0.92f),
                exit = fadeOut(tween(200)) + scaleOut(targetScale = 0.95f),
                modifier = Modifier.align(Alignment.Center)
            ) {
                val playSize = if (isLandscapeFullscreen) 68.dp else 56.dp
                val skipSize = if (isLandscapeFullscreen) 50 else 42
                val navSkipSize = if (isLandscapeFullscreen) 42 else 36

                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(if (isLandscapeFullscreen) 18.dp else 14.dp)
                ) {
                    if (videoPlaylist.size > 1) {
                        val hasPrev = currentVideoIndex > 0
                        CinemaCenterSkipButton(
                            icon = Icons.Default.SkipPrevious,
                            contentDescription = "Previous video",
                            enabled = hasPrev,
                            onClick = {
                                if (hasPrev) {
                                    pingControls()
                                    onSelectVideoIndex(currentVideoIndex - 1)
                                }
                            },
                            sizeDp = navSkipSize,
                            testTag = "video_prev_button"
                        )
                    }

                    CinemaCenterSkipButton(
                        icon = Icons.Default.Replay10,
                        contentDescription = "Rewind 10 seconds",
                        enabled = true,
                        onClick = {
                            pingControls()
                            val target = (exoPlayer.currentPosition - 10_000L).coerceAtLeast(0L)
                            exoPlayer.seekTo(target)
                            currentPositionMs = target
                        },
                        sizeDp = skipSize,
                        testTag = "video_rewind_10_button"
                    )

                    // Hero Glowing Sovereign Gold Play / Pause / Replay Button
                    Box(
                        modifier = Modifier
                            .size(playSize)
                            .shadow(
                                elevation = 14.dp,
                                shape = CircleShape,
                                ambientColor = CinemaGold.copy(alpha = 0.65f),
                                spotColor = CinemaGold.copy(alpha = 0.72f)
                            )
                            .clip(CircleShape)
                            .background(
                                Brush.linearGradient(
                                    listOf(CinemaGoldDeep, CinemaGold, CinemaGoldBright)
                                )
                            )
                            .border(1.5.dp, Color.White.copy(alpha = 0.38f), CircleShape)
                            .clickable {
                                pingControls()
                                if (isEnded) {
                                    autoPlayCountdownCancelled = true
                                    exoPlayer.seekTo(0L)
                                    exoPlayer.play()
                                } else if (exoPlayer.isPlaying) {
                                    exoPlayer.pause()
                                } else {
                                    exoPlayer.play()
                                }
                            }
                            .testTag("video_play_pause_button"),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = when {
                                isEnded -> Icons.Default.Replay
                                isPlaying -> Icons.Default.Pause
                                else -> Icons.Default.PlayArrow
                            },
                            contentDescription = when {
                                isEnded -> "Replay video"
                                isPlaying -> "Pause video"
                                else -> "Play video"
                            },
                            tint = Color(0xFF14110B),
                            modifier = Modifier.size(if (isLandscapeFullscreen) 34.dp else 28.dp)
                        )
                    }

                    CinemaCenterSkipButton(
                        icon = Icons.Default.Forward10,
                        contentDescription = "Forward 10 seconds",
                        enabled = true,
                        onClick = {
                            pingControls()
                            val maxPos = if (durationMs > 0L) durationMs else Long.MAX_VALUE
                            val target = (exoPlayer.currentPosition + 10_000L).coerceAtMost(maxPos)
                            exoPlayer.seekTo(target)
                            currentPositionMs = target
                        },
                        sizeDp = skipSize,
                        testTag = "video_forward_10_button"
                    )

                    if (hasNextUp) {
                        CinemaCenterSkipButton(
                            icon = Icons.Default.SkipNext,
                            contentDescription = "Play next video",
                            enabled = true,
                            onClick = {
                                pingControls()
                                triggerPlayNextUp()
                            },
                            sizeDp = navSkipSize,
                            testTag = "video_next_button"
                        )
                    }
                }
            }

            // 13. Clean Pro Scrubber + Compact Inline Controls Bar (Volume, Speed, Fit, Fullscreen — no heavy dock panel)
            AnimatedVisibility(
                visible = showControls && !isScreenLocked && !hasError && !showAutoPlayOverlay,
                enter = fadeIn(tween(180)) + slideInVertically { it / 3 },
                exit = fadeOut(tween(220)) + slideOutVertically { it / 3 },
                modifier = Modifier
                    .align(Alignment.BottomCenter)
                    .fillMaxWidth()
                    .then(if (isLandscapeFullscreen) Modifier.navigationBarsPadding() else Modifier)
                    .padding(
                        horizontal = if (isLandscapeFullscreen) 18.dp else 10.dp,
                        vertical = if (isLandscapeFullscreen) 8.dp else 4.dp
                    )
            ) {
                Column(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(2.dp)
                ) {
                    AnimatedVisibility(visible = isScrubbingBar && durationMs > 0L) {
                        Surface(
                            shape = RoundedCornerShape(50),
                            color = CinemaGlassBg,
                            border = BorderStroke(1.dp, CinemaGold.copy(alpha = 0.55f))
                        ) {
                            Text(
                                text = formatCinemaTime(scrubBarPositionMs),
                                style = MaterialTheme.typography.labelMedium.copy(fontFeatureSettings = "tnum"),
                                fontWeight = FontWeight.Bold,
                                color = CinemaGoldBright,
                                modifier = Modifier.padding(horizontal = 12.dp, vertical = 4.dp)
                            )
                        }
                    }

                    // Golden Buffered Timeline Scrubber
                    StudioCinemaScrubber(
                        positionMs = displayedPositionMs,
                        bufferedMs = bufferedPositionMs,
                        durationMs = durationMs,
                        isDragging = isScrubbingBar,
                        onScrubStart = { targetMs ->
                            isScrubbingBar = true
                            scrubBarPositionMs = targetMs
                            pingControls()
                        },
                        onScrubMove = { targetMs ->
                            scrubBarPositionMs = targetMs
                        },
                        onScrubEnd = { targetMs ->
                            isScrubbingBar = false
                            currentPositionMs = targetMs
                            exoPlayer.seekTo(targetMs)
                            pingControls()
                        }
                    )

                    // Single Sleek Inline Control Row right under the Progress Bar: Timecode | Volume, Speed, Fit, Fullscreen
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 2.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(3.dp)
                        ) {
                            Text(
                                text = formatCinemaTime(displayedPositionMs),
                                style = MaterialTheme.typography.labelSmall.copy(fontFeatureSettings = "tnum"),
                                fontSize = 11.5.sp,
                                fontWeight = FontWeight.Bold,
                                color = Color.White
                            )
                            Text(
                                text = "/ ${if (durationMs > 0L) formatCinemaTime(durationMs) else "--:--"}",
                                style = MaterialTheme.typography.labelSmall.copy(fontFeatureSettings = "tnum"),
                                fontSize = 11.sp,
                                color = Color.White.copy(alpha = 0.68f)
                            )
                        }

                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(0.dp)
                        ) {
                            // 0. Unified Settings Gear (Quality + Speed — YouTube-style in-player overlay)
                            val hasSettingsHighlight = videoQualityOptions.size > 1 || abs(playbackSpeed - 1.0f) > 0.01f
                            IconButton(
                                onClick = {
                                    pingControls()
                                    showSettingsOverlay = !showSettingsOverlay
                                },
                                modifier = Modifier.testTag("video_quality_settings_button")
                            ) {
                                Box(contentAlignment = Alignment.Center) {
                                    Icon(
                                        imageVector = Icons.Default.Settings,
                                        contentDescription = "Video settings: Quality and Speed",
                                        tint = if (showSettingsOverlay || hasSettingsHighlight) CinemaGoldBright else Color.White.copy(alpha = 0.90f),
                                        modifier = Modifier.size(19.dp)
                                    )
                                    if (hasSettingsHighlight) {
                                        Box(
                                            modifier = Modifier
                                                .align(Alignment.TopEnd)
                                                .size(6.dp)
                                                .clip(CircleShape)
                                                .background(CinemaGold)
                                                .border(0.8.dp, Color.Black, CircleShape)
                                        )
                                    }
                                }
                            }

                            // 1. Volume / Mute
                            IconButton(
                                onClick = {
                                    pingControls()
                                    isMuted = !isMuted
                                    exoPlayer.volume = if (isMuted) 0f else 1f
                                    showQuickBanner(if (isMuted) "Muted" else "Audio On")
                                },
                                modifier = Modifier.testTag("video_mute_button")
                            ) {
                                Icon(
                                    imageVector = if (isMuted) Icons.AutoMirrored.Filled.VolumeOff else Icons.AutoMirrored.Filled.VolumeUp,
                                    contentDescription = if (isMuted) "Unmute" else "Mute",
                                    tint = if (isMuted) CinemaGoldBright else Color.White.copy(alpha = 0.90f),
                                    modifier = Modifier.size(19.dp)
                                )
                            }

                            // 2. Aspect / Fit Screen
                            IconButton(
                                onClick = {
                                    pingControls()
                                    cycleAspectRatio()
                                },
                                modifier = Modifier.testTag("video_aspect_button")
                            ) {
                                Icon(
                                    imageVector = Icons.Default.AspectRatio,
                                    contentDescription = "Fit mode: ${resizeOption.label}",
                                    tint = if (resizeOption != VideoResizeOption.FIT) CinemaGoldBright else Color.White.copy(alpha = 0.90f),
                                    modifier = Modifier.size(19.dp)
                                )
                            }

                            // 4. Fullscreen / Rotate
                            IconButton(
                                onClick = {
                                    pingControls()
                                    onToggleLandscapeFullscreen()
                                },
                                modifier = Modifier.testTag("video_rotate_button")
                            ) {
                                Icon(
                                    imageVector = if (isLandscapeFullscreen) Icons.Default.FullscreenExit else Icons.Default.Fullscreen,
                                    contentDescription = if (isLandscapeFullscreen) "Exit Fullscreen" else "Fullscreen Landscape",
                                    tint = CinemaGoldBright,
                                    modifier = Modifier.size(21.dp)
                                )
                            }
                        }
                    }
                }
            }

            // 14. Floating Unlock Pill when Screen Lock is Active
            AnimatedVisibility(
                visible = isScreenLocked && showUnlockPill,
                enter = fadeIn(tween(180)) + slideInVertically { it / 2 },
                exit = fadeOut(tween(240)),
                modifier = Modifier
                    .align(Alignment.BottomCenter)
                    .padding(bottom = if (isLandscapeFullscreen) 24.dp else 14.dp)
            ) {
                Surface(
                    onClick = {
                        isScreenLocked = false
                        showUnlockPill = false
                        pingControls()
                    },
                    shape = RoundedCornerShape(50),
                    color = CinemaGlassBg,
                    border = BorderStroke(1.2.dp, CinemaGold.copy(alpha = 0.65f)),
                    modifier = Modifier
                        .height(42.dp)
                        .testTag("video_unlock_button")
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 16.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(7.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Default.LockOpen,
                            contentDescription = "Unlock screen controls",
                            tint = CinemaGold,
                            modifier = Modifier.size(17.dp)
                        )
                        Text(
                            text = "Locked • Tap to Unlock",
                            style = MaterialTheme.typography.labelMedium,
                            fontWeight = FontWeight.Bold,
                            color = Color.White
                        )
                    }
                }
            }

            // 15. Clean In-Player Floating Settings Menu (YouTube-style Quality + Speed right over the video)
            AnimatedVisibility(
                visible = showSettingsOverlay && !isScreenLocked && !hasError && !showAutoPlayOverlay,
                enter = fadeIn(tween(140)) + scaleIn(initialScale = 0.94f),
                exit = fadeOut(tween(140)) + scaleOut(targetScale = 0.95f),
                modifier = Modifier.fillMaxSize()
            ) {
                InPlayerSettingsOverlay(
                    qualityOptions = videoQualityOptions,
                    activeUrl = activeUrl,
                    currentResolutionLabel = videoResolutionLabel ?: formatBadge,
                    playbackSpeed = playbackSpeed,
                    isLandscapeFullscreen = isLandscapeFullscreen,
                    onSelectQuality = { chosen ->
                        onSelectQualityFile?.invoke(chosen)
                        pingControls()
                    },
                    onSelectSpeed = { spd ->
                        playbackSpeed = spd
                        exoPlayer.playbackParameters = PlaybackParameters(spd)
                        showQuickBanner("Speed ${formatSpeedBadge(spd)}")
                        pingControls()
                    },
                    onDismiss = {
                        showSettingsOverlay = false
                        pingControls()
                    }
                )
            }
        }
    }

    // Main Root Layout: Seamless switch between Fullscreen Landscape & YouTube-Style Portrait Watch Page
    if (isLandscapeFullscreen) {
        videoStageContent(Modifier.fillMaxSize())
    } else {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .background(MaterialTheme.colorScheme.background)
        ) {
            // Top Docked 16:9 Cinema Video Player with Live Ambient Status Bar Backdrop matching the current video frame
            Box(
                modifier = Modifier.fillMaxWidth()
            ) {
                // Status bar ambient layer: blurred current video thumbnail fallback + live top-edge sampled video colors
                Box(
                    modifier = Modifier
                        .matchParentSize()
                        .background(
                            Brush.horizontalGradient(
                                listOf(smoothAmbientLeft, smoothAmbientCenter, smoothAmbientRight)
                            )
                        )
                ) {
                    if (!hasLiveAmbientSample && !currentItem?.thumbnailUrl.isNullOrBlank()) {
                        AsyncImage(
                            model = currentItem?.thumbnailUrl,
                            contentDescription = null,
                            contentScale = ContentScale.Crop,
                            alpha = 0.65f,
                            modifier = Modifier
                                .fillMaxSize()
                                .blur(22.dp)
                        )
                    }
                    // Soft protective contrast veil so white status bar icons remain legible over bright video scenes
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .background(
                                Brush.verticalGradient(
                                    listOf(
                                        Color.Black.copy(alpha = 0.30f),
                                        Color.Black.copy(alpha = 0.14f)
                                    )
                                )
                            )
                    )
                }

                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .statusBarsPadding()
                ) {
                    videoStageContent(
                        Modifier
                            .fillMaxWidth()
                            .aspectRatio(16f / 9f)
                    )
                }
            }

            // Subtle Sovereign Gold hairline divider separating Cinema Stage from Watch Feed
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(1.dp)
                    .background(
                        Brush.horizontalGradient(
                            listOf(
                                Color.Transparent,
                                CinemaGold.copy(alpha = 0.45f),
                                Color.Transparent
                            )
                        )
                    )
            )

            // Scrollable YouTube-Style Watch Feed (Clean Header + Creator Profile + Actions + Description + Reviews + Playlist + Related Videos)
            YouTubeWatchFeedSection(
                title = title,
                currentItem = currentItem,
                formatBadge = formatBadge,
                isBookmarked = isBookmarked,
                isWatchLater = isWatchLater,
                isDownloaded = isDownloaded,
                isFollowingCreator = isFollowingCreator,
                playbackSpeed = playbackSpeed,
                aspectLabel = resizeOption.label,
                isLooping = isLooping,
                autoPlayNext = autoPlayNext,
                qualityOptionsCount = videoQualityOptions.size,
                videoPlaylist = videoPlaylist,
                currentVideoIndex = currentVideoIndex,
                suggestedVideos = suggestedVideos,
                isLoadingSuggested = isLoadingSuggested,
                loadingSuggestedId = loadingSuggestedId,
                onToggleFollowCreator = onToggleFollowCreator,
                onCreatorClick = onCreatorClick,
                onToggleBookmark = onToggleBookmark,
                onToggleWatchLater = onToggleWatchLater,
                onOpenQualitySheet = { showSettingsOverlay = true },
                onOpenOnArchive = {
                    val pageUrl = currentItem?.itemUrl?.takeIf { it.isNotBlank() } ?: activeUrl
                    if (pageUrl.startsWith("http", ignoreCase = true)) {
                        runCatching {
                            context.startActivity(
                                android.content.Intent(
                                    android.content.Intent.ACTION_VIEW,
                                    android.net.Uri.parse(pageUrl)
                                )
                            )
                        }
                    }
                },
                onDownload = onDownload,
                onShare = onShare,
                onOpenSpeedSheet = { showSettingsOverlay = true },
                onCycleAspectRatio = { cycleAspectRatio() },
                onToggleLoop = { toggleLoopMode() },
                onToggleAutoPlayNext = { autoPlayNext = it },
                onSelectPlaylistVideo = onSelectVideoIndex,
                onSelectSuggestedVideo = onSelectSuggestedVideo,
                modifier = Modifier.weight(1f)
            )
        }
    }
}

@Composable
private fun CinemaFrostedCircleButton(
    icon: ImageVector,
    contentDescription: String,
    onClick: () -> Unit,
    sizeDp: Int = 40,
    testTag: String
) {
    IconButton(
        onClick = onClick,
        modifier = Modifier
            .size(sizeDp.dp)
            .clip(CircleShape)
            .background(Color.White.copy(alpha = 0.13f))
            .border(0.8.dp, Color.White.copy(alpha = 0.18f), CircleShape)
            .testTag(testTag)
    ) {
        Icon(
            imageVector = icon,
            contentDescription = contentDescription,
            tint = Color.White,
            modifier = Modifier.size((sizeDp * 0.48f).dp)
        )
    }
}

@Composable
private fun CinemaCenterSkipButton(
    icon: ImageVector,
    contentDescription: String,
    enabled: Boolean,
    onClick: () -> Unit,
    sizeDp: Int,
    testTag: String
) {
    IconButton(
        onClick = onClick,
        enabled = enabled,
        modifier = Modifier
            .size(sizeDp.dp)
            .clip(CircleShape)
            .background(CinemaGlassBg)
            .border(1.dp, Color.White.copy(alpha = if (enabled) 0.22f else 0.08f), CircleShape)
            .testTag(testTag)
    ) {
        Icon(
            imageVector = icon,
            contentDescription = contentDescription,
            tint = if (enabled) Color.White else Color.White.copy(alpha = 0.32f),
            modifier = Modifier.size((sizeDp * 0.52f).dp)
        )
    }
}

@Composable
private fun CinemaDockAction(
    icon: ImageVector,
    label: String,
    isActive: Boolean,
    onClick: () -> Unit,
    testTag: String,
    modifier: Modifier = Modifier
) {
    val tint = if (isActive) CinemaGold else Color.White.copy(alpha = 0.86f)
    Column(
        modifier = modifier
            .clip(RoundedCornerShape(16.dp))
            .background(if (isActive) CinemaGold.copy(alpha = 0.14f) else Color.Transparent)
            .clickable(onClick = onClick)
            .padding(vertical = 7.dp, horizontal = 4.dp)
            .testTag(testTag),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(3.dp)
    ) {
        Icon(
            imageVector = icon,
            contentDescription = label,
            tint = tint,
            modifier = Modifier.size(19.dp)
        )
        Text(
            text = label,
            style = MaterialTheme.typography.labelSmall,
            fontSize = 10.sp,
            fontWeight = if (isActive) FontWeight.Bold else FontWeight.Medium,
            color = tint,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
    }
}

@Composable
private fun StudioVerticalGesturePill(
    icon: ImageVector,
    fraction: Float,
    label: String,
    compact: Boolean = false
) {
    val animatedFill by animateFloatAsState(
        targetValue = fraction.coerceIn(0f, 1f),
        animationSpec = tween(durationMillis = 80, easing = FastOutSlowInEasing),
        label = "gesture_bar_fill"
    )
    Surface(
        shape = RoundedCornerShape(22.dp),
        color = CinemaGlassBg,
        border = BorderStroke(1.dp, CinemaGold.copy(alpha = 0.42f))
    ) {
        Column(
            modifier = Modifier.padding(
                horizontal = if (compact) 10.dp else 12.dp,
                vertical = if (compact) 10.dp else 14.dp
            ),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(if (compact) 6.dp else 10.dp)
        ) {
            Icon(
                imageVector = icon,
                contentDescription = null,
                tint = CinemaGold,
                modifier = Modifier.size(if (compact) 15.dp else 18.dp)
            )
            Box(
                modifier = Modifier
                    .width(5.dp)
                    .height(if (compact) 72.dp else 112.dp)
                    .clip(CircleShape)
                    .background(Color.White.copy(alpha = 0.18f)),
                contentAlignment = Alignment.BottomCenter
            ) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .fillMaxHeight(animatedFill.coerceAtLeast(0.04f))
                        .clip(CircleShape)
                        .background(
                            Brush.verticalGradient(
                                listOf(CinemaGoldBright, CinemaGold, CinemaGoldDeep)
                            )
                        )
                )
            }
            Text(
                text = label,
                style = MaterialTheme.typography.labelSmall.copy(fontFeatureSettings = "tnum"),
                fontSize = if (compact) 10.sp else 11.sp,
                fontWeight = FontWeight.Bold,
                color = CinemaGoldBright
            )
        }
    }
}

@Composable
private fun StudioCinemaScrubber(
    positionMs: Long,
    bufferedMs: Long,
    durationMs: Long,
    isDragging: Boolean,
    onScrubStart: (Long) -> Unit,
    onScrubMove: (Long) -> Unit,
    onScrubEnd: (Long) -> Unit
) {
    val playedFrac = if (durationMs > 0L) (positionMs.toFloat() / durationMs.toFloat()).coerceIn(0f, 1f) else 0f
    val bufferedFrac = if (durationMs > 0L) (bufferedMs.toFloat() / durationMs.toFloat()).coerceIn(0f, 1f) else 0f
    val thumbRadiusTarget = if (isDragging) 9.0f else 6.5f
    val animatedThumbDp by animateFloatAsState(
        targetValue = thumbRadiusTarget,
        animationSpec = tween(140),
        label = "scrubber_thumb_size"
    )
    var barWidthPx by remember { mutableFloatStateOf(1f) }

    fun xToMs(x: Float): Long {
        if (durationMs <= 0L) return 0L
        val frac = (x / barWidthPx.coerceAtLeast(1f)).coerceIn(0f, 1f)
        return (frac * durationMs).toLong()
    }

    Box(
        modifier = Modifier
            .fillMaxWidth()
            .height(26.dp)
            .onSizeChanged { barWidthPx = it.width.coerceAtLeast(1).toFloat() }
            .pointerInput(durationMs) {
                detectTapGestures { offset ->
                    val target = xToMs(offset.x)
                    onScrubEnd(target)
                }
            }
            .pointerInput(durationMs) {
                var lastMs = 0L
                detectDragGestures(
                    onDragStart = { startOffset ->
                        lastMs = xToMs(startOffset.x)
                        onScrubStart(lastMs)
                    },
                    onDrag = { change, _ ->
                        change.consume()
                        lastMs = xToMs(change.position.x)
                        onScrubMove(lastMs)
                    },
                    onDragEnd = {
                        onScrubEnd(lastMs)
                    },
                    onDragCancel = {
                        onScrubEnd(lastMs)
                    }
                )
            }
            .testTag("video_timeline_scrubber"),
        contentAlignment = Alignment.Center
    ) {
        Canvas(modifier = Modifier.fillMaxSize()) {
            val centerY = size.height / 2f
            val trackHeight = (if (isDragging) 5.5.dp else 4.dp).toPx()
            val corner = CornerRadius(trackHeight / 2f, trackHeight / 2f)

            drawRoundRect(
                color = Color.White.copy(alpha = 0.22f),
                topLeft = Offset(0f, centerY - trackHeight / 2f),
                size = Size(size.width, trackHeight),
                cornerRadius = corner
            )

            if (bufferedFrac > 0f) {
                drawRoundRect(
                    color = Color.White.copy(alpha = 0.38f),
                    topLeft = Offset(0f, centerY - trackHeight / 2f),
                    size = Size(size.width * bufferedFrac, trackHeight),
                    cornerRadius = corner
                )
            }

            val playedWidth = (size.width * playedFrac).coerceAtLeast(0f)
            if (playedWidth > 0f) {
                drawRoundRect(
                    brush = Brush.horizontalGradient(
                        listOf(CinemaGoldDeep, CinemaGold, CinemaGoldBright)
                    ),
                    topLeft = Offset(0f, centerY - trackHeight / 2f),
                    size = Size(playedWidth, trackHeight),
                    cornerRadius = corner
                )
            }

            val thumbX = playedWidth.coerceIn(0f, size.width)
            drawCircle(
                color = CinemaGold.copy(alpha = 0.32f),
                radius = (animatedThumbDp + 4.0f).dp.toPx(),
                center = Offset(thumbX, centerY)
            )
            drawCircle(
                color = CinemaGoldBright,
                radius = animatedThumbDp.dp.toPx(),
                center = Offset(thumbX, centerY)
            )
            drawCircle(
                color = Color(0xFF14110B),
                radius = (animatedThumbDp * 0.30f).dp.toPx(),
                center = Offset(thumbX, centerY)
            )
        }
    }
}

@Composable
private fun VideoCinemaErrorOverlay(
    errorMessage: String?,
    compact: Boolean,
    onRetry: () -> Unit,
    onOpenExternal: () -> Unit,
    onNavigateBack: () -> Unit,
    modifier: Modifier = Modifier
) {
    Surface(
        shape = RoundedCornerShape(20.dp),
        color = CinemaGlassBg,
        border = BorderStroke(1.dp, CinemaGlassBorder),
        modifier = modifier
            .padding(if (compact) 12.dp else 24.dp)
            .widthIn(max = 340.dp)
            .fillMaxWidth()
    ) {
        Column(
            modifier = Modifier.padding(if (compact) 14.dp else 22.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(if (compact) 8.dp else 12.dp)
        ) {
            if (!compact) {
                Box(
                    modifier = Modifier
                        .size(48.dp)
                        .clip(CircleShape)
                        .background(CinemaGold.copy(alpha = 0.14f)),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = Icons.Default.Movie,
                        contentDescription = null,
                        tint = CinemaGold,
                        modifier = Modifier.size(24.dp)
                    )
                }
            }
            Text(
                text = "Unable to Play Video",
                style = MaterialTheme.typography.titleSmall,
                fontWeight = FontWeight.Bold,
                color = Color.White,
                textAlign = TextAlign.Center
            )
            Text(
                text = errorMessage ?: "This video stream could not be decoded or reached.",
                style = MaterialTheme.typography.bodySmall,
                color = Color.White.copy(alpha = 0.72f),
                textAlign = TextAlign.Center,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis
            )
            Row(
                horizontalArrangement = Arrangement.spacedBy(10.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Button(
                    onClick = onRetry,
                    colors = ButtonDefaults.buttonColors(
                        containerColor = CinemaGold,
                        contentColor = Color(0xFF14110B)
                    ),
                    contentPadding = PaddingValues(horizontal = 14.dp, vertical = 6.dp),
                    modifier = Modifier
                        .height(36.dp)
                        .testTag("video_retry_button")
                ) {
                    Icon(Icons.Default.Refresh, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(modifier = Modifier.width(5.dp))
                    Text("Retry", style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.Bold)
                }
                OutlinedButton(
                    onClick = onOpenExternal,
                    border = BorderStroke(1.dp, Color.White.copy(alpha = 0.25f)),
                    contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp),
                    modifier = Modifier.height(36.dp)
                ) {
                    Icon(
                        Icons.Default.OpenInBrowser,
                        contentDescription = null,
                        tint = Color.White,
                        modifier = Modifier.size(16.dp)
                    )
                    Spacer(modifier = Modifier.width(5.dp))
                    Text("External", style = MaterialTheme.typography.labelMedium, color = Color.White)
                }
            }
            if (!compact) {
                OutlinedButton(
                    onClick = onNavigateBack,
                    border = BorderStroke(1.dp, Color.White.copy(alpha = 0.15f))
                ) {
                    Text("Go Back", color = Color.White.copy(alpha = 0.75f))
                }
            }
        }
    }
}

/**
 * Samples the top visible video rows from [textureView] into 3 horizontal ambient colors
 * (left, center, right), automatically skipping pure-black letterbox bars so widescreen films
 * project their true live frame colors onto the status bar strip above the video.
 */
private fun sampleVideoTopEdgeAmbient(textureView: TextureView): Triple<Color, Color, Color>? {
    val bmp: Bitmap = runCatching { textureView.getBitmap(24, 14) }.getOrNull() ?: return null
    return try {
        val w = bmp.width
        val h = bmp.height
        if (w < 6 || h < 4) return null

        // Find the first non-black row in the upper half (skips letterbox bars if present)
        var targetRow = 0
        for (y in 0 until (h / 2).coerceAtLeast(1)) {
            var rowLumSum = 0
            for (x in 0 until w step 2) {
                val p = bmp.getPixel(x, y)
                rowLumSum += ((p shr 16) and 0xFF) + ((p shr 8) and 0xFF) + (p and 0xFF)
            }
            if (rowLumSum / (w / 2).coerceAtLeast(1) > 22) {
                targetRow = y
                break
            }
        }

        val yEnd = (targetRow + 2).coerceAtMost(h - 1)

        fun avgZone(xStart: Int, xEnd: Int): Color {
            var r = 0L
            var g = 0L
            var b = 0L
            var count = 0
            for (y in targetRow..yEnd) {
                for (x in xStart until xEnd) {
                    val pixel = bmp.getPixel(x, y)
                    r += (pixel shr 16) and 0xFF
                    g += (pixel shr 8) and 0xFF
                    b += pixel and 0xFF
                    count++
                }
            }
            if (count == 0) return Color(0xFF141923)
            val rf = ((r / count).toFloat() / 255f).coerceIn(0f, 1f)
            val gf = ((g / count).toFloat() / 255f).coerceIn(0f, 1f)
            val bf = ((b / count).toFloat() / 255f).coerceIn(0f, 1f)
            return Color(red = rf, green = gf, blue = bf, alpha = 1f)
        }

        val third = w / 3
        Triple(
            avgZone(0, third),
            avgZone(third, third * 2),
            avgZone(third * 2, w)
        )
    } catch (_: Exception) {
        null
    } finally {
        bmp.recycle()
    }
}

@kotlin.OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun VideoPlaylistBottomSheet(
    videos: List<ArchiveFile>,
    currentIndex: Int,
    onSelectVideo: (Int) -> Unit,
    onDismiss: () -> Unit
) {
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = Color(0xFF121722),
        contentColor = Color.White
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .navigationBarsPadding()
                .padding(bottom = 20.dp)
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 20.dp, vertical = 6.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Icon(
                    imageVector = Icons.AutoMirrored.Filled.QueueMusic,
                    contentDescription = null,
                    tint = CinemaGold
                )
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "Video Playlist",
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.Bold,
                        color = Color.White
                    )
                    Text(
                        text = "${videos.size} video files in this item",
                        style = MaterialTheme.typography.bodySmall,
                        color = Color.White.copy(alpha = 0.65f)
                    )
                }
            }

            HorizontalDivider(
                color = Color.White.copy(alpha = 0.12f),
                modifier = Modifier.padding(vertical = 8.dp)
            )

            LazyColumn(
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(max = 380.dp),
                contentPadding = PaddingValues(horizontal = 14.dp, vertical = 4.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                itemsIndexed(videos) { idx, video ->
                    val isCurrent = idx == currentIndex
                    val displayName = cleanWatchVideoTitle(video.title ?: video.name, fallback = "Video ${idx + 1}")
                    Surface(
                        onClick = { onSelectVideo(idx) },
                        shape = RoundedCornerShape(14.dp),
                        color = if (isCurrent) CinemaGold.copy(alpha = 0.16f) else Color.White.copy(alpha = 0.04f),
                        border = BorderStroke(
                            1.dp,
                            if (isCurrent) CinemaGold.copy(alpha = 0.50f) else Color.White.copy(alpha = 0.08f)
                        ),
                        modifier = Modifier
                            .fillMaxWidth()
                            .testTag("video_playlist_item_$idx")
                    ) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 14.dp, vertical = 12.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(12.dp)
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(34.dp)
                                    .clip(CircleShape)
                                    .background(if (isCurrent) CinemaGold else Color.White.copy(alpha = 0.10f)),
                                contentAlignment = Alignment.Center
                            ) {
                                if (isCurrent) {
                                    Icon(
                                        imageVector = Icons.Default.PlayArrow,
                                        contentDescription = "Playing",
                                        tint = Color(0xFF14110B),
                                        modifier = Modifier.size(18.dp)
                                    )
                                } else {
                                    Text(
                                        text = "${idx + 1}",
                                        style = MaterialTheme.typography.labelMedium,
                                        fontWeight = FontWeight.Bold,
                                        color = Color.White.copy(alpha = 0.78f)
                                    )
                                }
                            }
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = displayName,
                                    style = MaterialTheme.typography.bodyMedium,
                                    fontWeight = if (isCurrent) FontWeight.Bold else FontWeight.Medium,
                                    color = if (isCurrent) CinemaGoldBright else Color.White,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                val sizeInfo = video.formattedSize.takeIf { it.isNotBlank() && it != "0 B" }
                                if (sizeInfo != null) {
                                    Text(
                                        text = sizeInfo,
                                        style = MaterialTheme.typography.labelSmall,
                                        color = Color.White.copy(alpha = 0.58f)
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

private fun formatSpeedBadge(speed: Float): String {
    return if (speed == speed.toInt().toFloat()) {
        "${speed.toInt()}.0x"
    } else {
        "${speed}x"
    }
}

private fun formatCinemaTime(ms: Long): String {
    val totalSec = (ms / 1000L).coerceAtLeast(0L)
    val hours = totalSec / 3600L
    val mins = (totalSec % 3600L) / 60L
    val secs = totalSec % 60L
    return if (hours > 0L) {
        String.format("%d:%02d:%02d", hours, mins, secs)
    } else {
        String.format("%02d:%02d", mins, secs)
    }
}
