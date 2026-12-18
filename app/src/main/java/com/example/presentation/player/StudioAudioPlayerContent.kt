package com.example.presentation.player

import android.net.Uri
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.scaleIn
import androidx.compose.animation.scaleOut
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Album
import androidx.compose.material.icons.filled.Bedtime
import androidx.compose.material.icons.filled.FastRewind
import androidx.compose.material.icons.filled.Forward10
import androidx.compose.material.icons.filled.GraphicEq
import androidx.compose.material.icons.filled.Image
import androidx.compose.material.icons.filled.Pause
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.QueueMusic
import androidx.compose.material.icons.filled.Replay10
import androidx.compose.material.icons.filled.SkipNext
import androidx.compose.material.icons.filled.SkipPrevious
import androidx.compose.material.icons.filled.Speed
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilledIconButton
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.IconButtonDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.blur
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import coil.compose.AsyncImage
import com.example.core.config.InternetArchiveConfig
import com.example.core.player.GlobalAudioPlayerManager
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin

private val StudioGold = Color(0xFFFFBC6B)
private val StudioGoldDeep = Color(0xFFD9872C)
private val StudioObsidian = Color(0xFF0A0D13)
private val StudioCharcoal = Color(0xFF131823)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
internal fun StudioAudioPlayerContent(
    identifier: String,
    rawTitle: String,
    activeUrl: String,
    isPlaying: Boolean,
    isLoading: Boolean,
    currentPosition: Long,
    totalDuration: Long,
    playbackSpeed: Float,
    hasPrevious: Boolean,
    hasNext: Boolean,
    currentTrackIndex: Int,
    playlistCount: Int,
    sleepTimerRemainingMs: Long?,
    stopAfterCurrentTrack: Boolean,
    isAudioWaveEnabled: Boolean = true,
    onSeek: (Long) -> Unit,
    onTogglePlay: () -> Unit,
    onPreviousTrack: () -> Unit,
    onNextTrack: () -> Unit,
    onRewind10: () -> Unit,
    onForward10: () -> Unit,
    onSpeedChange: (Float) -> Unit,
    onOpenPlaylist: () -> Unit,
    onOpenSleepTimer: () -> Unit,
    modifier: Modifier = Modifier
) {
    var speedMenuExpanded by remember { mutableStateOf(false) }
    var isVinylMode by remember { mutableStateOf(false) }
    var showRemainingTime by remember { mutableStateOf(false) }
    var isScrubbing by remember { mutableStateOf(false) }
    var scrubFraction by remember { mutableFloatStateOf(0f) }

    val displayTitle = remember(rawTitle) { formatStudioTrackTitle(rawTitle) }
    val qualityBadge = remember(rawTitle, activeUrl) { extractAudioQualityBadge(rawTitle, activeUrl) }
    val thumbUrl = remember(identifier) { InternetArchiveConfig.getThumbnailUrl(identifier) }

    val progressFraction = if (totalDuration > 0L) {
        (currentPosition.toFloat() / totalDuration.toFloat()).coerceIn(0f, 1f)
    } else 0f

    val sliderValue = if (isScrubbing) scrubFraction else progressFraction
    val displayedPositionMs = if (isScrubbing) (scrubFraction * totalDuration).toLong() else currentPosition

    Box(modifier = modifier.fillMaxSize()) {
        // 1. Ambient blurred album artwork atmosphere
        if (identifier.isNotBlank()) {
            AsyncImage(
                model = thumbUrl,
                contentDescription = null,
                contentScale = ContentScale.Crop,
                modifier = Modifier
                    .fillMaxSize()
                    .blur(56.dp)
            )
        }
        // Rich studio dark-obsidian gradient vignette over blurred cover
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(
                    Brush.verticalGradient(
                        colors = listOf(
                            StudioObsidian.copy(alpha = 0.78f),
                            StudioCharcoal.copy(alpha = 0.86f),
                            StudioObsidian.copy(alpha = 0.96f),
                            StudioObsidian
                        )
                    )
                )
        )

        // 2. Main vertical studio layout cleanly clearing the status bar & floating top controls bar
        Column(
            modifier = Modifier
                .fillMaxSize()
                .statusBarsPadding()
                .navigationBarsPadding()
                .padding(horizontal = 24.dp)
                .padding(top = 74.dp, bottom = 18.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.SpaceBetween
        ) {
            // Artwork Stage (Cover Art Card <-> Spinning Vinyl Turntable)
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 4.dp),
                contentAlignment = Alignment.Center
            ) {
                StudioArtworkStage(
                    thumbUrl = thumbUrl,
                    title = displayTitle,
                    isPlaying = isPlaying,
                    isVinylMode = isVinylMode,
                    isAudioWaveEnabled = isAudioWaveEnabled,
                    onToggleVinylMode = { isVinylMode = !isVinylMode }
                )
            }

            // Track Info & Quality Badge
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 12.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Text(
                    text = displayTitle,
                    style = MaterialTheme.typography.headlineSmall,
                    fontWeight = FontWeight.Bold,
                    color = Color.White,
                    textAlign = TextAlign.Center,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis,
                    lineHeight = 30.sp
                )

                Row(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Surface(
                        shape = RoundedCornerShape(8.dp),
                        color = StudioGold.copy(alpha = 0.14f),
                        border = BorderStroke(1.dp, StudioGold.copy(alpha = 0.35f))
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(4.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Default.GraphicEq,
                                contentDescription = null,
                                tint = StudioGold,
                                modifier = Modifier.size(12.dp)
                            )
                            Text(
                                text = qualityBadge,
                                style = MaterialTheme.typography.labelSmall,
                                fontWeight = FontWeight.Bold,
                                color = StudioGold,
                                letterSpacing = 0.5.sp
                            )
                        }
                    }

                    if (playlistCount > 1) {
                        Text(
                            text = "Track ${currentTrackIndex + 1} of $playlistCount",
                            style = MaterialTheme.typography.labelMedium,
                            color = Color.White.copy(alpha = 0.7f),
                            fontWeight = FontWeight.Medium
                        )
                    } else {
                        Text(
                            text = "LibraVault Studio",
                            style = MaterialTheme.typography.labelMedium,
                            color = Color.White.copy(alpha = 0.65f),
                            fontWeight = FontWeight.Medium
                        )
                    }
                }
            }

            // Custom Hi-Fi Scrubber & Time Readout
            Column(
                modifier = Modifier.fillMaxWidth(),
                verticalArrangement = Arrangement.spacedBy(2.dp)
            ) {
                // Custom Gold-on-Graphite Hi-Fi Slider (no clashing default blue!)
                Slider(
                    value = sliderValue,
                    onValueChange = { frac ->
                        isScrubbing = true
                        scrubFraction = frac
                    },
                    onValueChangeFinished = {
                        val target = (scrubFraction * totalDuration).toLong()
                        isScrubbing = false
                        onSeek(target)
                    },
                    colors = SliderDefaults.colors(
                        thumbColor = StudioGold,
                        activeTrackColor = StudioGold,
                        inactiveTrackColor = Color.White.copy(alpha = 0.16f)
                    ),
                    thumb = {
                        Box(
                            modifier = Modifier.size(22.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(22.dp)
                                    .clip(CircleShape)
                                    .background(StudioGold.copy(alpha = 0.25f))
                            )
                            Box(
                                modifier = Modifier
                                    .size(13.dp)
                                    .clip(CircleShape)
                                    .background(StudioGold)
                                    .border(2.dp, Color.White, CircleShape)
                            )
                        }
                    },
                    track = { sliderState ->
                        val frac = sliderState.value.coerceIn(0f, 1f)
                        Canvas(
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(5.dp)
                        ) {
                            val corner = CornerRadius(size.height / 2f, size.height / 2f)
                            drawRoundRect(
                                color = Color.White.copy(alpha = 0.15f),
                                size = size,
                                cornerRadius = corner
                            )
                            val activeWidth = (size.width * frac).coerceAtLeast(0f)
                            if (activeWidth > 0f) {
                                drawRoundRect(
                                    brush = Brush.horizontalGradient(
                                        colors = listOf(StudioGoldDeep, StudioGold)
                                    ),
                                    size = Size(activeWidth, size.height),
                                    cornerRadius = corner
                                )
                            }
                        }
                    },
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("audio_progress_slider")
                )

                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 4.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = formatStudioTime(displayedPositionMs),
                        style = MaterialTheme.typography.labelMedium,
                        fontFamily = FontFamily.Monospace,
                        fontWeight = FontWeight.Medium,
                        color = StudioGold
                    )
                    Text(
                        text = if (showRemainingTime && totalDuration > 0L) {
                            "-${formatStudioTime((totalDuration - displayedPositionMs).coerceAtLeast(0L))}"
                        } else {
                            formatStudioTime(totalDuration)
                        },
                        style = MaterialTheme.typography.labelMedium,
                        fontFamily = FontFamily.Monospace,
                        fontWeight = FontWeight.Medium,
                        color = Color.White.copy(alpha = 0.65f),
                        modifier = Modifier
                            .clip(RoundedCornerShape(6.dp))
                            .clickable { showRemainingTime = !showRemainingTime }
                            .padding(horizontal = 4.dp, vertical = 2.dp)
                    )
                }
            }

            // Primary Transport Controls
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceEvenly,
                verticalAlignment = Alignment.CenterVertically
            ) {
                IconButton(
                    onClick = onPreviousTrack,
                    enabled = hasPrevious,
                    modifier = Modifier
                        .size(46.dp)
                        .clip(CircleShape)
                        .background(
                            if (hasPrevious) Color.White.copy(alpha = 0.09f)
                            else Color.White.copy(alpha = 0.03f)
                        )
                        .testTag("audio_prev_track_button")
                ) {
                    Icon(
                        imageVector = Icons.Default.SkipPrevious,
                        contentDescription = "Previous Track",
                        tint = if (hasPrevious) Color.White else Color.White.copy(alpha = 0.28f),
                        modifier = Modifier.size(26.dp)
                    )
                }

                IconButton(
                    onClick = onRewind10,
                    modifier = Modifier
                        .size(50.dp)
                        .clip(CircleShape)
                        .background(Color.White.copy(alpha = 0.08f))
                        .testTag("audio_rewind_button")
                ) {
                    Icon(
                        imageVector = Icons.Default.Replay10,
                        contentDescription = "Rewind 10 Seconds",
                        tint = Color.White,
                        modifier = Modifier.size(25.dp)
                    )
                }

                // Glowing Hero Play/Pause Button with Voice-Reactive Golden Audio Halo (#2)
                Box(
                    modifier = Modifier.size(106.dp),
                    contentAlignment = Alignment.Center
                ) {
                    StudioVoiceReactivePlayHalo(
                        isPlaying = isPlaying,
                        isWaveEnabled = isAudioWaveEnabled,
                        modifier = Modifier.fillMaxSize()
                    )
                    FilledIconButton(
                        onClick = onTogglePlay,
                        modifier = Modifier
                            .size(74.dp)
                            .shadow(16.dp, CircleShape, spotColor = StudioGold)
                            .testTag("audio_play_pause_button"),
                        colors = IconButtonDefaults.filledIconButtonColors(
                            containerColor = StudioGold
                        )
                    ) {
                        if (isLoading) {
                            CircularProgressIndicator(
                                color = StudioObsidian,
                                modifier = Modifier.size(30.dp),
                                strokeWidth = 3.dp
                            )
                        } else {
                            Icon(
                                imageVector = if (isPlaying) Icons.Default.Pause else Icons.Default.PlayArrow,
                                contentDescription = if (isPlaying) "Pause" else "Play",
                                tint = StudioObsidian,
                                modifier = Modifier.size(40.dp)
                            )
                        }
                    }
                }

                IconButton(
                    onClick = onForward10,
                    modifier = Modifier
                        .size(50.dp)
                        .clip(CircleShape)
                        .background(Color.White.copy(alpha = 0.08f))
                        .testTag("audio_forward_button")
                ) {
                    Icon(
                        imageVector = Icons.Default.Forward10,
                        contentDescription = "Forward 10 Seconds",
                        tint = Color.White,
                        modifier = Modifier.size(25.dp)
                    )
                }

                IconButton(
                    onClick = onNextTrack,
                    enabled = hasNext,
                    modifier = Modifier
                        .size(46.dp)
                        .clip(CircleShape)
                        .background(
                            if (hasNext) Color.White.copy(alpha = 0.09f)
                            else Color.White.copy(alpha = 0.03f)
                        )
                        .testTag("audio_next_track_button")
                ) {
                    Icon(
                        imageVector = Icons.Default.SkipNext,
                        contentDescription = "Next Track",
                        tint = if (hasNext) Color.White else Color.White.copy(alpha = 0.28f),
                        modifier = Modifier.size(26.dp)
                    )
                }
            }

            // Frosted Glassmorphic Studio Utility Dock
            Surface(
                shape = RoundedCornerShape(22.dp),
                color = Color.White.copy(alpha = 0.06f),
                border = BorderStroke(1.dp, Color.White.copy(alpha = 0.12f)),
                modifier = Modifier.fillMaxWidth()
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 6.dp, vertical = 6.dp),
                    horizontalArrangement = Arrangement.SpaceEvenly,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    // Speed
                    Box(modifier = Modifier.weight(1f)) {
                        val isCustomSpeed = playbackSpeed != 1.0f
                        StudioDockAction(
                            icon = Icons.Default.Speed,
                            label = "${playbackSpeed}x",
                            isActive = isCustomSpeed,
                            onClick = { speedMenuExpanded = true },
                            modifier = Modifier
                                .fillMaxWidth()
                                .testTag("audio_speed_button")
                        )
                        DropdownMenu(
                            expanded = speedMenuExpanded,
                            onDismissRequest = { speedMenuExpanded = false }
                        ) {
                            listOf(0.75f, 1.0f, 1.25f, 1.5f, 1.75f, 2.0f).forEach { speed ->
                                DropdownMenuItem(
                                    text = {
                                        Text(
                                            text = "${speed}x",
                                            fontWeight = if (speed == playbackSpeed) FontWeight.Bold else FontWeight.Normal,
                                            color = if (speed == playbackSpeed) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurface
                                        )
                                    },
                                    onClick = {
                                        onSpeedChange(speed)
                                        speedMenuExpanded = false
                                    }
                                )
                            }
                        }
                    }

                    // Sleep Timer
                    val sleepActive = sleepTimerRemainingMs != null || stopAfterCurrentTrack
                    val sleepLabel = when {
                        sleepTimerRemainingMs != null -> formatTimerRemaining(sleepTimerRemainingMs)
                        stopAfterCurrentTrack -> "End"
                        else -> "Sleep"
                    }
                    StudioDockAction(
                        icon = Icons.Default.Bedtime,
                        label = sleepLabel,
                        isActive = sleepActive,
                        onClick = onOpenSleepTimer,
                        modifier = Modifier
                            .weight(1f)
                            .testTag("audio_sleep_timer_button")
                    )

                    // Chapters / Tracks (when playlist has multiple tracks)
                    if (playlistCount > 1) {
                        StudioDockAction(
                            icon = Icons.Default.QueueMusic,
                            label = "Tracks ($playlistCount)",
                            isActive = false,
                            onClick = onOpenPlaylist,
                            modifier = Modifier
                                .weight(1.15f)
                                .testTag("audio_playlist_button")
                        )
                    }

                    // Restart
                    StudioDockAction(
                        icon = Icons.Default.FastRewind,
                        label = "Restart",
                        isActive = false,
                        onClick = { onSeek(0L) },
                        modifier = Modifier
                            .weight(1f)
                            .testTag("audio_restart_button")
                    )
                }
            }
        }
    }
}

@Composable
private fun StudioArtworkStage(
    thumbUrl: String,
    title: String,
    isPlaying: Boolean,
    isVinylMode: Boolean,
    isAudioWaveEnabled: Boolean,
    onToggleVinylMode: () -> Unit
) {
    val rotationAnim = remember { Animatable(0f) }
    LaunchedEffect(isPlaying, isVinylMode) {
        if (isPlaying && isVinylMode) {
            rotationAnim.animateTo(
                targetValue = rotationAnim.value + 360f,
                animationSpec = infiniteRepeatable(
                    animation = tween(durationMillis = 18000, easing = LinearEasing),
                    repeatMode = RepeatMode.Restart
                )
            )
        }
    }

    Box(
        modifier = Modifier.size(274.dp),
        contentAlignment = Alignment.Center
    ) {
        // #1 Real-Time Voice-Reactive Pulsing Wave Ring around Cover Art / Vinyl Disc
        StudioVoiceReactiveArtworkRing(
            isPlaying = isPlaying,
            isWaveEnabled = isAudioWaveEnabled,
            isVinylMode = isVinylMode,
            modifier = Modifier.fillMaxSize()
        )

        AnimatedContent(
            targetState = isVinylMode,
            transitionSpec = {
                (fadeIn(tween(260)) + scaleIn(initialScale = 0.92f)) togetherWith
                    (fadeOut(tween(200)) + scaleOut(targetScale = 0.92f))
            },
            label = "artwork_mode_transition"
        ) { vinyl ->
            if (vinyl) {
                // Hi-Fi Spinning Vinyl Turntable Disc
                Box(
                    modifier = Modifier
                        .size(236.dp)
                        .shadow(22.dp, CircleShape, spotColor = StudioGold)
                        .clip(CircleShape)
                        .background(
                            Brush.radialGradient(
                                colors = listOf(Color(0xFF2E2A24), Color(0xFF171614), Color(0xFF0C0C0C))
                            )
                        )
                        .border(
                            width = 3.dp,
                            brush = Brush.sweepGradient(
                                listOf(StudioGold.copy(alpha = 0.85f), Color(0xFF3E3427), StudioGold.copy(alpha = 0.85f))
                            ),
                            shape = CircleShape
                        )
                        .clickable(onClick = onToggleVinylMode),
                    contentAlignment = Alignment.Center
                ) {
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .rotate(rotationAnim.value),
                        contentAlignment = Alignment.Center
                    ) {
                        Box(
                            modifier = Modifier
                                .size(204.dp)
                                .border(1.dp, Color.White.copy(alpha = 0.08f), CircleShape)
                        )
                        Box(
                            modifier = Modifier
                                .size(164.dp)
                                .border(1.dp, Color.White.copy(alpha = 0.08f), CircleShape)
                        )
                        AsyncImage(
                            model = thumbUrl,
                            contentDescription = title,
                            contentScale = ContentScale.Crop,
                            modifier = Modifier
                                .size(118.dp)
                                .clip(CircleShape)
                                .border(2.dp, StudioGold, CircleShape)
                        )
                        Box(
                            modifier = Modifier
                                .size(22.dp)
                                .clip(CircleShape)
                                .background(StudioObsidian)
                                .border(2.dp, Color.Black, CircleShape)
                        )
                    }
                }
            } else {
                // Flagship Studio Cover Art Card
                Surface(
                    shape = RoundedCornerShape(24.dp),
                    color = Color(0xFF1A1F2B),
                    border = BorderStroke(1.2.dp, StudioGold.copy(alpha = 0.36f)),
                    shadowElevation = 20.dp,
                    modifier = Modifier
                        .size(236.dp)
                        .clickable(onClick = onToggleVinylMode)
                ) {
                    Box(modifier = Modifier.fillMaxSize()) {
                        AsyncImage(
                            model = thumbUrl,
                            contentDescription = title,
                            contentScale = ContentScale.Crop,
                            modifier = Modifier.fillMaxSize()
                        )
                        // Subtle bottom scrim for clean badge contrast
                        Box(
                            modifier = Modifier
                                .fillMaxSize()
                                .background(
                                    Brush.verticalGradient(
                                        colors = listOf(
                                            Color.Transparent,
                                            Color.Transparent,
                                            Color.Black.copy(alpha = 0.55f)
                                        )
                                    )
                                )
                        )

                        // #3 Live Voice-Reactive Mini Equalizer inside PLAYING badge
                        if (isPlaying) {
                            Surface(
                                shape = RoundedCornerShape(10.dp),
                                color = Color.Black.copy(alpha = 0.72f),
                                border = BorderStroke(1.dp, StudioGold.copy(alpha = 0.45f)),
                                modifier = Modifier
                                    .align(Alignment.BottomStart)
                                    .padding(12.dp)
                            ) {
                                Row(
                                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(5.dp)
                                ) {
                                    if (isAudioWaveEnabled) {
                                        VoiceReactiveMiniEqualizer(
                                            isPlaying = true,
                                            isWaveEnabled = true,
                                            barColor = StudioGold,
                                            height = 12.dp,
                                            barWidth = 2.2.dp
                                        )
                                    } else {
                                        Icon(
                                            imageVector = Icons.Default.GraphicEq,
                                            contentDescription = "Playing",
                                            tint = StudioGold,
                                            modifier = Modifier.size(13.dp)
                                        )
                                    }
                                    Text(
                                        text = "PLAYING",
                                        style = MaterialTheme.typography.labelSmall,
                                        fontWeight = FontWeight.Bold,
                                        color = Color.White,
                                        letterSpacing = 0.8.sp
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }

        // Cover <-> Vinyl mode switch pill
        Surface(
            onClick = onToggleVinylMode,
            shape = CircleShape,
            color = Color.Black.copy(alpha = 0.68f),
            border = BorderStroke(1.dp, Color.White.copy(alpha = 0.22f)),
            modifier = Modifier
                .align(Alignment.BottomEnd)
                .padding(22.dp)
                .size(36.dp)
                .testTag("audio_toggle_vinyl_mode")
        ) {
            Box(contentAlignment = Alignment.Center) {
                Icon(
                    imageVector = if (isVinylMode) Icons.Default.Image else Icons.Default.Album,
                    contentDescription = if (isVinylMode) "Show Cover Art" else "Show Vinyl Disc",
                    tint = StudioGold,
                    modifier = Modifier.size(18.dp)
                )
            }
        }
    }
}

/**
 * #1 Voice-Reactive Pulsing Golden Wave Ring around Cover Art / Spinning Vinyl Disc.
 */
@Composable
private fun StudioVoiceReactiveArtworkRing(
    isPlaying: Boolean,
    isWaveEnabled: Boolean,
    isVinylMode: Boolean,
    modifier: Modifier = Modifier
) {
    val snapshot by GlobalAudioPlayerManager.voiceWaveState.collectAsStateWithLifecycle()
    val active = isPlaying && isWaveEnabled

    val smoothLevel by animateFloatAsState(
        targetValue = if (active) snapshot.level else 0f,
        animationSpec = tween(durationMillis = 75),
        label = "artwork_wave_level"
    )
    val b0 by animateFloatAsState(
        targetValue = if (active) snapshot.band0 else 0f,
        animationSpec = tween(durationMillis = 75),
        label = "artwork_b0"
    )
    val b1 by animateFloatAsState(
        targetValue = if (active) snapshot.band1 else 0f,
        animationSpec = tween(durationMillis = 75),
        label = "artwork_b1"
    )
    val b2 by animateFloatAsState(
        targetValue = if (active) snapshot.band2 else 0f,
        animationSpec = tween(durationMillis = 75),
        label = "artwork_b2"
    )
    val b3 by animateFloatAsState(
        targetValue = if (active) snapshot.band3 else 0f,
        animationSpec = tween(durationMillis = 75),
        label = "artwork_b3"
    )

    Canvas(modifier = modifier) {
        val cx = size.width / 2f
        val cy = size.height / 2f
        val center = Offset(cx, cy)
        val minDim = size.minDimension

        // Warm ambient breathing glow behind artwork
        val glowAlpha = if (active) {
            (0.14f + smoothLevel * 0.28f).coerceIn(0.10f, 0.44f)
        } else if (isPlaying) {
            0.16f
        } else {
            0.08f
        }
        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(StudioGold.copy(alpha = glowAlpha), Color.Transparent),
                center = center,
                radius = (minDim * 0.50f).coerceAtLeast(1f)
            ),
            radius = minDim * 0.50f,
            center = center
        )

        if (!isWaveEnabled || smoothLevel < 0.01f) return@Canvas

        if (isVinylMode) {
            // 360-degree radial golden voice rays + concentric pulse ring around Vinyl Disc
            val discRadius = 118.dp.toPx()
            val maxRayExtra = 16.dp.toPx()
            val rayCount = 48
            val bands = floatArrayOf(b0, b1, b2, b3)

            drawCircle(
                color = StudioGold.copy(alpha = (0.18f + smoothLevel * 0.34f).coerceIn(0f, 0.55f)),
                radius = discRadius + 4.dp.toPx() + smoothLevel * 7.dp.toPx(),
                center = center,
                style = Stroke(width = 1.4.dp.toPx())
            )

            for (i in 0 until rayCount) {
                val angleRad = (i.toDouble() / rayCount.toDouble()) * (2.0 * PI)
                val bandEnergy = bands[i % 4]
                val harmonic = (0.55f + 0.45f * sin(angleRad * 3.0).toFloat())
                val rayLen = (2.dp.toPx() + maxRayExtra * bandEnergy * harmonic)
                    .coerceIn(1.5.dp.toPx(), maxRayExtra)
                val cosA = cos(angleRad).toFloat()
                val sinA = sin(angleRad).toFloat()
                val startR = discRadius + 3.dp.toPx()
                val endR = startR + rayLen

                drawLine(
                    color = StudioGold.copy(alpha = (0.28f + bandEnergy * 0.62f).coerceIn(0.2f, 0.92f)),
                    start = Offset(cx + cosA * startR, cy + sinA * startR),
                    end = Offset(cx + cosA * endR, cy + sinA * endR),
                    strokeWidth = 2.2.dp.toPx(),
                    cap = StrokeCap.Round
                )
            }
        } else {
            // Dual-layer organic golden rounded-rectangle voice aura around Cover Art Card
            val cardPx = 236.dp.toPx()
            val expand1 = 5.dp.toPx() + smoothLevel * 9.dp.toPx()
            val expand2 = 10.dp.toPx() + ((b1 + b2) * 0.5f) * 14.dp.toPx()

            val size1 = cardPx + expand1 * 2f
            val offset1 = Offset((size.width - size1) / 2f, (size.height - size1) / 2f)
            val corner1 = 24.dp.toPx() + expand1 * 0.65f
            drawRoundRect(
                color = StudioGold.copy(alpha = (0.22f + smoothLevel * 0.46f).coerceIn(0f, 0.72f)),
                topLeft = offset1,
                size = Size(size1, size1),
                cornerRadius = CornerRadius(corner1, corner1),
                style = Stroke(width = (1.6f + smoothLevel * 1.4f).dp.toPx())
            )

            val size2 = cardPx + expand2 * 2f
            val offset2 = Offset((size.width - size2) / 2f, (size.height - size2) / 2f)
            val corner2 = 24.dp.toPx() + expand2 * 0.65f
            drawRoundRect(
                color = StudioGold.copy(alpha = (0.10f + smoothLevel * 0.24f).coerceIn(0f, 0.38f)),
                topLeft = offset2,
                size = Size(size2, size2),
                cornerRadius = CornerRadius(corner2, corner2),
                style = Stroke(width = 1.1.dp.toPx())
            )
        }
    }
}

/**
 * #2 Subtle Voice-Reactive Golden Audio Halo around the central Play/Pause button.
 */
@Composable
private fun StudioVoiceReactivePlayHalo(
    isPlaying: Boolean,
    isWaveEnabled: Boolean,
    modifier: Modifier = Modifier
) {
    val snapshot by GlobalAudioPlayerManager.voiceWaveState.collectAsStateWithLifecycle()
    val active = isPlaying && isWaveEnabled
    val smoothLevel by animateFloatAsState(
        targetValue = if (active) snapshot.level else 0f,
        animationSpec = tween(durationMillis = 70),
        label = "play_halo_level"
    )
    val smoothHi by animateFloatAsState(
        targetValue = if (active) snapshot.band2 else 0f,
        animationSpec = tween(durationMillis = 70),
        label = "play_halo_hi"
    )

    Canvas(modifier = modifier) {
        val center = Offset(size.width / 2f, size.height / 2f)
        val baseRadius = 37.dp.toPx()
        val maxRadius = (size.minDimension / 2f).coerceAtLeast(baseRadius + 1f)

        // Core soft radial glow
        val coreAlpha = if (active) (0.20f + smoothLevel * 0.30f).coerceIn(0.14f, 0.52f)
        else if (isPlaying) 0.24f else 0.14f
        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(StudioGold.copy(alpha = coreAlpha), Color.Transparent),
                center = center,
                radius = maxRadius
            ),
            radius = maxRadius,
            center = center
        )

        if (!isWaveEnabled || smoothLevel < 0.01f) return@Canvas

        // Inner voice ripple ring
        val r1 = (baseRadius + 3.dp.toPx() + smoothLevel * 8.dp.toPx()).coerceAtMost(maxRadius - 2.dp.toPx())
        drawCircle(
            color = StudioGold.copy(alpha = (0.25f + smoothLevel * 0.55f).coerceIn(0f, 0.82f)),
            radius = r1,
            center = center,
            style = Stroke(width = (1.5f + smoothLevel * 1.2f).dp.toPx())
        )

        // Outer delicate voice ripple ring
        val r2 = (baseRadius + 7.dp.toPx() + smoothHi * 11.dp.toPx()).coerceAtMost(maxRadius - 1.dp.toPx())
        drawCircle(
            color = StudioGold.copy(alpha = (0.12f + smoothHi * 0.28f).coerceIn(0f, 0.42f)),
            radius = r2,
            center = center,
            style = Stroke(width = 1.dp.toPx())
        )
    }
}

/**
 * #3 Reusable 4-Bar Live Voice-Reactive Mini Equalizer used inside both the
 * Audio Player's PLAYING pill badge and the persistent MiniAudioPlayer.
 */
@Composable
fun VoiceReactiveMiniEqualizer(
    isPlaying: Boolean,
    isWaveEnabled: Boolean,
    barColor: Color,
    height: Dp = 15.dp,
    barWidth: Dp = 2.6.dp,
    modifier: Modifier = Modifier
) {
    val snapshot by GlobalAudioPlayerManager.voiceWaveState.collectAsStateWithLifecycle()
    val active = isPlaying && isWaveEnabled

    val f0 by animateFloatAsState(
        targetValue = if (active) (0.22f + snapshot.band0 * 0.78f).coerceIn(0.18f, 1f) else 0.22f,
        animationSpec = tween(durationMillis = 70),
        label = "mini_eq_0"
    )
    val f1 by animateFloatAsState(
        targetValue = if (active) (0.24f + snapshot.band1 * 0.76f).coerceIn(0.20f, 1f) else 0.22f,
        animationSpec = tween(durationMillis = 70),
        label = "mini_eq_1"
    )
    val f2 by animateFloatAsState(
        targetValue = if (active) (0.22f + snapshot.band2 * 0.78f).coerceIn(0.18f, 1f) else 0.22f,
        animationSpec = tween(durationMillis = 70),
        label = "mini_eq_2"
    )
    val f3 by animateFloatAsState(
        targetValue = if (active) (0.20f + snapshot.band3 * 0.80f).coerceIn(0.18f, 1f) else 0.22f,
        animationSpec = tween(durationMillis = 70),
        label = "mini_eq_3"
    )

    Row(
        modifier = modifier.height(height),
        horizontalArrangement = Arrangement.spacedBy(2.2.dp),
        verticalAlignment = Alignment.Bottom
    ) {
        listOf(f0, f1, f2, f3).forEach { fraction ->
            Box(
                modifier = Modifier
                    .width(barWidth)
                    .height(height * fraction)
                    .clip(RoundedCornerShape(2.dp))
                    .background(barColor)
            )
        }
    }
}

@Composable
private fun StudioDockAction(
    icon: ImageVector,
    label: String,
    isActive: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(16.dp),
        color = if (isActive) StudioGold.copy(alpha = 0.18f) else Color.Transparent,
        modifier = modifier
    ) {
        Column(
            modifier = Modifier.padding(horizontal = 6.dp, vertical = 8.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(3.dp)
        ) {
            Icon(
                imageVector = icon,
                contentDescription = label,
                tint = if (isActive) StudioGold else Color.White.copy(alpha = 0.88f),
                modifier = Modifier.size(19.dp)
            )
            Text(
                text = label,
                style = MaterialTheme.typography.labelSmall,
                fontWeight = if (isActive) FontWeight.Bold else FontWeight.Medium,
                color = if (isActive) StudioGold else Color.White.copy(alpha = 0.82f),
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
    }
}

/**
 * Turns messy archive filenames like "ArtOfWar_32kb_librivox.m4b" into clean titles like "Art Of War".
 */
internal fun formatStudioTrackTitle(raw: String): String {
    val decoded = try {
        Uri.decode(raw)
    } catch (_: Exception) {
        raw
    }
    val withoutExt = decoded.replace(
        Regex("\\.(mp3|m4b|m4a|ogg|flac|wav|opus|mp4|mkv|webm|avi)$", RegexOption.IGNORE_CASE),
        ""
    )
    val cleaned = withoutExt
        .replace("+", " ")
        .replace("_", " ")
        .replace(Regex("\\b(librivox|64kb|128kb|32kb|vbr|mp3|ogg|m4b)\\b", RegexOption.IGNORE_CASE), "")
        .replace(Regex("([a-z])([A-Z])"), "$1 $2")
        .replace(Regex("\\s{2,}"), " ")
        .trim()
        .trim('-', '•', '.')
    return cleaned.ifBlank { decoded.replace("_", " ").trim() }
}

internal fun extractAudioQualityBadge(rawTitle: String, url: String): String {
    val combined = "$rawTitle $url".lowercase()
    val ext = when {
        combined.contains(".m4b") -> "M4B"
        combined.contains(".flac") -> "FLAC"
        combined.contains(".ogg") -> "OGG"
        combined.contains(".m4a") -> "M4A"
        combined.contains(".wav") -> "WAV"
        combined.contains(".mp3") -> "MP3"
        else -> "AUDIO"
    }
    val bitrate = Regex("(\\d{2,3})\\s*k(?:b|bps)?").find(combined)?.groupValues?.getOrNull(1)
    return if (bitrate != null) "$ext • ${bitrate}K" else "$ext • HI-FI"
}

internal fun formatStudioTime(ms: Long): String {
    val totalSeconds = (ms / 1000L).coerceAtLeast(0L)
    val hours = totalSeconds / 3600L
    val minutes = (totalSeconds % 3600L) / 60L
    val seconds = totalSeconds % 60L
    return if (hours > 0L) {
        String.format("%d:%02d:%02d", hours, minutes, seconds)
    } else {
        String.format("%02d:%02d", minutes, seconds)
    }
}
