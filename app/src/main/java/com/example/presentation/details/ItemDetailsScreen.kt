package com.example.presentation.details

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.widget.Toast
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Bookmark
import androidx.compose.material.icons.filled.BookmarkBorder
import androidx.compose.material.icons.filled.Clear
import androidx.compose.material.icons.filled.ContentCopy
import androidx.compose.material.icons.filled.Download
import androidx.compose.material.icons.filled.FormatQuote
import androidx.compose.material.icons.filled.MenuBook
import androidx.compose.material.icons.filled.MoreVert
import androidx.compose.material.icons.filled.OpenInBrowser
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Share
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.SuggestionChip
import androidx.compose.material3.Surface
import androidx.compose.material3.Tab
import androidx.compose.material3.TabRow
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.nestedscroll.nestedScroll
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.rememberScrollState
import androidx.compose.material.icons.filled.Audiotrack
import androidx.compose.material.icons.filled.Description
import androidx.compose.material.icons.filled.Image
import androidx.compose.material.icons.filled.InsertDriveFile
import androidx.compose.material.icons.filled.Movie
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import coil.compose.AsyncImage
import com.example.core.ads.InlineBannerAd
import com.example.core.player.GlobalAudioPlayerManager
import com.example.domain.model.ArchiveFile
import com.example.domain.model.ArchiveFileGrouper
import com.example.domain.model.ArchiveItem
import com.example.domain.model.FileCategory
import com.example.domain.model.GroupedArchiveFile
import com.example.domain.model.groupVariants
import com.example.presentation.components.ArchiveItemCard
import com.example.presentation.components.ArchiveItemGridCard
import com.example.presentation.components.ErrorState
import com.example.presentation.components.LayoutViewToggle
import com.example.R
import com.example.core.config.appString
import com.example.core.util.MediaHintRegistry
import com.example.presentation.components.StudioCollapsingTopBar
import com.example.presentation.components.StudioFloatingNavButton
import com.example.presentation.components.StudioInlineTopSearchField
import com.example.presentation.components.rememberStudioScrollChromeState
import com.example.presentation.components.studioLuminousBorder
import com.example.presentation.components.studioPressScale
import com.example.presentation.components.studioTopBarTotalHeight
import com.example.ui.theme.LocalIsDarkTheme
import com.example.ui.theme.LocalStudioBrand
import com.example.ui.theme.StudioStatusBarStyle
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
fun ItemDetailsScreen(
    identifier: String,
    mediaTypeHint: String = "",
    onNavigateBack: () -> Unit,
    onOpenPdfReader: (identifier: String, title: String, fileUrl: String) -> Unit,
    onOpenPlayer: (identifier: String, title: String, mediaUrl: String, isVideo: Boolean) -> Unit,
    onOpenImageViewer: (title: String, imageUrl: String) -> Unit,
    onNavigateToItem: ((identifier: String) -> Unit)? = null,
    onSearchQuery: ((query: String) -> Unit)? = null,
    onCreatorClick: ((creatorName: String) -> Unit)? = null,
    viewModel: ItemDetailsViewModel = viewModel()
) {
    val uiState by viewModel.uiState.collectAsStateWithLifecycle()
    val context = LocalContext.current
    val resolvedLoadingMediaType = remember(identifier, mediaTypeHint) {
        MediaHintRegistry.resolve(identifier, mediaTypeHint)
    }

    LaunchedEffect(identifier) {
        viewModel.loadItem(identifier)
    }

    // Fullscreen Cover Artwork Zoom Dialog
    if (uiState.isImageZoomDialogVisible && uiState.item != null) {
        Dialog(onDismissRequest = { viewModel.setImageZoomDialogVisible(false) }) {
            Card(
                shape = RoundedCornerShape(20.dp),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)
            ) {
                Column(
                    modifier = Modifier.padding(16.dp),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(380.dp)
                            .clip(RoundedCornerShape(12.dp))
                    ) {
                        AsyncImage(
                            model = uiState.item!!.thumbnailUrl,
                            contentDescription = uiState.item!!.title,
                            contentScale = ContentScale.Fit,
                            modifier = Modifier.fillMaxSize()
                        )
                    }
                    Spacer(modifier = Modifier.height(12.dp))
                    Text(
                        text = uiState.item!!.title,
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.Bold,
                        textAlign = TextAlign.Center
                    )
                    Spacer(modifier = Modifier.height(8.dp))
                    Button(
                        onClick = { viewModel.setImageZoomDialogVisible(false) },
                        shape = RoundedCornerShape(10.dp)
                    ) {
                        Text("Close")
                    }
                }
            }
        }
    }

    // Academic Citation Modal Dialog
    if (uiState.isCitationDialogVisible && uiState.item != null) {
        CitationDialog(
            item = uiState.item!!,
            onDismiss = { viewModel.setCitationDialogVisible(false) },
            onCopy = { citationText ->
                copyUrlToClipboard(context, citationText, "Citation copied to clipboard")
            }
        )
    }

    var moreMenuExpanded by remember { mutableStateOf(false) }
    var isRelatedGridView by remember { mutableStateOf(true) }
    var showAllFilesSheet by remember(identifier) { mutableStateOf(false) }
    var visibleFileLimit by remember(identifier, uiState.selectedFileCategory) {
        mutableIntStateOf(INITIAL_INLINE_FILE_LIMIT)
    }
    val listState = rememberLazyListState()
    val coroutineScope = rememberCoroutineScope()
    val isAtTop by remember {
        derivedStateOf { listState.firstVisibleItemIndex == 0 && listState.firstVisibleItemScrollOffset < 80 }
    }
    val chromeState = rememberStudioScrollChromeState(isAtTop = isAtTop, syncBottomBar = true)
    val topBarTotalHeight = studioTopBarTotalHeight()
    val isOverHeroBackdrop = uiState.item != null && isAtTop
    val isDark = LocalIsDarkTheme.current

    StudioStatusBarStyle(darkIcons = !isDark)

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background)
            .nestedScroll(chromeState.nestedScrollConnection)
    ) {
        when {
            uiState.isLoading -> {
                ItemDetailLoadingSkeleton(
                    mediaType = resolvedLoadingMediaType,
                    topInset = topBarTotalHeight
                )
            }
            uiState.errorMessage != null && uiState.item == null -> {
                ErrorState(
                    message = uiState.errorMessage ?: "Failed to load item",
                    onRetry = { viewModel.loadItem(identifier) },
                    modifier = Modifier.padding(top = topBarTotalHeight)
                )
            }
            uiState.item != null -> {
                val item = uiState.item!!

                // Determine if the item's mediatype strictly dictates the file type to show:
                // mediatype "audio" -> only Audio files
                // mediatype "movies" -> only Video files
                // mediatype "texts" -> only Document/Text files
                // mediatype "image" -> only Image files
                val targetCategory = when (item.mediatype?.lowercase()) {
                    "audio", "sound", "etree", "audio_book", "podcasts", "music" -> FileCategory.AUDIO
                    "movies", "video", "film", "animation", "television", "movies_and_films" -> FileCategory.VIDEO
                    "texts", "books", "texts_collection", "periodicals", "journals", "magazine" -> FileCategory.DOCUMENTS
                    "image", "photographs", "graphics", "art", "images" -> FileCategory.IMAGES
                    else -> null
                }

                // Strictly isolate files matching the item's mediatype when specified, preventing duplicates & irrelevant files
                val relevantFiles = remember(uiState.files, targetCategory) {
                    val distinct = uiState.files.distinctBy { it.url }
                    if (targetCategory != null) {
                        distinct.filter { it.category == targetCategory }
                    } else {
                        distinct
                    }
                }

                val allGroupedFiles = remember(relevantFiles) {
                    relevantFiles.groupVariants()
                }

                val playableFile = if (targetCategory == FileCategory.DOCUMENTS) null
                    else allGroupedFiles.firstOrNull { it.defaultFile.isPlayable }?.defaultFile
                        ?: relevantFiles.firstOrNull { it.isPlayable }

                val pdfFile = if (targetCategory == FileCategory.AUDIO || targetCategory == FileCategory.VIDEO) null
                    else allGroupedFiles.firstOrNull { it.defaultFile.isPreviewablePdf }?.defaultFile
                        ?: relevantFiles.firstOrNull { it.isPreviewablePdf }

                val imageFile = if (targetCategory == FileCategory.IMAGES) {
                    allGroupedFiles.firstOrNull { it.category == FileCategory.IMAGES }?.defaultFile
                        ?: relevantFiles.firstOrNull { it.category == FileCategory.IMAGES }
                } else null

                // Inline files stay unfiltered by sheet-only search query so main page stays crisp,
                // while respecting selected category when targetCategory is null
                val inlineGroupedFiles = remember(allGroupedFiles, uiState.selectedFileCategory, targetCategory) {
                    val matching = allGroupedFiles.filter { group ->
                        if (targetCategory != null) true
                        else (uiState.selectedFileCategory == FileCategory.ALL || group.category == uiState.selectedFileCategory)
                    }
                    matching.sortedWith(
                        compareByDescending<GroupedArchiveFile> { it.defaultFile.isPlayable || it.defaultFile.isPreviewablePdf }
                            .thenBy { it.displayName }
                    )
                }

                // Filter groups by search query + category (used inside the AllFilesBottomSheet)
                val filteredGroupedFiles = remember(inlineGroupedFiles, uiState.fileSearchQuery) {
                    if (uiState.fileSearchQuery.isBlank()) {
                        inlineGroupedFiles
                    } else {
                        val q = uiState.fileSearchQuery
                        inlineGroupedFiles.filter { group ->
                            group.displayName.contains(q, ignoreCase = true) ||
                                    group.stem.contains(q, ignoreCase = true) ||
                                    group.variants.any { v ->
                                        v.name.contains(q, ignoreCase = true) ||
                                                (v.title?.contains(q, ignoreCase = true) == true) ||
                                                (v.format?.contains(q, ignoreCase = true) == true)
                                    }
                        }
                    }
                }

                val isImageGallery = remember(inlineGroupedFiles, targetCategory, uiState.selectedFileCategory) {
                    inlineGroupedFiles.isNotEmpty() && (
                        targetCategory == FileCategory.IMAGES ||
                            uiState.selectedFileCategory == FileCategory.IMAGES ||
                            inlineGroupedFiles.all { it.category == FileCategory.IMAGES }
                        )
                }

                val visibleInlineFiles = remember(inlineGroupedFiles, visibleFileLimit) {
                    inlineGroupedFiles.take(visibleFileLimit)
                }

                fun isPdfFileRead(file: ArchiveFile): Boolean {
                    val docKey = "${item.identifier}_${file.url.hashCode()}"
                    return docKey in uiState.readPdfDocumentKeys || file.url in uiState.readPdfUrls
                }

                val readablePdfGroups = remember(inlineGroupedFiles) {
                    inlineGroupedFiles.filter { it.defaultFile.isPreviewablePdf }
                }
                val hasMultipleBookFiles = readablePdfGroups.size > 1 ||
                    (pdfFile != null && inlineGroupedFiles.size > 1)
                val hasReadAnyBookFile = remember(
                    readablePdfGroups,
                    pdfFile,
                    uiState.readPdfDocumentKeys,
                    uiState.readPdfUrls
                ) {
                    (pdfFile != null && isPdfFileRead(pdfFile)) ||
                        readablePdfGroups.any { isPdfFileRead(it.defaultFile) }
                }

                val filesHeaderLazyIndex = remember(
                    item.description,
                    item.subject,
                    item.rights
                ) {
                    var idx = 2 // 0 = Hero, 1 = ActionDock
                    if (!item.description.isNullOrBlank()) idx++
                    if (item.subject.isNotEmpty() || !item.rights.isNullOrBlank()) idx++
                    idx++ // inline banner ad
                    idx
                }

                if (showAllFilesSheet) {
                    AllFilesBottomSheet(
                        allGroupedFiles = allGroupedFiles,
                        filteredGroupedFiles = filteredGroupedFiles,
                        itemIdentifier = item.identifier,
                        targetCategory = targetCategory,
                        selectedCategory = uiState.selectedFileCategory,
                        searchQuery = uiState.fileSearchQuery,
                        isImageGallery = isImageGallery,
                        isFileRead = { file -> isPdfFileRead(file) },
                        onCategorySelect = { viewModel.setFileCategory(it) },
                        onSearchQueryChange = { viewModel.setFileSearchQuery(it) },
                        onDownload = { targetFile -> viewModel.downloadFile(targetFile) },
                        onPlay = { targetFile, displayName ->
                            showAllFilesSheet = false
                            val isVideo = targetFile.category == FileCategory.VIDEO
                            onOpenPlayer(item.identifier, targetFile.title ?: displayName, targetFile.url, isVideo)
                        },
                        onReadPdf = { targetFile, displayName ->
                            showAllFilesSheet = false
                            onOpenPdfReader(item.identifier, targetFile.title ?: displayName, targetFile.url)
                        },
                        onOpenImage = { targetFile, displayName ->
                            showAllFilesSheet = false
                            onOpenImageViewer(targetFile.title ?: displayName, targetFile.url)
                        },
                        onDismiss = {
                            showAllFilesSheet = false
                            if (uiState.fileSearchQuery.isNotBlank()) {
                                viewModel.setFileSearchQuery("")
                            }
                        }
                    )
                }

                val isImageStudioMode = targetCategory == FileCategory.IMAGES ||
                    (targetCategory == null && allGroupedFiles.isNotEmpty() && allGroupedFiles.all { it.category == FileCategory.IMAGES })

                val isAudioStudioMode = targetCategory == FileCategory.AUDIO ||
                    (targetCategory == null && allGroupedFiles.isNotEmpty() && allGroupedFiles.all { it.category == FileCategory.AUDIO })

                val navigateToRelatedItem: (String) -> Unit = { targetId ->
                    if (onNavigateToItem != null) {
                        onNavigateToItem(targetId)
                    } else {
                        viewModel.loadItem(targetId)
                    }
                }

                when {
                    isImageStudioMode -> {
                        val studioImageGroups = remember(inlineGroupedFiles, allGroupedFiles) {
                            inlineGroupedFiles.filter { it.category == FileCategory.IMAGES }
                                .ifEmpty { allGroupedFiles }
                        }
                        val accurateImageCount = remember(studioImageGroups) {
                            val primaryImages = studioImageGroups.count { group ->
                                val lower = group.defaultFile.name.lowercase()
                                !lower.contains("_thumb") && !lower.endsWith(".gif")
                            }
                            if (primaryImages > 0) primaryImages else studioImageGroups.size.coerceAtLeast(1)
                        }
                        ImageDetailStudioView(
                            item = item,
                            imageGroups = studioImageGroups,
                            totalFileCount = accurateImageCount,
                            relatedItems = uiState.relatedItems,
                            isBookmarked = uiState.isBookmarked,
                            topInset = topBarTotalHeight,
                            listState = listState,
                            downloadedLocalUris = uiState.downloadedLocalUris,
                            downloadingUrls = uiState.downloadingUrls,
                            onOpenImageViewer = onOpenImageViewer,
                            onDownloadFile = { targetFile -> viewModel.downloadFile(targetFile) },
                            onToggleBookmark = { viewModel.toggleBookmark() },
                            onShare = { shareItem(context, item) },
                            onOpenAllFiles = { showAllFilesSheet = true },
                            onNavigateToItem = navigateToRelatedItem,
                            onSearchQuery = onSearchQuery,
                            onCreatorClick = onCreatorClick
                        )
                    }
                    isAudioStudioMode -> {
                        val studioAudioGroups = remember(inlineGroupedFiles, allGroupedFiles) {
                            inlineGroupedFiles.filter { it.category == FileCategory.AUDIO }
                                .ifEmpty { allGroupedFiles }
                        }
                        AudioDetailStudioView(
                            item = item,
                            audioGroups = studioAudioGroups,
                            totalFileCount = studioAudioGroups.size.coerceAtLeast(1),
                            relatedItems = uiState.relatedItems,
                            isBookmarked = uiState.isBookmarked,
                            topInset = topBarTotalHeight,
                            listState = listState,
                            downloadedLocalUris = uiState.downloadedLocalUris,
                            downloadingUrls = uiState.downloadingUrls,
                            onOpenPlayer = onOpenPlayer,
                            onDownloadFile = { targetFile -> viewModel.downloadFile(targetFile) },
                            onToggleBookmark = { viewModel.toggleBookmark() },
                            onShare = { shareItem(context, item) },
                            onOpenAllFiles = { showAllFilesSheet = true },
                            onNavigateToItem = navigateToRelatedItem,
                            onSearchQuery = onSearchQuery,
                            onCreatorClick = onCreatorClick
                        )
                    }
                    else -> LazyColumn(
                    state = listState,
                    modifier = Modifier.fillMaxSize(),
                    contentPadding = PaddingValues(top = 0.dp, bottom = 116.dp),
                    verticalArrangement = Arrangement.spacedBy(16.dp)
                ) {
                    // Centered Editorial Hero Showcase (full-bleed behind top bar & status bar)
                    item {
                        EditorialHeroShowcase(
                            item = item,
                            topInset = topBarTotalHeight,
                            onZoomCover = { viewModel.setImageZoomDialogVisible(true) },
                            onCreatorClick = when {
                                onCreatorClick != null -> onCreatorClick
                                onSearchQuery != null -> { creator ->
                                    onSearchQuery("creator:(\"${creator.replace("\"", "")}\")")
                                }
                                else -> null
                            }
                        )
                    }

                    // Unified Studio Action Dock (Full-width metallic gold CTA + 4 quick-action tiles)
                    item {
                        val primaryDownloadTarget = pdfFile ?: playableFile ?: imageFile ?: allGroupedFiles.firstOrNull()?.defaultFile ?: uiState.files.firstOrNull()
                        val isPrimaryDownloaded = primaryDownloadTarget != null &&
                            (uiState.isUrlDownloaded(primaryDownloadTarget.url) || viewModel.isFileDownloaded(primaryDownloadTarget.url))
                        val isPrimaryDownloading = primaryDownloadTarget != null &&
                            !isPrimaryDownloaded &&
                            primaryDownloadTarget.url in uiState.downloadingUrls
                        StudioActionDock(
                            item = item,
                            pdfFile = pdfFile,
                            playableFile = playableFile,
                            imageFile = imageFile,
                            primaryDownloadFile = primaryDownloadTarget,
                            savedPdfPageIndex = uiState.savedPdfPageIndex,
                            hasMultipleFiles = hasMultipleBookFiles,
                            availableFilesCount = inlineGroupedFiles.size,
                            hasReadPrimaryPdf = hasReadAnyBookFile,
                            isBookmarked = uiState.isBookmarked,
                            isPrimaryDownloaded = isPrimaryDownloaded,
                            isPrimaryDownloading = isPrimaryDownloading,
                            onReadPdf = { pdf ->
                                onOpenPdfReader(item.identifier, item.title, pdf.url)
                            },
                            onScrollToFiles = {
                                coroutineScope.launch {
                                    listState.animateScrollToItem(
                                        index = (filesHeaderLazyIndex - 1).coerceAtLeast(0)
                                    )
                                }
                            },
                            onOpenAllFiles = { showAllFilesSheet = true },
                            onPlayMedia = { media ->
                                val isVideo = media.category == FileCategory.VIDEO
                                onOpenPlayer(item.identifier, media.title ?: item.title, media.url, isVideo)
                            },
                            onOpenImage = { img ->
                                onOpenImageViewer(img.title ?: item.title, img.url)
                            },
                            onDownloadPrimary = {
                                if (primaryDownloadTarget != null) {
                                    viewModel.downloadFile(primaryDownloadTarget)
                                } else {
                                    openInBrowser(context, item.itemUrl)
                                }
                            },
                            onToggleBookmark = { viewModel.toggleBookmark() },
                            onShare = { shareItem(context, item) },
                            onCite = { viewModel.setCitationDialogVisible(true) },
                            onOpenBrowser = { openInBrowser(context, item.itemUrl) }
                        )
                    }

                    // Rich Description Section with Expand/Collapse
                    if (!item.description.isNullOrBlank()) {
                        item {
                            DescriptionSection(description = item.description)
                        }
                    }

                    // Compact Subjects & Rights (only shown when item actually has subjects or rights)
                    if (item.subject.isNotEmpty() || !item.rights.isNullOrBlank()) {
                        item {
                            SubjectsAndRightsSection(
                                item = item,
                                onSubjectClick = if (onSearchQuery != null) {
                                    { subj ->
                                        onSearchQuery("subject:(\"${subj.replace("\"", "")}\")")
                                    }
                                } else null
                            )
                        }
                    }

                    // Inline Sponsored Banner placed naturally between item overview & files
                    item(key = "details_inline_banner_ad") {
                        InlineBannerAd(
                            modifier = Modifier.padding(horizontal = 16.dp)
                        )
                    }

                    // Compact Files Explorer Header with direct View All & Search trigger
                    item(key = "details_files_header") {
                        StudioFilesExplorerHeader(
                            groupedFiles = allGroupedFiles,
                            filteredCount = inlineGroupedFiles.size,
                            selectedCategory = uiState.selectedFileCategory,
                            targetCategory = targetCategory,
                            isExpandedInline = visibleFileLimit > INITIAL_INLINE_FILE_LIMIT,
                            onCategorySelect = { viewModel.setFileCategory(it) },
                            onOpenAllFilesSheet = { showAllFilesSheet = true },
                            onCollapseInline = { visibleFileLimit = INITIAL_INLINE_FILE_LIMIT }
                        )
                    }

                    // Compact Files Preview (3-column photo gallery for images; clean rows for audio/video/docs)
                    if (visibleInlineFiles.isEmpty()) {
                        item {
                            Box(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(24.dp),
                                contentAlignment = Alignment.Center
                            ) {
                                Text(
                                    text = "No files in this category.",
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                        }
                    } else if (isImageGallery) {
                        val imageRows = visibleInlineFiles.chunked(3)
                        items(
                            items = imageRows,
                            key = { row -> "inline_img_${row.first().id}" }
                        ) { rowGroups ->
                            ImageGalleryGridRow(
                                rowGroups = rowGroups,
                                onOpenImage = { targetFile, displayName ->
                                    onOpenImageViewer(targetFile.title ?: displayName, targetFile.url)
                                },
                                onDownload = { targetFile -> viewModel.downloadFile(targetFile) }
                            )
                        }
                    } else {
                        items(visibleInlineFiles, key = { it.id }) { group ->
                            GroupedArchiveFileRow(
                                group = group,
                                itemIdentifier = item.identifier,
                                isPdfRead = isPdfFileRead(group.defaultFile),
                                isDownloaded = uiState.isUrlDownloaded(group.defaultFile.url) || viewModel.isFileDownloaded(group.defaultFile.url),
                                onDownload = { targetFile -> viewModel.downloadFile(targetFile) },
                                onPlay = { targetFile ->
                                    val isVideo = targetFile.category == FileCategory.VIDEO
                                    onOpenPlayer(item.identifier, targetFile.title ?: group.displayName, targetFile.url, isVideo)
                                },
                                onReadPdf = { targetFile ->
                                    onOpenPdfReader(item.identifier, targetFile.title ?: group.displayName, targetFile.url)
                                },
                                onOpenImage = { targetFile ->
                                    onOpenImageViewer(targetFile.title ?: group.displayName, targetFile.url)
                                }
                            )
                        }
                    }

                    // Pagination Footer ("Show More" + "View All (N)") when there are more files
                    if (inlineGroupedFiles.size > INITIAL_INLINE_FILE_LIMIT) {
                        item(key = "details_files_pagination_footer") {
                            val step = if (isImageGallery) INLINE_IMAGE_LOAD_STEP else INLINE_FILE_LOAD_STEP
                            FilesPaginationFooter(
                                shownCount = visibleInlineFiles.size,
                                totalCount = inlineGroupedFiles.size,
                                stepSize = step,
                                onShowMore = { visibleFileLimit += step },
                                onViewAll = { showAllFilesSheet = true }
                            )
                        }
                    }

                    // More / Related Items from Same Creator or Collection
                    if (uiState.relatedItems.isNotEmpty()) {
                        item(key = "related_items_header") {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(start = 16.dp, end = 16.dp, top = 12.dp, bottom = 2.dp),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column(modifier = Modifier.weight(1f).padding(end = 8.dp)) {
                                    Text(
                                        text = if (!item.creator.isNullOrBlank()) "More by ${item.creator}" else "More Like This",
                                        style = MaterialTheme.typography.titleMedium,
                                        fontWeight = FontWeight.Bold,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    Text(
                                        text = "${uiState.relatedItems.size} related items",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                }

                                LayoutViewToggle(
                                    isGridView = isRelatedGridView,
                                    onSelectGridView = { isRelatedGridView = it },
                                    testTagPrefix = "details_related_view"
                                )
                            }
                        }

                        if (isRelatedGridView) {
                            val chunkedRelated = uiState.relatedItems.chunked(2)
                            items(
                                items = chunkedRelated,
                                key = { row -> "rel_grid_${row.joinToString("_") { it.identifier }}" }
                            ) { rowItems ->
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(horizontal = 16.dp),
                                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                                ) {
                                    rowItems.forEach { relItem ->
                                        ArchiveItemGridCard(
                                            item = relItem,
                                            onClick = {
                                                if (onNavigateToItem != null) {
                                                    onNavigateToItem(relItem.identifier)
                                                } else {
                                                    viewModel.loadItem(relItem.identifier)
                                                }
                                            },
                                            modifier = Modifier.weight(1f)
                                        )
                                    }
                                    if (rowItems.size == 1) {
                                        Spacer(modifier = Modifier.weight(1f))
                                    }
                                }
                            }
                        } else {
                            items(uiState.relatedItems, key = { "rel_list_${it.identifier}" }) { relItem ->
                                ArchiveItemCard(
                                    item = relItem,
                                    onClick = {
                                        if (onNavigateToItem != null) {
                                            onNavigateToItem(relItem.identifier)
                                        } else {
                                            viewModel.loadItem(relItem.identifier)
                                        }
                                    },
                                    modifier = Modifier.padding(horizontal = 16.dp)
                                )
                            }
                        }
                    }
                }
                }
            }
        }

        val topBarContentColor = MaterialTheme.colorScheme.onSurface

        StudioCollapsingTopBar(
            isCollapsed = chromeState.isCollapsed,
            navigationIcon = Icons.AutoMirrored.Filled.ArrowBack,
            navigationContentDescription = "Back",
            onNavigationClick = onNavigateBack,
            navigationTestTag = "details_back_button",
            transparentBackground = isOverHeroBackdrop,
            navigationIconTint = topBarContentColor,
            onScrollToTop = {
                coroutineScope.launch { listState.animateScrollToItem(0) }
            },
            title = {
                val brand = LocalStudioBrand.current
                val pillBg = if (isOverHeroBackdrop) {
                    brand.dockSurfaceColor.copy(alpha = if (isDark) 0.72f else 0.84f)
                } else {
                    brand.dockSurfaceColor
                }
                StudioInlineTopSearchField(
                    placeholder = appString(R.string.home_search_placeholder),
                    onSubmitQuery = { query ->
                        onSearchQuery?.invoke(query)
                    },
                    containerColor = pillBg,
                    shadowElevation = if (isDark) 0.dp else 3.dp,
                    searchContentDescription = appString(R.string.nav_search),
                    testTagName = "details_top_search_bar",
                    modifier = Modifier.padding(end = 6.dp)
                )
            },
            pinnedTrailingAction = uiState.item?.let { item ->
                { isCollapsed ->
                    Box {
                        StudioFloatingNavButton(
                            icon = Icons.Default.MoreVert,
                            contentDescription = "More options",
                            isFloating = isCollapsed,
                            iconTint = topBarContentColor,
                            onClick = { moreMenuExpanded = true },
                            modifier = Modifier.testTag("details_more_button")
                        )
                        val menuBrand = LocalStudioBrand.current
                        DropdownMenu(
                            expanded = moreMenuExpanded,
                            onDismissRequest = { moreMenuExpanded = false },
                            shape = RoundedCornerShape(16.dp),
                            containerColor = menuBrand.elevatedCardSurface,
                            border = BorderStroke(1.dp, menuBrand.cardBorderColor),
                            modifier = Modifier.width(138.dp)
                        ) {
                            DropdownMenuItem(
                                text = {
                                    Text(
                                        text = if (uiState.isBookmarked) "Saved" else "Save",
                                        style = MaterialTheme.typography.labelLarge,
                                        fontWeight = FontWeight.SemiBold,
                                        maxLines = 1
                                    )
                                },
                                leadingIcon = {
                                    Icon(
                                        imageVector = if (uiState.isBookmarked) Icons.Default.Bookmark else Icons.Default.BookmarkBorder,
                                        contentDescription = null,
                                        tint = if (uiState.isBookmarked) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurface,
                                        modifier = Modifier.size(18.dp)
                                    )
                                },
                                contentPadding = PaddingValues(horizontal = 12.dp, vertical = 0.dp),
                                onClick = {
                                    moreMenuExpanded = false
                                    viewModel.toggleBookmark()
                                },
                                modifier = Modifier.testTag("details_bookmark_button")
                            )
                            DropdownMenuItem(
                                text = {
                                    Text(
                                        text = "Share",
                                        style = MaterialTheme.typography.labelLarge,
                                        maxLines = 1
                                    )
                                },
                                leadingIcon = {
                                    Icon(
                                        imageVector = Icons.Default.Share,
                                        contentDescription = null,
                                        modifier = Modifier.size(18.dp)
                                    )
                                },
                                contentPadding = PaddingValues(horizontal = 12.dp, vertical = 0.dp),
                                onClick = {
                                    moreMenuExpanded = false
                                    shareItem(context, item)
                                },
                                modifier = Modifier.testTag("details_share_button")
                            )
                            HorizontalDivider(
                                modifier = Modifier.padding(vertical = 2.dp),
                                color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.45f)
                            )
                            DropdownMenuItem(
                                text = {
                                    Text(
                                        text = "Archive",
                                        style = MaterialTheme.typography.labelLarge,
                                        maxLines = 1
                                    )
                                },
                                leadingIcon = {
                                    Icon(
                                        imageVector = Icons.Default.OpenInBrowser,
                                        contentDescription = null,
                                        modifier = Modifier.size(18.dp)
                                    )
                                },
                                contentPadding = PaddingValues(horizontal = 12.dp, vertical = 0.dp),
                                onClick = {
                                    moreMenuExpanded = false
                                    openInBrowser(context, item.itemUrl)
                                }
                            )
                            DropdownMenuItem(
                                text = {
                                    Text(
                                        text = "Copy",
                                        style = MaterialTheme.typography.labelLarge,
                                        maxLines = 1
                                    )
                                },
                                leadingIcon = {
                                    Icon(
                                        imageVector = Icons.Default.ContentCopy,
                                        contentDescription = null,
                                        modifier = Modifier.size(18.dp)
                                    )
                                },
                                contentPadding = PaddingValues(horizontal = 12.dp, vertical = 0.dp),
                                onClick = {
                                    moreMenuExpanded = false
                                    copyUrlToClipboard(context, item.itemUrl, "URL copied to clipboard")
                                }
                            )
                            DropdownMenuItem(
                                text = {
                                    Text(
                                        text = "Cite",
                                        style = MaterialTheme.typography.labelLarge,
                                        maxLines = 1
                                    )
                                },
                                leadingIcon = {
                                    Icon(
                                        imageVector = Icons.Default.FormatQuote,
                                        contentDescription = null,
                                        modifier = Modifier.size(18.dp)
                                    )
                                },
                                contentPadding = PaddingValues(horizontal = 12.dp, vertical = 0.dp),
                                onClick = {
                                    moreMenuExpanded = false
                                    viewModel.setCitationDialogVisible(true)
                                }
                            )
                        }
                    }
                }
            },
            modifier = Modifier.align(Alignment.TopCenter)
        )
    }
}

@Composable
private fun DescriptionSection(description: String) {
    var isExpanded by remember { mutableStateOf(false) }
    val brand = LocalStudioBrand.current

    Card(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp),
        shape = RoundedCornerShape(18.dp),
        border = BorderStroke(1.dp, brand.cardBorderColor),
        colors = CardDefaults.cardColors(
            containerColor = brand.elevatedCardSurface
        )
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Text(
                text = "Description",
                style = MaterialTheme.typography.titleSmall,
                fontWeight = FontWeight.Bold
            )
            val cleanDesc = remember(description) {
                description.replace(Regex("<[^>]*>"), " ").trim()
            }
            Text(
                text = cleanDesc,
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                maxLines = if (isExpanded) Int.MAX_VALUE else 4,
                overflow = TextOverflow.Ellipsis
            )
            if (cleanDesc.length > 200) {
                Text(
                    text = if (isExpanded) "Show less" else "Read more…",
                    style = MaterialTheme.typography.labelMedium,
                    color = MaterialTheme.colorScheme.primary,
                    fontWeight = FontWeight.SemiBold,
                    modifier = Modifier
                        .clickable { isExpanded = !isExpanded }
                        .padding(vertical = 4.dp)
                )
            }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun SubjectsAndRightsSection(
    item: ArchiveItem,
    onSubjectClick: ((String) -> Unit)? = null
) {
    val cleanSubjects = remember(item.subject) {
        item.subject
            .flatMap { it.split(";") }
            .map { it.trim() }
            .filter { it.isNotBlank() }
            .distinctBy { it.lowercase() }
            .take(6)
    }

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        if (cleanSubjects.isNotEmpty()) {
            FlowRow(
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                cleanSubjects.forEach { subj ->
                    SuggestionChip(
                        onClick = { onSubjectClick?.invoke(subj) },
                        label = {
                            Text(
                                text = subj.replaceFirstChar { it.uppercase() },
                                style = MaterialTheme.typography.labelSmall
                            )
                        },
                        modifier = Modifier.testTag("details_subject_$subj")
                    )
                }
            }
        }

        item.rights?.takeIf { it.isNotBlank() }?.let { rights ->
            Text(
                text = "License: $rights",
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis
            )
        }
    }
}

/**
 * Academic Citation Dialog for copying APA, MLA, and BibTeX citations
 */
@Composable
private fun CitationDialog(
    item: ArchiveItem,
    onDismiss: () -> Unit,
    onCopy: (String) -> Unit
) {
    var selectedTab by remember { mutableIntStateOf(0) }
    val tabs = listOf("APA", "MLA", "BibTeX")

    val creator = item.creator ?: "Unknown Author"
    val year = item.date?.take(4) ?: "n.d."

    val citationText = when (selectedTab) {
        0 -> "$creator ($year). ${item.title}. Internet Archive. ${item.itemUrl}"
        1 -> "$creator. \"${item.title}.\" Internet Archive, $year, ${item.itemUrl}."
        else -> """
            @misc{${item.identifier},
              author = {$creator},
              title = {${item.title}},
              year = {$year},
              url = {${item.itemUrl}},
              note = {Accessed via LibraVault}
            }
        """.trimIndent()
    }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Cite Archive Item") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                TabRow(selectedTabIndex = selectedTab) {
                    tabs.forEachIndexed { index, tabTitle ->
                        Tab(
                            selected = selectedTab == index,
                            onClick = { selectedTab = index },
                            text = { Text(tabTitle) }
                        )
                    }
                }

                Surface(
                    shape = RoundedCornerShape(10.dp),
                    color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.5f),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text(
                        text = citationText,
                        style = MaterialTheme.typography.bodySmall,
                        modifier = Modifier.padding(12.dp)
                    )
                }
            }
        },
        confirmButton = {
            Button(onClick = { onCopy(citationText) }) {
                Icon(Icons.Default.ContentCopy, contentDescription = null, modifier = Modifier.size(16.dp))
                Spacer(modifier = Modifier.width(6.dp))
                Text("Copy Citation")
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text("Close")
            }
        }
    )
}

private fun shareItem(context: Context, item: ArchiveItem) {
    val shareIntent = Intent(Intent.ACTION_SEND).apply {
        type = "text/plain"
        putExtra(
            Intent.EXTRA_TEXT,
            "Check out this item on Internet Archive:\n${item.title}\n${item.itemUrl}"
        )
    }
    context.startActivity(Intent.createChooser(shareIntent, "Share Archive Item"))
}

private fun openInBrowser(context: Context, url: String) {
    try {
        val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url))
        context.startActivity(intent)
    } catch (_: Exception) {
        Toast.makeText(context, "Cannot open browser", Toast.LENGTH_SHORT).show()
    }
}

private fun copyUrlToClipboard(context: Context, text: String, message: String) {
    val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
    clipboard.setPrimaryClip(ClipData.newPlainText("Archive Text", text))
    Toast.makeText(context, message, Toast.LENGTH_SHORT).show()
}

internal fun formatLanguageName(raw: String): String {
    return when (raw.trim().lowercase()) {
        "en", "eng", "english" -> "English"
        "bn", "ben", "bengali", "bangla" -> "Bangla"
        "hi", "hin", "hindi" -> "Hindi"
        "fr", "fre", "fra", "french" -> "French"
        "de", "ger", "deu", "german" -> "German"
        "es", "spa", "spanish" -> "Spanish"
        "ar", "ara", "arabic" -> "Arabic"
        "ur", "urd", "urdu" -> "Urdu"
        "sa", "san", "sanskrit" -> "Sanskrit"
        "ru", "rus", "russian" -> "Russian"
        "it", "ita", "italian" -> "Italian"
        "pt", "por", "portuguese" -> "Portuguese"
        "ja", "jpn", "japanese" -> "Japanese"
        "zh", "chi", "zho", "chinese" -> "Chinese"
        else -> raw.trim().replaceFirstChar { it.uppercase() }
    }
}

internal fun formatCollectionName(raw: String): String {
    return when (raw.trim().lowercase()) {
        "gutenberg" -> "Gutenberg"
        "librivoxaudio" -> "LibriVox"
        "oldtimeradio" -> "Old Time Radio"
        "feature_films" -> "Feature Films"
        "internetarcade" -> "Internet Arcade"
        "opensource" -> "Community Texts"
        "opensource_audio" -> "Community Audio"
        "opensource_movies" -> "Community Video"
        else -> raw.replace("_", " ").replace("-", " ")
            .split(" ")
            .filter { it.isNotBlank() }
            .joinToString(" ") { part -> part.replaceFirstChar { it.uppercase() } }
    }
}

internal fun formatCompactCount(count: Long): String {
    return when {
        count >= 1_000_000L -> String.format("%.1fM", count / 1_000_000.0)
        count >= 1_000L -> String.format("%.1fK", count / 1_000.0)
        else -> count.toString()
    }
}

internal fun friendlyFormatTitle(formatLabel: String, category: FileCategory): String {
    val clean = formatLabel.trim()
    return when (clean.uppercase()) {
        "PDF" -> "PDF Book"
        "EPUB" -> "EPUB E-Book"
        "TXT", "TEXT" -> "Plain Text File"
        "KINDLE", "MOBI" -> "Kindle E-Book"
        "DAISY" -> "DAISY Talking Book"
        "DJVU" -> "DjVu Document"
        "HTML", "HTM" -> "Web Book (HTML)"
        "MP3" -> "MP3 Audio"
        "OGG" -> "OGG Audio"
        "FLAC" -> "FLAC Lossless Audio"
        "MP4" -> "MP4 Video"
        else -> when {
            clean.isNotBlank() -> "$clean File"
            category == FileCategory.DOCUMENTS -> "Document File"
            category == FileCategory.AUDIO -> "Audio Track"
            category == FileCategory.VIDEO -> "Video File"
            category == FileCategory.IMAGES -> "Image File"
            else -> "Archive File"
        }
    }
}

