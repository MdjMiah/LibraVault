package com.example.presentation.details

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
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
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ViewList
import androidx.compose.material.icons.filled.Audiotrack
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Clear
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Download
import androidx.compose.material.icons.filled.ExpandLess
import androidx.compose.material.icons.filled.ExpandMore
import androidx.compose.material.icons.filled.GridView
import androidx.compose.material.icons.filled.Image
import androidx.compose.material.icons.filled.InsertDriveFile
import androidx.compose.material.icons.filled.MenuBook
import androidx.compose.material.icons.filled.Movie
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.derivedStateOf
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
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import coil.compose.AsyncImage
import com.example.domain.model.ArchiveFile
import com.example.domain.model.ArchiveFileGrouper
import com.example.domain.model.FileCategory
import com.example.domain.model.GroupedArchiveFile
import com.example.presentation.components.studioPressScale
import com.example.ui.theme.LocalIsDarkTheme
import com.example.ui.theme.LocalStudioBrand

internal const val INITIAL_INLINE_FILE_LIMIT = 6
internal const val INLINE_FILE_LOAD_STEP = 12
internal const val INLINE_IMAGE_LOAD_STEP = 9

internal fun computeFilesSectionTitle(
    totalCount: Int,
    targetCategory: FileCategory?,
    selectedCategory: FileCategory
): String {
    return when (targetCategory) {
        FileCategory.AUDIO -> "Audio Tracks ($totalCount)"
        FileCategory.VIDEO -> "Video Files ($totalCount)"
        FileCategory.DOCUMENTS -> "Files ($totalCount)"
        FileCategory.IMAGES -> "Images ($totalCount)"
        else -> if (selectedCategory == FileCategory.ALL) {
            "Files ($totalCount)"
        } else {
            "${selectedCategory.label} ($totalCount)"
        }
    }
}

/**
 * Clean header for the inline files preview section on ItemDetailsScreen.
 * Keeps the main page compact by offering a direct "View All" / search trigger
 * instead of dumping an inline search box and hundreds of files straight onto the page.
 */
@Composable
internal fun StudioFilesExplorerHeader(
    groupedFiles: List<GroupedArchiveFile>,
    filteredCount: Int,
    selectedCategory: FileCategory,
    targetCategory: FileCategory?,
    isExpandedInline: Boolean,
    onCategorySelect: (FileCategory) -> Unit,
    onOpenAllFilesSheet: () -> Unit,
    onCollapseInline: () -> Unit
) {
    val brand = LocalStudioBrand.current
    val titleText = computeFilesSectionTitle(
        totalCount = filteredCount,
        targetCategory = targetCategory,
        selectedCategory = selectedCategory
    )

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = titleText,
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.Bold,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
                modifier = Modifier.weight(1f)
            )

            Row(
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                if (isExpandedInline) {
                    Surface(
                        onClick = onCollapseInline,
                        shape = RoundedCornerShape(50),
                        color = brand.elevatedCardSurface,
                        border = BorderStroke(1.dp, brand.cardBorderColor),
                        modifier = Modifier.testTag("details_files_collapse_button")
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(2.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Default.ExpandLess,
                                contentDescription = "Show less",
                                tint = MaterialTheme.colorScheme.onSurfaceVariant,
                                modifier = Modifier.size(16.dp)
                            )
                            Text(
                                text = "Less",
                                style = MaterialTheme.typography.labelMedium,
                                fontWeight = FontWeight.SemiBold,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }
                }

                if (filteredCount > INITIAL_INLINE_FILE_LIMIT) {
                    Surface(
                        onClick = onOpenAllFilesSheet,
                        shape = RoundedCornerShape(50),
                        color = brand.brandPrimary.copy(alpha = if (brand.isDark) 0.16f else 0.11f),
                        border = BorderStroke(1.dp, brand.brandPrimary.copy(alpha = 0.35f)),
                        modifier = Modifier
                            .studioPressScale(0.96f)
                            .testTag("details_files_view_all_header_button")
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(5.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Default.Search,
                                contentDescription = "Browse & search all files",
                                tint = brand.brandPrimary,
                                modifier = Modifier.size(15.dp)
                            )
                            Text(
                                text = "View All",
                                style = MaterialTheme.typography.labelMedium,
                                fontWeight = FontWeight.Bold,
                                color = brand.brandPrimary
                            )
                        }
                    }
                }
            }
        }

        if (targetCategory == null && groupedFiles.isNotEmpty()) {
            LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                items(FileCategory.entries) { cat ->
                    val count = remember(groupedFiles, cat) {
                        if (cat == FileCategory.ALL) groupedFiles.size
                        else groupedFiles.count { it.category == cat }
                    }

                    if (count > 0 || cat == FileCategory.ALL) {
                        FilterChip(
                            selected = selectedCategory == cat,
                            onClick = { onCategorySelect(cat) },
                            label = {
                                Text(
                                    text = "${cat.label} ($count)",
                                    fontWeight = if (selectedCategory == cat) FontWeight.Bold else FontWeight.Normal
                                )
                            },
                            shape = RoundedCornerShape(10.dp)
                        )
                    }
                }
            }
        }
    }
}

/**
 * 3-column visual image gallery row for image collections so users see actual photo thumbnails
 * instead of repetitive "JPEG File" text rows.
 */
@Composable
internal fun ImageGalleryGridRow(
    rowGroups: List<GroupedArchiveFile>,
    onOpenImage: (ArchiveFile, String) -> Unit,
    onDownload: (ArchiveFile) -> Unit,
    modifier: Modifier = Modifier
) {
    Row(
        modifier = modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp),
        horizontalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        rowGroups.forEach { group ->
            ImageGalleryTile(
                group = group,
                onOpen = { onOpenImage(group.defaultFile, group.displayName) },
                onDownload = { onDownload(group.defaultFile) },
                modifier = Modifier.weight(1f)
            )
        }
        repeat(3 - rowGroups.size) {
            Spacer(modifier = Modifier.weight(1f))
        }
    }
}

@Composable
private fun ImageGalleryTile(
    group: GroupedArchiveFile,
    onOpen: () -> Unit,
    onDownload: () -> Unit,
    modifier: Modifier = Modifier
) {
    val brand = LocalStudioBrand.current
    val file = group.defaultFile
    val sizeBadge = file.formattedSize.takeIf { it.isNotBlank() && it != "0 B" && it != "Unknown size" }
    val tileShape = RoundedCornerShape(14.dp)

    Surface(
        onClick = onOpen,
        shape = tileShape,
        color = brand.elevatedCardSurface,
        border = BorderStroke(1.dp, brand.cardBorderColor),
        shadowElevation = if (brand.isDark) 0.dp else 2.dp,
        modifier = modifier
            .aspectRatio(0.92f)
            .studioPressScale(0.96f)
            .testTag("details_image_tile_${group.id}")
    ) {
        Box(modifier = Modifier.fillMaxSize()) {
            AsyncImage(
                model = file.url,
                contentDescription = group.displayName,
                contentScale = ContentScale.Crop,
                modifier = Modifier.fillMaxSize()
            )

            // Soft bottom scrim for crisp size & download icon contrast
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(44.dp)
                    .align(Alignment.BottomCenter)
                    .background(
                        Brush.verticalGradient(
                            listOf(Color.Transparent, Color.Black.copy(alpha = 0.68f))
                        )
                    )
            )

            if (sizeBadge != null) {
                Text(
                    text = sizeBadge,
                    style = MaterialTheme.typography.labelSmall,
                    color = Color.White.copy(alpha = 0.92f),
                    fontWeight = FontWeight.Medium,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier
                        .align(Alignment.BottomStart)
                        .padding(start = 8.dp, bottom = 7.dp, end = 34.dp)
                )
            }

            // Compact quick-download button on bottom-right corner
            Surface(
                onClick = onDownload,
                shape = CircleShape,
                color = Color.Black.copy(alpha = 0.56f),
                modifier = Modifier
                    .align(Alignment.BottomEnd)
                    .padding(6.dp)
                    .size(28.dp)
            ) {
                Box(contentAlignment = Alignment.Center) {
                    Icon(
                        imageVector = Icons.Default.Download,
                        contentDescription = "Download image",
                        tint = Color.White,
                        modifier = Modifier.size(15.dp)
                    )
                }
            }
        }
    }
}

/**
 * Compact footer below the truncated inline file list offering incremental "Show More"
 * alongside a full searchable "View All (N)" modal sheet trigger.
 */
@Composable
internal fun FilesPaginationFooter(
    shownCount: Int,
    totalCount: Int,
    stepSize: Int,
    onShowMore: () -> Unit,
    onViewAll: () -> Unit
) {
    val brand = LocalStudioBrand.current
    val isDark = LocalIsDarkTheme.current
    val remaining = (totalCount - shownCount).coerceAtLeast(0)
    val nextBatch = remaining.coerceAtMost(stepSize)

    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp, vertical = 2.dp),
        horizontalArrangement = Arrangement.spacedBy(10.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        if (remaining > 0) {
            Surface(
                onClick = onShowMore,
                shape = RoundedCornerShape(14.dp),
                color = brand.elevatedCardSurface,
                border = BorderStroke(1.dp, brand.brandPrimary.copy(alpha = if (isDark) 0.36f else 0.48f)),
                shadowElevation = if (isDark) 0.dp else 2.dp,
                modifier = Modifier
                    .weight(1f)
                    .height(48.dp)
                    .studioPressScale(0.97f)
                    .testTag("details_files_show_more_button")
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(horizontal = 12.dp),
                    horizontalArrangement = Arrangement.Center,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Icon(
                        imageVector = Icons.Default.ExpandMore,
                        contentDescription = null,
                        tint = brand.brandPrimary,
                        modifier = Modifier.size(19.dp)
                    )
                    Spacer(modifier = Modifier.width(6.dp))
                    Text(
                        text = "Show +$nextBatch More",
                        style = MaterialTheme.typography.labelLarge,
                        fontWeight = FontWeight.SemiBold,
                        color = MaterialTheme.colorScheme.onSurface,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }
        }

        Surface(
            onClick = onViewAll,
            shape = RoundedCornerShape(14.dp),
            color = brand.brandPrimary.copy(alpha = if (isDark) 0.18f else 0.12f),
            border = BorderStroke(1.dp, brand.brandPrimary.copy(alpha = if (isDark) 0.48f else 0.55f)),
            modifier = Modifier
                .weight(1f)
                .height(48.dp)
                .studioPressScale(0.97f)
                .testTag("details_files_view_all_button")
        ) {
            Row(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(horizontal = 12.dp),
                horizontalArrangement = Arrangement.Center,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Icon(
                    imageVector = Icons.Default.GridView,
                    contentDescription = null,
                    tint = brand.brandPrimary,
                    modifier = Modifier.size(18.dp)
                )
                Spacer(modifier = Modifier.width(6.dp))
                Text(
                    text = "View All ($totalCount)",
                    style = MaterialTheme.typography.labelLarge,
                    fontWeight = FontWeight.Bold,
                    color = brand.brandPrimary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
        }
    }
}

/**
 * Ultra-slim searchable ModalBottomSheet with automatic scroll-triggered batch pagination
 * (25 files initially, auto-expanding by 25 as the user scrolls) so large audio/archive
 * collections open instantaneously and devote ~90% of vertical space to files.
 */
private const val SHEET_BATCH_SIZE = 25

@OptIn(ExperimentalMaterial3Api::class)
@Composable
internal fun AllFilesBottomSheet(
    allGroupedFiles: List<GroupedArchiveFile>,
    filteredGroupedFiles: List<GroupedArchiveFile>,
    itemIdentifier: String,
    targetCategory: FileCategory?,
    selectedCategory: FileCategory,
    searchQuery: String,
    isImageGallery: Boolean,
    isFileRead: (ArchiveFile) -> Boolean = { false },
    onCategorySelect: (FileCategory) -> Unit,
    onSearchQueryChange: (String) -> Unit,
    onDownload: (ArchiveFile) -> Unit,
    onPlay: (ArchiveFile, String) -> Unit,
    onReadPdf: (ArchiveFile, String) -> Unit,
    onOpenImage: (ArchiveFile, String) -> Unit,
    onDismiss: () -> Unit
) {
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    var useGalleryGrid by remember(isImageGallery) { mutableStateOf(isImageGallery) }
    val brand = LocalStudioBrand.current

    // Incremental batch pagination: render 25 files immediately and auto-load +25 on scroll
    var visibleCount by remember(searchQuery, selectedCategory, filteredGroupedFiles.size) {
        mutableIntStateOf(SHEET_BATCH_SIZE)
    }
    val visibleFiles = remember(filteredGroupedFiles, visibleCount) {
        if (filteredGroupedFiles.size <= visibleCount) filteredGroupedFiles
        else filteredGroupedFiles.take(visibleCount)
    }
    val hasMoreFiles = visibleFiles.size < filteredGroupedFiles.size
    val listState = rememberLazyListState()

    val shouldLoadMore by remember {
        derivedStateOf {
            val info = listState.layoutInfo
            val lastVisible = info.visibleItemsInfo.lastOrNull()?.index ?: 0
            val total = info.totalItemsCount
            total > 0 && lastVisible >= (total - 5).coerceAtLeast(0)
        }
    }
    LaunchedEffect(shouldLoadMore, hasMoreFiles, visibleFiles.size) {
        if (shouldLoadMore && hasMoreFiles) {
            visibleCount = (visibleCount + SHEET_BATCH_SIZE).coerceAtMost(filteredGroupedFiles.size)
        }
    }

    val titleText = computeFilesSectionTitle(
        totalCount = filteredGroupedFiles.size,
        targetCategory = targetCategory,
        selectedCategory = selectedCategory
    )

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = MaterialTheme.colorScheme.background,
        shape = RoundedCornerShape(topStart = 24.dp, topEnd = 24.dp),
        dragHandle = {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 10.dp, bottom = 4.dp),
                contentAlignment = Alignment.Center
            ) {
                Box(
                    modifier = Modifier
                        .size(width = 36.dp, height = 4.dp)
                        .clip(CircleShape)
                        .background(MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.7f))
                )
            }
        }
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .fillMaxHeight(0.90f)
                .navigationBarsPadding()
        ) {
            // Ultra-Slim Single-Row Header: Inline Search Pill (with title/count) + Compact Close
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(start = 14.dp, end = 8.dp, top = 2.dp, bottom = 6.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                Surface(
                    shape = RoundedCornerShape(20.dp),
                    color = brand.dockSurfaceColor,
                    border = BorderStroke(
                        1.dp,
                        MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.55f)
                    ),
                    modifier = Modifier
                        .weight(1f)
                        .height(40.dp)
                        .testTag("sheet_files_search_input")
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxSize()
                            .padding(start = 11.dp, end = 6.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Default.Search,
                            contentDescription = "Search files",
                            tint = MaterialTheme.colorScheme.primary,
                            modifier = Modifier.size(18.dp)
                        )
                        Box(
                            modifier = Modifier.weight(1f),
                            contentAlignment = Alignment.CenterStart
                        ) {
                            if (searchQuery.isEmpty()) {
                                Text(
                                    text = "Search $titleText…",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                            BasicTextField(
                                value = searchQuery,
                                onValueChange = onSearchQueryChange,
                                singleLine = true,
                                textStyle = MaterialTheme.typography.bodyMedium.copy(
                                    color = MaterialTheme.colorScheme.onSurface
                                ),
                                cursorBrush = SolidColor(MaterialTheme.colorScheme.primary),
                                modifier = Modifier.fillMaxWidth()
                            )
                        }
                        if (searchQuery.isNotBlank()) {
                            Box(
                                modifier = Modifier
                                    .size(26.dp)
                                    .clip(CircleShape)
                                    .clickable { onSearchQueryChange("") },
                                contentAlignment = Alignment.Center
                            ) {
                                Icon(
                                    imageVector = Icons.Default.Clear,
                                    contentDescription = "Clear",
                                    tint = MaterialTheme.colorScheme.onSurfaceVariant,
                                    modifier = Modifier.size(15.dp)
                                )
                            }
                        }
                    }
                }

                if (isImageGallery) {
                    IconButton(
                        onClick = { useGalleryGrid = !useGalleryGrid },
                        modifier = Modifier.testTag("sheet_toggle_gallery_layout")
                    ) {
                        Box(
                            modifier = Modifier
                                .size(36.dp)
                                .clip(CircleShape)
                                .background(MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.6f)),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(
                                imageVector = if (useGalleryGrid) Icons.AutoMirrored.Filled.ViewList else Icons.Default.GridView,
                                contentDescription = if (useGalleryGrid) "Switch to list view" else "Switch to gallery grid",
                                tint = brand.brandPrimary,
                                modifier = Modifier.size(18.dp)
                            )
                        }
                    }
                }

                IconButton(
                    onClick = onDismiss,
                    modifier = Modifier.testTag("sheet_close_all_files")
                ) {
                    Box(
                        modifier = Modifier
                            .size(36.dp)
                            .clip(CircleShape)
                            .background(MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.6f)),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = Icons.Default.Close,
                            contentDescription = "Close",
                            tint = MaterialTheme.colorScheme.onSurfaceVariant,
                            modifier = Modifier.size(18.dp)
                        )
                    }
                }
            }

            if (filteredGroupedFiles.isEmpty()) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .weight(1f),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = if (searchQuery.isNotBlank()) {
                            "No files matching \"$searchQuery\""
                        } else {
                            "No files in this category."
                        },
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            } else if (useGalleryGrid && isImageGallery) {
                val imageRows = remember(visibleFiles) {
                    visibleFiles.chunked(3)
                }
                LazyColumn(
                    state = listState,
                    modifier = Modifier
                        .fillMaxWidth()
                        .weight(1f),
                    contentPadding = PaddingValues(top = 4.dp, bottom = 24.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    if (targetCategory == null && allGroupedFiles.isNotEmpty()) {
                        item(key = "sheet_category_chips") {
                            SheetCategoryFilterRow(
                                allGroupedFiles = allGroupedFiles,
                                selectedCategory = selectedCategory,
                                onCategorySelect = onCategorySelect
                            )
                        }
                    }
                    items(
                        items = imageRows,
                        key = { row -> "sheet_img_${row.first().id}" }
                    ) { rowGroups ->
                        ImageGalleryGridRow(
                            rowGroups = rowGroups,
                            onOpenImage = onOpenImage,
                            onDownload = onDownload
                        )
                    }
                    if (hasMoreFiles) {
                        item(key = "sheet_load_more_footer") {
                            SheetPaginationStatusFooter(
                                shown = visibleFiles.size,
                                total = filteredGroupedFiles.size
                            )
                        }
                    }
                }
            } else {
                LazyColumn(
                    state = listState,
                    modifier = Modifier
                        .fillMaxWidth()
                        .weight(1f),
                    contentPadding = PaddingValues(top = 4.dp, bottom = 24.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    if (targetCategory == null && allGroupedFiles.isNotEmpty()) {
                        item(key = "sheet_category_chips") {
                            SheetCategoryFilterRow(
                                allGroupedFiles = allGroupedFiles,
                                selectedCategory = selectedCategory,
                                onCategorySelect = onCategorySelect
                            )
                        }
                    }
                    items(
                        items = visibleFiles,
                        key = { "sheet_row_${it.id}" }
                    ) { group ->
                        GroupedArchiveFileRow(
                            group = group,
                            itemIdentifier = itemIdentifier,
                            isPdfRead = isFileRead(group.defaultFile),
                            onDownload = onDownload,
                            onPlay = { file -> onPlay(file, group.displayName) },
                            onReadPdf = { file -> onReadPdf(file, group.displayName) },
                            onOpenImage = { file -> onOpenImage(file, group.displayName) }
                        )
                    }
                    if (hasMoreFiles) {
                        item(key = "sheet_load_more_footer") {
                            SheetPaginationStatusFooter(
                                shown = visibleFiles.size,
                                total = filteredGroupedFiles.size
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun SheetCategoryFilterRow(
    allGroupedFiles: List<GroupedArchiveFile>,
    selectedCategory: FileCategory,
    onCategorySelect: (FileCategory) -> Unit
) {
    LazyRow(
        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 2.dp),
        horizontalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        items(FileCategory.entries) { cat ->
            val count = remember(allGroupedFiles, cat) {
                if (cat == FileCategory.ALL) allGroupedFiles.size
                else allGroupedFiles.count { it.category == cat }
            }
            if (count > 0 || cat == FileCategory.ALL) {
                FilterChip(
                    selected = selectedCategory == cat,
                    onClick = { onCategorySelect(cat) },
                    label = {
                        Text(
                            text = "${cat.label} ($count)",
                            fontWeight = if (selectedCategory == cat) FontWeight.Bold else FontWeight.Normal
                        )
                    },
                    shape = RoundedCornerShape(10.dp)
                )
            }
        }
    }
}

@Composable
private fun SheetPaginationStatusFooter(
    shown: Int,
    total: Int
) {
    Box(
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 10.dp),
        contentAlignment = Alignment.Center
    ) {
        Surface(
            shape = CircleShape,
            color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.65f)
        ) {
            Text(
                text = "Showing $shown of $total · Loading more…",
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.padding(horizontal = 12.dp, vertical = 5.dp)
            )
        }
    }
}

@Composable
internal fun GroupedArchiveFileRow(
    group: GroupedArchiveFile,
    itemIdentifier: String,
    isPdfRead: Boolean = false,
    isDownloaded: Boolean = false,
    onDownload: (ArchiveFile) -> Unit,
    onPlay: (ArchiveFile) -> Unit,
    onReadPdf: (ArchiveFile) -> Unit,
    onOpenImage: (ArchiveFile) -> Unit
) {
    val primaryFile = group.defaultFile
    val qualityFormatLabel = ArchiveFileGrouper.getCleanFormatLabel(primaryFile)
    val brand = LocalStudioBrand.current
    val readGreen = if (brand.isDark) Color(0xFF22C55E) else Color(0xFF16A34A)
    val isReadBookRow = primaryFile.isPreviewablePdf && isPdfRead

    val looksTechnical = remember(group.displayName, itemIdentifier) {
        val name = group.displayName.trim()
        name.equals(itemIdentifier, ignoreCase = true) ||
                (Regex("^[0-9a-zA-Z_-]+$").matches(name) && name.any(Char::isDigit) && !name.contains(' '))
    }

    val headlineText = if (looksTechnical) {
        friendlyFormatTitle(qualityFormatLabel, group.category)
    } else {
        group.displayName
    }

    val sizePart = primaryFile.formattedSize.takeIf { it.isNotBlank() && it != "0 B" && it != "Unknown size" }
    val subtitleText = listOfNotNull(
        if (isDownloaded) "Offline" else null,
        qualityFormatLabel.takeIf { it.isNotBlank() },
        sizePart,
        if (isReadBookRow) "Read" else null
    ).joinToString(" • ")

    Card(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp, vertical = 1.dp)
            .clickable {
                when {
                    primaryFile.isPreviewablePdf -> onReadPdf(primaryFile)
                    primaryFile.isPlayable -> onPlay(primaryFile)
                    primaryFile.category == FileCategory.IMAGES -> onOpenImage(primaryFile)
                    else -> onDownload(primaryFile)
                }
            },
        shape = RoundedCornerShape(14.dp),
        border = BorderStroke(
            width = 1.dp,
            color = if (isReadBookRow) readGreen.copy(alpha = if (brand.isDark) 0.42f else 0.48f) else brand.cardBorderColor
        ),
        colors = CardDefaults.cardColors(
            containerColor = brand.elevatedCardSurface
        )
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 12.dp, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            if (group.category == FileCategory.IMAGES) {
                AsyncImage(
                    model = primaryFile.url,
                    contentDescription = headlineText,
                    contentScale = ContentScale.Crop,
                    modifier = Modifier
                        .size(42.dp)
                        .clip(RoundedCornerShape(10.dp))
                        .background(MaterialTheme.colorScheme.surfaceVariant)
                )
            } else {
                val categoryIcon = when (group.category) {
                    FileCategory.AUDIO -> Icons.Default.Audiotrack
                    FileCategory.DOCUMENTS -> Icons.Default.MenuBook
                    FileCategory.VIDEO -> Icons.Default.Movie
                    else -> Icons.Default.InsertDriveFile
                }
                val leadingTint = if (isReadBookRow) readGreen else MaterialTheme.colorScheme.primary
                Surface(
                    shape = RoundedCornerShape(10.dp),
                    color = leadingTint.copy(alpha = 0.12f),
                    modifier = Modifier.size(40.dp)
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Icon(
                            imageVector = categoryIcon,
                            contentDescription = null,
                            tint = leadingTint,
                            modifier = Modifier.size(19.dp)
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.width(12.dp))

            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = headlineText,
                    style = MaterialTheme.typography.bodyMedium,
                    fontWeight = FontWeight.SemiBold,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                if (subtitleText.isNotBlank()) {
                    Text(
                        text = subtitleText,
                        style = MaterialTheme.typography.labelSmall,
                        color = if (isReadBookRow || isDownloaded) readGreen.copy(alpha = 0.92f) else MaterialTheme.colorScheme.onSurfaceVariant,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }

            Spacer(modifier = Modifier.width(6.dp))

            if (primaryFile.isPreviewablePdf) {
                if (isReadBookRow) {
                    // Already read at least once: green read-book icon + green check badge
                    Surface(
                        onClick = { onReadPdf(primaryFile) },
                        shape = RoundedCornerShape(50),
                        color = readGreen.copy(alpha = if (brand.isDark) 0.16f else 0.12f),
                        border = BorderStroke(1.dp, readGreen.copy(alpha = 0.42f)),
                        modifier = Modifier
                            .height(38.dp)
                            .testTag("file_row_read_done_${group.id}")
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 10.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(5.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Default.MenuBook,
                                contentDescription = "Book read",
                                tint = readGreen,
                                modifier = Modifier.size(17.dp)
                            )
                            Icon(
                                imageVector = Icons.Default.CheckCircle,
                                contentDescription = "Completed or opened",
                                tint = readGreen,
                                modifier = Modifier.size(16.dp)
                            )
                        }
                    }
                } else {
                    // Never read before: crisp gold reading book icon
                    IconButton(
                        onClick = { onReadPdf(primaryFile) },
                        modifier = Modifier
                            .size(44.dp)
                            .testTag("file_row_read_unread_${group.id}")
                    ) {
                        Icon(
                            imageVector = Icons.Default.MenuBook,
                            contentDescription = "Read PDF",
                            tint = MaterialTheme.colorScheme.primary,
                            modifier = Modifier.size(21.dp)
                        )
                    }
                }
            } else if (primaryFile.isPlayable) {
                IconButton(
                    onClick = { onPlay(primaryFile) },
                    modifier = Modifier.size(44.dp)
                ) {
                    Icon(
                        imageVector = Icons.Default.PlayArrow,
                        contentDescription = "Play",
                        tint = MaterialTheme.colorScheme.primary,
                        modifier = Modifier.size(22.dp)
                    )
                }
            } else if (primaryFile.category == FileCategory.IMAGES) {
                IconButton(
                    onClick = { onOpenImage(primaryFile) },
                    modifier = Modifier.size(44.dp)
                ) {
                    Icon(
                        imageVector = Icons.Default.Visibility,
                        contentDescription = "View Image",
                        tint = MaterialTheme.colorScheme.primary,
                        modifier = Modifier.size(20.dp)
                    )
                }
            }
        }
    }
}
