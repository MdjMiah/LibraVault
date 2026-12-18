package com.example.presentation.mediahub

import android.widget.Toast
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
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
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Bookmark
import androidx.compose.material.icons.filled.BookmarkBorder
import androidx.compose.material.icons.filled.Menu
import androidx.compose.material.icons.filled.Movie
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Schedule
import androidx.compose.material.icons.filled.Sort
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.derivedStateOf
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
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import coil.compose.AsyncImage
import com.example.ArchiveMelaApplication
import com.example.R
import com.example.core.ads.InlineBannerAd
import com.example.core.config.appString
import com.example.domain.model.ArchiveItem
import com.example.domain.model.FileCategory
import com.example.domain.model.MediaTypeFilter
import com.example.domain.model.SearchQuery
import com.example.domain.model.SortOrder
import com.example.domain.model.groupVariants
import com.example.presentation.components.EmptyState
import com.example.presentation.components.ErrorState
import com.example.presentation.components.LayoutViewToggle
import com.example.presentation.components.MediaHubLoadingSkeleton
import com.example.presentation.components.StudioAmbientAuroraBackdrop
import com.example.presentation.components.StudioFloatingNavButton
import com.example.presentation.components.StudioInlineTopSearchField
import com.example.presentation.components.UniversalTopQuickActions
import com.example.presentation.components.studioLuminousBorder
import com.example.presentation.player.cleanWatchCreatorName
import com.example.presentation.player.cleanWatchVideoTitle
import com.example.presentation.player.creatorAvatarColors
import com.example.presentation.player.extractCreatorInitials
import com.example.ui.theme.LocalStudioBrand
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.util.Locale

private val CinemaHubGold = Color(0xFFF5B749)
private val CinemaHubGoldBright = Color(0xFFFFD97D)
private val CinemaHubCrimson = Color(0xFFE05A47)

/**
 * Custom Studio Cinema Movies & Videos Hub Screen.
 * Features:
 * - Direct movie search bar + 2-column Grid / Single View toggle pinned in the top header
 * - Rich movie & video categories (All, Feature Films, Sci-Fi, Animation, Documentaries, Classic Cinema, Adventure)
 * - Featured Cinema Spotlight banner + Curated showcase videos with bespoke high-contrast thumbnails
 * - Live Internet Archive movies feed with fallback cinema artwork & clean titles so no card ever looks broken
 * - Direct in-player streaming resolution on tap (with graceful Details fallback)
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun VideoCinemaHubScreen(
    initialTopicQuery: String = "",
    onOpenDrawer: (() -> Unit)? = null,
    onNavigateToSaved: () -> Unit = {},
    onNavigateToDownloads: () -> Unit = {},
    bookmarksCount: Int = 0,
    downloadsCount: Int = 0,
    onNavigateBack: () -> Unit,
    onNavigateToDetails: (identifier: String) -> Unit,
    onOpenVideoPlayer: (identifier: String, title: String, mediaUrl: String) -> Unit,
    viewModel: MediaHubViewModel = viewModel()
) {
    val context = LocalContext.current
    val app = context.applicationContext as ArchiveMelaApplication
    val coroutineScope = rememberCoroutineScope()
    val keyboardController = LocalSoftwareKeyboardController.current
    val focusManager = LocalFocusManager.current
    val brand = LocalStudioBrand.current

    LaunchedEffect(initialTopicQuery) {
        viewModel.initialize(mediaType = MediaTypeFilter.VIDEO, initialTopicQuery = initialTopicQuery)
    }

    val uiState by viewModel.uiState.collectAsStateWithLifecycle()
    var selectedCategoryId by remember { mutableStateOf("all") }
    var resolvingCardId by remember { mutableStateOf<String?>(null) }

    val selectedCategory = remember(selectedCategoryId) {
        videoHubCategories.firstOrNull { it.id == selectedCategoryId } ?: videoHubCategories.first()
    }
    val activeAccent = selectedCategory.accent

    val activeSearch = uiState.activeSearchText.trim()
    val isSearching = activeSearch.isNotEmpty()

    val filteredCurated = remember(selectedCategoryId, activeSearch) {
        curatedCinemaVideos.filter { video ->
            val matchesCategory = selectedCategoryId == "all" || video.categoryId == selectedCategoryId
            val matchesQuery = activeSearch.isBlank() ||
                video.title.contains(activeSearch, ignoreCase = true) ||
                video.creator.contains(activeSearch, ignoreCase = true) ||
                video.categoryLabel.contains(activeSearch, ignoreCase = true)
            if (activeSearch.isNotBlank()) matchesQuery else matchesCategory
        }
    }

    val spotlightVideo = remember(filteredCurated, isSearching) {
        if (isSearching) null
        else filteredCurated.firstOrNull { it.isSpotlight } ?: filteredCurated.firstOrNull()
    }
    val showcaseList = remember(filteredCurated, spotlightVideo) {
        if (spotlightVideo != null && filteredCurated.size > 2) {
            filteredCurated.filterNot { it.id == spotlightVideo.id }
        } else {
            filteredCurated
        }
    }

    val listState = rememberLazyListState()
    val shouldLoadMore by remember {
        derivedStateOf {
            val layoutInfo = listState.layoutInfo
            val lastVisible = layoutInfo.visibleItemsInfo.lastOrNull()?.index ?: 0
            val totalItems = layoutInfo.totalItemsCount
            totalItems > 6 && lastVisible >= totalItems - 3
        }
    }
    LaunchedEffect(shouldLoadMore, uiState.isLoading, uiState.isLoadingMore, uiState.canLoadMore) {
        if (shouldLoadMore && !uiState.isLoading && !uiState.isLoadingMore && uiState.canLoadMore && uiState.items.isNotEmpty()) {
            viewModel.loadNextPage()
        }
    }

    // Resolves a curated cinema video directly into our YouTube-style Studio Video Player
    fun launchCuratedVideo(video: CuratedCinemaVideo) {
        if (resolvingCardId != null) return
        resolvingCardId = video.id
        coroutineScope.launch {
            val resolved = withContext(Dispatchers.IO) {
                // 1. Try primary Internet Archive identifier
                val direct = app.detailsUseCase(video.archiveIdentifier).getOrNull()?.let { (item, files) ->
                    val playable = files
                        .filter { it.category == FileCategory.VIDEO && it.isPlayable }
                        .groupVariants()
                        .map { it.defaultFile }
                        .firstOrNull()
                    if (playable != null) Triple(item.identifier, video.title, playable.url) else null
                }
                if (direct != null) return@withContext direct

                // 2. Fallback: search Internet Archive for this movie & pick first playable stream
                val candidates = app.searchUseCase(
                    SearchQuery(
                        text = video.fallbackSearchQuery,
                        mediaType = MediaTypeFilter.VIDEO,
                        sortOrder = SortOrder.MOST_DOWNLOADS,
                        rows = 6
                    )
                ).getOrNull().orEmpty()

                for (candidate in candidates) {
                    val found = app.detailsUseCase(candidate.identifier).getOrNull()?.let { (item, files) ->
                        val playable = files
                            .filter { it.category == FileCategory.VIDEO && it.isPlayable }
                            .groupVariants()
                            .map { it.defaultFile }
                            .firstOrNull()
                        if (playable != null) Triple(item.identifier, video.title, playable.url) else null
                    }
                    if (found != null) return@withContext found
                }
                null
            }
            resolvingCardId = null
            if (resolved != null) {
                onOpenVideoPlayer(resolved.first, resolved.second, resolved.third)
            } else {
                onNavigateToDetails(video.archiveIdentifier)
            }
        }
    }

    // Resolves a live Internet Archive video card directly into our Video Player (or Details fallback)
    fun launchArchiveVideoItem(item: ArchiveItem) {
        if (resolvingCardId != null) return
        resolvingCardId = item.identifier
        coroutineScope.launch {
            val streamUrl = withContext(Dispatchers.IO) {
                app.detailsUseCase(item.identifier).getOrNull()?.second
                    ?.filter { it.category == FileCategory.VIDEO && it.isPlayable }
                    ?.groupVariants()
                    ?.map { it.defaultFile }
                    ?.firstOrNull()
                    ?.url
            }
            resolvingCardId = null
            if (!streamUrl.isNullOrBlank()) {
                onOpenVideoPlayer(item.identifier, cleanWatchVideoTitle(item.title), streamUrl)
            } else {
                Toast.makeText(context, "Opening item details...", Toast.LENGTH_SHORT).show()
                onNavigateToDetails(item.identifier)
            }
        }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background)
            .testTag("media_hub_screen_video")
    ) {
        // Cinema studio ambient aurora backdrop
        StudioAmbientAuroraBackdrop(
            primaryAccent = activeAccent.copy(alpha = if (brand.isDark) 0.24f else 0.28f),
            secondaryAccent = CinemaHubCrimson.copy(alpha = if (brand.isDark) 0.14f else 0.16f),
            modifier = Modifier
                .fillMaxWidth()
                .height(250.dp)
        )

        Column(modifier = Modifier.fillMaxSize()) {
            // 1. Universal Main-Page Top Header: Side Drawer + Video-Icon Search + Saved/Downloads Quick Pill
            VideoCinemaTopBar(
                searchInput = uiState.searchInput,
                accent = activeAccent,
                bookmarksCount = bookmarksCount,
                downloadsCount = downloadsCount,
                onSearchInputChanged = { viewModel.onSearchInputChanged(it) },
                onSubmitSearch = {
                    keyboardController?.hide()
                    focusManager.clearFocus()
                    viewModel.submitSearch()
                },
                onClearSearch = { viewModel.clearSearch() },
                onOpenDrawer = onOpenDrawer,
                onNavigateBack = onNavigateBack,
                onNavigateToSaved = onNavigateToSaved,
                onNavigateToDownloads = onNavigateToDownloads
            )

            // 2. Scrollable Movies & Videos Showcase Feed
            PullToRefreshBox(
                isRefreshing = uiState.isRefreshing,
                onRefresh = { viewModel.refresh() },
                modifier = Modifier.weight(1f)
            ) {
                LazyColumn(
                    state = listState,
                    modifier = Modifier
                        .fillMaxSize()
                        .navigationBarsPadding(),
                    contentPadding = PaddingValues(top = 6.dp, bottom = 112.dp),
                    verticalArrangement = Arrangement.spacedBy(14.dp)
                ) {
                    // Category Filter Chips Strip
                    item(key = "video_categories_strip") {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .horizontalScroll(rememberScrollState())
                                .padding(horizontal = 16.dp),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            videoHubCategories.forEach { cat ->
                                val isSelected = selectedCategoryId == cat.id
                                FilterChip(
                                    selected = isSelected,
                                    onClick = {
                                        selectedCategoryId = cat.id
                                        viewModel.selectTopic(cat.solrTopicId)
                                    },
                                    label = {
                                        Text(
                                            text = cat.label,
                                            style = MaterialTheme.typography.labelMedium,
                                            fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium
                                        )
                                    },
                                    leadingIcon = {
                                        Icon(
                                            imageVector = cat.icon,
                                            contentDescription = null,
                                            modifier = Modifier.size(16.dp)
                                        )
                                    },
                                    colors = FilterChipDefaults.filterChipColors(
                                        selectedContainerColor = cat.accent.copy(alpha = 0.22f),
                                        selectedLabelColor = cat.accent,
                                        selectedLeadingIconColor = cat.accent
                                    ),
                                    border = FilterChipDefaults.filterChipBorder(
                                        enabled = true,
                                        selected = isSelected,
                                        selectedBorderColor = cat.accent.copy(alpha = 0.62f),
                                        borderColor = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.45f)
                                    ),
                                    shape = RoundedCornerShape(12.dp),
                                    modifier = Modifier.testTag("video_hub_category_${cat.id}")
                                )
                            }
                        }
                    }

                    // Featured Spotlight Cinema Banner (when browsing categories)
                    if (spotlightVideo != null && !isSearching) {
                        item(key = "video_spotlight_${spotlightVideo.id}") {
                            FeaturedCinemaSpotlightCard(
                                video = spotlightVideo,
                                isResolving = resolvingCardId == spotlightVideo.id,
                                onPlayClick = { launchCuratedVideo(spotlightVideo) },
                                modifier = Modifier.padding(horizontal = 16.dp)
                            )
                        }
                    }

                    // Curated Showcase Movies Section (2-Column Grid or Single View)
                    if (showcaseList.isNotEmpty()) {
                        item(key = "curated_section_header") {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(horizontal = 16.dp),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column {
                                    Text(
                                        text = if (isSearching) {
                                            "Featured Matches"
                                        } else if (selectedCategoryId == "all") {
                                            "Featured Movies & Videos"
                                        } else {
                                            "${selectedCategory.label} Showcase"
                                        },
                                        style = MaterialTheme.typography.titleMedium,
                                        fontWeight = FontWeight.Bold,
                                        color = MaterialTheme.colorScheme.onBackground
                                    )
                                    Text(
                                        text = "Handpicked HD films ready to watch",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                }
                                Surface(
                                    shape = CircleShape,
                                    color = activeAccent.copy(alpha = 0.16f),
                                    border = BorderStroke(0.8.dp, activeAccent.copy(alpha = 0.42f))
                                ) {
                                    Text(
                                        text = "${showcaseList.size} Films",
                                        style = MaterialTheme.typography.labelSmall,
                                        fontWeight = FontWeight.Bold,
                                        color = activeAccent,
                                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp)
                                    )
                                }
                            }
                        }

                        if (uiState.isGridView) {
                            items(
                                items = showcaseList.chunked(2),
                                key = { row -> "curated_grid_${row.joinToString("_") { it.id }}" }
                            ) { rowItems ->
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(horizontal = 14.dp),
                                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                                ) {
                                    rowItems.forEach { video ->
                                        CuratedVideoGridCard(
                                            video = video,
                                            isResolving = resolvingCardId == video.id,
                                            onClick = { launchCuratedVideo(video) },
                                            modifier = Modifier.weight(1f)
                                        )
                                    }
                                    if (rowItems.size == 1) {
                                        Spacer(modifier = Modifier.weight(1f))
                                    }
                                }
                            }
                        } else {
                            items(
                                items = showcaseList,
                                key = { "curated_single_${it.id}" }
                            ) { video ->
                                CuratedVideoSingleCard(
                                    video = video,
                                    isResolving = resolvingCardId == video.id,
                                    onClick = { launchCuratedVideo(video) },
                                    modifier = Modifier.padding(horizontal = 16.dp)
                                )
                            }
                        }
                    }

                    // Natural inline ad divider between Curated Showcase and Archive Movies
                    item(key = "video_hub_inline_ad") {
                        InlineBannerAd(
                            modifier = Modifier.padding(horizontal = 16.dp, vertical = 2.dp)
                        )
                    }

                    // Live Archive.org Movies Section Header + Sort Bar
                    item(key = "archive_movies_header") {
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
                                    text = if (isSearching) {
                                        "Results for \"$activeSearch\""
                                    } else {
                                        "Explore Archive Movies"
                                    },
                                    style = MaterialTheme.typography.titleMedium,
                                    fontWeight = FontWeight.Bold,
                                    color = MaterialTheme.colorScheme.onBackground,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                    modifier = Modifier.weight(1f)
                                )
                                LayoutViewToggle(
                                    isGridView = uiState.isGridView,
                                    onSelectGridView = { viewModel.setGridView(it) },
                                    testTagPrefix = "video_hub_view"
                                )
                            }

                            VideoHubSortStrip(
                                selectedSort = uiState.sortOrder,
                                accent = activeAccent,
                                onSelectSort = { viewModel.selectSortOrder(it) }
                            )
                        }
                    }

                    // Live Archive Movies Content (Loading / Error / Empty / Grid or Single View)
                    when {
                        uiState.isLoading && uiState.items.isEmpty() -> {
                            item(key = "video_archive_loading") {
                                MediaHubLoadingSkeleton(
                                    mediaType = MediaTypeFilter.VIDEO,
                                    isGridView = uiState.isGridView,
                                    accentColor = activeAccent,
                                    statusLabel = if (isSearching) "Searching Cinema" else "Preparing Cinema Feed",
                                    modifier = Modifier.padding(top = 8.dp, bottom = 24.dp)
                                )
                            }
                        }

                        uiState.errorMessage != null && uiState.items.isEmpty() -> {
                            item(key = "video_archive_error") {
                                ErrorState(
                                    message = uiState.errorMessage ?: appString(R.string.error_generic),
                                    onRetry = { viewModel.retry() },
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(vertical = 24.dp)
                                )
                            }
                        }

                        uiState.items.isEmpty() -> {
                            item(key = "video_archive_empty") {
                                EmptyState(
                                    title = "No matching movies found",
                                    subtitle = "Try another movie title, director, or switch category.",
                                    icon = Icons.Default.Movie,
                                    actionText = appString(R.string.hub_reset_filters),
                                    onAction = {
                                        selectedCategoryId = "all"
                                        viewModel.resetFilters()
                                    },
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(vertical = 24.dp)
                                )
                            }
                        }

                        else -> {
                            if (uiState.isGridView) {
                                items(
                                    items = uiState.items.chunked(2),
                                    key = { row -> "archive_grid_${row.joinToString("_") { it.identifier }}" }
                                ) { rowItems ->
                                    Row(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .padding(horizontal = 14.dp),
                                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                                    ) {
                                        rowItems.forEach { item ->
                                            ArchiveVideoCinemaGridCard(
                                                item = item,
                                                activeCategoryId = selectedCategoryId,
                                                isResolving = resolvingCardId == item.identifier,
                                                onClick = { launchArchiveVideoItem(item) },
                                                onToggleBookmark = { viewModel.toggleBookmark(item) },
                                                modifier = Modifier.weight(1f)
                                            )
                                        }
                                        if (rowItems.size == 1) {
                                            Spacer(modifier = Modifier.weight(1f))
                                        }
                                    }
                                }
                            } else {
                                items(
                                    items = uiState.items,
                                    key = { "archive_single_${it.identifier}" }
                                ) { item ->
                                    ArchiveVideoCinemaSingleCard(
                                        item = item,
                                        activeCategoryId = selectedCategoryId,
                                        isResolving = resolvingCardId == item.identifier,
                                        onClick = { launchArchiveVideoItem(item) },
                                        onToggleBookmark = { viewModel.toggleBookmark(item) },
                                        modifier = Modifier.padding(horizontal = 16.dp)
                                    )
                                }
                            }

                            // Pagination Footer
                            item(key = "video_pagination_footer") {
                                Box(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(vertical = 10.dp),
                                    contentAlignment = Alignment.Center
                                ) {
                                    when {
                                        uiState.isLoadingMore -> {
                                            CircularProgressIndicator(
                                                color = activeAccent,
                                                strokeWidth = 2.5.dp,
                                                modifier = Modifier.size(28.dp)
                                            )
                                        }

                                        uiState.canLoadMore -> {
                                            OutlinedButton(
                                                onClick = { viewModel.loadNextPage() },
                                                shape = RoundedCornerShape(14.dp),
                                                border = BorderStroke(1.dp, activeAccent.copy(alpha = 0.55f)),
                                                modifier = Modifier
                                                    .height(48.dp)
                                                    .testTag("video_hub_load_more_button")
                                            ) {
                                                Text(
                                                    text = appString(R.string.hub_load_more),
                                                    style = MaterialTheme.typography.labelLarge,
                                                    fontWeight = FontWeight.SemiBold,
                                                    color = activeAccent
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
    }
}

@Composable
private fun VideoCinemaTopBar(
    searchInput: String,
    accent: Color,
    bookmarksCount: Int,
    downloadsCount: Int,
    onSearchInputChanged: (String) -> Unit,
    onSubmitSearch: () -> Unit,
    onClearSearch: () -> Unit,
    onOpenDrawer: (() -> Unit)?,
    onNavigateBack: () -> Unit,
    onNavigateToSaved: () -> Unit,
    onNavigateToDownloads: () -> Unit
) {
    val brand = LocalStudioBrand.current
    val navClick = onOpenDrawer ?: onNavigateBack
    val navIcon = if (onOpenDrawer != null) Icons.Default.Menu else Icons.AutoMirrored.Filled.ArrowBack
    val navDesc = if (onOpenDrawer != null) "Open Navigation Menu" else "Back"
    val navTag = if (onOpenDrawer != null) "video_hub_drawer_button" else "video_hub_back_button"

    Row(
        modifier = Modifier
            .fillMaxWidth()
            .statusBarsPadding()
            .padding(start = 6.dp, end = 8.dp, top = 8.dp, bottom = 8.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(4.dp)
    ) {
        StudioFloatingNavButton(
            icon = navIcon,
            contentDescription = navDesc,
            isFloating = false,
            onClick = navClick,
            modifier = Modifier.testTag(navTag)
        )

        StudioInlineTopSearchField(
            placeholder = appString(R.string.hub_search_in, appString(R.string.nav_video)),
            value = searchInput,
            onValueChange = onSearchInputChanged,
            onSubmitQuery = { onSubmitSearch() },
            onClear = onClearSearch,
            leadingIcon = Icons.Default.Movie,
            leadingIconTint = accent,
            showLeadingBadge = true,
            borderAccentColor = accent,
            containerColor = brand.dockSurfaceColor,
            shadowElevation = if (brand.isDark) 0.dp else 3.dp,
            searchContentDescription = appString(R.string.hub_search_in, appString(R.string.nav_video)),
            testTagName = "video_hub_search",
            modifier = Modifier
                .weight(1f)
                .padding(end = 2.dp)
        )

        UniversalTopQuickActions(
            bookmarksCount = bookmarksCount,
            downloadsCount = downloadsCount,
            onNavigateToSaved = onNavigateToSaved,
            onNavigateToDownloads = onNavigateToDownloads,
            accentColor = accent,
            savedContentDescription = appString(R.string.nav_saved),
            downloadsContentDescription = appString(R.string.nav_downloads)
        )
    }
}

@Composable
private fun FeaturedCinemaSpotlightCard(
    video: CuratedCinemaVideo,
    isResolving: Boolean,
    onPlayClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    Surface(
        onClick = onPlayClick,
        shape = RoundedCornerShape(22.dp),
        color = Color(0xFF0E131D),
        shadowElevation = 8.dp,
        modifier = modifier
            .fillMaxWidth()
            .aspectRatio(16f / 9.5f)
            .clip(RoundedCornerShape(22.dp))
            .studioLuminousBorder(
                cornerRadius = 22.dp,
                borderWidth = 1.25.dp,
                accentColor = CinemaHubGold,
                durationMillis = 5400
            )
            .testTag("video_spotlight_card")
    ) {
        Box(modifier = Modifier.fillMaxSize()) {
            Image(
                painter = painterResource(id = video.thumbnailRes),
                contentDescription = video.title,
                contentScale = ContentScale.Crop,
                modifier = Modifier.fillMaxSize()
            )

            // Cinema dramatic gradient scrim
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(
                        Brush.verticalGradient(
                            colors = listOf(
                                Color.Black.copy(alpha = 0.25f),
                                Color.Transparent,
                                Color(0xCC0A0D13),
                                Color(0xF50A0D13)
                            )
                        )
                    )
            )

            // Top badges
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(12.dp)
                    .align(Alignment.TopCenter),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Surface(
                    shape = RoundedCornerShape(50),
                    color = CinemaHubGold,
                    shadowElevation = 4.dp
                ) {
                    Text(
                        text = "FEATURED • ${video.categoryLabel.uppercase(Locale.US)}",
                        style = MaterialTheme.typography.labelSmall,
                        fontSize = 10.sp,
                        fontWeight = FontWeight.ExtraBold,
                        color = Color(0xFF14110B),
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp)
                    )
                }

                Surface(
                    shape = RoundedCornerShape(8.dp),
                    color = Color.Black.copy(alpha = 0.68f),
                    border = BorderStroke(0.8.dp, Color.White.copy(alpha = 0.22f))
                ) {
                    Text(
                        text = "${video.qualityBadge} • ${video.duration}",
                        style = MaterialTheme.typography.labelSmall,
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold,
                        color = Color.White,
                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp)
                    )
                }
            }

            // Bottom Spotlight Info + Watch Now CTA
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .align(Alignment.BottomCenter)
                    .padding(14.dp),
                verticalAlignment = Alignment.Bottom,
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Column(
                    modifier = Modifier.weight(1f),
                    verticalArrangement = Arrangement.spacedBy(3.dp)
                ) {
                    Text(
                        text = video.title,
                        style = MaterialTheme.typography.titleLarge,
                        fontSize = 20.sp,
                        fontWeight = FontWeight.ExtraBold,
                        color = Color.White,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    Text(
                        text = "${video.creator} • ${video.year} • ${video.viewsLabel}",
                        style = MaterialTheme.typography.labelMedium,
                        color = Color.White.copy(alpha = 0.78f),
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }

                Surface(
                    shape = RoundedCornerShape(50),
                    color = CinemaHubGold,
                    shadowElevation = 6.dp
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 14.dp, vertical = 9.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        if (isResolving) {
                            CircularProgressIndicator(
                                color = Color(0xFF14110B),
                                strokeWidth = 2.dp,
                                modifier = Modifier.size(16.dp)
                            )
                        } else {
                            Icon(
                                imageVector = Icons.Default.PlayArrow,
                                contentDescription = "Watch Now",
                                tint = Color(0xFF14110B),
                                modifier = Modifier.size(18.dp)
                            )
                        }
                        Text(
                            text = if (isResolving) "Loading" else "Watch",
                            style = MaterialTheme.typography.labelMedium,
                            fontWeight = FontWeight.ExtraBold,
                            color = Color(0xFF14110B)
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun CuratedVideoGridCard(
    video: CuratedCinemaVideo,
    isResolving: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val avatarColors = remember(video.creator) { creatorAvatarColors(video.creator) }
    val creatorInitials = remember(video.creator) { extractCreatorInitials(video.creator) }

    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(14.dp),
        color = MaterialTheme.colorScheme.surfaceContainer,
        border = BorderStroke(
            width = 1.dp,
            color = if (isResolving) CinemaHubGold else MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.36f)
        ),
        shadowElevation = 2.dp,
        modifier = modifier.testTag("curated_grid_card_${video.id}")
    ) {
        Column(modifier = Modifier.fillMaxWidth()) {
            // Uncluttered Widescreen 16:9 Cinema Thumbnail
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .aspectRatio(16f / 9f)
                    .background(Color(0xFF101520))
            ) {
                Image(
                    painter = painterResource(id = video.thumbnailRes),
                    contentDescription = video.title,
                    contentScale = ContentScale.Crop,
                    modifier = Modifier.fillMaxSize()
                )

                // Soft bottom scrim only (keeps focal cinema art crystal clear)
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(42.dp)
                        .align(Alignment.BottomCenter)
                        .background(
                            Brush.verticalGradient(
                                listOf(Color.Transparent, Color(0xD90A0D13))
                            )
                        )
                )

                // Top-left Quality Badge
                Surface(
                    shape = RoundedCornerShape(6.dp),
                    color = Color(0xCC0A0D13),
                    border = BorderStroke(0.75.dp, CinemaHubGold.copy(alpha = 0.65f)),
                    modifier = Modifier
                        .align(Alignment.TopStart)
                        .padding(6.dp)
                ) {
                    Text(
                        text = video.qualityBadge,
                        style = MaterialTheme.typography.labelSmall,
                        fontSize = 9.sp,
                        fontWeight = FontWeight.ExtraBold,
                        color = CinemaHubGoldBright,
                        modifier = Modifier.padding(horizontal = 5.dp, vertical = 2.dp)
                    )
                }

                // Bottom-left subtle Category Micro-Tag
                Text(
                    text = video.categoryLabel,
                    style = MaterialTheme.typography.labelSmall,
                    fontSize = 9.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = Color.White.copy(alpha = 0.88f),
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier
                        .align(Alignment.BottomStart)
                        .padding(start = 7.dp, bottom = 6.dp, end = 64.dp)
                )

                // Bottom-right Crisp Duration Timecode Pill
                VideoDurationBadgePill(
                    durationText = video.duration,
                    modifier = Modifier
                        .align(Alignment.BottomEnd)
                        .padding(6.dp)
                )

                // Resolving loading veil (only visible while tapping to stream)
                if (isResolving) {
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .background(Color.Black.copy(alpha = 0.56f)),
                        contentAlignment = Alignment.Center
                    ) {
                        CircularProgressIndicator(
                            color = CinemaHubGold,
                            strokeWidth = 2.5.dp,
                            modifier = Modifier.size(24.dp)
                        )
                    }
                }
            }

            // Symmetrical Card Metadata Body (fixed 2-line title aligns left/right cards evenly)
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 10.dp, vertical = 9.dp),
                verticalArrangement = Arrangement.spacedBy(5.dp)
            ) {
                Text(
                    text = video.title,
                    style = MaterialTheme.typography.bodyMedium,
                    fontSize = 13.5.sp,
                    fontWeight = FontWeight.Bold,
                    color = MaterialTheme.colorScheme.onSurface,
                    minLines = 2,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis,
                    lineHeight = 17.5.sp
                )

                // Mini Creator Avatar + Name
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .size(16.dp)
                            .clip(CircleShape)
                            .background(Brush.linearGradient(avatarColors)),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = creatorInitials.take(1),
                            fontSize = 8.5.sp,
                            fontWeight = FontWeight.ExtraBold,
                            color = Color.White
                        )
                    }
                    Text(
                        text = video.creator,
                        style = MaterialTheme.typography.labelSmall,
                        fontSize = 11.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.weight(1f)
                    )
                }

                // Bottom Stats + Play Cue Row
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Text(
                        text = "${video.viewsLabel} • ${video.year}",
                        style = MaterialTheme.typography.labelSmall,
                        fontSize = 10.sp,
                        color = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.82f),
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.weight(1f)
                    )
                    Icon(
                        imageVector = Icons.Default.PlayArrow,
                        contentDescription = null,
                        tint = CinemaHubGold,
                        modifier = Modifier.size(16.dp)
                    )
                }
            }
        }
    }
}

@Composable
private fun CuratedVideoSingleCard(
    video: CuratedCinemaVideo,
    isResolving: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(18.dp),
        color = MaterialTheme.colorScheme.surfaceContainer,
        border = BorderStroke(
            width = 1.dp,
            color = if (isResolving) CinemaHubGold else MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.42f)
        ),
        shadowElevation = 2.dp,
        modifier = modifier
            .fillMaxWidth()
            .testTag("curated_single_card_${video.id}")
    ) {
        Column(modifier = Modifier.fillMaxWidth()) {
            // Wide 16:9 Cinema Frame
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .aspectRatio(16f / 9f)
                    .background(Color(0xFF121722))
            ) {
                Image(
                    painter = painterResource(id = video.thumbnailRes),
                    contentDescription = video.title,
                    contentScale = ContentScale.Crop,
                    modifier = Modifier.fillMaxSize()
                )
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(
                            Brush.verticalGradient(
                                listOf(Color.Black.copy(alpha = 0.14f), Color.Transparent, Color.Black.copy(alpha = 0.65f))
                            )
                        )
                )

                Surface(
                    shape = RoundedCornerShape(8.dp),
                    color = CinemaHubGold,
                    modifier = Modifier
                        .align(Alignment.TopStart)
                        .padding(10.dp)
                ) {
                    Text(
                        text = "${video.categoryLabel} • ${video.qualityBadge}",
                        style = MaterialTheme.typography.labelSmall,
                        fontSize = 10.sp,
                        fontWeight = FontWeight.ExtraBold,
                        color = Color(0xFF14110B),
                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp)
                    )
                }

                Box(
                    modifier = Modifier
                        .align(Alignment.Center)
                        .size(46.dp)
                        .clip(CircleShape)
                        .background(Color.Black.copy(alpha = 0.58f))
                        .border(1.5.dp, CinemaHubGold, CircleShape),
                    contentAlignment = Alignment.Center
                ) {
                    if (isResolving) {
                        CircularProgressIndicator(
                            color = CinemaHubGold,
                            strokeWidth = 2.5.dp,
                            modifier = Modifier.size(22.dp)
                        )
                    } else {
                        Icon(
                            imageVector = Icons.Default.PlayArrow,
                            contentDescription = "Play ${video.title}",
                            tint = CinemaHubGoldBright,
                            modifier = Modifier.size(28.dp)
                        )
                    }
                }

                VideoDurationBadgePill(
                    durationText = video.duration,
                    modifier = Modifier
                        .align(Alignment.BottomEnd)
                        .padding(10.dp)
                )
            }

            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 14.dp, vertical = 12.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Column(
                    modifier = Modifier.weight(1f),
                    verticalArrangement = Arrangement.spacedBy(3.dp)
                ) {
                    Text(
                        text = video.title,
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.Bold,
                        color = MaterialTheme.colorScheme.onSurface,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    Text(
                        text = "${video.creator} • ${video.year} • ${video.viewsLabel}",
                        style = MaterialTheme.typography.labelMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
                Surface(
                    shape = CircleShape,
                    color = CinemaHubGold.copy(alpha = 0.16f),
                    border = BorderStroke(1.dp, CinemaHubGold.copy(alpha = 0.5f)),
                    modifier = Modifier.size(38.dp)
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Icon(
                            imageVector = Icons.Default.PlayArrow,
                            contentDescription = "Watch",
                            tint = CinemaHubGold,
                            modifier = Modifier.size(20.dp)
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun ArchiveVideoCinemaGridCard(
    item: ArchiveItem,
    activeCategoryId: String,
    isResolving: Boolean,
    onClick: () -> Unit,
    onToggleBookmark: () -> Unit,
    modifier: Modifier = Modifier
) {
    val cleanTitle = remember(item.title) { cleanWatchVideoTitle(item.title) }
    val cleanCreator = remember(item.creator, item.collection) {
        cleanWatchCreatorName(item.creator, item.collection)
    }
    val avatarColors = remember(cleanCreator) { creatorAvatarColors(cleanCreator) }
    val creatorInitials = remember(cleanCreator) { extractCreatorInitials(cleanCreator) }
    val fallbackArtwork = remember(item.identifier, activeCategoryId) {
        fallbackCinemaArtworkFor(item, activeCategoryId)
    }
    val year = item.date?.take(4)?.takeIf { it.length == 4 && it.all(Char::isDigit) }

    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(14.dp),
        color = MaterialTheme.colorScheme.surfaceContainer,
        border = BorderStroke(
            width = 1.dp,
            color = if (isResolving) CinemaHubGold else MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.36f)
        ),
        shadowElevation = 2.dp,
        modifier = modifier.testTag("archive_video_grid_${item.identifier}")
    ) {
        Column(modifier = Modifier.fillMaxWidth()) {
            // Uncluttered Widescreen 16:9 Thumbnail
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .aspectRatio(16f / 9f)
                    .background(Color(0xFF101520))
            ) {
                // Guaranteed crisp cinema fallback artwork underneath remote thumbnail
                Image(
                    painter = painterResource(id = fallbackArtwork),
                    contentDescription = null,
                    contentScale = ContentScale.Crop,
                    modifier = Modifier.fillMaxSize()
                )
                AsyncImage(
                    model = item.thumbnailUrl,
                    contentDescription = cleanTitle,
                    contentScale = ContentScale.Crop,
                    modifier = Modifier.fillMaxSize()
                )

                // Soft lower gradient scrim for crisp duration readability
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(40.dp)
                        .align(Alignment.BottomCenter)
                        .background(
                            Brush.verticalGradient(
                                listOf(Color.Transparent, Color(0xD90A0D13))
                            )
                        )
                )

                // Top-left Year or Video Pill
                if (year != null) {
                    Surface(
                        shape = RoundedCornerShape(6.dp),
                        color = Color(0xBF0A0D13),
                        modifier = Modifier
                            .align(Alignment.TopStart)
                            .padding(6.dp)
                    ) {
                        Text(
                            text = year,
                            style = MaterialTheme.typography.labelSmall,
                            fontSize = 9.sp,
                            fontWeight = FontWeight.Bold,
                            color = Color.White.copy(alpha = 0.92f),
                            modifier = Modifier.padding(horizontal = 5.dp, vertical = 2.dp)
                        )
                    }
                }

                // Bottom-right Real Video Duration Pill (or clean "HD" fallback when runtime not indexed)
                if (!item.duration.isNullOrBlank()) {
                    VideoDurationBadgePill(
                        durationText = item.duration,
                        modifier = Modifier
                            .align(Alignment.BottomEnd)
                            .padding(6.dp)
                    )
                } else {
                    Surface(
                        shape = RoundedCornerShape(6.dp),
                        color = Color(0xD90A0D13),
                        modifier = Modifier
                            .align(Alignment.BottomEnd)
                            .padding(6.dp)
                    ) {
                        Text(
                            text = "VIDEO",
                            style = MaterialTheme.typography.labelSmall,
                            fontSize = 9.sp,
                            fontWeight = FontWeight.Bold,
                            color = CinemaHubGoldBright,
                            modifier = Modifier.padding(horizontal = 5.dp, vertical = 2.dp)
                        )
                    }
                }

                if (isResolving) {
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .background(Color.Black.copy(alpha = 0.56f)),
                        contentAlignment = Alignment.Center
                    ) {
                        CircularProgressIndicator(
                            color = CinemaHubGold,
                            strokeWidth = 2.5.dp,
                            modifier = Modifier.size(24.dp)
                        )
                    }
                }
            }

            // Symmetrical Card Metadata Body
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 10.dp, vertical = 9.dp),
                verticalArrangement = Arrangement.spacedBy(5.dp)
            ) {
                Text(
                    text = cleanTitle,
                    style = MaterialTheme.typography.bodyMedium,
                    fontSize = 13.5.sp,
                    fontWeight = FontWeight.Bold,
                    color = MaterialTheme.colorScheme.onSurface,
                    minLines = 2,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis,
                    lineHeight = 17.5.sp
                )

                // Mini Creator Avatar + Clean Creator Name
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .size(16.dp)
                            .clip(CircleShape)
                            .background(Brush.linearGradient(avatarColors)),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = creatorInitials.take(1),
                            fontSize = 8.5.sp,
                            fontWeight = FontWeight.ExtraBold,
                            color = Color.White
                        )
                    }
                    Text(
                        text = cleanCreator,
                        style = MaterialTheme.typography.labelSmall,
                        fontSize = 11.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.weight(1f)
                    )
                }

                // Bottom Stats + Subtle Bookmark Action
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(4.dp),
                        modifier = Modifier.weight(1f)
                    ) {
                        Icon(
                            imageVector = Icons.Default.Visibility,
                            contentDescription = null,
                            tint = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.78f),
                            modifier = Modifier.size(11.dp)
                        )
                        Text(
                            text = if (item.downloads > 0) "${formatHubCompactCount(item.downloads)} views" else "Archive Film",
                            style = MaterialTheme.typography.labelSmall,
                            fontSize = 10.sp,
                            color = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.82f),
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }

                    Box(
                        modifier = Modifier
                            .size(24.dp)
                            .clip(CircleShape)
                            .clickable(onClick = onToggleBookmark),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = if (item.isBookmarked) Icons.Default.Bookmark else Icons.Default.BookmarkBorder,
                            contentDescription = if (item.isBookmarked) "Remove bookmark" else "Save video",
                            tint = if (item.isBookmarked) CinemaHubGold else MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.75f),
                            modifier = Modifier.size(15.dp)
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun ArchiveVideoCinemaSingleCard(
    item: ArchiveItem,
    activeCategoryId: String,
    isResolving: Boolean,
    onClick: () -> Unit,
    onToggleBookmark: () -> Unit,
    modifier: Modifier = Modifier
) {
    val cleanTitle = remember(item.title) { cleanWatchVideoTitle(item.title) }
    val cleanCreator = remember(item.creator, item.collection) {
        cleanWatchCreatorName(item.creator, item.collection)
    }
    val fallbackArtwork = remember(item.identifier, activeCategoryId) {
        fallbackCinemaArtworkFor(item, activeCategoryId)
    }
    val year = item.date?.take(4)?.takeIf { it.length == 4 && it.all(Char::isDigit) }

    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(18.dp),
        color = MaterialTheme.colorScheme.surfaceContainer,
        border = BorderStroke(
            width = 1.dp,
            color = if (isResolving) CinemaHubGold else MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.42f)
        ),
        shadowElevation = 2.dp,
        modifier = modifier
            .fillMaxWidth()
            .testTag("archive_video_single_${item.identifier}")
    ) {
        Column(modifier = Modifier.fillMaxWidth()) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .aspectRatio(16f / 9f)
                    .background(Color(0xFF121722))
            ) {
                Image(
                    painter = painterResource(id = fallbackArtwork),
                    contentDescription = null,
                    contentScale = ContentScale.Crop,
                    modifier = Modifier.fillMaxSize()
                )
                AsyncImage(
                    model = item.thumbnailUrl,
                    contentDescription = cleanTitle,
                    contentScale = ContentScale.Crop,
                    modifier = Modifier.fillMaxSize()
                )
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(
                            Brush.verticalGradient(
                                listOf(Color.Black.copy(alpha = 0.14f), Color.Transparent, Color.Black.copy(alpha = 0.65f))
                            )
                        )
                )

                if (year != null) {
                    Surface(
                        shape = RoundedCornerShape(7.dp),
                        color = Color(0xBF0A0D13),
                        modifier = Modifier
                            .align(Alignment.TopStart)
                            .padding(10.dp)
                    ) {
                        Text(
                            text = year,
                            style = MaterialTheme.typography.labelSmall,
                            fontWeight = FontWeight.Bold,
                            color = Color.White,
                            modifier = Modifier.padding(horizontal = 7.dp, vertical = 3.dp)
                        )
                    }
                }

                Box(
                    modifier = Modifier
                        .align(Alignment.Center)
                        .size(44.dp)
                        .clip(CircleShape)
                        .background(Color.Black.copy(alpha = 0.58f))
                        .border(1.5.dp, CinemaHubGold, CircleShape),
                    contentAlignment = Alignment.Center
                ) {
                    if (isResolving) {
                        CircularProgressIndicator(
                            color = CinemaHubGold,
                            strokeWidth = 2.5.dp,
                            modifier = Modifier.size(20.dp)
                        )
                    } else {
                        Icon(
                            imageVector = Icons.Default.PlayArrow,
                            contentDescription = "Play $cleanTitle",
                            tint = CinemaHubGoldBright,
                            modifier = Modifier.size(26.dp)
                        )
                    }
                }

                if (!item.duration.isNullOrBlank()) {
                    VideoDurationBadgePill(
                        durationText = item.duration,
                        modifier = Modifier
                            .align(Alignment.BottomEnd)
                            .padding(10.dp)
                    )
                }
            }

            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 14.dp, vertical = 12.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Column(
                    modifier = Modifier.weight(1f),
                    verticalArrangement = Arrangement.spacedBy(3.dp)
                ) {
                    Text(
                        text = cleanTitle,
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.Bold,
                        color = MaterialTheme.colorScheme.onSurface,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis
                    )
                    val meta = buildList {
                        add(cleanCreator)
                        item.duration?.let { add(it) }
                        if (item.downloads > 0) add("${formatHubCompactCount(item.downloads)} views")
                    }.joinToString(" • ")
                    Text(
                        text = meta,
                        style = MaterialTheme.typography.labelMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }

                IconButton(
                    onClick = onToggleBookmark,
                    modifier = Modifier.size(40.dp)
                ) {
                    Icon(
                        imageVector = if (item.isBookmarked) Icons.Default.Bookmark else Icons.Default.BookmarkBorder,
                        contentDescription = if (item.isBookmarked) "Remove bookmark" else "Save video",
                        tint = if (item.isBookmarked) CinemaHubGold else MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
        }
    }
}

@Composable
private fun VideoDurationBadgePill(
    durationText: String,
    modifier: Modifier = Modifier
) {
    Surface(
        shape = RoundedCornerShape(6.dp),
        color = Color(0xE60A0D13),
        border = BorderStroke(0.6.dp, Color.White.copy(alpha = 0.16f)),
        modifier = modifier
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 5.5.dp, vertical = 2.5.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(3.dp)
        ) {
            Icon(
                imageVector = Icons.Default.Schedule,
                contentDescription = null,
                tint = CinemaHubGoldBright,
                modifier = Modifier.size(10.dp)
            )
            Text(
                text = durationText,
                style = MaterialTheme.typography.labelSmall,
                fontSize = 9.5.sp,
                fontWeight = FontWeight.Bold,
                color = Color.White,
                maxLines = 1
            )
        }
    }
}

@Composable
private fun VideoHubSortStrip(
    selectedSort: SortOrder,
    accent: Color,
    onSelectSort: (SortOrder) -> Unit
) {
    val sortChoices = listOf(
        SortOrder.MOST_DOWNLOADS to R.string.hub_sort_popular,
        SortOrder.RECENTLY_ADDED to R.string.hub_sort_recent,
        SortOrder.NEWEST_DATE to R.string.hub_sort_newest
    )

    Row(
        modifier = Modifier
            .fillMaxWidth()
            .horizontalScroll(rememberScrollState()),
        horizontalArrangement = Arrangement.spacedBy(6.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Icon(
            imageVector = Icons.Default.Sort,
            contentDescription = null,
            tint = MaterialTheme.colorScheme.onSurfaceVariant,
            modifier = Modifier.size(16.dp)
        )
        sortChoices.forEach { (order, labelRes) ->
            val isSelected = selectedSort == order
            Surface(
                onClick = { onSelectSort(order) },
                shape = RoundedCornerShape(10.dp),
                color = if (isSelected) accent.copy(alpha = 0.18f) else MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.45f),
                border = BorderStroke(
                    1.dp,
                    if (isSelected) accent.copy(alpha = 0.55f) else Color.Transparent
                ),
                modifier = Modifier.testTag("video_hub_sort_${order.name.lowercase()}")
            ) {
                Text(
                    text = appString(labelRes),
                    style = MaterialTheme.typography.labelSmall,
                    fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                    color = if (isSelected) accent else MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 7.dp)
                )
            }
        }
    }
}

private fun formatHubCompactCount(count: Long): String {
    return when {
        count >= 1_000_000L -> String.format(Locale.US, "%.1fM", count / 1_000_000.0)
        count >= 1_000L -> String.format(Locale.US, "%.1fK", count / 1_000.0)
        else -> count.toString()
    }
}
