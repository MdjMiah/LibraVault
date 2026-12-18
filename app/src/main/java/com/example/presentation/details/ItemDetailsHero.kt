package com.example.presentation.details

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.tween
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
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Bookmark
import androidx.compose.material.icons.filled.BookmarkBorder
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Download
import androidx.compose.material.icons.filled.FolderOpen
import androidx.compose.material.icons.filled.FormatQuote
import androidx.compose.material.icons.filled.KeyboardArrowDown
import androidx.compose.material.icons.filled.MenuBook
import androidx.compose.material.icons.filled.OpenInBrowser
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Share
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.blur
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import com.example.domain.model.ArchiveFile
import com.example.domain.model.ArchiveItem
import com.example.domain.model.FileCategory
import com.example.presentation.components.StudioItemCoverImage
import com.example.presentation.components.studioGlassBevel
import com.example.presentation.components.studioPressScale
import com.example.ui.theme.LocalIsDarkTheme
import com.example.ui.theme.LocalStudioBrand
import com.example.ui.theme.MediaAudioAccent
import com.example.ui.theme.MediaImageAccent
import com.example.ui.theme.MediaSoftwareAccent
import com.example.ui.theme.MediaTextAccent
import com.example.ui.theme.MediaVideoAccent

/**
 * Centered editorial hero showcase inspired by modern publishing & audiobook studios.
 * Renders a softly blurred ambient backdrop with a curved archival paper sweep behind
 * a centered gold-framed cover card, followed by crisp typography and an elevated metadata pill.
 */
@Composable
internal fun EditorialHeroShowcase(
    item: ArchiveItem,
    topInset: Dp,
    onZoomCover: () -> Unit,
    onCreatorClick: ((String) -> Unit)? = null
) {
    val isDark = LocalIsDarkTheme.current
    val brand = LocalStudioBrand.current
    val backgroundColor = MaterialTheme.colorScheme.background
    val backdropHeight = topInset + 162.dp

    Box(modifier = Modifier.fillMaxWidth()) {
        // Soft full-bleed ambient blurred cover backdrop behind status bar, top bar & upper cover
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(backdropHeight)
        ) {
            AsyncImage(
                model = item.thumbnailUrl,
                contentDescription = null,
                contentScale = ContentScale.Crop,
                modifier = Modifier
                    .fillMaxSize()
                    .blur(radius = 28.dp)
                    .alpha(if (isDark) 0.44f else 0.34f)
            )

            // Theme-calibrated atmospheric scrim so light mode stays luminous & dark mode stays deep
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(
                        Brush.verticalGradient(
                            colorStops = if (isDark) {
                                arrayOf(
                                    0.0f to backgroundColor.copy(alpha = 0.56f),
                                    0.45f to backgroundColor.copy(alpha = 0.28f),
                                    0.85f to backgroundColor.copy(alpha = 0.78f),
                                    1.0f to backgroundColor
                                )
                            } else {
                                arrayOf(
                                    0.0f to backgroundColor.copy(alpha = 0.42f),
                                    0.45f to brand.topWashColor.copy(alpha = 0.24f),
                                    0.85f to backgroundColor.copy(alpha = 0.62f),
                                    1.0f to backgroundColor
                                )
                            }
                        )
                    )
            )

            // Subtle curved gallery paper transition sweeping behind the cover card
            Canvas(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(38.dp)
                    .align(Alignment.BottomCenter)
            ) {
                val curvePath = Path().apply {
                    moveTo(0f, 0f)
                    quadraticTo(
                        size.width * 0.5f,
                        size.height * 1.15f,
                        size.width,
                        0f
                    )
                    lineTo(size.width, size.height)
                    lineTo(0f, size.height)
                    close()
                }
                drawPath(path = curvePath, color = backgroundColor)
            }
        }

        // Centered Foreground Editorial Stack
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(top = topInset + 14.dp, bottom = 2.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            val coverShape = RoundedCornerShape(20.dp)
            val goldFrameBrush = Brush.linearGradient(
                listOf(
                    brand.brandHighlight,
                    brand.brandPrimary,
                    brand.brandDeep,
                    brand.brandHighlight
                )
            )

            // Centered Gold-Framed Cover Artwork (tap to zoom; uncluttered by overlay badges)
            Box(
                modifier = Modifier
                    .size(width = 164.dp, height = 186.dp)
                    .studioPressScale(0.97f)
                    .shadow(
                        elevation = if (isDark) 20.dp else 14.dp,
                        shape = coverShape,
                        ambientColor = if (isDark) Color.Black else brand.brandDeep.copy(alpha = 0.28f),
                        spotColor = if (isDark) Color.Black else brand.brandDeep.copy(alpha = 0.28f)
                    )
                    .clip(coverShape)
                    .background(brand.elevatedCardSurface)
                    .border(width = 1.6.dp, brush = goldFrameBrush, shape = coverShape)
                    .clickable(onClick = onZoomCover)
                    .testTag("details_cover_art")
            ) {
                StudioItemCoverImage(
                    item = item,
                    modifier = Modifier.fillMaxSize()
                )
            }

            Spacer(modifier = Modifier.height(16.dp))

            // Compact Format Pill Badge
            EditorialFormatPill(mediatype = item.mediatype)

            Spacer(modifier = Modifier.height(10.dp))

            // Bold Centered Editorial Title
            Text(
                text = item.title,
                style = MaterialTheme.typography.headlineSmall,
                fontWeight = FontWeight.Bold,
                color = MaterialTheme.colorScheme.onBackground,
                textAlign = TextAlign.Center,
                maxLines = 3,
                overflow = TextOverflow.Ellipsis,
                modifier = Modifier
                    .widthIn(max = 520.dp)
                    .padding(horizontal = 24.dp)
            )

            // Clickable Metallic Sovereign Gold Author Pill
            item.creator?.takeIf { it.isNotBlank() }?.let { creator ->
                Spacer(modifier = Modifier.height(10.dp))
                val creatorGradient = Brush.horizontalGradient(
                    listOf(brand.brandDeep, brand.brandPrimary, brand.brandHighlight)
                )
                val creatorTextColor = if (isDark) {
                    MaterialTheme.colorScheme.onPrimary
                } else {
                    Color.White
                }
                Box(
                    modifier = Modifier
                        .padding(horizontal = 24.dp)
                        .studioPressScale(0.96f)
                        .shadow(
                            elevation = if (isDark) 4.dp else 3.dp,
                            shape = RoundedCornerShape(50),
                            ambientColor = brand.brandPrimary.copy(alpha = 0.30f),
                            spotColor = brand.brandPrimary.copy(alpha = 0.30f)
                        )
                        .clip(RoundedCornerShape(50))
                        .background(creatorGradient)
                        .then(
                            if (onCreatorClick != null) {
                                Modifier.clickable { onCreatorClick(creator) }
                            } else {
                                Modifier
                            }
                        )
                        .padding(horizontal = 16.dp, vertical = 6.dp)
                        .testTag("details_creator_chip"),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = creator,
                        style = MaterialTheme.typography.labelLarge,
                        fontWeight = FontWeight.SemiBold,
                        color = creatorTextColor,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }

            // Elevated 3-Column Metadata Pill (Year | Language | Collection / Downloads)
            val metaParts = buildList {
                item.date?.take(4)?.takeIf { it.length == 4 && it.all(Char::isDigit) }?.let { add(it) }
                item.language?.takeIf { it.isNotBlank() }?.let { add(formatLanguageName(it)) }
                item.collection.firstOrNull()?.takeIf { it.isNotBlank() }?.let {
                    add(formatCollectionName(it))
                }
                if (size < 3 && item.downloads > 0) {
                    add("${formatCompactCount(item.downloads)} downloads")
                }
            }.take(3)

            if (metaParts.isNotEmpty()) {
                Spacer(modifier = Modifier.height(14.dp))
                Surface(
                    shape = RoundedCornerShape(50),
                    color = brand.elevatedCardSurface,
                    border = BorderStroke(1.dp, brand.cardBorderColor),
                    shadowElevation = if (isDark) 0.dp else 4.dp,
                    modifier = Modifier.padding(horizontal = 20.dp)
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 18.dp, vertical = 9.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        metaParts.forEachIndexed { index, segment ->
                            if (index > 0) {
                                Box(
                                    modifier = Modifier
                                        .width(1.dp)
                                        .height(13.dp)
                                        .background(MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.85f))
                                )
                            }
                            Text(
                                text = segment,
                                style = MaterialTheme.typography.bodyMedium,
                                fontWeight = FontWeight.Medium,
                                color = MaterialTheme.colorScheme.onSurface,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                                modifier = Modifier.widthIn(max = 136.dp)
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun EditorialFormatPill(mediatype: String?) {
    val (label, pillColor) = when (mediatype?.lowercase()) {
        "audio", "sound", "etree", "audio_book", "podcasts", "music" -> "Audio" to MediaAudioAccent
        "texts", "books", "texts_collection", "periodicals", "journals", "magazine" -> "Book" to MediaTextAccent
        "movies", "video", "film", "animation", "television", "movies_and_films" -> "Video" to MediaVideoAccent
        "image", "photographs", "graphics", "art", "images" -> "Image" to MediaImageAccent
        "software" -> "App" to MediaSoftwareAccent
        else -> (mediatype?.replaceFirstChar { it.uppercase() } ?: "Archive") to MaterialTheme.colorScheme.primary
    }

    Surface(
        shape = RoundedCornerShape(50),
        color = pillColor,
        shadowElevation = 2.dp
    ) {
        Text(
            text = label,
            style = MaterialTheme.typography.labelMedium,
            fontWeight = FontWeight.SemiBold,
            color = Color.White,
            modifier = Modifier.padding(horizontal = 14.dp, vertical = 5.dp)
        )
    }
}

/**
 * Unified Studio Action Dock:
 * - Row 1: Full-width metallic Sovereign Gold gradient Primary CTA button.
 * - Row 2: Balanced 4-column studio quick-action tiles (Download/Web, Save, Share, Cite).
 */
@Composable
internal fun StudioActionDock(
    item: ArchiveItem,
    pdfFile: ArchiveFile?,
    playableFile: ArchiveFile?,
    imageFile: ArchiveFile?,
    primaryDownloadFile: ArchiveFile?,
    savedPdfPageIndex: Int?,
    hasMultipleFiles: Boolean = false,
    availableFilesCount: Int = 0,
    hasReadPrimaryPdf: Boolean = false,
    isBookmarked: Boolean,
    isPrimaryDownloaded: Boolean = false,
    isPrimaryDownloading: Boolean = false,
    onReadPdf: (ArchiveFile) -> Unit,
    onScrollToFiles: (() -> Unit)? = null,
    onOpenAllFiles: (() -> Unit)? = null,
    onPlayMedia: (ArchiveFile) -> Unit,
    onOpenImage: (ArchiveFile) -> Unit,
    onDownloadPrimary: () -> Unit,
    onToggleBookmark: () -> Unit,
    onShare: () -> Unit,
    onCite: () -> Unit,
    onOpenBrowser: () -> Unit
) {
    val isDark = LocalIsDarkTheme.current
    val brand = LocalStudioBrand.current
    val isAudioOrVideoItem = item.mediatype?.lowercase() in listOf(
        "audio", "sound", "etree", "audio_book", "podcasts", "music",
        "movies", "video", "film", "animation", "television", "movies_and_films"
    )
    val showMediaFirst = isAudioOrVideoItem && playableFile != null

    val primaryIcon: ImageVector
    val primaryLabel: String
    val primaryTag: String
    val primaryAction: () -> Unit
    val isPrimaryDownload: Boolean
    val isPdfPrimaryCta: Boolean

    when {
        showMediaFirst || (playableFile != null && pdfFile == null) -> {
            val media = playableFile!!
            primaryIcon = Icons.Default.PlayArrow
            primaryLabel = if (media.category == FileCategory.VIDEO) "Play Video" else "Play Audio"
            primaryTag = "details_play_media_button"
            primaryAction = { onPlayMedia(media) }
            isPrimaryDownload = false
            isPdfPrimaryCta = false
        }
        pdfFile != null -> {
            primaryIcon = Icons.Default.MenuBook
            primaryLabel = if (!hasMultipleFiles && savedPdfPageIndex != null && savedPdfPageIndex > 0) {
                "Resume (Page ${savedPdfPageIndex + 1})"
            } else {
                "Read Book (PDF)"
            }
            primaryTag = "details_read_pdf_button"
            primaryAction = {
                if (hasMultipleFiles && onScrollToFiles != null) {
                    onScrollToFiles()
                } else {
                    onReadPdf(pdfFile)
                }
            }
            isPrimaryDownload = false
            isPdfPrimaryCta = true
        }
        imageFile != null -> {
            primaryIcon = Icons.Default.Visibility
            primaryLabel = "View Image"
            primaryTag = "details_view_image_button"
            primaryAction = { onOpenImage(imageFile) }
            isPrimaryDownload = false
            isPdfPrimaryCta = false
        }
        else -> {
            val sizeSuffix = primaryDownloadFile?.formattedSize
                ?.takeIf { it.isNotBlank() && it != "0 B" }
                ?.let { " ($it)" }
                ?: ""
            primaryIcon = Icons.Default.Download
            primaryLabel = "Download$sizeSuffix"
            primaryTag = "details_download_primary_button"
            primaryAction = onDownloadPrimary
            isPrimaryDownload = true
            isPdfPrimaryCta = false
        }
    }

    val ctaShape = RoundedCornerShape(26.dp)
    val ctaContentColor = if (isDark) MaterialTheme.colorScheme.onPrimary else Color.White
    val ctaGradient = Brush.horizontalGradient(
        listOf(brand.brandDeep, brand.brandPrimary, brand.brandHighlight)
    )
    val readGreen = Color(0xFF16A34A)

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        // Full-Width Metallic Sovereign Gold Primary CTA
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(52.dp)
                .studioPressScale(0.97f)
                .shadow(
                    elevation = if (isDark) 10.dp else 7.dp,
                    shape = ctaShape,
                    ambientColor = brand.brandPrimary.copy(alpha = 0.36f),
                    spotColor = brand.brandPrimary.copy(alpha = 0.36f)
                )
                .clip(ctaShape)
                .background(ctaGradient)
                .border(
                    width = 1.dp,
                    color = Color.White.copy(alpha = if (isDark) 0.22f else 0.34f),
                    shape = ctaShape
                )
                .clickable(onClick = primaryAction)
                .testTag(primaryTag),
            contentAlignment = Alignment.Center
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.Center,
                modifier = Modifier.padding(horizontal = 56.dp)
            ) {
                Icon(
                    imageVector = primaryIcon,
                    contentDescription = null,
                    tint = ctaContentColor,
                    modifier = Modifier.size(22.dp)
                )
                Spacer(modifier = Modifier.width(8.dp))
                Text(
                    text = primaryLabel,
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold,
                    color = ctaContentColor,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }

            // Right-end status badge on Read Book (PDF) button:
            // - Multiple files -> subtle files count & down-scroll indicator
            // - Single book already read -> crisp green checkmark badge
            if (isPdfPrimaryCta) {
                if (hasMultipleFiles && availableFilesCount > 1) {
                    Row(
                        modifier = Modifier
                            .align(Alignment.CenterEnd)
                            .padding(end = 10.dp)
                            .clip(RoundedCornerShape(50))
                            .background(Color.Black.copy(alpha = if (isDark) 0.26f else 0.18f))
                            .padding(horizontal = 9.dp, vertical = 4.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(2.dp)
                    ) {
                        if (hasReadPrimaryPdf) {
                            Box(
                                modifier = Modifier
                                    .size(16.dp)
                                    .clip(CircleShape)
                                    .background(readGreen),
                                contentAlignment = Alignment.Center
                            ) {
                                Icon(
                                    imageVector = Icons.Default.Check,
                                    contentDescription = "Read",
                                    tint = Color.White,
                                    modifier = Modifier.size(11.dp)
                                )
                            }
                            Spacer(modifier = Modifier.width(2.dp))
                        }
                        Text(
                            text = "$availableFilesCount",
                            style = MaterialTheme.typography.labelSmall,
                            fontWeight = FontWeight.Bold,
                            color = Color.White
                        )
                        Icon(
                            imageVector = Icons.Default.KeyboardArrowDown,
                            contentDescription = "Jump to files list",
                            tint = Color.White,
                            modifier = Modifier.size(16.dp)
                        )
                    }
                } else if (hasReadPrimaryPdf) {
                    Box(
                        modifier = Modifier
                            .align(Alignment.CenterEnd)
                            .padding(end = 12.dp)
                            .size(26.dp)
                            .clip(CircleShape)
                            .background(readGreen)
                            .border(1.5.dp, Color.White.copy(alpha = 0.92f), CircleShape)
                            .testTag("details_primary_read_badge"),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = Icons.Default.Check,
                            contentDescription = "Book already read",
                            tint = Color.White,
                            modifier = Modifier.size(16.dp)
                        )
                    }
                }
            }
        }

        // Balanced 4-Column Quick Action Tiles (exact parity with Audiobook Studio Action Tiles)
        val tileMediaAccent = when (item.mediatype?.lowercase()) {
            "texts", "books", "texts_collection", "periodicals", "journals", "magazine" -> MediaTextAccent
            "movies", "video", "film", "animation", "television", "movies_and_films" -> MediaVideoAccent
            "software" -> MediaSoftwareAccent
            else -> brand.brandPrimary
        }

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(9.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            if (!isPrimaryDownload) {
                StudioQuickActionTile(
                    icon = if (isPrimaryDownloaded) Icons.Default.CheckCircle else Icons.Default.Download,
                    label = when {
                        isPrimaryDownloaded -> "Downloaded"
                        isPrimaryDownloading -> "Saving…"
                        else -> "Download"
                    },
                    accent = if (isPrimaryDownloaded) Color(0xFF22C55E) else brand.brandPrimary,
                    onClick = onDownloadPrimary,
                    testTag = "details_download_primary_button",
                    modifier = Modifier.weight(1f)
                )
            } else {
                StudioQuickActionTile(
                    icon = Icons.Default.OpenInBrowser,
                    label = "Web",
                    accent = brand.brandPrimary,
                    onClick = onOpenBrowser,
                    testTag = "details_open_web_button",
                    modifier = Modifier.weight(1f)
                )
            }

            StudioQuickActionTile(
                icon = if (isBookmarked) Icons.Default.Bookmark else Icons.Default.BookmarkBorder,
                label = if (isBookmarked) "Saved" else "Save",
                accent = if (isBookmarked) brand.brandPrimary else tileMediaAccent,
                onClick = onToggleBookmark,
                testTag = "details_save_quick_button",
                modifier = Modifier.weight(1f)
            )

            StudioQuickActionTile(
                icon = Icons.Default.Share,
                label = "Share",
                accent = tileMediaAccent,
                onClick = onShare,
                testTag = "details_share_quick_button",
                modifier = Modifier.weight(1f)
            )

            if (onOpenAllFiles != null && availableFilesCount > 0) {
                StudioQuickActionTile(
                    icon = Icons.Default.FolderOpen,
                    label = "Files",
                    accent = tileMediaAccent,
                    onClick = onOpenAllFiles,
                    testTag = "details_files_quick_button",
                    modifier = Modifier.weight(1f)
                )
            } else {
                StudioQuickActionTile(
                    icon = Icons.Default.FormatQuote,
                    label = "Cite",
                    accent = tileMediaAccent,
                    onClick = onCite,
                    testTag = "details_cite_quick_button",
                    modifier = Modifier.weight(1f)
                )
            }
        }
    }
}

@Composable
private fun StudioQuickActionTile(
    icon: ImageVector,
    label: String,
    accent: Color,
    onClick: () -> Unit,
    testTag: String,
    modifier: Modifier = Modifier
) {
    val brand = LocalStudioBrand.current
    val animatedAccent by animateColorAsState(
        targetValue = accent,
        animationSpec = tween(durationMillis = 200),
        label = "quick_action_accent"
    )

    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(14.dp),
        color = brand.cardSurfaceBottom,
        shadowElevation = if (brand.isDark) 0.dp else 2.dp,
        modifier = modifier
            .height(52.dp)
            .studioPressScale(0.94f)
            .testTag(testTag)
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
                tint = animatedAccent,
                modifier = Modifier.size(18.dp)
            )
            Spacer(modifier = Modifier.height(2.dp))
            Text(
                text = label,
                style = MaterialTheme.typography.labelSmall,
                fontSize = 10.5.sp,
                fontWeight = FontWeight.SemiBold,
                color = MaterialTheme.colorScheme.onSurface,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
    }
}
