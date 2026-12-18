package com.example.presentation.details

import android.widget.Toast
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Bookmark
import androidx.compose.material.icons.filled.BookmarkBorder
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Download
import androidx.compose.material.icons.filled.FolderOpen
import androidx.compose.material.icons.filled.GraphicEq
import androidx.compose.material.icons.filled.Headphones
import androidx.compose.material.icons.filled.OpenInFull
import androidx.compose.material.icons.filled.Pause
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Schedule
import androidx.compose.material.icons.filled.Share
import androidx.compose.material.icons.filled.SkipNext
import androidx.compose.material.icons.filled.SkipPrevious
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import coil.compose.AsyncImage
import com.example.core.ads.InlineBannerAd
import com.example.core.player.AudioPlaybackState
import com.example.core.player.GlobalAudioPlayerManager
import com.example.domain.model.ArchiveFile
import com.example.domain.model.ArchiveItem
import com.example.domain.model.GroupedArchiveFile
import com.example.presentation.components.StudioItemCoverImage
import com.example.presentation.components.studioCardCornerGlow
import com.example.presentation.components.studioGlassBevel
import com.example.presentation.components.studioLuminousBorder
import com.example.presentation.components.studioPressScale
import com.example.presentation.player.cleanWatchCreatorName
import com.example.presentation.player.cleanWatchVideoTitle
import com.example.presentation.player.creatorAvatarColors
import com.example.presentation.player.extractCreatorInitials
import com.example.ui.theme.LocalStudioBrand
import com.example.ui.theme.MediaAudioAccent
import com.example.ui.theme.StudioTextStyles

private const val INITIAL_VISIBLE_AUDIO_TRACKS = 12

/**
 * Spotify / Audible-inspired Studio Detail View for Audio & Audiobook Internet Archive items.
 * Features:
 * - Atmospheric square album/audiobook hero stage with ambient blurred glow & clean metadata
 * - Instant Play / Pause + 1-tap Full Audio Player launch + Download + Save + Share
 * - Live inline Now-Playing deck synced with GlobalAudioPlayerManager when this audiobook is active
 * - Clean chapter/track playlist with active indicator, durations, and per-track downloads
 * - 2-column Related Audiobooks & Audio discovery feed ("More to Listen")
 */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun AudioDetailStudioView(
    item: ArchiveItem,
    audioGroups: List<GroupedArchiveFile>,
    totalFileCount: Int,
    relatedItems: List<ArchiveItem>,
    isBookmarked: Boolean,
    topInset: Dp,
    listState: LazyListState,
    downloadedLocalUris: Map<String, String> = emptyMap(),
    downloadingUrls: Set<String> = emptySet(),
    onOpenPlayer: (identifier: String, title: String, mediaUrl: String, isVideo: Boolean) -> Unit,
    onDownloadFile: (ArchiveFile) -> Unit,
    onToggleBookmark: () -> Unit,
    onShare: () -> Unit,
    onOpenAllFiles: () -> Unit,
    onNavigateToItem: ((identifier: String) -> Unit)?,
    onSearchQuery: ((query: String) -> Unit)?,
    onCreatorClick: ((creatorName: String) -> Unit)? = null
) {
    val brand = LocalStudioBrand.current
    val audioState by GlobalAudioPlayerManager.state.collectAsStateWithLifecycle()

    fun isTrackDownloaded(url: String): Boolean {
        if (url in downloadedLocalUris) return true
        val normalized = try {
            android.net.Uri.decode(url.trim()).lowercase()
        } catch (_: Exception) {
            url.trim().lowercase()
        }
        return normalized in downloadedLocalUris
    }

    fun isTrackDownloading(url: String): Boolean {
        if (url in downloadingUrls) return true
        val normalized = try {
            android.net.Uri.decode(url.trim()).lowercase()
        } catch (_: Exception) {
            url.trim().lowercase()
        }
        return normalized in downloadingUrls
    }

    val playlistTracks = remember(audioGroups) {
        audioGroups.map { it.defaultFile }
    }
    val downloadedTrackCount = remember(playlistTracks, downloadedLocalUris) {
        playlistTracks.count { isTrackDownloaded(it.url) }
    }
    val primaryTrack = playlistTracks.firstOrNull()
    val isCurrentItemLoaded = audioState.hasTrack && audioState.identifier == item.identifier
    val isCurrentItemPlaying = isCurrentItemLoaded && audioState.isPlaying

    val cleanTitle = remember(item.title) { cleanWatchVideoTitle(item.title) }
    val cleanCreator = remember(item.creator) { cleanWatchCreatorName(item.creator) }
    val yearLabel = remember(item.year, item.date) {
        item.year?.takeIf { it.isNotBlank() }
            ?: item.date?.take(4)?.takeIf { it.length == 4 && it.all(Char::isDigit) }
    }
    var visibleTrackLimit by remember(item.identifier) { mutableIntStateOf(INITIAL_VISIBLE_AUDIO_TRACKS) }
    var isAboutExpanded by remember(item.identifier) { mutableStateOf(false) }

    fun startTrackPlayback(trackIndex: Int, openFullPlayer: Boolean) {
        val target = playlistTracks.getOrNull(trackIndex) ?: return
        val trackTitle = cleanAudioTrackTitle(target.title ?: target.name, trackIndex)
        GlobalAudioPlayerManager.playTrack(
            identifier = item.identifier,
            title = trackTitle,
            mediaUrl = target.url,
            forceAutoPlay = true
        )
        if (playlistTracks.isNotEmpty()) {
            GlobalAudioPlayerManager.setPlaylist(
                identifier = item.identifier,
                tracks = playlistTracks,
                activeIndex = trackIndex
            )
        }
        if (openFullPlayer) {
            onOpenPlayer(item.identifier, trackTitle, target.url, false)
        }
    }

    LazyColumn(
        state = listState,
        modifier = Modifier
            .fillMaxSize()
            .testTag("audio_studio_detail_view"),
        contentPadding = PaddingValues(top = 0.dp, bottom = 124.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        // 1. Spotify / Audible Atmospheric Square Album Hero Stage
        item(key = "audio_studio_hero_stage") {
            Box(modifier = Modifier.fillMaxWidth()) {
                // Soft ambient blurred backdrop behind status bar & cover
                AsyncImage(
                    model = item.thumbnailUrl,
                    contentDescription = null,
                    contentScale = ContentScale.Crop,
                    alpha = if (brand.isDark) 0.28f else 0.16f,
                    modifier = Modifier.matchParentSize()
                )
                Box(
                    modifier = Modifier
                        .matchParentSize()
                        .background(
                            Brush.verticalGradient(
                                colors = listOf(
                                    MediaAudioAccent.copy(alpha = if (brand.isDark) 0.24f else 0.14f),
                                    MaterialTheme.colorScheme.background.copy(alpha = 0.72f),
                                    MaterialTheme.colorScheme.background
                                )
                            )
                        )
                )

                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(
                            top = topInset + 10.dp,
                            start = 20.dp,
                            end = 20.dp,
                            bottom = 6.dp
                        ),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    // Square Collector Audiobook / Vinyl Album Cover
                    Surface(
                        shape = RoundedCornerShape(26.dp),
                        color = Color(0xFF102226),
                        shadowElevation = if (brand.isDark) 0.dp else 8.dp,
                        modifier = Modifier
                            .size(208.dp)
                            .studioPressScale(0.97f)
                            .clickable(enabled = primaryTrack != null) {
                                if (isCurrentItemLoaded) {
                                    onOpenPlayer(
                                        item.identifier,
                                        audioState.title.ifBlank { cleanTitle },
                                        audioState.mediaUrl,
                                        false
                                    )
                                } else {
                                    startTrackPlayback(0, openFullPlayer = true)
                                }
                            }
                            .testTag("audio_studio_cover_art")
                    ) {
                        Box(
                            modifier = Modifier
                                .fillMaxSize()
                                .background(
                                    Brush.linearGradient(
                                        listOf(Color(0xFF143D38), Color(0xFF0A171C))
                                    )
                                )
                                .studioLuminousBorder(
                                    cornerRadius = 26.dp,
                                    borderWidth = 1.25.dp,
                                    accentColor = MediaAudioAccent,
                                    durationMillis = 5400
                                )
                        ) {
                            // Built-in concentric vinyl/studio acoustic fallback behind remote artwork
                            Canvas(modifier = Modifier.fillMaxSize()) {
                                val c = Offset(size.width * 0.5f, size.height * 0.5f)
                                listOf(0.24f, 0.35f, 0.45f).forEach { factor ->
                                    drawCircle(
                                        color = MediaAudioAccent.copy(alpha = 0.20f),
                                        radius = size.minDimension * factor,
                                        center = c,
                                        style = Stroke(width = 1.dp.toPx())
                                    )
                                }
                            }
                            Icon(
                                imageVector = Icons.Default.Headphones,
                                contentDescription = null,
                                tint = MediaAudioAccent.copy(alpha = 0.65f),
                                modifier = Modifier
                                    .size(56.dp)
                                    .align(Alignment.Center)
                            )

                            StudioItemCoverImage(
                                item = item,
                                modifier = Modifier.fillMaxSize()
                            )

                            // Playing / Offline badge overlay on cover
                            if (isCurrentItemPlaying) {
                                Surface(
                                    shape = RoundedCornerShape(999.dp),
                                    color = Color(0xDC081715),
                                    border = BorderStroke(1.dp, MediaAudioAccent),
                                    modifier = Modifier
                                        .align(Alignment.BottomCenter)
                                        .padding(10.dp)
                                ) {
                                    Row(
                                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(5.dp)
                                    ) {
                                        Icon(
                                            imageVector = Icons.Default.GraphicEq,
                                            contentDescription = null,
                                            tint = MediaAudioAccent,
                                            modifier = Modifier.size(14.dp)
                                        )
                                        Text(
                                            text = if (audioState.isPlayingOffline) "PLAYING OFFLINE" else "NOW PLAYING",
                                            style = StudioTextStyles.monoPill,
                                            fontSize = 9.sp,
                                            color = Color.White
                                        )
                                    }
                                }
                            } else if (downloadedTrackCount > 0) {
                                Surface(
                                    shape = RoundedCornerShape(999.dp),
                                    color = Color(0xDC082016),
                                    border = BorderStroke(1.dp, Color(0xFF22C55E).copy(alpha = 0.78f)),
                                    modifier = Modifier
                                        .align(Alignment.BottomCenter)
                                        .padding(10.dp)
                                ) {
                                    Row(
                                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(5.dp)
                                    ) {
                                        Icon(
                                            imageVector = Icons.Default.CheckCircle,
                                            contentDescription = "Offline ready",
                                            tint = Color(0xFF4ADE80),
                                            modifier = Modifier.size(13.dp)
                                        )
                                        Text(
                                            text = if (playlistTracks.size > 1 && downloadedTrackCount < playlistTracks.size) {
                                                "$downloadedTrackCount OFFLINE"
                                            } else {
                                                "OFFLINE READY"
                                            },
                                            style = StudioTextStyles.monoPill,
                                            fontSize = 9.sp,
                                            color = Color.White
                                        )
                                    }
                                }
                            }
                        }
                    }

                    // Eyebrow Studio Tag
                    Surface(
                        shape = RoundedCornerShape(999.dp),
                        color = MediaAudioAccent.copy(alpha = if (brand.isDark) 0.18f else 0.12f),
                        border = BorderStroke(0.85.dp, MediaAudioAccent.copy(alpha = 0.45f))
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 11.dp, vertical = 4.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(5.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Default.Headphones,
                                contentDescription = null,
                                tint = MediaAudioAccent,
                                modifier = Modifier.size(13.dp)
                            )
                            Text(
                                text = if (playlistTracks.size > 1) {
                                    "AUDIOBOOK STUDIO • ${playlistTracks.size} CHAPTERS"
                                } else {
                                    "AUDIO STUDIO EDITION"
                                },
                                style = StudioTextStyles.eyebrow,
                                fontSize = 9.5.sp,
                                color = MediaAudioAccent
                            )
                        }
                    }

                    // Editorial Title
                    Text(
                        text = cleanTitle,
                        style = StudioTextStyles.editorialHero,
                        fontSize = 22.sp,
                        lineHeight = 28.sp,
                        color = MaterialTheme.colorScheme.onSurface,
                        textAlign = TextAlign.Center,
                        maxLines = 3,
                        overflow = TextOverflow.Ellipsis
                    )

                    // Narrator / Creator Pill
                    val (avatarStart, avatarEnd) = remember(cleanCreator) { creatorAvatarColors(cleanCreator) }
                    Surface(
                        onClick = {
                            item.creator?.takeIf { it.isNotBlank() }?.let { c ->
                                if (onCreatorClick != null) {
                                    onCreatorClick(c)
                                } else {
                                    onSearchQuery?.invoke("creator:(\"${c.replace("\"", "")}\")")
                                }
                            }
                        },
                        enabled = (onCreatorClick != null || onSearchQuery != null) && !item.creator.isNullOrBlank(),
                        shape = RoundedCornerShape(999.dp),
                        color = brand.cardSurfaceBottom,
                        shadowElevation = if (brand.isDark) 0.dp else 2.dp
                    ) {
                        Row(
                            modifier = Modifier
                                .background(brand.cardSurfaceBrush)
                                .studioGlassBevel(cornerRadius = 999.dp)
                                .padding(start = 5.dp, end = 12.dp, top = 4.dp, bottom = 4.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(24.dp)
                                    .clip(CircleShape)
                                    .background(Brush.linearGradient(listOf(avatarStart, avatarEnd))),
                                contentAlignment = Alignment.Center
                            ) {
                                Text(
                                    text = extractCreatorInitials(cleanCreator),
                                    style = StudioTextStyles.monoPill,
                                    fontSize = 9.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = Color.White
                                )
                            }
                            Text(
                                text = cleanCreator,
                                style = MaterialTheme.typography.labelLarge,
                                fontSize = 12.5.sp,
                                color = MaterialTheme.colorScheme.onSurface,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                    }

                    // Crisp Mono Meta Badges (Duration, Year, Plays)
                    val metaChips = remember(item.duration, yearLabel, item.downloads) {
                        buildList {
                            item.duration?.takeIf { it.isNotBlank() }?.let { add(it) }
                            yearLabel?.let { add(it) }
                            if (item.downloads > 0) add("${formatAudioCount(item.downloads)} LISTENS")
                        }
                    }
                    if (metaChips.isNotEmpty()) {
                        Row(
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            metaChips.forEach { badge ->
                                Surface(
                                    shape = RoundedCornerShape(8.dp),
                                    color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.45f)
                                ) {
                                    Text(
                                        text = badge,
                                        style = StudioTextStyles.monoPill,
                                        fontSize = 9.5.sp,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.5.dp)
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }

        // 2. Primary Play / Pause + Quick Action Bar
        item(key = "audio_studio_action_bar") {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Button(
                        onClick = {
                            if (isCurrentItemLoaded) {
                                GlobalAudioPlayerManager.togglePlayPause()
                            } else if (primaryTrack != null) {
                                startTrackPlayback(0, openFullPlayer = false)
                            }
                        },
                        enabled = primaryTrack != null,
                        shape = RoundedCornerShape(16.dp),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = if (isCurrentItemPlaying) MediaAudioAccent else MaterialTheme.colorScheme.primary,
                            contentColor = if (isCurrentItemPlaying) Color(0xFF041C16) else MaterialTheme.colorScheme.onPrimary
                        ),
                        contentPadding = PaddingValues(horizontal = 18.dp, vertical = 14.dp),
                        modifier = Modifier
                            .weight(1f)
                            .studioPressScale(0.97f)
                            .testTag("audio_studio_play_button")
                    ) {
                        Icon(
                            imageVector = if (isCurrentItemPlaying) Icons.Default.Pause else Icons.Default.PlayArrow,
                            contentDescription = null,
                            modifier = Modifier.size(21.dp)
                        )
                        Spacer(modifier = Modifier.width(8.dp))
                        Text(
                            text = when {
                                isCurrentItemPlaying -> "Pause Listening"
                                isCurrentItemLoaded -> "Resume Listening"
                                playlistTracks.size > 1 -> "Play Chapter 1"
                                else -> "Listen Now"
                            },
                            style = MaterialTheme.typography.labelLarge,
                            fontWeight = FontWeight.Bold
                        )
                    }

                    // Expand Full Studio Audio Player Button (Speed, Sleep Timer, Seek)
                    Surface(
                        onClick = {
                            if (isCurrentItemLoaded) {
                                onOpenPlayer(
                                    item.identifier,
                                    audioState.title.ifBlank { cleanTitle },
                                    audioState.mediaUrl,
                                    false
                                )
                            } else if (primaryTrack != null) {
                                startTrackPlayback(0, openFullPlayer = true)
                            }
                        },
                        enabled = primaryTrack != null,
                        shape = RoundedCornerShape(16.dp),
                        color = brand.cardSurfaceBottom,
                        shadowElevation = if (brand.isDark) 0.dp else 2.dp,
                        modifier = Modifier
                            .height(50.dp)
                            .studioPressScale(0.94f)
                            .testTag("audio_studio_full_player_button")
                    ) {
                        Row(
                            modifier = Modifier
                                .background(brand.cardSurfaceBrush)
                                .studioGlassBevel(cornerRadius = 16.dp, accentColor = MediaAudioAccent)
                                .padding(horizontal = 14.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Default.OpenInFull,
                                contentDescription = "Open Full Player",
                                tint = MediaAudioAccent,
                                modifier = Modifier.size(18.dp)
                            )
                            Text(
                                text = "Player",
                                style = MaterialTheme.typography.labelLarge,
                                fontWeight = FontWeight.Bold,
                                color = MaterialTheme.colorScheme.onSurface
                            )
                        }
                    }
                }

                // Secondary Action Strip: Download, Save, Share, All Files
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(9.dp)
                ) {
                    val dlTarget = if (isCurrentItemLoaded) {
                        playlistTracks.getOrNull(audioState.currentTrackIndex) ?: primaryTrack
                    } else {
                        primaryTrack
                    }
                    val isPrimaryDlDone = dlTarget != null && isTrackDownloaded(dlTarget.url)
                    val isPrimaryDlRunning = dlTarget != null && !isPrimaryDlDone && isTrackDownloading(dlTarget.url)
                    AudioActionTile(
                        icon = if (isPrimaryDlDone) Icons.Default.CheckCircle else Icons.Default.Download,
                        label = when {
                            isPrimaryDlDone -> "Downloaded"
                            isPrimaryDlRunning -> "Saving…"
                            else -> "Download"
                        },
                        accent = if (isPrimaryDlDone) Color(0xFF22C55E) else brand.brandPrimary,
                        onClick = {
                            if (dlTarget != null) {
                                onDownloadFile(dlTarget)
                            }
                        },
                        modifier = Modifier.weight(1f)
                    )
                    AudioActionTile(
                        icon = if (isBookmarked) Icons.Default.Bookmark else Icons.Default.BookmarkBorder,
                        label = if (isBookmarked) "Saved" else "Save",
                        accent = if (isBookmarked) brand.brandPrimary else MediaAudioAccent,
                        onClick = onToggleBookmark,
                        modifier = Modifier.weight(1f)
                    )
                    AudioActionTile(
                        icon = Icons.Default.Share,
                        label = "Share",
                        accent = MediaAudioAccent,
                        onClick = onShare,
                        modifier = Modifier.weight(1f)
                    )
                    if (totalFileCount > 1) {
                        AudioActionTile(
                            icon = Icons.Default.FolderOpen,
                            label = "Files",
                            accent = MediaAudioAccent,
                            onClick = onOpenAllFiles,
                            modifier = Modifier.weight(1f)
                        )
                    }
                }
            }
        }

        // 3. Inline Active Now-Playing Deck (when this audiobook is loaded in GlobalAudioPlayerManager)
        if (isCurrentItemLoaded) {
            item(key = "audio_studio_live_deck") {
                AudioInlineLiveDeck(
                    audioState = audioState,
                    onPrevious = { GlobalAudioPlayerManager.playPrevious() },
                    onTogglePlayPause = { GlobalAudioPlayerManager.togglePlayPause() },
                    onNext = { GlobalAudioPlayerManager.playNext() },
                    onExpandPlayer = {
                        onOpenPlayer(
                            item.identifier,
                            audioState.title.ifBlank { cleanTitle },
                            audioState.mediaUrl,
                            false
                        )
                    },
                    modifier = Modifier.padding(horizontal = 16.dp)
                )
            }
        }

        // 4. Spotify / Audible Chapters & Tracklist Section
        if (playlistTracks.isNotEmpty()) {
            item(key = "audio_studio_tracks_header") {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 16.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.Bottom
                ) {
                    Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            Box(
                                modifier = Modifier
                                    .width(14.dp)
                                    .height(2.dp)
                                    .clip(RoundedCornerShape(2.dp))
                                    .background(MediaAudioAccent)
                            )
                            Text(
                                text = "CHAPTERS & TRACKS",
                                style = StudioTextStyles.eyebrow,
                                color = MediaAudioAccent
                            )
                        }
                        Text(
                            text = if (playlistTracks.size > 1) {
                                "Audiobook Tracklist (${playlistTracks.size})"
                            } else {
                                "Audio Track"
                            },
                            style = StudioTextStyles.sectionHeading,
                            color = MaterialTheme.colorScheme.onSurface
                        )
                    }

                    if (totalFileCount > playlistTracks.size) {
                        Surface(
                            onClick = onOpenAllFiles,
                            shape = RoundedCornerShape(10.dp),
                            color = MediaAudioAccent.copy(alpha = if (brand.isDark) 0.16f else 0.12f),
                            border = BorderStroke(0.8.dp, MediaAudioAccent.copy(alpha = 0.35f))
                        ) {
                            Text(
                                text = "All Formats",
                                style = MaterialTheme.typography.labelMedium,
                                fontWeight = FontWeight.Bold,
                                color = MediaAudioAccent,
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp)
                            )
                        }
                    }
                }
            }

            val visibleTracks = playlistTracks.take(visibleTrackLimit)
            itemsIndexed(
                items = visibleTracks,
                key = { idx, track -> "audio_track_${idx}_${track.url}" }
            ) { index, track ->
                val isThisTrackActive = isCurrentItemLoaded && audioState.mediaUrl == track.url
                val trackDownloaded = isTrackDownloaded(track.url)
                val trackDownloading = !trackDownloaded && isTrackDownloading(track.url)
                AudioStudioTrackRow(
                    trackIndex = index,
                    track = track,
                    isActive = isThisTrackActive,
                    isPlaying = isThisTrackActive && audioState.isPlaying,
                    isDownloaded = trackDownloaded,
                    isDownloading = trackDownloading,
                    onClick = {
                        if (isThisTrackActive) {
                            GlobalAudioPlayerManager.togglePlayPause()
                        } else {
                            startTrackPlayback(index, openFullPlayer = false)
                        }
                    },
                    onDownload = {
                        onDownloadFile(track)
                    },
                    modifier = Modifier.padding(horizontal = 16.dp)
                )
            }

            if (playlistTracks.size > visibleTrackLimit) {
                item(key = "audio_studio_show_more_tracks") {
                    OutlinedButton(
                        onClick = { visibleTrackLimit += 20 },
                        shape = RoundedCornerShape(14.dp),
                        border = BorderStroke(1.dp, MediaAudioAccent.copy(alpha = 0.45f)),
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 16.dp)
                            .testTag("audio_studio_show_more_tracks")
                    ) {
                        Text(
                            text = "Show More Chapters (${playlistTracks.size - visibleTrackLimit} remaining)",
                            style = MaterialTheme.typography.labelLarge,
                            fontWeight = FontWeight.SemiBold,
                            color = MediaAudioAccent
                        )
                    }
                }
            }
        }

        // 5. About & Subjects Card (Compact Collapsible)
        val cleanDescription = item.description
            ?.replace(Regex("<[^>]*>"), " ")
            ?.replace(Regex("\\s+"), " ")
            ?.trim()
        if (!cleanDescription.isNullOrBlank() || item.subject.isNotEmpty()) {
            item(key = "audio_studio_about") {
                Surface(
                    shape = RoundedCornerShape(20.dp),
                    color = brand.cardSurfaceBottom,
                    shadowElevation = if (brand.isDark) 0.dp else 2.dp,
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 16.dp)
                ) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(brand.cardSurfaceBrush)
                            .studioGlassBevel(cornerRadius = 20.dp)
                            .padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Text(
                            text = "ABOUT THIS RECORDING",
                            style = StudioTextStyles.eyebrow,
                            color = brand.brandPrimary
                        )
                        if (!cleanDescription.isNullOrBlank()) {
                            Text(
                                text = cleanDescription,
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                maxLines = if (isAboutExpanded) 14 else 3,
                                overflow = TextOverflow.Ellipsis,
                                lineHeight = 18.sp
                            )
                            if (cleanDescription.length > 150) {
                                Text(
                                    text = if (isAboutExpanded) "Show less" else "Read more",
                                    style = MaterialTheme.typography.labelMedium,
                                    fontWeight = FontWeight.Bold,
                                    color = brand.brandPrimary,
                                    modifier = Modifier
                                        .clickable { isAboutExpanded = !isAboutExpanded }
                                        .padding(vertical = 2.dp)
                                )
                            }
                        }
                        if (item.subject.isNotEmpty()) {
                            FlowRow(
                                horizontalArrangement = Arrangement.spacedBy(7.dp),
                                verticalArrangement = Arrangement.spacedBy(7.dp)
                            ) {
                                item.subject.take(6).forEach { tag ->
                                    val cleanTag = cleanWatchVideoTitle(tag).take(26)
                                    Surface(
                                        onClick = { onSearchQuery?.invoke(tag) },
                                        shape = RoundedCornerShape(10.dp),
                                        color = MediaAudioAccent.copy(alpha = if (brand.isDark) 0.14f else 0.10f),
                                        border = BorderStroke(0.75.dp, MediaAudioAccent.copy(alpha = 0.30f))
                                    ) {
                                        Text(
                                            text = "#$cleanTag",
                                            style = StudioTextStyles.monoPill,
                                            fontSize = 10.sp,
                                            color = MaterialTheme.colorScheme.onSurface,
                                            modifier = Modifier.padding(horizontal = 9.dp, vertical = 5.dp)
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }

        // 6. Natural Inline Banner Ad
        item(key = "audio_studio_banner_ad") {
            InlineBannerAd(modifier = Modifier.padding(horizontal = 16.dp))
        }

        // 7. Related Audiobooks & Audio ("More to Listen")
        if (relatedItems.isNotEmpty()) {
            item(key = "audio_studio_related_header") {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 16.dp),
                    verticalArrangement = Arrangement.spacedBy(2.dp)
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Box(
                            modifier = Modifier
                                .width(14.dp)
                                .height(2.dp)
                                .clip(RoundedCornerShape(2.dp))
                                .background(brand.brandPrimary)
                        )
                        Text(
                            text = "UP NEXT",
                            style = StudioTextStyles.eyebrow,
                            color = brand.brandPrimary
                        )
                    }
                    Text(
                        text = "More Audiobooks & Audio",
                        style = StudioTextStyles.sectionHeading,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                    Text(
                        text = "Continue listening to related classics & recordings",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }

            val rows = relatedItems.chunked(2)
            items(
                count = rows.size,
                key = { rowIdx -> "audio_rel_row_${rows[rowIdx].joinToString("_") { it.identifier }}" }
            ) { rowIdx ->
                val rowItems = rows[rowIdx]
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 16.dp),
                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    rowItems.forEach { related ->
                        RelatedAudioAlbumCard(
                            item = related,
                            onClick = { onNavigateToItem?.invoke(related.identifier) },
                            modifier = Modifier.weight(1f)
                        )
                    }
                    if (rowItems.size == 1) {
                        Spacer(modifier = Modifier.weight(1f))
                    }
                }
            }
        }
    }
}

@Composable
private fun AudioActionTile(
    icon: ImageVector,
    label: String,
    accent: Color,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val brand = LocalStudioBrand.current
    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(14.dp),
        color = brand.cardSurfaceBottom,
        shadowElevation = if (brand.isDark) 0.dp else 2.dp,
        modifier = modifier
            .height(52.dp)
            .studioPressScale(0.94f)
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .background(brand.cardSurfaceBrush)
                .studioGlassBevel(cornerRadius = 14.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center
        ) {
            Icon(
                imageVector = icon,
                contentDescription = label,
                tint = accent,
                modifier = Modifier.size(18.dp)
            )
            Spacer(modifier = Modifier.height(2.dp))
            Text(
                text = label,
                style = MaterialTheme.typography.labelSmall,
                fontSize = 10.5.sp,
                fontWeight = FontWeight.SemiBold,
                color = MaterialTheme.colorScheme.onSurface,
                maxLines = 1
            )
        }
    }
}

@Composable
private fun AudioInlineLiveDeck(
    audioState: AudioPlaybackState,
    onPrevious: () -> Unit,
    onTogglePlayPause: () -> Unit,
    onNext: () -> Unit,
    onExpandPlayer: () -> Unit,
    modifier: Modifier = Modifier
) {
    val brand = LocalStudioBrand.current
    val progress = if (audioState.totalDuration > 0L) {
        (audioState.currentPosition.toFloat() / audioState.totalDuration.toFloat()).coerceIn(0f, 1f)
    } else 0f

    Surface(
        onClick = onExpandPlayer,
        shape = RoundedCornerShape(20.dp),
        color = brand.cardSurfaceBottom,
        shadowElevation = if (brand.isDark) 0.dp else 3.dp,
        modifier = modifier
            .fillMaxWidth()
            .testTag("audio_studio_live_deck")
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(brand.cardSurfaceBrush)
                .studioCardCornerGlow(accentColor = MediaAudioAccent, isDark = brand.isDark)
                .studioGlassBevel(cornerRadius = 20.dp, accentColor = MediaAudioAccent)
                .padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Surface(
                    shape = CircleShape,
                    color = MediaAudioAccent.copy(alpha = 0.20f),
                    modifier = Modifier.size(36.dp)
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Icon(
                            imageVector = Icons.Default.GraphicEq,
                            contentDescription = null,
                            tint = MediaAudioAccent,
                            modifier = Modifier.size(19.dp)
                        )
                    }
                }
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = when {
                            audioState.isPlaying && audioState.isPlayingOffline -> "PLAYING OFFLINE"
                            audioState.isPlaying -> "PLAYING NOW"
                            audioState.isPlayingOffline -> "PAUSED • OFFLINE"
                            else -> "PAUSED"
                        },
                        style = StudioTextStyles.eyebrow,
                        fontSize = 9.sp,
                        color = if (audioState.isPlayingOffline) Color(0xFF4ADE80) else MediaAudioAccent
                    )
                    Text(
                        text = cleanWatchVideoTitle(audioState.title),
                        style = StudioTextStyles.cardHeading,
                        fontSize = 13.5.sp,
                        color = MaterialTheme.colorScheme.onSurface,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }

                // Inline Prev / Play-Pause / Next controls
                Row(verticalAlignment = Alignment.CenterVertically) {
                    IconButton(
                        onClick = onPrevious,
                        enabled = audioState.hasPrevious
                    ) {
                        Icon(
                            imageVector = Icons.Default.SkipPrevious,
                            contentDescription = "Previous Track",
                            tint = if (audioState.hasPrevious) MaterialTheme.colorScheme.onSurface else MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.35f)
                        )
                    }
                    Surface(
                        onClick = onTogglePlayPause,
                        shape = CircleShape,
                        color = MediaAudioAccent,
                        modifier = Modifier.size(40.dp)
                    ) {
                        Box(contentAlignment = Alignment.Center) {
                            Icon(
                                imageVector = if (audioState.isPlaying) Icons.Default.Pause else Icons.Default.PlayArrow,
                                contentDescription = if (audioState.isPlaying) "Pause" else "Play",
                                tint = Color(0xFF041C16),
                                modifier = Modifier.size(21.dp)
                            )
                        }
                    }
                    IconButton(
                        onClick = onNext,
                        enabled = audioState.hasNext
                    ) {
                        Icon(
                            imageVector = Icons.Default.SkipNext,
                            contentDescription = "Next Track",
                            tint = if (audioState.hasNext) MaterialTheme.colorScheme.onSurface else MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.35f)
                        )
                    }
                }
            }

            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                LinearProgressIndicator(
                    progress = { progress },
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(4.dp)
                        .clip(RoundedCornerShape(4.dp)),
                    color = MediaAudioAccent,
                    trackColor = MaterialTheme.colorScheme.surfaceVariant,
                    strokeCap = StrokeCap.Round
                )
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Text(
                        text = formatMsTime(audioState.currentPosition),
                        style = StudioTextStyles.monoPill,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    Text(
                        text = if (audioState.totalDuration > 0L) formatMsTime(audioState.totalDuration) else "Streaming…",
                        style = StudioTextStyles.monoPill,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
        }
    }
}

@Composable
private fun AudioStudioTrackRow(
    trackIndex: Int,
    track: ArchiveFile,
    isActive: Boolean,
    isPlaying: Boolean,
    isDownloaded: Boolean = false,
    isDownloading: Boolean = false,
    onClick: () -> Unit,
    onDownload: () -> Unit,
    modifier: Modifier = Modifier
) {
    val brand = LocalStudioBrand.current
    val downloadedGreen = if (brand.isDark) Color(0xFF4ADE80) else Color(0xFF16A34A)
    val cleanTitle = remember(track.title, track.name, trackIndex) {
        cleanAudioTrackTitle(track.title ?: track.name, trackIndex)
    }
    val subLine = remember(track.format, track.duration, track.size, isDownloaded, isDownloading) {
        buildList {
            if (isDownloaded) add("OFFLINE")
            else if (isDownloading) add("DOWNLOADING…")
            track.duration?.takeIf { it.isNotBlank() }?.let { add(it) }
            track.format?.takeIf { it.isNotBlank() }?.let { add(it.uppercase().take(12)) }
            if (track.size != null && track.size > 0L) add(track.formattedSize)
        }.joinToString(" • ").ifBlank { "AUDIO TRACK" }
    }

    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(16.dp),
        color = brand.cardSurfaceBottom,
        shadowElevation = if (brand.isDark) 0.dp else 2.dp,
        modifier = modifier
            .fillMaxWidth()
            .studioPressScale(0.98f)
            .testTag("audio_track_row_$trackIndex")
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .background(
                    if (isActive) {
                        Brush.horizontalGradient(
                            listOf(
                                MediaAudioAccent.copy(alpha = if (brand.isDark) 0.18f else 0.12f),
                                brand.cardSurfaceBottom
                            )
                        )
                    } else {
                        brand.cardSurfaceBrush
                    }
                )
                .studioGlassBevel(
                    cornerRadius = 16.dp,
                    accentColor = if (isActive) MediaAudioAccent else null
                )
                .padding(start = 12.dp, end = 6.dp, top = 10.dp, bottom = 10.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            // Track Index / Active Play Medallion
            Surface(
                shape = RoundedCornerShape(11.dp),
                color = if (isActive) {
                    MediaAudioAccent
                } else {
                    MediaAudioAccent.copy(alpha = if (brand.isDark) 0.14f else 0.10f)
                },
                modifier = Modifier.size(38.dp)
            ) {
                Box(contentAlignment = Alignment.Center) {
                    if (isActive) {
                        Icon(
                            imageVector = if (isPlaying) Icons.Default.Pause else Icons.Default.PlayArrow,
                            contentDescription = if (isPlaying) "Pause" else "Play",
                            tint = Color(0xFF041C16),
                            modifier = Modifier.size(20.dp)
                        )
                    } else {
                        Text(
                            text = String.format("%02d", trackIndex + 1),
                            style = StudioTextStyles.monoPill,
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Bold,
                            color = MediaAudioAccent
                        )
                    }
                }
            }

            Column(
                modifier = Modifier.weight(1f),
                verticalArrangement = Arrangement.spacedBy(3.dp)
            ) {
                Text(
                    text = cleanTitle,
                    style = StudioTextStyles.cardHeading,
                    fontSize = 13.5.sp,
                    color = if (isActive) MediaAudioAccent else MaterialTheme.colorScheme.onSurface,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Text(
                    text = subLine,
                    style = StudioTextStyles.monoPill,
                    fontSize = 9.5.sp,
                    color = if (isDownloaded) downloadedGreen else MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }

            IconButton(
                onClick = onDownload,
                modifier = Modifier.testTag("audio_track_download_$trackIndex")
            ) {
                Icon(
                    imageVector = if (isDownloaded) Icons.Default.CheckCircle else Icons.Default.Download,
                    contentDescription = if (isDownloaded) "Downloaded offline" else "Download $cleanTitle",
                    tint = if (isDownloaded) downloadedGreen else MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.size(20.dp)
                )
            }
        }
    }
}

@Composable
private fun RelatedAudioAlbumCard(
    item: ArchiveItem,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val brand = LocalStudioBrand.current
    val cleanedTitle = remember(item.title) { cleanWatchVideoTitle(item.title) }
    val cleanedCreator = remember(item.creator) { cleanWatchCreatorName(item.creator) }

    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(20.dp),
        color = brand.cardSurfaceBottom,
        shadowElevation = if (brand.isDark) 0.dp else 3.dp,
        modifier = modifier
            .studioPressScale(0.96f)
            .testTag("related_audio_${item.identifier}")
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(brand.cardSurfaceBrush)
                .studioGlassBevel(cornerRadius = 20.dp, accentColor = MediaAudioAccent.copy(alpha = 0.45f))
        ) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .aspectRatio(1f)
                    .background(
                        Brush.linearGradient(listOf(Color(0xFF143C38), Color(0xFF0A141D)))
                    )
            ) {
                Icon(
                    imageVector = Icons.Default.Headphones,
                    contentDescription = null,
                    tint = MediaAudioAccent.copy(alpha = 0.45f),
                    modifier = Modifier
                        .size(40.dp)
                        .align(Alignment.Center)
                )
                AsyncImage(
                    model = item.thumbnailUrl,
                    contentDescription = cleanedTitle,
                    contentScale = ContentScale.Crop,
                    modifier = Modifier.fillMaxSize()
                )
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(
                            Brush.verticalGradient(
                                colors = listOf(
                                    Color.Transparent,
                                    Color.Black.copy(alpha = 0.58f)
                                )
                            )
                        )
                )
                // Bottom-left Audio pill
                Surface(
                    shape = RoundedCornerShape(7.dp),
                    color = Color(0xCC0A0E17),
                    border = BorderStroke(0.7.dp, MediaAudioAccent.copy(alpha = 0.55f)),
                    modifier = Modifier
                        .align(Alignment.BottomStart)
                        .padding(8.dp)
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.5.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(3.dp)
                    ) {
                        Icon(
                            imageVector = if (!item.duration.isNullOrBlank()) Icons.Default.Schedule else Icons.Default.Headphones,
                            contentDescription = null,
                            tint = MediaAudioAccent,
                            modifier = Modifier.size(11.dp)
                        )
                        Text(
                            text = item.duration?.takeIf { it.isNotBlank() } ?: "AUDIO",
                            style = StudioTextStyles.monoPill,
                            fontSize = 9.sp,
                            color = Color.White
                        )
                    }
                }
            }

            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 11.dp, vertical = 10.dp),
                verticalArrangement = Arrangement.spacedBy(2.dp)
            ) {
                Text(
                    text = cleanedTitle,
                    style = StudioTextStyles.cardHeading,
                    fontSize = 13.sp,
                    color = MaterialTheme.colorScheme.onSurface,
                    maxLines = 2,
                    minLines = 2,
                    overflow = TextOverflow.Ellipsis
                )
                Text(
                    text = cleanedCreator,
                    style = MaterialTheme.typography.bodySmall,
                    fontSize = 11.sp,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
        }
    }
}

private fun cleanAudioTrackTitle(raw: String, index: Int): String {
    val withoutExt = raw
        .substringAfterLast('/')
        .replace(Regex("\\.(mp3|ogg|flac|wav|m4a|m4b|aac|opus)$", RegexOption.IGNORE_CASE), "")
    val cleaned = cleanWatchVideoTitle(withoutExt)
    return cleaned.ifBlank { "Chapter ${index + 1}" }
}

private fun formatMsTime(ms: Long): String {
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

private fun formatAudioCount(count: Long): String {
    return when {
        count >= 1_000_000 -> String.format("%.1fM", count / 1_000_000.0)
        count >= 1_000 -> String.format("%.1fK", count / 1_000.0)
        else -> count.toString()
    }
}
