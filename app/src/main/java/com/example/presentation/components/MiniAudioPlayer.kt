package com.example.presentation.components

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.MusicNote
import androidx.compose.material.icons.filled.Pause
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilledIconButton
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.IconButtonDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import coil.compose.AsyncImage
import com.example.core.player.AudioPlaybackState
import com.example.presentation.player.VoiceReactiveMiniEqualizer
import com.example.presentation.player.formatStudioTime
import com.example.presentation.player.formatStudioTrackTitle
import com.example.ui.theme.LocalStudioBrand

/**
 * Studio-grade persistent Mini Audio Player docked above the navigation bar.
 * Displays clean formatted track metadata, live animated equalizer bars,
 * golden gradient progress hairline, and crisp tactile playback controls.
 */
@Composable
fun MiniAudioPlayer(
    playbackState: AudioPlaybackState,
    onExpandPlayer: () -> Unit,
    onTogglePlayPause: () -> Unit,
    onClose: () -> Unit,
    modifier: Modifier = Modifier
) {
    AnimatedVisibility(
        visible = playbackState.hasTrack && playbackState.isVisible,
        enter = slideInVertically { it } + fadeIn(),
        exit = slideOutVertically { it } + fadeOut(),
        modifier = modifier
    ) {
        val brand = LocalStudioBrand.current
        val primaryColor = MaterialTheme.colorScheme.primary
        val displayTitle = remember(playbackState.title) {
            playbackState.title.takeIf { it.isNotBlank() }
                ?.let { formatStudioTrackTitle(it) }
                ?.ifBlank { "LibraVault Audio" }
                ?: "LibraVault Audio"
        }
        val progress = if (playbackState.totalDuration > 0) {
            (playbackState.currentPosition.toFloat() / playbackState.totalDuration).coerceIn(0f, 1f)
        } else 0f

        val subtitleText = remember(
            playbackState.isPlaying,
            playbackState.currentPosition,
            playbackState.totalDuration
        ) {
            val statusPrefix = if (playbackState.isPlaying) "Playing" else "Paused"
            if (playbackState.totalDuration > 0L) {
                "$statusPrefix • ${formatStudioTime(playbackState.currentPosition)} / ${formatStudioTime(playbackState.totalDuration)}"
            } else {
                "$statusPrefix • LibraVault Audio"
            }
        }

        Surface(
            shape = RoundedCornerShape(20.dp),
            color = MaterialTheme.colorScheme.surfaceContainerHigh,
            tonalElevation = 6.dp,
            shadowElevation = 12.dp,
            border = if (!playbackState.isPlaying) {
                BorderStroke(1.dp, primaryColor.copy(alpha = 0.20f))
            } else null,
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 12.dp, vertical = 6.dp)
                .clip(RoundedCornerShape(20.dp))
                .then(
                    if (playbackState.isPlaying) {
                        Modifier.studioLuminousBorder(cornerRadius = 20.dp, borderWidth = 1.25.dp, durationMillis = 4200)
                    } else {
                        Modifier
                    }
                )
                .testTag("mini_audio_player")
                .clickable(onClick = onExpandPlayer)
        ) {
            Column(modifier = Modifier.fillMaxWidth()) {
                // Sleek Sovereign Gold gradient progress hairline flush along the top
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(3.dp)
                        .background(MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.7f))
                ) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth(progress)
                            .fillMaxHeight()
                            .background(brand.goldGradient)
                    )
                }

                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(start = 12.dp, end = 8.dp, top = 9.dp, bottom = 9.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    // Artwork Thumbnail with live animated 3-bar equalizer overlay
                    Box(
                        modifier = Modifier
                            .size(48.dp)
                            .clip(RoundedCornerShape(12.dp))
                            .background(MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.55f))
                            .border(
                                width = 1.dp,
                                color = primaryColor.copy(alpha = 0.3f),
                                shape = RoundedCornerShape(12.dp)
                            ),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = Icons.Default.MusicNote,
                            contentDescription = null,
                            tint = primaryColor.copy(alpha = 0.65f),
                            modifier = Modifier.size(22.dp)
                        )
                        AsyncImage(
                            model = playbackState.thumbnailUrl,
                            contentDescription = displayTitle,
                            contentScale = ContentScale.Crop,
                            modifier = Modifier.fillMaxSize()
                        )
                        if (playbackState.isPlaying && playbackState.isAudioWaveEnabled) {
                            Box(
                                modifier = Modifier
                                    .fillMaxSize()
                                    .background(Color.Black.copy(alpha = 0.44f)),
                                contentAlignment = Alignment.Center
                            ) {
                                VoiceReactiveMiniEqualizer(
                                    isPlaying = true,
                                    isWaveEnabled = true,
                                    barColor = brand.brandHighlight,
                                    height = 17.dp,
                                    barWidth = 2.8.dp
                                )
                            }
                        }
                    }

                    Spacer(modifier = Modifier.width(12.dp))

                    // Clean formatted track title & live elapsed metadata
                    Column(
                        modifier = Modifier.weight(1f),
                        verticalArrangement = Arrangement.spacedBy(2.dp)
                    ) {
                        Text(
                            text = displayTitle,
                            style = MaterialTheme.typography.titleSmall,
                            fontWeight = FontWeight.Bold,
                            color = MaterialTheme.colorScheme.onSurface,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        Text(
                            text = subtitleText,
                            style = MaterialTheme.typography.labelSmall,
                            color = if (playbackState.isPlaying) primaryColor else MaterialTheme.colorScheme.onSurfaceVariant,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }

                    Spacer(modifier = Modifier.width(8.dp))

                    // Tactile Play / Pause Circle Button
                    FilledIconButton(
                        onClick = onTogglePlayPause,
                        shape = CircleShape,
                        modifier = Modifier
                            .size(40.dp)
                            .studioPressScale(0.90f)
                            .testTag("mini_player_play_pause_button"),
                        colors = IconButtonDefaults.filledIconButtonColors(
                            containerColor = primaryColor,
                            contentColor = MaterialTheme.colorScheme.onPrimary
                        )
                    ) {
                        if (playbackState.isLoading) {
                            CircularProgressIndicator(
                                color = MaterialTheme.colorScheme.onPrimary,
                                modifier = Modifier.size(18.dp),
                                strokeWidth = 2.dp
                            )
                        } else {
                            Icon(
                                imageVector = if (playbackState.isPlaying) Icons.Default.Pause else Icons.Default.PlayArrow,
                                contentDescription = if (playbackState.isPlaying) "Pause" else "Play",
                                modifier = Modifier.size(22.dp)
                            )
                        }
                    }

                    // Dismiss Button
                    IconButton(
                        onClick = onClose,
                        modifier = Modifier
                            .size(36.dp)
                            .testTag("mini_player_close_button")
                    ) {
                        Icon(
                            imageVector = Icons.Default.Close,
                            contentDescription = "Close Player",
                            tint = MaterialTheme.colorScheme.onSurfaceVariant,
                            modifier = Modifier.size(18.dp)
                        )
                    }
                }
            }
        }
    }
}
