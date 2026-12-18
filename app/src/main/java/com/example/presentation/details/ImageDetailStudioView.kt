package com.example.presentation.details

import android.widget.Toast
import androidx.compose.animation.animateColorAsState
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.ExperimentalFoundationApi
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
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Bookmark
import androidx.compose.material.icons.filled.BookmarkBorder
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Collections
import androidx.compose.material.icons.filled.Download
import androidx.compose.material.icons.filled.FolderOpen
import androidx.compose.material.icons.filled.Fullscreen
import androidx.compose.material.icons.filled.Image
import androidx.compose.material.icons.filled.Share
import androidx.compose.material.icons.filled.ZoomIn
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import com.example.core.ads.InlineBannerAd
import com.example.domain.model.ArchiveFile
import com.example.domain.model.ArchiveItem
import com.example.domain.model.FileCategory
import com.example.domain.model.GroupedArchiveFile
import com.example.presentation.components.studioCardCornerGlow
import com.example.presentation.components.studioGlassBevel
import com.example.presentation.components.studioPressScale
import com.example.presentation.player.cleanWatchCreatorName
import com.example.presentation.player.cleanWatchVideoTitle
import com.example.presentation.player.creatorAvatarColors
import com.example.presentation.player.extractCreatorInitials
import com.example.ui.theme.LocalStudioBrand
import com.example.ui.theme.MediaImageAccent
import com.example.ui.theme.StudioTextStyles
import kotlinx.coroutines.launch

/**
 * Pinterest / Museum Art Gallery Studio View for Image-type Internet Archive items.
 * Features:
 * - Large full-width high-resolution artwork showcase (with swipeable pager & thumbnail strip for multi-image items)
 * - 1-tap Fullscreen Pinch-to-Zoom viewer launch
 * - Prominent HD Download + Save + Share + Files action bar
 * - Clean Studio typography metadata card (clean title, creator avatar pill, format/size/year specs)
 * - Pinterest-inspired 2-column Related Images discovery feed ("More Like This")
 */
@OptIn(ExperimentalFoundationApi::class, ExperimentalLayoutApi::class)
@Composable
fun ImageDetailStudioView(
    item: ArchiveItem,
    imageGroups: List<GroupedArchiveFile>,
    totalFileCount: Int,
    relatedItems: List<ArchiveItem>,
    isBookmarked: Boolean,
    topInset: Dp,
    listState: LazyListState,
    downloadedLocalUris: Map<String, String> = emptyMap(),
    downloadingUrls: Set<String> = emptySet(),
    onOpenImageViewer: (title: String, imageUrl: String) -> Unit,
    onDownloadFile: (ArchiveFile) -> Unit,
    onToggleBookmark: () -> Unit,
    onShare: () -> Unit,
    onOpenAllFiles: () -> Unit,
    onNavigateToItem: ((identifier: String) -> Unit)?,
    onSearchQuery: ((query: String) -> Unit)?,
    onCreatorClick: ((creatorName: String) -> Unit)? = null
) {
    val brand = LocalStudioBrand.current
    val coroutineScope = rememberCoroutineScope()

    fun resolveLocalImageUri(url: String): String? {
        downloadedLocalUris[url]?.let { return it }
        val normalized = try {
            android.net.Uri.decode(url.trim()).lowercase()
        } catch (_: Exception) {
            url.trim().lowercase()
        }
        return downloadedLocalUris[normalized]
    }

    fun isImageDownloading(url: String): Boolean {
        if (url in downloadingUrls) return true
        val normalized = try {
            android.net.Uri.decode(url.trim()).lowercase()
        } catch (_: Exception) {
            url.trim().lowercase()
        }
        return normalized in downloadingUrls
    }

    val displayImages: List<ArchiveFile> = remember(imageGroups, item.thumbnailUrl) {
        val preferred = imageGroups
            .map { it.defaultFile }
            .filter { file ->
                val lower = file.name.lowercase()
                !lower.contains("_thumb") && !lower.endsWith(".gif")
            }
        val list = if (preferred.isNotEmpty()) preferred else imageGroups.map { it.defaultFile }
        if (list.isNotEmpty()) {
            list
        } else {
            listOf(
                ArchiveFile(
                    name = "${item.identifier}.jpg",
                    format = "JPEG",
                    title = item.title,
                    url = item.thumbnailUrl,
                    category = FileCategory.IMAGES
                )
            )
        }
    }

    val pagerState = rememberPagerState(pageCount = { displayImages.size.coerceAtLeast(1) })
    val activeImage = displayImages.getOrElse(pagerState.currentPage) { displayImages.first() }
    val cleanTitle = remember(item.title) { cleanWatchVideoTitle(item.title) }
    val cleanCreator = remember(item.creator) { cleanWatchCreatorName(item.creator) }
    val yearLabel = remember(item.year, item.date) {
        item.year?.takeIf { it.isNotBlank() }
            ?: item.date?.take(4)?.takeIf { it.length == 4 && it.all(Char::isDigit) }
    }
    var isDescriptionExpanded by remember(item.identifier) { mutableStateOf(false) }

    LazyColumn(
        state = listState,
        modifier = Modifier
            .fillMaxSize()
            .testTag("image_studio_detail_view"),
        contentPadding = PaddingValues(top = topInset + 4.dp, bottom = 120.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        // 1. Full-Width Large HD Artwork Gallery Stage
        item(key = "image_studio_hero_stage") {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 14.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Surface(
                    shape = RoundedCornerShape(26.dp),
                    color = if (brand.isDark) Color(0xFF0C101B) else Color(0xFF141822),
                    shadowElevation = if (brand.isDark) 0.dp else 6.dp,
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("image_studio_hero_card")
                ) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .heightIn(min = 340.dp, max = 480.dp)
                            .studioGlassBevel(
                                cornerRadius = 26.dp,
                                accentColor = MediaImageAccent.copy(alpha = 0.65f),
                                borderWidth = 1.1.dp
                            )
                    ) {
                        HorizontalPager(
                            state = pagerState,
                            modifier = Modifier.fillMaxWidth()
                        ) { pageIndex ->
                            val imageFile = displayImages[pageIndex]
                            val effectiveImageUri = resolveLocalImageUri(imageFile.url) ?: imageFile.url
                            Box(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .heightIn(min = 340.dp, max = 480.dp)
                                    .clickable {
                                        onOpenImageViewer(
                                            cleanWatchVideoTitle(imageFile.title ?: cleanTitle),
                                            effectiveImageUri
                                        )
                                    },
                                contentAlignment = Alignment.Center
                            ) {
                                // Subtle blurred ambient backdrop matching the artwork
                                AsyncImage(
                                    model = effectiveImageUri,
                                    contentDescription = null,
                                    contentScale = ContentScale.Crop,
                                    alpha = 0.24f,
                                    modifier = Modifier.matchParentSize()
                                )
                                Box(
                                    modifier = Modifier
                                        .matchParentSize()
                                        .background(
                                            Brush.verticalGradient(
                                                colors = listOf(
                                                    Color.Black.copy(alpha = 0.35f),
                                                    Color.Black.copy(alpha = 0.16f),
                                                    Color.Black.copy(alpha = 0.55f)
                                                )
                                            )
                                        )
                                )
                                // Crisp full-resolution artwork preserving natural aspect ratio
                                AsyncImage(
                                    model = effectiveImageUri,
                                    contentDescription = cleanTitle,
                                    contentScale = ContentScale.Fit,
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .heightIn(min = 340.dp, max = 480.dp)
                                )
                            }
                        }

                        // Top-left Gallery Format Pill
                        Surface(
                            shape = RoundedCornerShape(10.dp),
                            color = Color(0xCC0A0E17),
                            border = BorderStroke(0.8.dp, MediaImageAccent.copy(alpha = 0.5f)),
                            modifier = Modifier
                                .align(Alignment.TopStart)
                                .padding(12.dp)
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 9.dp, vertical = 5.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(5.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Default.Image,
                                    contentDescription = null,
                                    tint = MediaImageAccent,
                                    modifier = Modifier.size(13.dp)
                                )
                                Text(
                                    text = (activeImage.format ?: "HD IMAGE").uppercase().take(16),
                                    style = StudioTextStyles.monoPill,
                                    fontSize = 9.5.sp,
                                    color = Color.White
                                )
                            }
                        }

                        // Top-right Multi-image page counter (if > 1 image)
                        if (displayImages.size > 1) {
                            Surface(
                                shape = RoundedCornerShape(10.dp),
                                color = Color(0xCC0A0E17),
                                border = BorderStroke(0.8.dp, Color.White.copy(alpha = 0.22f)),
                                modifier = Modifier
                                    .align(Alignment.TopEnd)
                                    .padding(12.dp)
                            ) {
                                Row(
                                    modifier = Modifier.padding(horizontal = 9.dp, vertical = 5.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(5.dp)
                                ) {
                                    Icon(
                                        imageVector = Icons.Default.Collections,
                                        contentDescription = null,
                                        tint = Color(0xFFF5C869),
                                        modifier = Modifier.size(13.dp)
                                    )
                                    Text(
                                        text = "${pagerState.currentPage + 1} / ${displayImages.size}",
                                        style = StudioTextStyles.monoPill,
                                        color = Color.White
                                    )
                                }
                            }
                        }

                        // Bottom-left Offline Ready badge when active image is saved locally
                        val activeLocalUri = resolveLocalImageUri(activeImage.url)
                        val isActiveImageDownloaded = activeLocalUri != null
                        if (isActiveImageDownloaded) {
                            Surface(
                                shape = RoundedCornerShape(10.dp),
                                color = Color(0xDC082016),
                                border = BorderStroke(0.9.dp, Color(0xFF22C55E).copy(alpha = 0.72f)),
                                modifier = Modifier
                                    .align(Alignment.BottomStart)
                                    .padding(12.dp)
                            ) {
                                Row(
                                    modifier = Modifier.padding(horizontal = 9.dp, vertical = 5.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(5.dp)
                                ) {
                                    Icon(
                                        imageVector = Icons.Default.CheckCircle,
                                        contentDescription = "Downloaded offline",
                                        tint = Color(0xFF4ADE80),
                                        modifier = Modifier.size(13.dp)
                                    )
                                    Text(
                                        text = "OFFLINE READY",
                                        style = StudioTextStyles.monoPill,
                                        fontSize = 9.sp,
                                        color = Color.White
                                    )
                                }
                            }
                        }

                        // Bottom-right Tap-to-Zoom Fullscreen Pill
                        Surface(
                            onClick = {
                                onOpenImageViewer(
                                    cleanWatchVideoTitle(activeImage.title ?: cleanTitle),
                                    activeLocalUri ?: activeImage.url
                                )
                            },
                            shape = RoundedCornerShape(12.dp),
                            color = Color(0xD90A0E17),
                            border = BorderStroke(0.9.dp, Color(0x99F5C869)),
                            modifier = Modifier
                                .align(Alignment.BottomEnd)
                                .padding(12.dp)
                                .testTag("image_studio_zoom_button")
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 11.dp, vertical = 7.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(5.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Default.Fullscreen,
                                    contentDescription = "Fullscreen Zoom",
                                    tint = Color(0xFFF5C869),
                                    modifier = Modifier.size(16.dp)
                                )
                                Text(
                                    text = "ZOOM HD",
                                    style = StudioTextStyles.monoPill,
                                    color = Color.White
                                )
                            }
                        }
                    }
                }

                // Multi-image Filmstrip Selector (only shown if item has multiple photos)
                if (displayImages.size > 1) {
                    LazyRow(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        contentPadding = PaddingValues(horizontal = 2.dp)
                    ) {
                        itemsIndexed(displayImages.take(24)) { index, imgFile ->
                            val isSelected = pagerState.currentPage == index
                            val borderColor by animateColorAsState(
                                targetValue = if (isSelected) brand.brandPrimary else brand.cardBorderColor,
                                label = "gallery_strip_border"
                            )
                            Surface(
                                onClick = {
                                    coroutineScope.launch { pagerState.animateScrollToPage(index) }
                                },
                                shape = RoundedCornerShape(12.dp),
                                color = brand.cardSurfaceBottom,
                                border = BorderStroke(if (isSelected) 2.dp else 1.dp, borderColor),
                                modifier = Modifier
                                    .size(width = 62.dp, height = 62.dp)
                                    .studioPressScale(0.94f)
                                    .testTag("image_gallery_thumb_$index")
                            ) {
                                AsyncImage(
                                    model = resolveLocalImageUri(imgFile.url) ?: imgFile.url,
                                    contentDescription = "Image ${index + 1}",
                                    contentScale = ContentScale.Crop,
                                    modifier = Modifier.fillMaxSize()
                                )
                            }
                        }
                    }
                }
            }
        }

        // 2. Pinterest-Style Action Dock (Primary HD Download + Save + Zoom + Share + Files)
        item(key = "image_studio_action_dock") {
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
                    val activeDownloaded = resolveLocalImageUri(activeImage.url) != null
                    val activeDownloading = !activeDownloaded && isImageDownloading(activeImage.url)
                    val downloadedGreen = Color(0xFF16A34A)
                    Button(
                        onClick = {
                            onDownloadFile(activeImage)
                        },
                        shape = RoundedCornerShape(16.dp),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = when {
                                activeDownloaded -> downloadedGreen
                                activeDownloading -> MaterialTheme.colorScheme.secondaryContainer
                                else -> MaterialTheme.colorScheme.primary
                            },
                            contentColor = when {
                                activeDownloaded -> Color.White
                                activeDownloading -> MaterialTheme.colorScheme.onSecondaryContainer
                                else -> MaterialTheme.colorScheme.onPrimary
                            }
                        ),
                        contentPadding = PaddingValues(horizontal = 18.dp, vertical = 14.dp),
                        modifier = Modifier
                            .weight(1f)
                            .studioPressScale(0.97f)
                            .testTag("image_studio_download_button")
                    ) {
                        Icon(
                            imageVector = if (activeDownloaded) Icons.Default.CheckCircle else Icons.Default.Download,
                            contentDescription = null,
                            modifier = Modifier.size(19.dp)
                        )
                        Spacer(modifier = Modifier.width(8.dp))
                        Text(
                            text = when {
                                activeDownloaded -> "Downloaded • Offline Ready"
                                activeDownloading -> "Downloading HD…"
                                activeImage.size != null && activeImage.size > 0L ->
                                    "Download HD • ${activeImage.formattedSize}"
                                else -> "Download HD Image"
                            },
                            style = MaterialTheme.typography.labelLarge,
                            fontWeight = FontWeight.Bold,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }

                    // Bookmark / Save pill button
                    Surface(
                        onClick = onToggleBookmark,
                        shape = RoundedCornerShape(16.dp),
                        color = if (isBookmarked) {
                            brand.brandPrimary.copy(alpha = if (brand.isDark) 0.22f else 0.14f)
                        } else {
                            brand.cardSurfaceBottom
                        },
                        shadowElevation = if (brand.isDark) 0.dp else 2.dp,
                        modifier = Modifier
                            .height(50.dp)
                            .studioPressScale(0.94f)
                            .testTag("image_studio_save_button")
                    ) {
                        Row(
                            modifier = Modifier
                                .background(
                                    if (isBookmarked) Brush.verticalGradient(
                                        listOf(
                                            brand.brandPrimary.copy(alpha = 0.20f),
                                            brand.brandPrimary.copy(alpha = 0.12f)
                                        )
                                    ) else brand.cardSurfaceBrush
                                )
                                .studioGlassBevel(
                                    cornerRadius = 16.dp,
                                    accentColor = if (isBookmarked) brand.brandPrimary else null
                                )
                                .padding(horizontal = 15.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            Icon(
                                imageVector = if (isBookmarked) Icons.Default.Bookmark else Icons.Default.BookmarkBorder,
                                contentDescription = if (isBookmarked) "Saved" else "Save",
                                tint = if (isBookmarked) brand.brandPrimary else MaterialTheme.colorScheme.onSurface,
                                modifier = Modifier.size(20.dp)
                            )
                            Text(
                                text = if (isBookmarked) "Saved" else "Save",
                                style = MaterialTheme.typography.labelLarge,
                                fontWeight = FontWeight.Bold,
                                color = if (isBookmarked) brand.brandPrimary else MaterialTheme.colorScheme.onSurface
                            )
                        }
                    }
                }

                // Secondary quick actions row
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(9.dp)
                ) {
                    ImageActionChip(
                        icon = Icons.Default.ZoomIn,
                        label = "Inspect",
                        onClick = {
                            onOpenImageViewer(
                                cleanWatchVideoTitle(activeImage.title ?: cleanTitle),
                                activeImage.url
                            )
                        },
                        modifier = Modifier.weight(1f)
                    )
                    ImageActionChip(
                        icon = Icons.Default.Share,
                        label = "Share",
                        onClick = onShare,
                        modifier = Modifier.weight(1f)
                    )
                    val accurateCount = displayImages.size.coerceAtLeast(totalFileCount.coerceAtLeast(1))
                    ImageActionChip(
                        icon = Icons.Default.FolderOpen,
                        label = if (accurateCount == 1) "1 Image" else "$accurateCount Images",
                        onClick = onOpenAllFiles,
                        modifier = Modifier.weight(1f)
                    )
                }
            }
        }

        // 3. Clean Editorial Title, Creator & Artwork Metadata Card
        item(key = "image_studio_metadata") {
            Surface(
                shape = RoundedCornerShape(22.dp),
                color = brand.cardSurfaceBottom,
                shadowElevation = if (brand.isDark) 0.dp else 3.dp,
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp)
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(brand.cardSurfaceBrush)
                        .studioCardCornerGlow(accentColor = MediaImageAccent, isDark = brand.isDark)
                        .studioGlassBevel(cornerRadius = 22.dp, accentColor = MediaImageAccent.copy(alpha = 0.55f))
                        .padding(18.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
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
                                .background(MediaImageAccent)
                        )
                        Text(
                            text = "GALLERY ARTWORK",
                            style = StudioTextStyles.eyebrow,
                            color = MediaImageAccent
                        )
                    }

                    Text(
                        text = cleanTitle,
                        style = StudioTextStyles.editorialHero,
                        fontSize = 21.sp,
                        lineHeight = 27.sp,
                        color = MaterialTheme.colorScheme.onSurface
                    )

                    // Creator Row
                    val (avatarStart, avatarEnd) = remember(cleanCreator) { creatorAvatarColors(cleanCreator) }
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .clickable(enabled = (onCreatorClick != null || onSearchQuery != null) && !item.creator.isNullOrBlank()) {
                                item.creator?.let { c ->
                                    if (onCreatorClick != null) {
                                        onCreatorClick(c)
                                    } else {
                                        onSearchQuery?.invoke("creator:(\"${c.replace("\"", "")}\")")
                                    }
                                }
                            }
                            .padding(vertical = 2.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Box(
                            modifier = Modifier
                                .size(36.dp)
                                .clip(CircleShape)
                                .background(Brush.linearGradient(listOf(avatarStart, avatarEnd))),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = extractCreatorInitials(cleanCreator),
                                style = StudioTextStyles.monoPill,
                                fontSize = 11.sp,
                                fontWeight = FontWeight.Bold,
                                color = Color.White
                            )
                        }
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = cleanCreator,
                                style = StudioTextStyles.cardHeading,
                                fontSize = 14.sp,
                                color = MaterialTheme.colorScheme.onSurface,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            Text(
                                text = buildList {
                                    yearLabel?.let { add(it) }
                                    if (item.downloads > 0) add("${formatCompactStat(item.downloads)} views")
                                    if (displayImages.size > 1) add("${displayImages.size} images")
                                }.joinToString(" • ").ifBlank { "Open Digital Archive" },
                                style = StudioTextStyles.monoCaption,
                                fontSize = 10.5.sp,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }

                    // Expandable Description (kept compact by default so Pinterest grid stays prominent)
                    val cleanDescription = remember(item.description) {
                        item.description
                            ?.replace(Regex("<[^>]*>"), " ")
                            ?.replace(Regex("\\s+"), " ")
                            ?.trim()
                    }
                    if (!cleanDescription.isNullOrBlank()) {
                        Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                            Text(
                                text = cleanDescription,
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                maxLines = if (isDescriptionExpanded) 12 else 3,
                                overflow = TextOverflow.Ellipsis,
                                lineHeight = 18.sp
                            )
                            if (cleanDescription.length > 140) {
                                Text(
                                    text = if (isDescriptionExpanded) "Show less" else "Read more",
                                    style = MaterialTheme.typography.labelMedium,
                                    fontWeight = FontWeight.Bold,
                                    color = brand.brandPrimary,
                                    modifier = Modifier
                                        .clickable { isDescriptionExpanded = !isDescriptionExpanded }
                                        .padding(vertical = 2.dp)
                                )
                            }
                        }
                    }

                    // Tappable Subject Chips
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
                                    color = MediaImageAccent.copy(alpha = if (brand.isDark) 0.14f else 0.10f),
                                    border = BorderStroke(0.75.dp, MediaImageAccent.copy(alpha = 0.30f))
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

        // 4. Natural Inline Banner Placement
        item(key = "image_studio_banner_ad") {
            InlineBannerAd(modifier = Modifier.padding(horizontal = 16.dp))
        }

        // 5. Pinterest-Style 2-Column Related Images Feed ("More Like This")
        if (relatedItems.isNotEmpty()) {
            item(key = "image_studio_related_header") {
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
                            text = "VISUAL DISCOVERY",
                            style = StudioTextStyles.eyebrow,
                            color = brand.brandPrimary
                        )
                    }
                    Text(
                        text = "More Like This",
                        style = StudioTextStyles.sectionHeading,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                    Text(
                        text = "Related photography, illustrations & archival art",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }

            // True Pinterest-style 2-column visual gallery layout
            val rows = relatedItems.chunked(2)
            items(
                count = rows.size,
                key = { rowIdx -> "pin_row_${rows[rowIdx].joinToString("_") { it.identifier }}" }
            ) { rowIdx ->
                val rowItems = rows[rowIdx]
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 14.dp),
                    horizontalArrangement = Arrangement.spacedBy(11.dp),
                    verticalAlignment = Alignment.Top
                ) {
                    rowItems.forEachIndexed { colIdx, relatedItem ->
                        val ratio = if ((rowIdx + colIdx) % 2 == 0) 0.80f else 0.96f
                        PinterestGalleryCard(
                            item = relatedItem,
                            imageAspectRatio = ratio,
                            onClick = { onNavigateToItem?.invoke(relatedItem.identifier) },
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
private fun ImageActionChip(
    icon: ImageVector,
    label: String,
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
            .height(48.dp)
            .studioPressScale(0.95f)
    ) {
        Row(
            modifier = Modifier
                .fillMaxSize()
                .background(brand.cardSurfaceBrush)
                .studioGlassBevel(cornerRadius = 14.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.Center
        ) {
            Icon(
                imageVector = icon,
                contentDescription = label,
                tint = brand.brandPrimary,
                modifier = Modifier.size(17.dp)
            )
            Spacer(modifier = Modifier.width(6.dp))
            Text(
                text = label,
                style = MaterialTheme.typography.labelMedium,
                fontWeight = FontWeight.SemiBold,
                color = MaterialTheme.colorScheme.onSurface,
                maxLines = 1
            )
        }
    }
}

@Composable
private fun PinterestGalleryCard(
    item: ArchiveItem,
    imageAspectRatio: Float,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val brand = LocalStudioBrand.current
    val cleanedTitle = remember(item.title) { cleanWatchVideoTitle(item.title) }
    val cleanedCreator = remember(item.creator) { cleanWatchCreatorName(item.creator) }
    val yearText = item.year?.takeIf { it.isNotBlank() }
        ?: item.date?.take(4)?.takeIf { it.length == 4 && it.all(Char::isDigit) }

    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(20.dp),
        color = brand.cardSurfaceBottom,
        shadowElevation = if (brand.isDark) 0.dp else 3.dp,
        modifier = modifier
            .studioPressScale(0.96f)
            .testTag("pinterest_related_${item.identifier}")
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(brand.cardSurfaceBrush)
                .studioGlassBevel(cornerRadius = 20.dp)
        ) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .aspectRatio(imageAspectRatio)
                    .background(Color(0xFF101522))
            ) {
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
                                    Color.Transparent,
                                    Color.Black.copy(alpha = 0.52f)
                                )
                            )
                        )
                )
                if (yearText != null) {
                    Surface(
                        shape = RoundedCornerShape(7.dp),
                        color = Color(0xCC0A0E17),
                        border = BorderStroke(0.7.dp, Color.White.copy(alpha = 0.22f)),
                        modifier = Modifier
                            .align(Alignment.BottomEnd)
                            .padding(8.dp)
                    ) {
                        Text(
                            text = yearText,
                            style = StudioTextStyles.monoPill,
                            fontSize = 9.sp,
                            color = Color.White,
                            modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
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

private fun formatCompactStat(count: Long): String {
    return when {
        count >= 1_000_000 -> String.format("%.1fM", count / 1_000_000.0)
        count >= 1_000 -> String.format("%.1fK", count / 1_000.0)
        else -> count.toString()
    }
}
