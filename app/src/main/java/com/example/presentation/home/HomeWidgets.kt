package com.example.presentation.home

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AutoStories
import androidx.compose.material.icons.filled.Bookmark
import androidx.compose.material.icons.filled.Code
import androidx.compose.material.icons.filled.DownloadDone
import androidx.compose.material.icons.filled.Explore
import androidx.compose.material.icons.filled.FolderOpen
import androidx.compose.material.icons.filled.Headphones
import androidx.compose.material.icons.filled.History
import androidx.compose.material.icons.filled.HistoryEdu
import androidx.compose.material.icons.filled.MenuBook
import androidx.compose.material.icons.filled.Palette
import androidx.compose.material.icons.filled.Pause
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Public
import androidx.compose.material.icons.filled.Science
import androidx.compose.material.icons.filled.Shuffle
import androidx.compose.material.icons.filled.Translate
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import com.example.R
import com.example.core.config.appString
import com.example.core.player.AudioPlaybackState
import com.example.data.local.entity.PdfReadingProgressEntity
import com.example.domain.model.MediaTypeFilter
import com.example.presentation.components.studioGlassBevel
import com.example.presentation.components.studioLuminousBorder
import com.example.presentation.components.studioPressScale
import com.example.ui.theme.LocalStudioBrand
import com.example.ui.theme.StudioTextStyles

data class TopicShortcut(
    val label: String,
    val query: String,
    val filterType: String,
    val icon: ImageVector
)

val popularTopicShortcuts = listOf(
    TopicShortcut("Bangla", "language:(ben OR bengali)", MediaTypeFilter.BOOKS.name, Icons.Default.Translate),
    TopicShortcut("Audiobooks", "collection:(librivoxaudio)", MediaTypeFilter.AUDIO.name, Icons.Default.Headphones),
    TopicShortcut("History", "subject:(history)", MediaTypeFilter.ALL.name, Icons.Default.Public),
    TopicShortcut("Science", "subject:(science)", MediaTypeFilter.ALL.name, Icons.Default.Science),
    TopicShortcut("Comics", "collection:(comics)", MediaTypeFilter.BOOKS.name, Icons.Default.Palette),
    TopicShortcut("Poetry", "subject:(poetry)", MediaTypeFilter.BOOKS.name, Icons.Default.HistoryEdu),
    TopicShortcut("Classic Novels", "subject:(fiction) AND collection:(gutenberg)", MediaTypeFilter.BOOKS.name, Icons.Default.AutoStories),
    TopicShortcut("Programming", "subject:(computer OR programming)", MediaTypeFilter.BOOKS.name, Icons.Default.Code)
)

@Composable
fun RecentSearchesStrip(
    recentSearches: List<String>,
    onQueryClick: (String) -> Unit,
    modifier: Modifier = Modifier
) {
    if (recentSearches.isEmpty()) return

    Row(
        modifier = modifier
            .fillMaxWidth()
            .horizontalScroll(rememberScrollState())
            .padding(horizontal = 16.dp),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        recentSearches.take(5).forEach { term ->
            Surface(
                onClick = { onQueryClick(term) },
                shape = RoundedCornerShape(16.dp),
                color = MaterialTheme.colorScheme.surfaceContainerHigh,
                border = BorderStroke(
                    width = 1.dp,
                    color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.45f)
                ),
                modifier = Modifier.testTag("home_recent_search_$term")
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 7.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Icon(
                        imageVector = Icons.Default.History,
                        contentDescription = null,
                        tint = MaterialTheme.colorScheme.primary,
                        modifier = Modifier.size(15.dp)
                    )
                    Text(
                        text = term,
                        style = MaterialTheme.typography.labelMedium,
                        color = MaterialTheme.colorScheme.onSurface,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }
        }
    }
}

@Composable
fun ContinueReadingCard(
    progress: PdfReadingProgressEntity,
    onResume: () -> Unit,
    modifier: Modifier = Modifier
) {
    val currentPage = (progress.lastPageIndex + 1).coerceIn(1, progress.totalPages.coerceAtLeast(1))
    val totalPages = progress.totalPages.coerceAtLeast(1)
    val fraction = (currentPage.toFloat() / totalPages.toFloat()).coerceIn(0f, 1f)
    val percent = (fraction * 100).toInt()

    val brand = LocalStudioBrand.current

    Surface(
        onClick = onResume,
        shape = RoundedCornerShape(20.dp),
        color = brand.elevatedCardSurface,
        tonalElevation = if (brand.isDark) 4.dp else 2.dp,
        shadowElevation = if (brand.isDark) 0.dp else 3.dp,
        modifier = modifier
            .fillMaxWidth()
            .studioPressScale(0.975f)
            .clip(RoundedCornerShape(20.dp))
            .studioLuminousBorder(cornerRadius = 20.dp, borderWidth = 1.2.dp, durationMillis = 5600)
            .testTag("continue_reading_card")
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Box(
                    modifier = Modifier
                        .size(44.dp)
                        .clip(RoundedCornerShape(12.dp))
                        .background(MaterialTheme.colorScheme.primaryContainer),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = Icons.Default.MenuBook,
                        contentDescription = "Continue Reading",
                        tint = MaterialTheme.colorScheme.onPrimaryContainer,
                        modifier = Modifier.size(22.dp)
                    )
                }

                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = appString(R.string.home_continue_reading),
                        style = MaterialTheme.typography.labelSmall,
                        fontWeight = FontWeight.Bold,
                        color = MaterialTheme.colorScheme.primary
                    )
                    Text(
                        text = progress.title.ifBlank { "PDF Document" },
                        style = MaterialTheme.typography.titleSmall,
                        fontWeight = FontWeight.Bold,
                        color = MaterialTheme.colorScheme.onSurface,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    Text(
                        text = "Page $currentPage of $totalPages • $percent%",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }

                Button(
                    onClick = onResume,
                    shape = RoundedCornerShape(12.dp),
                    contentPadding = PaddingValues(horizontal = 14.dp, vertical = 8.dp),
                    modifier = Modifier.testTag("continue_reading_resume_button")
                ) {
                    Icon(
                        imageVector = Icons.Default.PlayArrow,
                        contentDescription = null,
                        modifier = Modifier.size(16.dp)
                    )
                    Spacer(modifier = Modifier.width(4.dp))
                    Text(
                        text = appString(R.string.home_resume),
                        style = MaterialTheme.typography.labelLarge,
                        fontWeight = FontWeight.SemiBold
                    )
                }
            }

            LinearProgressIndicator(
                progress = { fraction },
                modifier = Modifier
                    .fillMaxWidth()
                    .height(5.dp)
                    .clip(RoundedCornerShape(4.dp)),
                color = MaterialTheme.colorScheme.primary,
                trackColor = MaterialTheme.colorScheme.surfaceVariant,
                strokeCap = StrokeCap.Round
            )
        }
    }
}

@Composable
fun ContinueListeningCard(
    audioState: AudioPlaybackState,
    onTogglePlayPause: () -> Unit,
    onOpenPlayer: () -> Unit,
    modifier: Modifier = Modifier
) {
    val progressFraction = if (audioState.totalDuration > 0L) {
        (audioState.currentPosition.toFloat() / audioState.totalDuration.toFloat()).coerceIn(0f, 1f)
    } else {
        0f
    }

    val brand = LocalStudioBrand.current
    Surface(
        onClick = onOpenPlayer,
        shape = RoundedCornerShape(20.dp),
        color = brand.elevatedCardSurface,
        tonalElevation = if (brand.isDark) 4.dp else 2.dp,
        shadowElevation = if (brand.isDark) 0.dp else 3.dp,
        modifier = modifier
            .fillMaxWidth()
            .studioPressScale(0.975f)
            .clip(RoundedCornerShape(20.dp))
            .studioLuminousBorder(
                cornerRadius = 20.dp,
                borderWidth = 1.2.dp,
                accentColor = if (audioState.isPlaying) brand.brandEmerald else null,
                durationMillis = 4800
            )
            .testTag("continue_listening_card")
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Box(
                    modifier = Modifier
                        .size(46.dp)
                        .clip(RoundedCornerShape(12.dp))
                        .background(MaterialTheme.colorScheme.secondaryContainer),
                    contentAlignment = Alignment.Center
                ) {
                    if (audioState.thumbnailUrl.isNotBlank()) {
                        AsyncImage(
                            model = audioState.thumbnailUrl,
                            contentDescription = audioState.title,
                            contentScale = ContentScale.Crop,
                            modifier = Modifier.size(46.dp)
                        )
                    } else {
                        Icon(
                            imageVector = Icons.Default.Headphones,
                            contentDescription = "Continue Listening",
                            tint = MaterialTheme.colorScheme.onSecondaryContainer,
                            modifier = Modifier.size(22.dp)
                        )
                    }
                }

                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = if (audioState.isPlaying) {
                            appString(R.string.home_now_playing_audio)
                        } else {
                            appString(R.string.home_continue_listening)
                        },
                        style = MaterialTheme.typography.labelSmall,
                        fontWeight = FontWeight.Bold,
                        color = MaterialTheme.colorScheme.primary
                    )
                    Text(
                        text = audioState.title.ifBlank { "Audiobook Stream" },
                        style = MaterialTheme.typography.titleSmall,
                        fontWeight = FontWeight.Bold,
                        color = MaterialTheme.colorScheme.onSurface,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    val subtitle = buildString {
                        if (audioState.playlist.size > 1) {
                            append("Track ${audioState.currentTrackIndex + 1}/${audioState.playlist.size} • ")
                        }
                        append(formatAudioShortTime(audioState.currentPosition))
                        if (audioState.totalDuration > 0L) {
                            append(" / ${formatAudioShortTime(audioState.totalDuration)}")
                        }
                    }
                    Text(
                        text = subtitle,
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }

                Surface(
                    onClick = onTogglePlayPause,
                    shape = CircleShape,
                    color = MaterialTheme.colorScheme.primary,
                    modifier = Modifier
                        .size(44.dp)
                        .testTag("continue_listening_play_pause_button")
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Icon(
                            imageVector = if (audioState.isPlaying) Icons.Default.Pause else Icons.Default.PlayArrow,
                            contentDescription = if (audioState.isPlaying) "Pause" else "Play",
                            tint = MaterialTheme.colorScheme.onPrimary,
                            modifier = Modifier.size(22.dp)
                        )
                    }
                }
            }

            if (audioState.totalDuration > 0L) {
                LinearProgressIndicator(
                    progress = { progressFraction },
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(5.dp)
                        .clip(RoundedCornerShape(4.dp)),
                    color = MaterialTheme.colorScheme.primary,
                    trackColor = MaterialTheme.colorScheme.surfaceVariant,
                    strokeCap = StrokeCap.Round
                )
            }
        }
    }
}

private fun formatAudioShortTime(ms: Long): String {
    if (ms <= 0L) return "0:00"
    val totalSec = ms / 1000L
    val hours = totalSec / 3600L
    val mins = (totalSec % 3600L) / 60L
    val secs = totalSec % 60L
    return if (hours > 0L) {
        String.format("%d:%02d:%02d", hours, mins, secs)
    } else {
        String.format("%d:%02d", mins, secs)
    }
}

@Composable
fun QuickShortcutsRow(
    bookmarksCount: Int,
    downloadsCount: Int,
    onOpenLocalPdf: () -> Unit,
    onOpenDownloads: () -> Unit,
    onOpenSaved: () -> Unit,
    onOpenBanglaBooks: () -> Unit,
    modifier: Modifier = Modifier
) {
    Row(
        modifier = modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp),
        horizontalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        QuickShortcutTile(
            label = "Phone PDF",
            icon = Icons.Default.FolderOpen,
            badgeText = null,
            testTag = "shortcut_open_local_pdf",
            onClick = onOpenLocalPdf,
            modifier = Modifier.weight(1f)
        )
        QuickShortcutTile(
            label = "Downloads",
            icon = Icons.Default.DownloadDone,
            badgeText = if (downloadsCount > 0) downloadsCount.toString() else null,
            testTag = "shortcut_downloads",
            onClick = onOpenDownloads,
            modifier = Modifier.weight(1f)
        )
        QuickShortcutTile(
            label = "Saved",
            icon = Icons.Default.Bookmark,
            badgeText = if (bookmarksCount > 0) bookmarksCount.toString() else null,
            testTag = "shortcut_saved",
            onClick = onOpenSaved,
            modifier = Modifier.weight(1f)
        )
        QuickShortcutTile(
            label = "Bangla",
            icon = Icons.Default.Translate,
            badgeText = null,
            testTag = "shortcut_bangla_books",
            onClick = onOpenBanglaBooks,
            modifier = Modifier.weight(1f)
        )
    }
}

@Composable
private fun QuickShortcutTile(
    label: String,
    icon: ImageVector,
    badgeText: String?,
    testTag: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val brand = LocalStudioBrand.current
    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(18.dp),
        color = brand.cardSurfaceBottom,
        shadowElevation = if (brand.isDark) 0.dp else 3.dp,
        modifier = modifier
            .studioPressScale(0.94f)
            .testTag(testTag)
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .background(brand.cardSurfaceBrush)
                .studioGlassBevel(cornerRadius = 18.dp)
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 6.dp, vertical = 13.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(7.dp)
            ) {
                Surface(
                    shape = RoundedCornerShape(12.dp),
                    color = brand.brandPrimary.copy(alpha = if (brand.isDark) 0.16f else 0.12f),
                    border = BorderStroke(0.85.dp, brand.brandPrimary.copy(alpha = 0.30f)),
                    modifier = Modifier.size(38.dp)
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Icon(
                            imageVector = icon,
                            contentDescription = label,
                            tint = brand.brandPrimary,
                            modifier = Modifier.size(19.dp)
                        )
                    }
                }
                Text(
                    text = label,
                    style = MaterialTheme.typography.labelLarge,
                    fontSize = 11.5.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = MaterialTheme.colorScheme.onSurface,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    textAlign = TextAlign.Center
                )
            }

            if (badgeText != null) {
                Surface(
                    shape = CircleShape,
                    color = MaterialTheme.colorScheme.primary,
                    modifier = Modifier
                        .align(Alignment.TopEnd)
                        .padding(6.dp)
                ) {
                    Text(
                        text = badgeText,
                        style = StudioTextStyles.monoPill,
                        fontSize = 9.sp,
                        color = MaterialTheme.colorScheme.onPrimary,
                        modifier = Modifier.padding(horizontal = 5.dp, vertical = 1.5.dp)
                    )
                }
            }
        }
    }
}

@Composable
fun PopularTopicsRow(
    onTopicClick: (TopicShortcut) -> Unit,
    modifier: Modifier = Modifier
) {
    val brand = LocalStudioBrand.current
    Row(
        modifier = modifier
            .fillMaxWidth()
            .horizontalScroll(rememberScrollState())
            .padding(horizontal = 16.dp),
        horizontalArrangement = Arrangement.spacedBy(9.dp)
    ) {
        popularTopicShortcuts.forEach { topic ->
            Surface(
                onClick = { onTopicClick(topic) },
                shape = RoundedCornerShape(14.dp),
                color = brand.cardSurfaceBottom,
                shadowElevation = if (brand.isDark) 0.dp else 2.dp,
                modifier = Modifier
                    .studioPressScale(0.94f)
                    .testTag("topic_chip_${topic.label}")
            ) {
                Row(
                    modifier = Modifier
                        .background(brand.cardSurfaceBrush)
                        .studioGlassBevel(cornerRadius = 14.dp)
                        .padding(horizontal = 13.dp, vertical = 10.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(7.dp)
                ) {
                    Icon(
                        imageVector = topic.icon,
                        contentDescription = null,
                        tint = brand.brandPrimary,
                        modifier = Modifier.size(16.dp)
                    )
                    Text(
                        text = topic.label,
                        style = MaterialTheme.typography.labelLarge,
                        fontSize = 12.5.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                }
            }
        }
    }
}

@Composable
fun CompactHeroBanner(
    onExplore: () -> Unit,
    onSurpriseMe: () -> Unit,
    modifier: Modifier = Modifier
) {
    Card(
        modifier = modifier
            .fillMaxWidth()
            .studioPressScale(0.985f)
            .clip(RoundedCornerShape(22.dp))
            .studioLuminousBorder(cornerRadius = 22.dp, borderWidth = 1.3.dp, durationMillis = 5400)
            .testTag("interactive_hero_banner"),
        shape = RoundedCornerShape(22.dp),
        elevation = CardDefaults.cardElevation(defaultElevation = 3.dp)
    ) {
        Box(modifier = Modifier.fillMaxWidth()) {
            Image(
                painter = painterResource(id = R.drawable.hero_library_1790150775683),
                contentDescription = "Library Art",
                contentScale = ContentScale.Crop,
                modifier = Modifier.matchParentSize()
            )
            val brand = LocalStudioBrand.current
            Box(
                modifier = Modifier
                    .matchParentSize()
                    .background(
                        brush = Brush.horizontalGradient(
                            colors = if (brand.isDark) {
                                listOf(
                                    MaterialTheme.colorScheme.surface.copy(alpha = 0.95f),
                                    MaterialTheme.colorScheme.surface.copy(alpha = 0.84f),
                                    MaterialTheme.colorScheme.surface.copy(alpha = 0.48f)
                                )
                            } else {
                                listOf(
                                    MaterialTheme.colorScheme.surface.copy(alpha = 0.96f),
                                    MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.82f),
                                    brand.brandHighlight.copy(alpha = 0.32f)
                                )
                            }
                        )
                    )
            )
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 14.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                Text(
                    text = "Millions of Free Books, Audio & Film",
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.ExtraBold,
                    color = MaterialTheme.colorScheme.onSurface
                )
                Text(
                    text = "Open digital library with zero paywalls.",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                Spacer(modifier = Modifier.height(2.dp))
                Row(
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Button(
                        onClick = onExplore,
                        shape = RoundedCornerShape(12.dp),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = MaterialTheme.colorScheme.primary
                        ),
                        contentPadding = PaddingValues(horizontal = 14.dp, vertical = 6.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Default.Explore,
                            contentDescription = null,
                            modifier = Modifier.size(15.dp)
                        )
                        Spacer(modifier = Modifier.width(6.dp))
                        Text(
                            text = "Explore All",
                            style = MaterialTheme.typography.labelLarge,
                            fontWeight = FontWeight.SemiBold
                        )
                    }

                    OutlinedButton(
                        onClick = onSurpriseMe,
                        shape = RoundedCornerShape(12.dp),
                        contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Default.Shuffle,
                            contentDescription = null,
                            modifier = Modifier.size(15.dp),
                            tint = MaterialTheme.colorScheme.primary
                        )
                        Spacer(modifier = Modifier.width(6.dp))
                        Text(
                            text = "Surprise Me",
                            style = MaterialTheme.typography.labelLarge,
                            fontWeight = FontWeight.Medium
                        )
                    }
                }
            }
        }
    }
}
