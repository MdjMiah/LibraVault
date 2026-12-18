package com.example.presentation.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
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
import androidx.compose.material.icons.automirrored.filled.ViewList
import androidx.compose.material.icons.filled.Audiotrack
import androidx.compose.material.icons.filled.Bookmark
import androidx.compose.material.icons.filled.BookmarkBorder
import androidx.compose.material.icons.filled.Download
import androidx.compose.material.icons.filled.Folder
import androidx.compose.material.icons.filled.GridView
import androidx.compose.material.icons.filled.Headphones
import androidx.compose.material.icons.filled.Image
import androidx.compose.material.icons.filled.InstallMobile
import androidx.compose.material.icons.filled.MenuBook
import androidx.compose.material.icons.filled.Movie
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Schedule
import androidx.compose.material.icons.filled.Terminal
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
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
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import coil.compose.AsyncImage
import com.example.ArchiveMelaApplication
import com.example.domain.model.ArchiveItem
import com.example.presentation.player.cleanWatchCreatorName
import com.example.presentation.player.cleanWatchVideoTitle
import com.example.ui.theme.LocalStudioBrand
import com.example.ui.theme.MediaAudioAccent
import com.example.ui.theme.MediaImageAccent
import com.example.ui.theme.MediaSoftwareAccent
import com.example.ui.theme.MediaTextAccent
import com.example.ui.theme.MediaVideoAccent
import com.example.ui.theme.StudioTextStyles
import kotlinx.coroutines.flow.MutableStateFlow

@Composable
fun ArchiveItemCard(
    item: ArchiveItem,
    onClick: () -> Unit,
    onBookmarkToggle: (() -> Unit)? = null,
    modifier: Modifier = Modifier,
    isLarge: Boolean = false
) {
    val brand = LocalStudioBrand.current
    val context = LocalContext.current
    val downloadHelper = remember(context) {
        (context.applicationContext as? ArchiveMelaApplication)?.downloadHelper
    }
    val emptySetFlow = remember { MutableStateFlow<Set<String>>(emptySet()) }
    val downloadedIds by (downloadHelper?.downloadedIdentifiers ?: emptySetFlow)
        .collectAsStateWithLifecycle()
    val downloadedBookKeys by (downloadHelper?.downloadedBookTitleKeys ?: emptySetFlow)
        .collectAsStateWithLifecycle()
    val isDownloaded = remember(item.identifier, item.title, downloadedIds, downloadedBookKeys, downloadHelper) {
        val idKey = item.identifier.trim().lowercase()
        when {
            idKey.isNotBlank() && idKey in downloadedIds -> true
            downloadHelper != null && downloadedBookKeys.isNotEmpty() -> {
                val titleKey = downloadHelper.normalizeTitleKey(item.title)
                titleKey.isNotBlank() && titleKey in downloadedBookKeys
            }
            else -> false
        }
    }

    Card(
        modifier = modifier
            .testTag("archive_item_${item.identifier}")
            .fillMaxWidth()
            .studioPressScale(pressedScale = 0.975f)
            .clickable(onClick = onClick),
        shape = RoundedCornerShape(18.dp),
        colors = CardDefaults.cardColors(
            containerColor = brand.cardSurfaceBottom
        ),
        elevation = CardDefaults.cardElevation(
            defaultElevation = if (brand.isDark) 0.dp else 3.dp,
            pressedElevation = if (brand.isDark) 0.dp else 5.dp
        )
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(18.dp))
                .background(brand.cardSurfaceBrush)
                .studioGlassBevel(
                    cornerRadius = 18.dp,
                    accentColor = if (item.isBookmarked) brand.brandPrimary else null
                )
        ) {
            if (isLarge) {
                LargeCardContent(item = item, onBookmarkToggle = onBookmarkToggle)
            } else {
                CompactCardContent(
                    item = item,
                    onClick = onClick,
                    onBookmarkToggle = onBookmarkToggle,
                    isDownloaded = isDownloaded
                )
            }
        }
    }
}

@Composable
private fun CompactCardContent(
    item: ArchiveItem,
    onClick: () -> Unit,
    onBookmarkToggle: (() -> Unit)?,
    isDownloaded: Boolean
) {
    when (item.mediatype?.trim()?.lowercase()) {
        "audio", "etree" -> AudioHorizontalCardContent(
            item = item,
            onClick = onClick,
            onBookmarkToggle = onBookmarkToggle,
            isDownloaded = isDownloaded
        )
        "image" -> ImageHorizontalCardContent(item = item, onBookmarkToggle = onBookmarkToggle)
        "movies", "video" -> VideoHorizontalCardContent(
            item = item,
            onClick = onClick,
            onBookmarkToggle = onBookmarkToggle,
            isDownloaded = isDownloaded
        )
        "software" -> SoftwareHorizontalCardContent(
            item = item,
            onClick = onClick,
            onBookmarkToggle = onBookmarkToggle,
            isDownloaded = isDownloaded
        )
        else -> BookHorizontalCardContent(
            item = item,
            onClick = onClick,
            onBookmarkToggle = onBookmarkToggle,
            isDownloaded = isDownloaded
        )
    }
}

/**
 * Compact Spotify / Audible Studio horizontal card for Audio & Audiobooks.
 * Full-height edge-to-edge borderless artwork with compact top-left Save icon
 * and right-side Play action button (turns green when downloaded offline).
 */
@Composable
private fun AudioHorizontalCardContent(
    item: ArchiveItem,
    onClick: () -> Unit,
    onBookmarkToggle: (() -> Unit)?,
    isDownloaded: Boolean
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .height(104.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Box(
            modifier = Modifier
                .width(86.dp)
                .fillMaxHeight()
                .background(MediaAudioAccent.copy(alpha = 0.12f))
        ) {
            StudioItemCoverImage(
                identifier = item.identifier,
                title = item.title,
                creator = item.creator,
                mediatype = item.mediatype,
                thumbnailUrl = item.thumbnailUrl,
                year = item.date,
                modifier = Modifier.fillMaxSize()
            )
            if (onBookmarkToggle != null) {
                ThumbnailBookmarkButton(
                    item = item,
                    accentColor = MediaAudioAccent,
                    onBookmarkToggle = onBookmarkToggle,
                    modifier = Modifier.align(Alignment.TopStart)
                )
            }
        }

        Column(
            modifier = Modifier
                .weight(1f)
                .fillMaxHeight()
                .padding(start = 12.dp, end = 4.dp, top = 8.dp, bottom = 8.dp),
            verticalArrangement = Arrangement.Center
        ) {
            Text(
                text = cleanWatchVideoTitle(item.title),
                style = StudioTextStyles.cardHeading.copy(lineHeight = 17.5.sp),
                color = MaterialTheme.colorScheme.onSurface,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis
            )

            item.creator?.takeIf { it.isNotBlank() }?.let { creator ->
                Spacer(modifier = Modifier.height(3.dp))
                Text(
                    text = cleanWatchCreatorName(creator),
                    style = MaterialTheme.typography.bodySmall.copy(lineHeight = 15.sp),
                    fontWeight = FontWeight.SemiBold,
                    color = MediaAudioAccent,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }

            Spacer(modifier = Modifier.height(4.dp))
            CardMetadataPillsRow(
                date = item.date,
                downloads = item.downloads,
                accentColor = MediaAudioAccent
            )
        }

        Box(modifier = Modifier.padding(end = 6.dp)) {
            CardMediaActionButton(
                icon = Icons.Default.PlayArrow,
                contentDescription = if (isDownloaded) "Play offline audio" else "Play audio",
                accentColor = MediaAudioAccent,
                isDownloaded = isDownloaded,
                onClick = onClick,
                testTag = "media_action_${item.identifier}"
            )
        }
    }
}

/**
 * Compact Editorial Gallery card for Images: sleek borderless edge-to-edge photo showcase on top
 * with crisp compact metadata strip below.
 */
@Composable
private fun ImageHorizontalCardContent(
    item: ArchiveItem,
    onBookmarkToggle: (() -> Unit)?
) {
    Column(modifier = Modifier.fillMaxWidth()) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(144.dp)
                .background(MediaImageAccent.copy(alpha = 0.12f))
        ) {
            StudioItemCoverImage(
                identifier = item.identifier,
                title = item.title,
                creator = item.creator,
                mediatype = item.mediatype,
                thumbnailUrl = item.thumbnailUrl,
                year = item.date,
                modifier = Modifier.fillMaxSize()
            )
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(
                        Brush.verticalGradient(
                            colors = listOf(
                                Color.Black.copy(alpha = 0.20f),
                                Color.Transparent,
                                Color.Black.copy(alpha = 0.40f)
                            )
                        )
                    )
            )
            MediaTypeBadge(
                mediatype = item.mediatype,
                modifier = Modifier
                    .align(Alignment.TopStart)
                    .padding(8.dp)
            )
            if (onBookmarkToggle != null) {
                Box(
                    modifier = Modifier
                        .align(Alignment.TopEnd)
                        .padding(8.dp)
                ) {
                    CardBookmarkCircleButton(
                        item = item,
                        accentColor = MediaImageAccent,
                        onBookmarkToggle = onBookmarkToggle,
                        overMedia = true
                    )
                }
            }
        }

        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 12.dp, vertical = 8.dp),
            verticalArrangement = Arrangement.spacedBy(3.dp)
        ) {
            Text(
                text = cleanWatchVideoTitle(item.title),
                style = StudioTextStyles.cardHeading,
                color = MaterialTheme.colorScheme.onSurface,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )

            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                item.creator?.takeIf { it.isNotBlank() }?.let { creator ->
                    Text(
                        text = cleanWatchCreatorName(creator),
                        style = MaterialTheme.typography.bodySmall,
                        fontWeight = FontWeight.SemiBold,
                        color = MediaImageAccent,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.weight(1f, fill = false)
                    )
                }
                CardMetadataPillsRow(
                    date = item.date,
                    downloads = item.downloads,
                    accentColor = MediaImageAccent
                )
            }
        }
    }
}

/**
 * Compact YouTube Cinema style horizontal card for Video & Movies with full-height borderless thumbnail,
 * compact top-left Save icon, and right-side Play action button (turns green when downloaded offline).
 */
@Composable
private fun VideoHorizontalCardContent(
    item: ArchiveItem,
    onClick: () -> Unit,
    onBookmarkToggle: (() -> Unit)?,
    isDownloaded: Boolean
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .height(104.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Box(
            modifier = Modifier
                .width(118.dp)
                .fillMaxHeight()
                .background(Color(0xFF141822))
        ) {
            StudioItemCoverImage(
                identifier = item.identifier,
                title = item.title,
                creator = item.creator,
                mediatype = item.mediatype,
                thumbnailUrl = item.thumbnailUrl,
                year = item.date,
                modifier = Modifier.fillMaxSize()
            )
            if (onBookmarkToggle != null) {
                ThumbnailBookmarkButton(
                    item = item,
                    accentColor = MediaVideoAccent,
                    onBookmarkToggle = onBookmarkToggle,
                    modifier = Modifier.align(Alignment.TopStart)
                )
            }
        }

        Column(
            modifier = Modifier
                .weight(1f)
                .fillMaxHeight()
                .padding(start = 12.dp, end = 4.dp, top = 8.dp, bottom = 8.dp),
            verticalArrangement = Arrangement.Center
        ) {
            Text(
                text = cleanWatchVideoTitle(item.title),
                style = StudioTextStyles.cardHeading.copy(lineHeight = 17.5.sp),
                color = MaterialTheme.colorScheme.onSurface,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis
            )

            item.creator?.takeIf { it.isNotBlank() }?.let { creator ->
                Spacer(modifier = Modifier.height(3.dp))
                Text(
                    text = cleanWatchCreatorName(creator),
                    style = MaterialTheme.typography.bodySmall.copy(lineHeight = 15.sp),
                    fontWeight = FontWeight.SemiBold,
                    color = MediaVideoAccent,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }

            Spacer(modifier = Modifier.height(4.dp))
            CardMetadataPillsRow(
                date = item.date,
                downloads = item.downloads,
                accentColor = MediaVideoAccent
            )
        }

        Box(modifier = Modifier.padding(end = 6.dp)) {
            CardMediaActionButton(
                icon = Icons.Default.PlayArrow,
                contentDescription = if (isDownloaded) "Play offline video" else "Play video",
                accentColor = MediaVideoAccent,
                isDownloaded = isDownloaded,
                onClick = onClick,
                testTag = "media_action_${item.identifier}"
            )
        }
    }
}

/**
 * Compact App / APK & Software horizontal card with full-height borderless icon/cover tile,
 * compact top-left Save icon, and right-side Install action button (turns green when downloaded offline).
 */
@Composable
private fun SoftwareHorizontalCardContent(
    item: ArchiveItem,
    onClick: () -> Unit,
    onBookmarkToggle: (() -> Unit)?,
    isDownloaded: Boolean
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .height(104.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Box(
            modifier = Modifier
                .width(86.dp)
                .fillMaxHeight()
                .background(MediaSoftwareAccent.copy(alpha = 0.12f))
        ) {
            StudioItemCoverImage(
                identifier = item.identifier,
                title = item.title,
                creator = item.creator,
                mediatype = item.mediatype,
                thumbnailUrl = item.thumbnailUrl,
                year = item.date,
                modifier = Modifier.fillMaxSize()
            )
            if (onBookmarkToggle != null) {
                ThumbnailBookmarkButton(
                    item = item,
                    accentColor = MediaSoftwareAccent,
                    onBookmarkToggle = onBookmarkToggle,
                    modifier = Modifier.align(Alignment.TopStart)
                )
            }
        }

        Column(
            modifier = Modifier
                .weight(1f)
                .fillMaxHeight()
                .padding(start = 12.dp, end = 4.dp, top = 8.dp, bottom = 8.dp),
            verticalArrangement = Arrangement.Center
        ) {
            Text(
                text = cleanWatchVideoTitle(item.title),
                style = StudioTextStyles.cardHeading.copy(lineHeight = 17.5.sp),
                color = MaterialTheme.colorScheme.onSurface,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis
            )

            item.creator?.takeIf { it.isNotBlank() }?.let { creator ->
                Spacer(modifier = Modifier.height(3.dp))
                Text(
                    text = cleanWatchCreatorName(creator),
                    style = MaterialTheme.typography.bodySmall.copy(lineHeight = 15.sp),
                    fontWeight = FontWeight.SemiBold,
                    color = MediaSoftwareAccent,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }

            Spacer(modifier = Modifier.height(4.dp))
            CardMetadataPillsRow(
                date = item.date,
                downloads = item.downloads,
                accentColor = MediaSoftwareAccent
            )
        }

        Box(modifier = Modifier.padding(end = 6.dp)) {
            CardMediaActionButton(
                icon = Icons.Default.InstallMobile,
                contentDescription = if (isDownloaded) "App downloaded — install" else "Install app",
                accentColor = MediaSoftwareAccent,
                isDownloaded = isDownloaded,
                onClick = onClick,
                testTag = "media_action_${item.identifier}"
            )
        }
    }
}

/**
 * Compact Editorial horizontal card for Books & Texts with full-height edge-to-edge borderless cover,
 * compact top-left Save icon (no bottom text badge), and right-side Read Book icon (turns green when downloaded).
 */
@Composable
private fun BookHorizontalCardContent(
    item: ArchiveItem,
    onClick: () -> Unit,
    onBookmarkToggle: (() -> Unit)?,
    isDownloaded: Boolean
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .height(108.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Box(
            modifier = Modifier
                .width(76.dp)
                .fillMaxHeight()
                .background(MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.5f))
        ) {
            StudioItemCoverImage(
                identifier = item.identifier,
                title = item.title,
                creator = item.creator,
                mediatype = item.mediatype,
                thumbnailUrl = item.thumbnailUrl,
                year = item.date,
                modifier = Modifier.fillMaxSize()
            )
            // Subtle book spine crease along the left edge
            Box(
                modifier = Modifier
                    .fillMaxHeight()
                    .width(8.dp)
                    .background(
                        Brush.horizontalGradient(
                            colors = listOf(
                                Color.Black.copy(alpha = 0.30f),
                                Color.White.copy(alpha = 0.12f),
                                Color.Transparent
                            )
                        )
                    )
            )
            if (onBookmarkToggle != null) {
                ThumbnailBookmarkButton(
                    item = item,
                    accentColor = MaterialTheme.colorScheme.primary,
                    onBookmarkToggle = onBookmarkToggle,
                    modifier = Modifier.align(Alignment.TopStart)
                )
            }
        }

        Column(
            modifier = Modifier
                .weight(1f)
                .fillMaxHeight()
                .padding(start = 12.dp, end = 4.dp, top = 8.dp, bottom = 8.dp),
            verticalArrangement = Arrangement.Center
        ) {
            Text(
                text = cleanWatchVideoTitle(item.title),
                style = StudioTextStyles.cardHeading.copy(lineHeight = 17.5.sp),
                color = MaterialTheme.colorScheme.onSurface,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis
            )

            item.creator?.takeIf { it.isNotBlank() }?.let { creator ->
                Spacer(modifier = Modifier.height(3.dp))
                Text(
                    text = cleanWatchCreatorName(creator),
                    style = MaterialTheme.typography.bodySmall.copy(lineHeight = 15.sp),
                    fontWeight = FontWeight.SemiBold,
                    color = MaterialTheme.colorScheme.primary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }

            Spacer(modifier = Modifier.height(4.dp))
            CardMetadataPillsRow(
                date = item.date,
                downloads = item.downloads,
                accentColor = MaterialTheme.colorScheme.primary
            )
        }

        Box(modifier = Modifier.padding(end = 6.dp)) {
            CardMediaActionButton(
                icon = Icons.Default.MenuBook,
                contentDescription = if (isDownloaded) "Read offline book" else "Read book",
                accentColor = MaterialTheme.colorScheme.primary,
                isDownloaded = isDownloaded,
                onClick = onClick,
                testTag = "media_action_${item.identifier}"
            )
        }
    }
}

@Composable
private fun CardMetadataPillsRow(
    date: String?,
    downloads: Long,
    accentColor: Color
) {
    val shortYear = date?.take(4)?.takeIf { it.length == 4 && it.all(Char::isDigit) }
        ?: date?.take(10)?.takeIf { it.isNotBlank() }
    if (shortYear == null && downloads <= 0) return

    Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(6.dp)
    ) {
        if (shortYear != null) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier
                    .clip(RoundedCornerShape(7.dp))
                    .background(MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.50f))
                    .padding(horizontal = 6.dp, vertical = 2.5.dp)
            ) {
                Icon(
                    imageVector = Icons.Default.Schedule,
                    contentDescription = "Date",
                    modifier = Modifier.size(11.dp),
                    tint = MaterialTheme.colorScheme.onSurfaceVariant
                )
                Spacer(modifier = Modifier.width(3.dp))
                Text(
                    text = shortYear,
                    style = StudioTextStyles.monoPill,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }

        if (downloads > 0) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier
                    .clip(RoundedCornerShape(7.dp))
                    .background(accentColor.copy(alpha = 0.13f))
                    .padding(horizontal = 6.dp, vertical = 2.5.dp)
            ) {
                Icon(
                    imageVector = Icons.Default.Download,
                    contentDescription = "Downloads",
                    modifier = Modifier.size(11.dp),
                    tint = accentColor
                )
                Spacer(modifier = Modifier.width(3.dp))
                Text(
                    text = formatCount(downloads),
                    style = StudioTextStyles.monoPill,
                    color = accentColor
                )
            }
        }
    }
}

@Composable
private fun ThumbnailBookmarkButton(
    item: ArchiveItem,
    accentColor: Color,
    onBookmarkToggle: () -> Unit,
    modifier: Modifier = Modifier
) {
    val (bmScale, bmTint) = rememberStudioToggleFeedback(
        isActive = item.isBookmarked,
        activeColor = accentColor,
        inactiveColor = Color.White
    )
    IconButton(
        onClick = onBookmarkToggle,
        modifier = modifier
            .studioPressScale(0.88f)
            .testTag("bookmark_toggle_${item.identifier}")
    ) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(start = 5.dp, top = 5.dp),
            contentAlignment = Alignment.TopStart
        ) {
            Box(
                modifier = Modifier
                    .size(25.dp)
                    .clip(CircleShape)
                    .background(
                        if (item.isBookmarked) {
                            Color.Black.copy(alpha = 0.74f)
                        } else {
                            Color.Black.copy(alpha = 0.48f)
                        }
                    )
                    .border(
                        width = 0.8.dp,
                        color = if (item.isBookmarked) {
                            accentColor.copy(alpha = 0.85f)
                        } else {
                            Color.White.copy(alpha = 0.28f)
                        },
                        shape = CircleShape
                    ),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = if (item.isBookmarked) Icons.Default.Bookmark else Icons.Default.BookmarkBorder,
                    contentDescription = if (item.isBookmarked) "Remove Bookmark" else "Add Bookmark",
                    tint = bmTint,
                    modifier = Modifier
                        .size(14.dp)
                        .graphicsLayer {
                            scaleX = bmScale
                            scaleY = bmScale
                        }
                )
            }
        }
    }
}

@Composable
private fun CardMediaActionButton(
    icon: ImageVector,
    contentDescription: String,
    accentColor: Color,
    isDownloaded: Boolean,
    onClick: () -> Unit,
    testTag: String
) {
    val brand = LocalStudioBrand.current
    val downloadedGreen = Color(0xFF10B981)
    val effectiveAccent = if (isDownloaded) downloadedGreen else accentColor
    val containerBg = effectiveAccent.copy(
        alpha = when {
            isDownloaded && brand.isDark -> 0.22f
            isDownloaded -> 0.15f
            brand.isDark -> 0.16f
            else -> 0.12f
        }
    )
    val borderColor = effectiveAccent.copy(alpha = if (isDownloaded) 0.55f else 0.28f)

    IconButton(
        onClick = onClick,
        modifier = Modifier
            .studioPressScale(0.88f)
            .testTag(testTag)
    ) {
        Box(
            modifier = Modifier
                .size(38.dp)
                .clip(CircleShape)
                .background(containerBg)
                .border(width = 1.dp, color = borderColor, shape = CircleShape),
            contentAlignment = Alignment.Center
        ) {
            Icon(
                imageVector = icon,
                contentDescription = contentDescription,
                tint = effectiveAccent,
                modifier = Modifier.size(20.dp)
            )
        }
    }
}

@Composable
private fun CardBookmarkCircleButton(
    item: ArchiveItem,
    accentColor: Color,
    onBookmarkToggle: () -> Unit,
    overMedia: Boolean = false
) {
    val (bmScale, bmTint) = rememberStudioToggleFeedback(
        isActive = item.isBookmarked,
        activeColor = accentColor,
        inactiveColor = if (overMedia) MaterialTheme.colorScheme.onSurface else MaterialTheme.colorScheme.onSurfaceVariant
    )
    IconButton(
        onClick = onBookmarkToggle,
        modifier = Modifier
            .studioPressScale(0.88f)
            .testTag("bookmark_toggle_${item.identifier}")
    ) {
        Box(
            modifier = Modifier
                .size(38.dp)
                .clip(CircleShape)
                .background(
                    when {
                        overMedia -> MaterialTheme.colorScheme.surface.copy(alpha = 0.90f)
                        item.isBookmarked -> accentColor.copy(alpha = 0.16f)
                        else -> MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.55f)
                    }
                ),
            contentAlignment = Alignment.Center
        ) {
            Icon(
                imageVector = if (item.isBookmarked) Icons.Default.Bookmark else Icons.Default.BookmarkBorder,
                contentDescription = if (item.isBookmarked) "Remove Bookmark" else "Add Bookmark",
                tint = bmTint,
                modifier = Modifier
                    .size(19.dp)
                    .graphicsLayer {
                        scaleX = bmScale
                        scaleY = bmScale
                    }
            )
        }
    }
}

@Composable
private fun LargeCardContent(
    item: ArchiveItem,
    onBookmarkToggle: (() -> Unit)?
) {
    Column(modifier = Modifier.fillMaxWidth()) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(180.dp)
                .background(MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.5f))
        ) {
            StudioItemCoverImage(
                identifier = item.identifier,
                title = item.title,
                creator = item.creator,
                mediatype = item.mediatype,
                thumbnailUrl = item.thumbnailUrl,
                year = item.date,
                modifier = Modifier.fillMaxSize()
            )
            // Gradient Overlay
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(
                        Brush.verticalGradient(
                            colors = listOf(
                                Color.Black.copy(alpha = 0.25f),
                                Color.Transparent,
                                Color.Black.copy(alpha = 0.6f)
                            )
                        )
                    )
            )

            MediaTypeBadge(
                mediatype = item.mediatype,
                modifier = Modifier
                    .align(Alignment.TopStart)
                    .padding(10.dp)
            )

            if (onBookmarkToggle != null) {
                val (bmScale, bmTint) = rememberStudioToggleFeedback(
                    isActive = item.isBookmarked,
                    activeColor = MaterialTheme.colorScheme.primary,
                    inactiveColor = MaterialTheme.colorScheme.onSurface
                )
                Surface(
                    shape = CircleShape,
                    color = MaterialTheme.colorScheme.surface.copy(alpha = 0.90f),
                    shadowElevation = 2.dp,
                    modifier = Modifier
                        .align(Alignment.TopEnd)
                        .padding(10.dp)
                        .studioPressScale(0.88f)
                ) {
                    IconButton(
                        onClick = onBookmarkToggle,
                        modifier = Modifier.size(36.dp)
                    ) {
                        Icon(
                            imageVector = if (item.isBookmarked) Icons.Default.Bookmark else Icons.Default.BookmarkBorder,
                            contentDescription = "Bookmark",
                            tint = bmTint,
                            modifier = Modifier
                                .size(18.dp)
                                .graphicsLayer {
                                    scaleX = bmScale
                                    scaleY = bmScale
                                }
                        )
                    }
                }
            }

            // Bottom download badge if available
            if (item.downloads > 0) {
                Surface(
                    shape = RoundedCornerShape(8.dp),
                    color = Color.Black.copy(alpha = 0.65f),
                    modifier = Modifier
                        .align(Alignment.BottomEnd)
                        .padding(8.dp)
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 7.dp, vertical = 3.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Icon(
                            imageVector = Icons.Default.Download,
                            contentDescription = "Downloads",
                            modifier = Modifier.size(11.dp),
                            tint = Color.White
                        )
                        Spacer(modifier = Modifier.width(3.dp))
                        Text(
                            text = formatCount(item.downloads),
                            style = MaterialTheme.typography.labelSmall,
                            color = Color.White
                        )
                    }
                }
            }
        }

        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            Text(
                text = item.title,
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.Bold,
                color = MaterialTheme.colorScheme.onSurface,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis
            )

            item.creator?.let {
                Text(
                    text = it,
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.primary,
                    fontWeight = FontWeight.Medium,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }

            item.description?.let {
                Text(
                    text = it,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis
                )
            }
        }
    }
}

@Composable
fun MediaTypeBadge(mediatype: String?, modifier: Modifier = Modifier) {
    val (icon, label) = getMediaIconAndLabel(mediatype)
    val badgeAccent = getMediaAccentColor(mediatype, MaterialTheme.colorScheme.primary)
    Surface(
        shape = RoundedCornerShape(8.dp),
        color = MaterialTheme.colorScheme.surface.copy(alpha = 0.94f),
        border = androidx.compose.foundation.BorderStroke(0.8.dp, badgeAccent.copy(alpha = 0.35f)),
        shadowElevation = 2.dp,
        modifier = modifier
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 7.dp, vertical = 3.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(4.dp)
        ) {
            Icon(
                imageVector = icon,
                contentDescription = label,
                modifier = Modifier.size(12.dp),
                tint = badgeAccent
            )
            Text(
                text = label,
                style = MaterialTheme.typography.labelSmall,
                fontWeight = FontWeight.SemiBold,
                color = MaterialTheme.colorScheme.onSurface,
                maxLines = 1,
                softWrap = false,
                overflow = TextOverflow.Ellipsis
            )
        }
    }
}

private fun getMediaAccentColor(mediatype: String?, fallback: Color): Color {
    return when (mediatype?.lowercase()) {
        "texts" -> MediaTextAccent
        "audio" -> MediaAudioAccent
        "movies", "video" -> MediaVideoAccent
        "image" -> MediaImageAccent
        "software" -> MediaSoftwareAccent
        else -> fallback
    }
}

fun getMediaIconAndLabel(mediatype: String?): Pair<ImageVector, String> {
    return when (mediatype?.lowercase()) {
        "texts" -> Pair(Icons.Default.MenuBook, "Book")
        "audio" -> Pair(Icons.Default.Audiotrack, "Audio")
        "movies", "video" -> Pair(Icons.Default.Movie, "Video")
        "image" -> Pair(Icons.Default.Image, "Image")
        "software" -> Pair(Icons.Default.InstallMobile, "App")
        "collection" -> Pair(Icons.Default.Folder, "Collection")
        else -> Pair(Icons.Default.Folder, mediatype?.replaceFirstChar { it.uppercase() } ?: "Item")
    }
}

@Composable
fun ArchiveItemGridCard(
    item: ArchiveItem,
    onClick: () -> Unit,
    onBookmarkToggle: (() -> Unit)? = null,
    modifier: Modifier = Modifier
) {
    val brand = LocalStudioBrand.current
    Card(
        modifier = modifier
            .testTag("archive_grid_item_${item.identifier}")
            .fillMaxWidth()
            .studioPressScale(pressedScale = 0.97f)
            .clickable(onClick = onClick),
        shape = RoundedCornerShape(18.dp),
        colors = CardDefaults.cardColors(
            containerColor = brand.cardSurfaceBottom
        ),
        elevation = CardDefaults.cardElevation(
            defaultElevation = if (brand.isDark) 0.dp else 3.dp,
            pressedElevation = if (brand.isDark) 0.dp else 5.dp
        )
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(brand.cardSurfaceBrush)
                .studioGlassBevel(
                    cornerRadius = 18.dp,
                    accentColor = if (item.isBookmarked) brand.brandPrimary else null
                )
        ) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(172.dp)
                    .background(MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.5f))
            ) {
                StudioItemCoverImage(
                    identifier = item.identifier,
                    title = item.title,
                    creator = item.creator,
                    mediatype = item.mediatype,
                    thumbnailUrl = item.thumbnailUrl,
                    year = item.date,
                    modifier = Modifier.fillMaxSize()
                )
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(
                            Brush.verticalGradient(
                                colors = listOf(
                                    Color.Black.copy(alpha = 0.18f),
                                    Color.Transparent,
                                    Color.Black.copy(alpha = 0.62f)
                                )
                            )
                        )
                )

                MediaTypeBadge(
                    mediatype = item.mediatype,
                    modifier = Modifier
                        .align(Alignment.TopStart)
                        .padding(8.dp)
                )

                if (onBookmarkToggle != null) {
                    val (bmScale, bmTint) = rememberStudioToggleFeedback(
                        isActive = item.isBookmarked,
                        activeColor = MaterialTheme.colorScheme.primary,
                        inactiveColor = MaterialTheme.colorScheme.onSurface
                    )
                    Surface(
                        shape = CircleShape,
                        color = MaterialTheme.colorScheme.surface.copy(alpha = 0.90f),
                        shadowElevation = 2.dp,
                        modifier = Modifier
                            .align(Alignment.TopEnd)
                            .padding(8.dp)
                            .studioPressScale(0.88f)
                    ) {
                        IconButton(
                            onClick = onBookmarkToggle,
                            modifier = Modifier
                                .size(34.dp)
                                .testTag("grid_bookmark_${item.identifier}")
                        ) {
                            Icon(
                                imageVector = if (item.isBookmarked) Icons.Default.Bookmark else Icons.Default.BookmarkBorder,
                                contentDescription = if (item.isBookmarked) "Remove Bookmark" else "Add Bookmark",
                                tint = bmTint,
                                modifier = Modifier
                                    .size(17.dp)
                                    .graphicsLayer {
                                        scaleX = bmScale
                                        scaleY = bmScale
                                    }
                            )
                        }
                    }
                }

                val yearText = item.date?.take(4)?.takeIf { it.length == 4 && it.all(Char::isDigit) }
                if (item.downloads > 0 || yearText != null) {
                    Row(
                        modifier = Modifier
                            .align(Alignment.BottomStart)
                            .fillMaxWidth()
                            .padding(horizontal = 8.dp, vertical = 6.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        if (yearText != null) {
                            Surface(
                                shape = RoundedCornerShape(6.dp),
                                color = Color.Black.copy(alpha = 0.62f)
                            ) {
                                Text(
                                    text = yearText,
                                    style = MaterialTheme.typography.labelSmall,
                                    color = Color.White,
                                    modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                                )
                            }
                        } else {
                            Spacer(modifier = Modifier.width(1.dp))
                        }

                        if (item.downloads > 0) {
                            Surface(
                                shape = RoundedCornerShape(6.dp),
                                color = Color.Black.copy(alpha = 0.62f)
                            ) {
                                Row(
                                    modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(3.dp)
                                ) {
                                    Icon(
                                        imageVector = Icons.Default.Download,
                                        contentDescription = "Downloads",
                                        modifier = Modifier.size(11.dp),
                                        tint = Color.White
                                    )
                                    Text(
                                        text = formatCount(item.downloads),
                                        style = MaterialTheme.typography.labelSmall,
                                        color = Color.White
                                    )
                                }
                            }
                        }
                    }
                }
            }

            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 11.dp, vertical = 11.dp),
                verticalArrangement = Arrangement.spacedBy(3.dp)
            ) {
                Text(
                    text = cleanWatchVideoTitle(item.title),
                    style = StudioTextStyles.cardHeading,
                    color = MaterialTheme.colorScheme.onSurface,
                    maxLines = 2,
                    minLines = 2,
                    overflow = TextOverflow.Ellipsis
                )

                Text(
                    text = cleanWatchCreatorName(item.creator),
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.primary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
        }
    }
}

@Composable
fun LayoutViewToggle(
    isGridView: Boolean,
    onSelectGridView: (Boolean) -> Unit,
    modifier: Modifier = Modifier,
    testTagPrefix: String = "layout_view"
) {
    val brand = com.example.ui.theme.LocalStudioBrand.current
    val activeBg = brand.brandPrimary.copy(alpha = if (brand.isDark) 0.22f else 0.14f)
    val activeBorder = brand.brandPrimary.copy(alpha = if (brand.isDark) 0.50f else 0.45f)

    Surface(
        shape = RoundedCornerShape(14.dp),
        color = brand.elevatedCardSurface,
        border = androidx.compose.foundation.BorderStroke(
            width = 1.dp,
            color = brand.cardBorderColor
        ),
        shadowElevation = if (brand.isDark) 0.dp else 2.dp,
        modifier = modifier
    ) {
        Row(
            modifier = Modifier.padding(3.dp),
            horizontalArrangement = Arrangement.spacedBy(3.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Surface(
                onClick = { onSelectGridView(true) },
                shape = RoundedCornerShape(10.dp),
                color = if (isGridView) activeBg else Color.Transparent,
                border = if (isGridView) androidx.compose.foundation.BorderStroke(1.dp, activeBorder) else null,
                modifier = Modifier
                    .size(width = 38.dp, height = 32.dp)
                    .testTag("${testTagPrefix}_grid_button")
            ) {
                Box(contentAlignment = Alignment.Center) {
                    Icon(
                        imageVector = Icons.Default.GridView,
                        contentDescription = "2-item Grid View",
                        tint = if (isGridView) brand.brandPrimary else MaterialTheme.colorScheme.onSurfaceVariant,
                        modifier = Modifier.size(18.dp)
                    )
                }
            }

            Surface(
                onClick = { onSelectGridView(false) },
                shape = RoundedCornerShape(10.dp),
                color = if (!isGridView) activeBg else Color.Transparent,
                border = if (!isGridView) androidx.compose.foundation.BorderStroke(1.dp, activeBorder) else null,
                modifier = Modifier
                    .size(width = 38.dp, height = 32.dp)
                    .testTag("${testTagPrefix}_list_button")
            ) {
                Box(contentAlignment = Alignment.Center) {
                    Icon(
                        imageVector = Icons.AutoMirrored.Filled.ViewList,
                        contentDescription = "Single-item List View",
                        tint = if (!isGridView) brand.brandPrimary else MaterialTheme.colorScheme.onSurfaceVariant,
                        modifier = Modifier.size(18.dp)
                    )
                }
            }
        }
    }
}

private fun formatCount(count: Long): String {
    return when {
        count >= 1_000_000 -> String.format("%.1fM", count / 1_000_000.0)
        count >= 1_000 -> String.format("%.1fK", count / 1_000.0)
        else -> count.toString()
    }
}
