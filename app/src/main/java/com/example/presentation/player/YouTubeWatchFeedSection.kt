package com.example.presentation.player

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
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
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.QueueMusic
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.ArrowOutward
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.Bookmark
import androidx.compose.material.icons.filled.BookmarkBorder
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Download
import androidx.compose.material.icons.filled.ExpandLess
import androidx.compose.material.icons.filled.ExpandMore
import androidx.compose.material.icons.filled.GraphicEq
import androidx.compose.material.icons.filled.HighQuality
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.PlayCircleOutline
import androidx.compose.material.icons.filled.Repeat
import androidx.compose.material.icons.filled.RepeatOne
import androidx.compose.material.icons.filled.Schedule
import androidx.compose.material.icons.filled.Share
import androidx.compose.material.icons.filled.ThumbDown
import androidx.compose.material.icons.filled.ThumbUp
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material.icons.filled.WatchLater
import androidx.compose.material.icons.outlined.ThumbDown
import androidx.compose.material.icons.outlined.ThumbUp
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import com.example.domain.model.ArchiveFile
import com.example.domain.model.ArchiveItem
import com.example.ui.theme.LocalStudioBrand
import java.util.Locale

private val WatchDownloadedGreen = Color(0xFF10B981)

/**
 * Theme-adaptive (Light & Dark) YouTube-style scrollable Watch Feed rendered below the docked 16:9 video player:
 * 1. Clean Video Title + Format/Views/Year metadata
 * 2. Creator Profile row with Avatar, Clean Name & Follow button
 * 3. Clean Action Pill Strip (Save, Download, Share — speed/fit/loop live inside the player bar)
 * 4. Playlist Queue section when the current Archive item has multiple video files
 * 5. Suggested / Related Videos feed with direct in-player playback & Auto-Play Next toggle
 */
@Composable
internal fun YouTubeWatchFeedSection(
    title: String,
    currentItem: ArchiveItem?,
    formatBadge: String,
    isBookmarked: Boolean,
    isWatchLater: Boolean = false,
    isDownloaded: Boolean = false,
    isFollowingCreator: Boolean,
    playbackSpeed: Float,
    aspectLabel: String,
    isLooping: Boolean,
    autoPlayNext: Boolean,
    qualityOptionsCount: Int = 0,
    videoPlaylist: List<ArchiveFile>,
    currentVideoIndex: Int,
    suggestedVideos: List<ArchiveItem>,
    isLoadingSuggested: Boolean,
    loadingSuggestedId: String?,
    onToggleFollowCreator: () -> Unit,
    onCreatorClick: ((creatorName: String) -> Unit)? = null,
    onToggleBookmark: (() -> Unit)?,
    onToggleWatchLater: (() -> Unit)? = null,
    onOpenQualitySheet: (() -> Unit)? = null,
    onOpenOnArchive: (() -> Unit)? = null,
    onDownload: (() -> Unit)?,
    onShare: (() -> Unit)?,
    onOpenSpeedSheet: () -> Unit,
    onCycleAspectRatio: () -> Unit,
    onToggleLoop: () -> Unit,
    onToggleAutoPlayNext: (Boolean) -> Unit,
    onSelectPlaylistVideo: (Int) -> Unit,
    onSelectSuggestedVideo: (ArchiveItem) -> Unit,
    modifier: Modifier = Modifier
) {
    val brand = LocalStudioBrand.current
    val watchSurface = MaterialTheme.colorScheme.background
    val watchCardBg = brand.cardSurfaceBottom
    val watchCardBorder = brand.cardBorderColor
    val primaryText = MaterialTheme.colorScheme.onSurface
    val secondaryText = MaterialTheme.colorScheme.onSurfaceVariant
    val watchAccent = brand.brandPrimary
    val watchAccentHighlight = if (brand.isDark) Color(0xFFFFD97D) else brand.brandPrimary

    var playlistExpanded by remember(currentItem?.identifier) { mutableStateOf(true) }
    // 0 = neutral, 1 = liked, -1 = disliked (scoped per video item)
    var reactionState by remember(currentItem?.identifier, title) { mutableIntStateOf(0) }

    val cleanTitle = remember(title, currentItem?.title) {
        cleanWatchVideoTitle(title.ifBlank { currentItem?.title })
    }
    val cleanCreatorName = remember(currentItem?.creator, currentItem?.collection) {
        cleanWatchCreatorName(
            rawCreator = currentItem?.creator,
            fallbackCollections = currentItem?.collection.orEmpty()
        )
    }
    val displayCreatorName = remember(cleanCreatorName) {
        limitWatchCreatorName(cleanCreatorName, maxChars = 22)
    }
    val followerCountLabel = remember(cleanCreatorName, isFollowingCreator) {
        formatCreatorFollowerCount(cleanCreatorName, isFollowing = isFollowingCreator)
    }
    val creatorInitials = remember(cleanCreatorName) {
        extractCreatorInitials(cleanCreatorName)
    }
    val avatarGradient = remember(cleanCreatorName) {
        creatorAvatarColors(cleanCreatorName)
    }

    LazyColumn(
        modifier = modifier
            .fillMaxWidth()
            .background(watchSurface)
            .testTag("video_watch_feed"),
        contentPadding = PaddingValues(top = 14.dp, bottom = 108.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        // 1. Clean Video Title, Metadata & Creator Profile Row
        item(key = "watch_header") {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Text(
                    text = cleanTitle,
                    style = MaterialTheme.typography.titleMedium,
                    fontSize = 18.sp,
                    lineHeight = 23.sp,
                    fontWeight = FontWeight.Bold,
                    color = primaryText,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("watch_clean_title")
                )

                // Compact Stats Row: Resolution/Format Pill • Views • Year
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Surface(
                        shape = RoundedCornerShape(50),
                        color = watchAccent.copy(alpha = if (brand.isDark) 0.16f else 0.12f),
                        border = BorderStroke(0.8.dp, watchAccent.copy(alpha = 0.42f))
                    ) {
                        Text(
                            text = formatBadge,
                            style = MaterialTheme.typography.labelSmall,
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Bold,
                            color = watchAccentHighlight,
                            modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp)
                        )
                    }

                    val statsLine = buildList {
                        currentItem?.duration?.takeIf { it.isNotBlank() }?.let { add(it) }
                        currentItem?.downloads?.takeIf { it > 0 }?.let { add("${formatWatchCompactViews(it)} views") }
                        currentItem?.date?.take(4)?.takeIf { it.length == 4 && it.all(Char::isDigit) }?.let { add(it) }
                    }.joinToString(" • ").ifBlank { "Archive Video" }

                    Text(
                        text = statsLine,
                        style = MaterialTheme.typography.labelMedium,
                        color = secondaryText,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.weight(1f)
                    )
                }

                // Creator Profile Bar (Avatar + Clean Limited Name + Inline Link Icon + Follow Button)
                val targetCreatorName = currentItem?.creator?.takeIf { it.isNotBlank() } ?: cleanCreatorName
                val isCreatorClickable = onCreatorClick != null && targetCreatorName.isNotBlank()
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(top = 2.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Row(
                        modifier = Modifier
                            .weight(1f)
                            .heightIn(min = 48.dp)
                            .clip(RoundedCornerShape(12.dp))
                            .clickable(enabled = isCreatorClickable) {
                                onCreatorClick?.invoke(targetCreatorName)
                            }
                            .padding(vertical = 4.dp)
                            .testTag("watch_creator_profile_row"),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Box(
                            modifier = Modifier
                                .size(40.dp)
                                .clip(CircleShape)
                                .background(Brush.linearGradient(avatarGradient))
                                .border(1.dp, watchCardBorder, CircleShape),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = creatorInitials,
                                style = MaterialTheme.typography.titleSmall,
                                fontSize = 14.sp,
                                fontWeight = FontWeight.ExtraBold,
                                color = Color.White
                            )
                        }

                        Column(
                            modifier = Modifier.weight(1f),
                            verticalArrangement = Arrangement.spacedBy(2.dp)
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                Text(
                                    text = displayCreatorName,
                                    style = MaterialTheme.typography.titleSmall,
                                    fontSize = 15.sp,
                                    lineHeight = 19.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = primaryText,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                    modifier = Modifier
                                        .weight(1f, fill = false)
                                        .testTag("watch_creator_name")
                                )
                                if (isCreatorClickable) {
                                    Box(
                                        modifier = Modifier
                                            .size(19.dp)
                                            .clip(CircleShape)
                                            .background(watchAccent.copy(alpha = if (brand.isDark) 0.16f else 0.12f)),
                                        contentAlignment = Alignment.Center
                                    ) {
                                        Icon(
                                            imageVector = Icons.Default.ArrowOutward,
                                            contentDescription = "Open creator profile",
                                            tint = watchAccentHighlight,
                                            modifier = Modifier.size(11.dp)
                                        )
                                    }
                                }
                            }
                            Text(
                                text = followerCountLabel,
                                style = MaterialTheme.typography.labelSmall,
                                fontSize = 12.sp,
                                color = secondaryText,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                                modifier = Modifier.testTag("watch_creator_followers")
                            )
                        }
                    }

                    // Follow / Following Pill Button
                    Surface(
                        onClick = onToggleFollowCreator,
                        shape = RoundedCornerShape(50),
                        color = if (isFollowingCreator) watchCardBg else watchAccent,
                        border = BorderStroke(
                            width = 1.dp,
                            color = if (isFollowingCreator) watchAccent.copy(alpha = 0.60f) else watchAccent
                        ),
                        modifier = Modifier
                            .minimumInteractiveComponentSize()
                            .height(36.dp)
                            .testTag("watch_follow_button")
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 14.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(5.dp)
                        ) {
                            Icon(
                                imageVector = if (isFollowingCreator) Icons.Default.Check else Icons.Default.Add,
                                contentDescription = if (isFollowingCreator) "Following creator" else "Follow creator",
                                tint = if (isFollowingCreator) watchAccentHighlight else MaterialTheme.colorScheme.onPrimary,
                                modifier = Modifier.size(16.dp)
                            )
                            Text(
                                text = if (isFollowingCreator) "Following" else "Follow",
                                style = MaterialTheme.typography.labelMedium,
                                fontWeight = FontWeight.Bold,
                                color = if (isFollowingCreator) watchAccentHighlight else MaterialTheme.colorScheme.onPrimary,
                                maxLines = 1
                            )
                        }
                    }
                }
            }
        }

        // 2. Clean Action Pill Strip (Like/Dislike, Save, Watch Later, Loop, Quality, Download, Share)
        item(key = "watch_action_pills") {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState())
                    .padding(horizontal = 16.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                WatchLikeDislikePill(
                    isLiked = reactionState == 1,
                    isDisliked = reactionState == -1,
                    activeAccent = watchAccent,
                    onToggleLike = {
                        reactionState = if (reactionState == 1) 0 else 1
                    },
                    onToggleDislike = {
                        reactionState = if (reactionState == -1) 0 else -1
                    }
                )
                if (onToggleBookmark != null) {
                    WatchActionPill(
                        icon = if (isBookmarked) Icons.Default.Bookmark else Icons.Default.BookmarkBorder,
                        label = if (isBookmarked) "Saved" else "Save",
                        isActive = isBookmarked,
                        activeAccent = watchAccent,
                        onClick = onToggleBookmark,
                        testTag = "watch_save_pill"
                    )
                }
                if (onToggleWatchLater != null) {
                    WatchActionPill(
                        icon = if (isWatchLater) Icons.Default.WatchLater else Icons.Default.Schedule,
                        label = if (isWatchLater) "In List" else "Watch Later",
                        isActive = isWatchLater,
                        activeAccent = watchAccent,
                        onClick = onToggleWatchLater,
                        testTag = "watch_later_pill"
                    )
                }
                WatchActionPill(
                    icon = if (isLooping) Icons.Default.RepeatOne else Icons.Default.Repeat,
                    label = if (isLooping) "Loop On" else "Loop",
                    isActive = isLooping,
                    activeAccent = watchAccent,
                    onClick = onToggleLoop,
                    testTag = "watch_loop_pill"
                )
                if (onDownload != null) {
                    WatchActionPill(
                        icon = if (isDownloaded) Icons.Default.CheckCircle else Icons.Default.Download,
                        label = if (isDownloaded) "Downloaded" else "Download",
                        isActive = isDownloaded,
                        activeAccent = WatchDownloadedGreen,
                        onClick = onDownload,
                        testTag = "watch_download_pill"
                    )
                }
                if (onShare != null) {
                    WatchActionPill(
                        icon = Icons.Default.Share,
                        label = "Share",
                        isActive = false,
                        activeAccent = watchAccent,
                        onClick = onShare,
                        testTag = "watch_share_pill"
                    )
                }
            }
        }

        // 2b. Expandable Video Description & Metadata Card
        if (currentItem != null) {
            item(key = "watch_description_card") {
                WatchDescriptionCard(item = currentItem)
            }

            // 2c. Real Archive.org Community Reviews Preview Card
            item(key = "watch_archive_reviews_card") {
                WatchArchiveReviewsCard(
                    reviews = currentItem.itemReviews,
                    onOpenOnArchive = onOpenOnArchive
                )
            }
        }

        // 3. Playlist / Multi-Video Queue Section
        if (videoPlaylist.size > 1) {
            item(key = "watch_playlist_card") {
                Surface(
                    shape = RoundedCornerShape(18.dp),
                    color = watchCardBg,
                    border = BorderStroke(1.dp, watchAccent.copy(alpha = 0.28f)),
                    shadowElevation = if (brand.isDark) 0.dp else 2.dp,
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 16.dp)
                        .testTag("watch_playlist_section")
                ) {
                    Column(modifier = Modifier.fillMaxWidth()) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clickable { playlistExpanded = !playlistExpanded }
                                .padding(horizontal = 14.dp, vertical = 12.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(10.dp),
                                modifier = Modifier.weight(1f)
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(34.dp)
                                        .clip(CircleShape)
                                        .background(watchAccent.copy(alpha = 0.16f)),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Icon(
                                        imageVector = Icons.AutoMirrored.Filled.QueueMusic,
                                        contentDescription = null,
                                        tint = watchAccent,
                                        modifier = Modifier.size(18.dp)
                                    )
                                }
                                Column {
                                    Text(
                                        text = "Playlist Videos",
                                        style = MaterialTheme.typography.titleSmall,
                                        fontWeight = FontWeight.Bold,
                                        color = primaryText
                                    )
                                    Text(
                                        text = "Playing ${currentVideoIndex + 1} of ${videoPlaylist.size} videos",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = watchAccentHighlight
                                    )
                                }
                            }
                            Icon(
                                imageVector = if (playlistExpanded) Icons.Default.ExpandLess else Icons.Default.ExpandMore,
                                contentDescription = if (playlistExpanded) "Collapse playlist" else "Expand playlist",
                                tint = secondaryText
                            )
                        }

                        AnimatedVisibility(visible = playlistExpanded) {
                            Column(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(start = 10.dp, end = 10.dp, bottom = 10.dp),
                                verticalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                videoPlaylist.forEachIndexed { idx, file ->
                                    val isCurrent = idx == currentVideoIndex
                                    val epTitle = cleanWatchVideoTitle(file.title ?: file.name, fallback = "Video ${idx + 1}")
                                    val sizeLabel = file.formattedSize.takeIf { it.isNotBlank() && it != "0 B" && it != "Unknown size" }
                                    Surface(
                                        onClick = { onSelectPlaylistVideo(idx) },
                                        shape = RoundedCornerShape(12.dp),
                                        color = if (isCurrent) {
                                            watchAccent.copy(alpha = if (brand.isDark) 0.14f else 0.10f)
                                        } else {
                                            MaterialTheme.colorScheme.surfaceVariant.copy(alpha = if (brand.isDark) 0.25f else 0.45f)
                                        },
                                        border = BorderStroke(
                                            1.dp,
                                            if (isCurrent) watchAccent.copy(alpha = 0.55f) else watchCardBorder
                                        ),
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .testTag("watch_playlist_row_$idx")
                                    ) {
                                        Row(
                                            modifier = Modifier
                                                .fillMaxWidth()
                                                .padding(horizontal = 12.dp, vertical = 10.dp),
                                            verticalAlignment = Alignment.CenterVertically,
                                            horizontalArrangement = Arrangement.spacedBy(10.dp)
                                        ) {
                                            Box(
                                                modifier = Modifier
                                                    .size(30.dp)
                                                    .clip(CircleShape)
                                                    .background(
                                                        if (isCurrent) watchAccent
                                                        else MaterialTheme.colorScheme.surfaceVariant
                                                    ),
                                                contentAlignment = Alignment.Center
                                            ) {
                                                if (isCurrent) {
                                                    Icon(
                                                        imageVector = Icons.Default.GraphicEq,
                                                        contentDescription = "Now Playing",
                                                        tint = MaterialTheme.colorScheme.onPrimary,
                                                        modifier = Modifier.size(16.dp)
                                                    )
                                                } else {
                                                    Text(
                                                        text = "${idx + 1}",
                                                        style = MaterialTheme.typography.labelMedium,
                                                        fontWeight = FontWeight.Bold,
                                                        color = primaryText
                                                    )
                                                }
                                            }
                                            Column(modifier = Modifier.weight(1f)) {
                                                Text(
                                                    text = epTitle,
                                                    style = MaterialTheme.typography.bodyMedium,
                                                    fontWeight = if (isCurrent) FontWeight.Bold else FontWeight.Medium,
                                                    color = if (isCurrent) watchAccentHighlight else primaryText,
                                                    maxLines = 1,
                                                    overflow = TextOverflow.Ellipsis
                                                )
                                                val sub = listOfNotNull(
                                                    if (isCurrent) "Now Playing" else "Video ${idx + 1}",
                                                    file.duration?.takeIf { it.isNotBlank() },
                                                    sizeLabel
                                                ).joinToString(" • ")
                                                Text(
                                                    text = sub,
                                                    style = MaterialTheme.typography.labelSmall,
                                                    color = if (isCurrent) watchAccent else secondaryText,
                                                    maxLines = 1,
                                                    overflow = TextOverflow.Ellipsis
                                                )
                                            }
                                            if (!isCurrent) {
                                                Icon(
                                                    imageVector = Icons.Default.PlayCircleOutline,
                                                    contentDescription = "Play video",
                                                    tint = watchAccent,
                                                    modifier = Modifier.size(20.dp)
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
        }

        // 4. Up Next / Suggested Videos Header + Auto-Play Next Switch
        item(key = "watch_up_next_header") {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = if (!currentItem?.creator.isNullOrBlank()) {
                            "Up Next • More Videos"
                        } else {
                            "Up Next • Suggested Videos"
                        },
                        style = MaterialTheme.typography.titleSmall,
                        fontWeight = FontWeight.Bold,
                        color = primaryText
                    )
                    Text(
                        text = "Tap any video to play immediately",
                        style = MaterialTheme.typography.labelSmall,
                        color = secondaryText
                    )
                }

                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Text(
                        text = "Auto-Play",
                        style = MaterialTheme.typography.labelSmall,
                        fontWeight = FontWeight.SemiBold,
                        color = if (autoPlayNext) watchAccentHighlight else secondaryText
                    )
                    Switch(
                        checked = autoPlayNext,
                        onCheckedChange = onToggleAutoPlayNext,
                        colors = SwitchDefaults.colors(
                            checkedThumbColor = MaterialTheme.colorScheme.onPrimary,
                            checkedTrackColor = watchAccent,
                            uncheckedThumbColor = secondaryText,
                            uncheckedTrackColor = MaterialTheme.colorScheme.surfaceVariant
                        ),
                        modifier = Modifier.testTag("watch_autoplay_switch")
                    )
                }
            }
        }

        // 5. Suggested Videos Feed Items or Loading Shimmer
        if (isLoadingSuggested && suggestedVideos.isEmpty()) {
            items(4) {
                SuggestedVideoSkeletonRow()
            }
        } else if (suggestedVideos.isEmpty()) {
            item(key = "watch_no_suggestions") {
                Surface(
                    shape = RoundedCornerShape(16.dp),
                    color = watchCardBg,
                    border = BorderStroke(1.dp, watchCardBorder),
                    shadowElevation = if (brand.isDark) 0.dp else 1.5.dp,
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 16.dp)
                ) {
                    Row(
                        modifier = Modifier.padding(16.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Default.AutoAwesome,
                            contentDescription = null,
                            tint = watchAccent,
                            modifier = Modifier.size(20.dp)
                        )
                        Text(
                            text = "No related videos found for this item right now.",
                            style = MaterialTheme.typography.bodySmall,
                            color = secondaryText
                        )
                    }
                }
            }
        } else {
            items(
                items = suggestedVideos,
                key = { "suggested_video_${it.identifier}" }
            ) { suggestedItem ->
                SuggestedVideoCardRow(
                    item = suggestedItem,
                    isResolving = loadingSuggestedId == suggestedItem.identifier,
                    onClick = { onSelectSuggestedVideo(suggestedItem) }
                )
            }
        }

        item(key = "watch_bottom_spacer") {
            Spacer(modifier = Modifier.navigationBarsPadding())
        }
    }
}

@Composable
private fun WatchLikeDislikePill(
    isLiked: Boolean,
    isDisliked: Boolean,
    activeAccent: Color,
    onToggleLike: () -> Unit,
    onToggleDislike: () -> Unit
) {
    val brand = LocalStudioBrand.current
    val likeHighlight = if (brand.isDark && activeAccent == brand.brandPrimary) Color(0xFFFFD97D) else activeAccent
    val dislikeHighlight = Color(0xFFEF4444)

    val likeColor by animateColorAsState(
        targetValue = if (isLiked) likeHighlight else MaterialTheme.colorScheme.onSurface,
        animationSpec = tween(durationMillis = 180),
        label = "watch_like_tint"
    )
    val dislikeColor by animateColorAsState(
        targetValue = if (isDisliked) dislikeHighlight else MaterialTheme.colorScheme.onSurface,
        animationSpec = tween(durationMillis = 180),
        label = "watch_dislike_tint"
    )
    val borderColor by animateColorAsState(
        targetValue = when {
            isLiked -> activeAccent.copy(alpha = 0.62f)
            isDisliked -> dislikeHighlight.copy(alpha = 0.52f)
            else -> brand.cardBorderColor
        },
        animationSpec = tween(durationMillis = 180),
        label = "watch_reaction_border"
    )
    val containerColor by animateColorAsState(
        targetValue = when {
            isLiked -> activeAccent.copy(alpha = if (brand.isDark) 0.16f else 0.11f)
            isDisliked -> dislikeHighlight.copy(alpha = if (brand.isDark) 0.14f else 0.09f)
            else -> brand.cardSurfaceBottom
        },
        animationSpec = tween(durationMillis = 180),
        label = "watch_reaction_bg"
    )

    Box(
        modifier = Modifier
            .height(48.dp)
            .testTag("watch_like_dislike_pill"),
        contentAlignment = Alignment.Center
    ) {
        Surface(
            shape = RoundedCornerShape(50),
            color = containerColor,
            border = BorderStroke(1.dp, borderColor),
            shadowElevation = if (brand.isDark) 0.dp else 1.5.dp,
            modifier = Modifier.height(38.dp)
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Row(
                    modifier = Modifier
                        .minimumInteractiveComponentSize()
                        .height(38.dp)
                        .clickable(onClick = onToggleLike)
                        .padding(start = 13.dp, end = 10.dp)
                        .testTag("watch_like_button"),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(5.dp)
                ) {
                    Icon(
                        imageVector = if (isLiked) Icons.Filled.ThumbUp else Icons.Outlined.ThumbUp,
                        contentDescription = if (isLiked) "Remove like" else "Like video",
                        tint = likeColor,
                        modifier = Modifier.size(16.dp)
                    )
                    Text(
                        text = if (isLiked) "Liked" else "Like",
                        style = MaterialTheme.typography.labelMedium,
                        fontWeight = if (isLiked) FontWeight.Bold else FontWeight.SemiBold,
                        color = likeColor,
                        maxLines = 1
                    )
                }

                Box(
                    modifier = Modifier
                        .width(1.dp)
                        .height(18.dp)
                        .background(brand.cardBorderColor)
                )

                Box(
                    modifier = Modifier
                        .minimumInteractiveComponentSize()
                        .height(38.dp)
                        .clickable(onClick = onToggleDislike)
                        .padding(start = 10.dp, end = 13.dp)
                        .testTag("watch_dislike_button"),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = if (isDisliked) Icons.Filled.ThumbDown else Icons.Outlined.ThumbDown,
                        contentDescription = if (isDisliked) "Remove dislike" else "Dislike video",
                        tint = dislikeColor,
                        modifier = Modifier.size(16.dp)
                    )
                }
            }
        }
    }
}

@Composable
private fun WatchActionPill(
    icon: ImageVector,
    label: String,
    isActive: Boolean,
    activeAccent: Color,
    onClick: () -> Unit,
    testTag: String
) {
    val brand = LocalStudioBrand.current
    val activeText = if (brand.isDark && activeAccent == brand.brandPrimary) Color(0xFFFFD97D) else activeAccent
    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(50),
        color = if (isActive) {
            activeAccent.copy(alpha = if (brand.isDark) 0.18f else 0.13f)
        } else {
            brand.cardSurfaceBottom
        },
        border = BorderStroke(
            width = 1.dp,
            color = if (isActive) activeAccent.copy(alpha = 0.60f) else brand.cardBorderColor
        ),
        shadowElevation = if (brand.isDark) 0.dp else 1.5.dp,
        modifier = Modifier
            .minimumInteractiveComponentSize()
            .height(38.dp)
            .testTag(testTag)
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 14.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            Icon(
                imageVector = icon,
                contentDescription = label,
                tint = if (isActive) activeText else MaterialTheme.colorScheme.onSurface,
                modifier = Modifier.size(16.dp)
            )
            Text(
                text = label,
                style = MaterialTheme.typography.labelMedium,
                fontWeight = if (isActive) FontWeight.Bold else FontWeight.SemiBold,
                color = if (isActive) activeText else MaterialTheme.colorScheme.onSurface,
                maxLines = 1
            )
        }
    }
}

@Composable
private fun SuggestedVideoCardRow(
    item: ArchiveItem,
    isResolving: Boolean,
    onClick: () -> Unit
) {
    val brand = LocalStudioBrand.current
    val accent = brand.brandPrimary
    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(16.dp),
        color = brand.cardSurfaceBottom,
        border = BorderStroke(
            width = 1.dp,
            color = if (isResolving) accent.copy(alpha = 0.72f) else brand.cardBorderColor
        ),
        shadowElevation = if (brand.isDark) 0.dp else 2.dp,
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp)
            .testTag("suggested_video_${item.identifier}")
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(10.dp),
            horizontalArrangement = Arrangement.spacedBy(12.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Box(
                modifier = Modifier
                    .width(142.dp)
                    .aspectRatio(16f / 9f)
                    .clip(RoundedCornerShape(11.dp))
                    .background(Color(0xFF1B2232))
            ) {
                AsyncImage(
                    model = item.thumbnailUrl,
                    contentDescription = item.title,
                    contentScale = ContentScale.Crop,
                    modifier = Modifier.fillMaxSize()
                )

                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(34.dp)
                        .align(Alignment.BottomCenter)
                        .background(
                            Brush.verticalGradient(
                                listOf(Color.Transparent, Color.Black.copy(alpha = 0.78f))
                            )
                        )
                )

                if (isResolving) {
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .background(Color.Black.copy(alpha = 0.56f)),
                        contentAlignment = Alignment.Center
                    ) {
                        CircularProgressIndicator(
                            color = accent,
                            strokeWidth = 2.5.dp,
                            modifier = Modifier.size(24.dp)
                        )
                    }
                } else {
                    Box(
                        modifier = Modifier
                            .align(Alignment.Center)
                            .size(30.dp)
                            .clip(CircleShape)
                            .background(Color.Black.copy(alpha = 0.58f))
                            .border(1.dp, Color(0xFFF5B749).copy(alpha = 0.65f), CircleShape),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = Icons.Default.PlayArrow,
                            contentDescription = "Play suggested video",
                            tint = Color(0xFFFFD97D),
                            modifier = Modifier.size(18.dp)
                        )
                    }
                }

                val year = item.date?.take(4)?.takeIf { it.length == 4 && it.all(Char::isDigit) }
                val cornerBadge = item.duration?.takeIf { it.isNotBlank() } ?: year
                if (cornerBadge != null) {
                    Surface(
                        shape = RoundedCornerShape(6.dp),
                        color = Color(0xE00A0D13),
                        modifier = Modifier
                            .align(Alignment.BottomEnd)
                            .padding(5.dp)
                    ) {
                        Text(
                            text = cornerBadge,
                            style = MaterialTheme.typography.labelSmall,
                            fontSize = 9.5.sp,
                            fontWeight = FontWeight.Bold,
                            color = Color.White,
                            modifier = Modifier.padding(horizontal = 5.5.dp, vertical = 2.dp)
                        )
                    }
                }
            }

            val cleanSuggestedTitle = remember(item.title) {
                cleanWatchVideoTitle(item.title)
            }
            val cleanSuggestedCreator = remember(item.creator, item.collection) {
                cleanWatchCreatorName(
                    rawCreator = item.creator,
                    fallbackCollections = item.collection
                )
            }
            Column(
                modifier = Modifier.weight(1f),
                verticalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                Text(
                    text = cleanSuggestedTitle,
                    style = MaterialTheme.typography.bodyMedium,
                    fontWeight = FontWeight.SemiBold,
                    color = MaterialTheme.colorScheme.onSurface,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis,
                    lineHeight = 18.sp
                )

                Text(
                    text = cleanSuggestedCreator,
                    style = MaterialTheme.typography.labelSmall,
                    fontWeight = FontWeight.SemiBold,
                    color = accent,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )

                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(5.dp)
                ) {
                    Icon(
                        imageVector = Icons.Default.Visibility,
                        contentDescription = null,
                        tint = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.72f),
                        modifier = Modifier.size(12.dp)
                    )
                    Text(
                        text = if (item.downloads > 0) {
                            "${formatWatchCompactViews(item.downloads)} views"
                        } else {
                            "Archive Video"
                        },
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }
        }
    }
}

@Composable
private fun SuggestedVideoSkeletonRow() {
    val brand = LocalStudioBrand.current
    val shimmerFill = MaterialTheme.colorScheme.onSurface.copy(alpha = if (brand.isDark) 0.08f else 0.07f)
    Surface(
        shape = RoundedCornerShape(16.dp),
        color = brand.cardSurfaceBottom,
        border = BorderStroke(1.dp, brand.cardBorderColor),
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp)
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(10.dp),
            horizontalArrangement = Arrangement.spacedBy(12.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Box(
                modifier = Modifier
                    .width(142.dp)
                    .aspectRatio(16f / 9f)
                    .clip(RoundedCornerShape(11.dp))
                    .background(shimmerFill)
            )
            Column(
                modifier = Modifier.weight(1f),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth(0.92f)
                        .height(14.dp)
                        .clip(RoundedCornerShape(6.dp))
                        .background(shimmerFill)
                )
                Box(
                    modifier = Modifier
                        .fillMaxWidth(0.65f)
                        .height(12.dp)
                        .clip(RoundedCornerShape(6.dp))
                        .background(shimmerFill)
                )
                Box(
                    modifier = Modifier
                        .fillMaxWidth(0.45f)
                        .height(10.dp)
                        .clip(RoundedCornerShape(6.dp))
                        .background(shimmerFill)
                )
            }
        }
    }
}

private fun formatWatchCompactViews(count: Long): String {
    return when {
        count >= 1_000_000L -> String.format(Locale.US, "%.1fM", count / 1_000_000.0)
        count >= 1_000L -> String.format(Locale.US, "%.1fK", count / 1_000.0)
        else -> count.toString()
    }
}

private fun limitWatchCreatorName(name: String, maxChars: Int = 22): String {
    val trimmed = name.trim()
    if (trimmed.length <= maxChars) return trimmed
    return trimmed.take(maxChars - 1).trimEnd() + "…"
}
