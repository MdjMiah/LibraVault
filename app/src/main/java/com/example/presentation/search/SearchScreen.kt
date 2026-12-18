package com.example.presentation.search

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.scaleIn
import androidx.compose.animation.scaleOut
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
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
import androidx.compose.material.icons.automirrored.filled.Sort
import androidx.compose.material.icons.filled.Android
import androidx.compose.material.icons.filled.Audiotrack
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Explore
import androidx.compose.material.icons.filled.Folder
import androidx.compose.material.icons.filled.Image
import androidx.compose.material.icons.filled.KeyboardArrowDown
import androidx.compose.material.icons.filled.KeyboardArrowUp
import androidx.compose.material.icons.filled.MenuBook
import androidx.compose.material.icons.filled.Movie
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Tune
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SmallFloatingActionButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.material3.rememberModalBottomSheetState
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
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.input.nestedscroll.nestedScroll
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.example.core.ads.InlineBannerAd
import com.example.domain.model.MediaTypeFilter
import com.example.domain.model.SearchQuery
import com.example.domain.model.SortOrder
import com.example.presentation.components.ArchiveItemCard
import com.example.presentation.components.ArchiveItemGridCard
import com.example.presentation.components.ErrorState
import com.example.presentation.components.FilterBottomSheet
import com.example.presentation.components.LayoutViewToggle
import com.example.presentation.components.StudioAmbientAuroraBackdrop
import com.example.presentation.components.rememberStudioScrollChromeState
import com.example.presentation.components.studioLuminousBorder
import com.example.ui.theme.LocalStudioBrand
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SearchScreen(
    initialQuery: String = "",
    initialType: String = "ALL",
    onNavigateBack: (() -> Unit)? = null,
    onNavigateToDetails: (identifier: String) -> Unit,
    viewModel: SearchViewModel = viewModel()
) {
    val uiState by viewModel.uiState.collectAsStateWithLifecycle()
    val recentSearches by viewModel.recentSearches.collectAsStateWithLifecycle()
    val keyboardController = LocalSoftwareKeyboardController.current
    val listState = rememberLazyListState()
    val coroutineScope = rememberCoroutineScope()
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    var sortMenuExpanded by remember { mutableStateOf(false) }
    var isGridView by remember { mutableStateOf(false) }

    LaunchedEffect(initialQuery, initialType) {
        viewModel.initialize(initialQuery, initialType)
    }

    val shouldLoadMore by remember {
        derivedStateOf {
            val totalItems = listState.layoutInfo.totalItemsCount
            val lastVisible = listState.layoutInfo.visibleItemsInfo.lastOrNull()?.index ?: 0
            totalItems > 0 && lastVisible >= totalItems - 3
        }
    }

    val showScrollToTop by remember {
        derivedStateOf { listState.firstVisibleItemIndex >= 4 }
    }

    LaunchedEffect(shouldLoadMore) {
        if (shouldLoadMore && uiState.canLoadMore && !uiState.isLoading && !uiState.isLoadingMore) {
            viewModel.loadNextPage()
        }
    }

    if (uiState.isFilterSheetOpen) {
        FilterBottomSheet(
            sheetState = sheetState,
            currentQuery = uiState.query,
            onApply = { updated -> viewModel.updateFilters(updated) },
            onDismiss = { viewModel.setFilterSheetOpen(false) }
        )
    }

    val advancedFilterCount = remember(uiState.query) { countAdvancedFilters(uiState.query) }
    val totalActiveFilterCount = remember(uiState.query) {
        advancedFilterCount +
            (if (uiState.query.mediaType != MediaTypeFilter.ALL) 1 else 0) +
            (if (uiState.query.sortOrder != SortOrder.RELEVANCE) 1 else 0)
    }

    val isAtTop by remember {
        derivedStateOf { listState.firstVisibleItemIndex == 0 && listState.firstVisibleItemScrollOffset < 20 }
    }
    val chromeState = rememberStudioScrollChromeState(isAtTop = isAtTop)

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background)
    ) {
        // Living studio brand aurora flowing seamlessly behind mobile status bar & search header
        StudioAmbientAuroraBackdrop(
            modifier = Modifier
                .fillMaxWidth()
                .height(220.dp)
        )

        Scaffold(
            containerColor = androidx.compose.ui.graphics.Color.Transparent,
            contentWindowInsets = WindowInsets(0, 0, 0, 0),
            modifier = Modifier.nestedScroll(chromeState.nestedScrollConnection),
            topBar = {
            SearchHeaderBar(
                searchInput = uiState.searchInput,
                selectedMediaType = uiState.query.mediaType,
                activeFilterCount = advancedFilterCount,
                showBackButton = onNavigateBack != null,
                isCollapsed = chromeState.isCollapsed,
                isAtTop = isAtTop,
                onBackClick = { onNavigateBack?.invoke() },
                onSearchInputChange = { viewModel.onSearchInputChanged(it) },
                onClearInput = { viewModel.clearSearchInput() },
                onSubmitSearch = {
                    keyboardController?.hide()
                    viewModel.submitSearch()
                },
                onOpenFilters = {
                    keyboardController?.hide()
                    viewModel.setFilterSheetOpen(true)
                },
                onSelectMediaType = { mediaType ->
                    keyboardController?.hide()
                    viewModel.selectMediaType(mediaType)
                }
            )
        },
        floatingActionButton = {
            AnimatedVisibility(
                visible = showScrollToTop && uiState.results.isNotEmpty(),
                enter = fadeIn() + scaleIn(),
                exit = fadeOut() + scaleOut()
            ) {
                SmallFloatingActionButton(
                    onClick = {
                        coroutineScope.launch { listState.animateScrollToItem(0) }
                    },
                    containerColor = MaterialTheme.colorScheme.primaryContainer,
                    contentColor = MaterialTheme.colorScheme.primary,
                    shape = CircleShape,
                    modifier = Modifier
                        .padding(bottom = 80.dp)
                        .testTag("search_scroll_to_top_fab")
                ) {
                    Icon(
                        imageVector = Icons.Default.KeyboardArrowUp,
                        contentDescription = "Scroll to top"
                    )
                }
            }
        }
    ) { innerPadding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
        ) {
            // Active Advanced Filter Pills (only Year / Language / Creator / Collection / Subject)
            if (advancedFilterCount > 0) {
                ActiveAdvancedFiltersBar(
                    query = uiState.query,
                    onRemoveFilter = { viewModel.removeFilter(it) },
                    onClearAll = { viewModel.clearAllFilters() }
                )
            }

            // Main Content Area
            Box(modifier = Modifier.fillMaxSize()) {
                when {
                    uiState.isLoading && uiState.results.isEmpty() -> {
                        SearchLoadingSkeleton(isGridView = isGridView)
                    }

                    uiState.errorMessage != null && uiState.results.isEmpty() -> {
                        ErrorState(
                            message = uiState.errorMessage ?: "Search failed",
                            onRetry = { viewModel.retry() }
                        )
                    }

                    !uiState.hasSearched && uiState.results.isEmpty() -> {
                        SearchDiscoveryContent(
                            recentSearches = recentSearches,
                            onSelectRecent = { term ->
                                keyboardController?.hide()
                                viewModel.selectRecentSearch(term)
                            },
                            onFillRecent = { term ->
                                viewModel.fillSearchInput(term)
                            },
                            onDeleteRecent = { term ->
                                viewModel.deleteRecentSearch(term)
                            },
                            onClearRecent = { viewModel.clearRecentSearches() },
                            onSelectCollection = { col ->
                                keyboardController?.hide()
                                viewModel.selectQuickSuggestion(
                                    displayInput = "",
                                    mediaType = col.mediaType,
                                    collection = col.collection,
                                    language = col.language,
                                    subject = col.subject,
                                    sortOrder = SortOrder.MOST_DOWNLOADS
                                )
                            },
                            onSelectTopic = { topic ->
                                keyboardController?.hide()
                                viewModel.selectQuickSuggestion(
                                    displayInput = topic.query,
                                    mediaType = topic.mediaType,
                                    subject = topic.subject,
                                    sortOrder = if (topic.query.isNotBlank()) SortOrder.RELEVANCE else SortOrder.MOST_DOWNLOADS,
                                    recordHistoryTerm = topic.query.takeIf { it.isNotBlank() }
                                )
                            }
                        )
                    }

                    !uiState.isLoading && uiState.results.isEmpty() -> {
                        NoSearchResultsState(
                            queryText = uiState.searchInput,
                            hasActiveFilters = totalActiveFilterCount > 0,
                            onClearFilters = { viewModel.clearAllFilters() },
                            onOpenFilters = { viewModel.setFilterSheetOpen(true) }
                        )
                    }

                    else -> {
                        PullToRefreshBox(
                            isRefreshing = uiState.isRefreshing,
                            onRefresh = { viewModel.refresh() },
                            modifier = Modifier.fillMaxSize()
                        ) {
                            LazyColumn(
                                state = listState,
                                contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 10.dp, bottom = 112.dp),
                                verticalArrangement = Arrangement.spacedBy(11.dp),
                                modifier = Modifier.fillMaxSize()
                            ) {
                                // Results Controls Bar
                                item(key = "results_toolbar") {
                                    val brand = com.example.ui.theme.LocalStudioBrand.current
                                    Row(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .padding(bottom = 2.dp),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Surface(
                                            shape = RoundedCornerShape(14.dp),
                                            color = brand.elevatedCardSurface,
                                            border = BorderStroke(1.dp, brand.cardBorderColor),
                                            shadowElevation = if (brand.isDark) 0.dp else 1.dp
                                        ) {
                                            Text(
                                                text = "${uiState.results.size}${if (uiState.canLoadMore) "+" else ""} results",
                                                style = MaterialTheme.typography.labelMedium,
                                                fontWeight = FontWeight.SemiBold,
                                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                                modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp)
                                            )
                                        }

                                        Row(
                                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                                            verticalAlignment = Alignment.CenterVertically
                                        ) {
                                            // Sleek Sort Dropdown Pill
                                            Box {
                                                val isCustomSort = uiState.query.sortOrder != SortOrder.RELEVANCE
                                                Surface(
                                                    onClick = { sortMenuExpanded = true },
                                                    shape = RoundedCornerShape(14.dp),
                                                    color = if (isCustomSort) {
                                                        brand.brandPrimary.copy(alpha = if (brand.isDark) 0.22f else 0.14f)
                                                    } else {
                                                        brand.elevatedCardSurface
                                                    },
                                                    border = BorderStroke(
                                                        1.dp,
                                                        if (isCustomSort) {
                                                            brand.brandPrimary.copy(alpha = 0.50f)
                                                        } else {
                                                            brand.cardBorderColor
                                                        }
                                                    ),
                                                    shadowElevation = if (brand.isDark) 0.dp else 1.dp,
                                                    modifier = Modifier.testTag("search_quick_sort_chip")
                                                ) {
                                                    Row(
                                                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
                                                        verticalAlignment = Alignment.CenterVertically,
                                                        horizontalArrangement = Arrangement.spacedBy(4.dp)
                                                    ) {
                                                        Icon(
                                                            imageVector = Icons.AutoMirrored.Filled.Sort,
                                                            contentDescription = "Sort",
                                                            tint = if (isCustomSort) brand.brandPrimary else MaterialTheme.colorScheme.onSurfaceVariant,
                                                            modifier = Modifier.size(16.dp)
                                                        )
                                                        Text(
                                                            text = uiState.query.sortOrder.label,
                                                            style = MaterialTheme.typography.labelMedium,
                                                            fontWeight = FontWeight.SemiBold,
                                                            color = if (isCustomSort) brand.brandPrimary else MaterialTheme.colorScheme.onSurface,
                                                            maxLines = 1
                                                        )
                                                        Icon(
                                                            imageVector = Icons.Default.KeyboardArrowDown,
                                                            contentDescription = null,
                                                            tint = if (isCustomSort) brand.brandPrimary else MaterialTheme.colorScheme.onSurfaceVariant,
                                                            modifier = Modifier.size(16.dp)
                                                        )
                                                    }
                                                }

                                                DropdownMenu(
                                                    expanded = sortMenuExpanded,
                                                    onDismissRequest = { sortMenuExpanded = false }
                                                ) {
                                                    SortOrder.entries.forEach { order ->
                                                        val isSelected = uiState.query.sortOrder == order
                                                        DropdownMenuItem(
                                                            text = {
                                                                Text(
                                                                    text = order.label,
                                                                    fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Normal,
                                                                    color = if (isSelected) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurface
                                                                )
                                                            },
                                                            trailingIcon = if (isSelected) {
                                                                {
                                                                    Icon(
                                                                        imageVector = Icons.Default.Check,
                                                                        contentDescription = null,
                                                                        tint = MaterialTheme.colorScheme.primary,
                                                                        modifier = Modifier.size(18.dp)
                                                                    )
                                                                }
                                                            } else null,
                                                            onClick = {
                                                                sortMenuExpanded = false
                                                                viewModel.updateFilters(uiState.query.copy(sortOrder = order))
                                                            }
                                                        )
                                                    }
                                                }
                                            }

                                            LayoutViewToggle(
                                                isGridView = isGridView,
                                                onSelectGridView = { isGridView = it },
                                                testTagPrefix = "search_results_view"
                                            )
                                        }
                                    }
                                }

                                // Results Items (2-item Grid vs Single-item List) with mid-feed inline banner
                                if (isGridView) {
                                    val chunkedResults = uiState.results.chunked(2)
                                    val showMidAd = uiState.results.size >= 3
                                    val adInsertAfterRow = 1.coerceAtMost(chunkedResults.lastIndex)
                                    chunkedResults.forEachIndexed { rowIndex, rowItems ->
                                        item(key = "grid_${rowItems.joinToString("_") { it.identifier }}") {
                                            Row(
                                                modifier = Modifier.fillMaxWidth(),
                                                horizontalArrangement = Arrangement.spacedBy(12.dp)
                                            ) {
                                                rowItems.forEach { item ->
                                                    ArchiveItemGridCard(
                                                        item = item,
                                                        onClick = { onNavigateToDetails(item.identifier) },
                                                        onBookmarkToggle = { viewModel.toggleBookmark(item) },
                                                        modifier = Modifier.weight(1f)
                                                    )
                                                }
                                                if (rowItems.size == 1) {
                                                    Spacer(modifier = Modifier.weight(1f))
                                                }
                                            }
                                        }
                                        if (showMidAd && rowIndex == adInsertAfterRow) {
                                            item(key = "search_results_inline_ad") {
                                                InlineBannerAd()
                                            }
                                        }
                                    }
                                } else {
                                    val showMidAd = uiState.results.size >= 3
                                    val adInsertAfterIndex = 2.coerceAtMost(uiState.results.lastIndex)
                                    uiState.results.forEachIndexed { index, item ->
                                        item(key = item.identifier) {
                                            ArchiveItemCard(
                                                item = item,
                                                onClick = { onNavigateToDetails(item.identifier) },
                                                onBookmarkToggle = { viewModel.toggleBookmark(item) }
                                            )
                                        }
                                        if (showMidAd && index == adInsertAfterIndex) {
                                            item(key = "search_results_inline_ad") {
                                                InlineBannerAd()
                                            }
                                        }
                                    }
                                }

                                // Pagination Footer
                                if (uiState.isLoadingMore) {
                                    item(key = "loading_more_indicator") {
                                        Box(
                                            modifier = Modifier
                                                .fillMaxWidth()
                                                .padding(16.dp),
                                            contentAlignment = Alignment.Center
                                        ) {
                                            CircularProgressIndicator(
                                                modifier = Modifier.size(26.dp),
                                                strokeWidth = 2.5.dp
                                            )
                                        }
                                    }
                                } else if (uiState.canLoadMore) {
                                    item(key = "load_more_footer") {
                                        Box(
                                            modifier = Modifier
                                                .fillMaxWidth()
                                                .padding(vertical = 10.dp),
                                            contentAlignment = Alignment.Center
                                        ) {
                                            OutlinedButton(
                                                onClick = { viewModel.loadNextPage() },
                                                shape = RoundedCornerShape(14.dp),
                                                modifier = Modifier.testTag("load_more_button")
                                            ) {
                                                Text("Load More Results")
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
}

@Composable
private fun SearchHeaderBar(
    searchInput: String,
    selectedMediaType: MediaTypeFilter,
    activeFilterCount: Int,
    showBackButton: Boolean,
    isCollapsed: Boolean,
    isAtTop: Boolean,
    onBackClick: () -> Unit,
    onSearchInputChange: (String) -> Unit,
    onClearInput: () -> Unit,
    onSubmitSearch: () -> Unit,
    onOpenFilters: () -> Unit,
    onSelectMediaType: (MediaTypeFilter) -> Unit
) {
    var isFocused by remember { mutableStateOf(false) }
    val brand = LocalStudioBrand.current
    val headerBg by animateColorAsState(
        targetValue = if (isAtTop) {
            androidx.compose.ui.graphics.Color.Transparent
        } else {
            MaterialTheme.colorScheme.background.copy(alpha = 0.96f)
        },
        animationSpec = tween(220),
        label = "search_header_bg"
    )

    Surface(
        color = headerBg,
        tonalElevation = 0.dp,
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .statusBarsPadding()
                .padding(top = 8.dp, bottom = if (isCollapsed) 8.dp else 0.dp)
        ) {
            // Row 1: Pill Search Input + Badged Filter Button
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Surface(
                    shape = RoundedCornerShape(26.dp),
                    color = if (brand.isDark) {
                        MaterialTheme.colorScheme.surfaceContainerHigh.copy(alpha = 0.85f)
                    } else {
                        MaterialTheme.colorScheme.surface
                    },
                    shadowElevation = if (brand.isDark) 0.dp else 3.dp,
                    border = if (isFocused) null else BorderStroke(1.dp, brand.cardBorderColor),
                    modifier = Modifier
                        .weight(1f)
                        .height(50.dp)
                        .then(
                            if (isFocused) {
                                Modifier
                                    .clip(RoundedCornerShape(26.dp))
                                    .studioLuminousBorder(cornerRadius = 26.dp, borderWidth = 1.5.dp, durationMillis = 3600)
                            } else {
                                Modifier
                            }
                        )
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxSize()
                            .padding(start = if (showBackButton) 4.dp else 14.dp, end = 6.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        if (showBackButton) {
                            IconButton(
                                onClick = onBackClick,
                                modifier = Modifier
                                    .size(40.dp)
                                    .testTag("search_back_button")
                            ) {
                                Icon(
                                    imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                                    contentDescription = "Back",
                                    tint = MaterialTheme.colorScheme.onSurface,
                                    modifier = Modifier.size(20.dp)
                                )
                            }
                        } else {
                            Icon(
                                imageVector = Icons.Default.Search,
                                contentDescription = null,
                                tint = MaterialTheme.colorScheme.primary,
                                modifier = Modifier.size(20.dp)
                            )
                            Spacer(modifier = Modifier.width(10.dp))
                        }

                        Box(
                            modifier = Modifier.weight(1f),
                            contentAlignment = Alignment.CenterStart
                        ) {
                            if (searchInput.isEmpty()) {
                                Text(
                                    text = "Search books, audio, films…",
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.78f),
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                            BasicTextField(
                                value = searchInput,
                                onValueChange = onSearchInputChange,
                                singleLine = true,
                                textStyle = MaterialTheme.typography.bodyMedium.copy(
                                    color = MaterialTheme.colorScheme.onSurface
                                ),
                                cursorBrush = SolidColor(MaterialTheme.colorScheme.primary),
                                keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search),
                                keyboardActions = KeyboardActions(onSearch = { onSubmitSearch() }),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .onFocusChanged { isFocused = it.isFocused }
                                    .testTag("search_text_field")
                            )
                        }

                        if (searchInput.isNotEmpty()) {
                            IconButton(
                                onClick = onClearInput,
                                modifier = Modifier
                                    .size(36.dp)
                                    .testTag("search_clear_button")
                            ) {
                                Icon(
                                    imageVector = Icons.Default.Close,
                                    contentDescription = "Clear search",
                                    tint = MaterialTheme.colorScheme.onSurfaceVariant,
                                    modifier = Modifier.size(18.dp)
                                )
                            }
                        }
                    }
                }

                // Filters Button with active badge
                Box {
                    val hasAdvanced = activeFilterCount > 0
                    Surface(
                        onClick = onOpenFilters,
                        shape = RoundedCornerShape(16.dp),
                        color = if (hasAdvanced) {
                            MaterialTheme.colorScheme.primaryContainer
                        } else {
                            MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.55f)
                        },
                        border = BorderStroke(
                            1.dp,
                            if (hasAdvanced) {
                                MaterialTheme.colorScheme.primary.copy(alpha = 0.55f)
                            } else {
                                MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.6f)
                            }
                        ),
                        modifier = Modifier
                            .size(50.dp)
                            .testTag("open_filter_button")
                    ) {
                        Box(contentAlignment = Alignment.Center) {
                            Icon(
                                imageVector = Icons.Default.Tune,
                                contentDescription = "Filters",
                                tint = if (hasAdvanced) {
                                    MaterialTheme.colorScheme.primary
                                } else {
                                    MaterialTheme.colorScheme.onSurface
                                },
                                modifier = Modifier.size(22.dp)
                            )
                        }
                    }

                    if (activeFilterCount > 0) {
                        Box(
                            modifier = Modifier
                                .align(Alignment.TopEnd)
                                .padding(top = 2.dp, end = 2.dp)
                                .size(18.dp)
                                .clip(CircleShape)
                                .background(MaterialTheme.colorScheme.primary),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = activeFilterCount.toString(),
                                style = MaterialTheme.typography.labelSmall,
                                fontWeight = FontWeight.Bold,
                                color = MaterialTheme.colorScheme.onPrimary
                            )
                        }
                    }
                }
            }

            // Row 2: 1-Tap Media Type Quick Strip (smoothly hides while scrolling down)
            AnimatedVisibility(visible = !isCollapsed) {
                val visibleMediaTypes = remember {
                    MediaTypeFilter.entries.filter { it != MediaTypeFilter.COLLECTIONS }
                }
                LazyRow(
                    contentPadding = PaddingValues(horizontal = 16.dp, vertical = 10.dp),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    items(visibleMediaTypes, key = { it.name }) { type ->
                        val selected = selectedMediaType == type
                        Surface(
                            onClick = { onSelectMediaType(type) },
                            shape = RoundedCornerShape(12.dp),
                            color = if (selected) {
                                MaterialTheme.colorScheme.primaryContainer
                            } else {
                                MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.45f)
                            },
                            border = BorderStroke(
                                1.dp,
                                if (selected) {
                                    MaterialTheme.colorScheme.primary.copy(alpha = 0.55f)
                                } else {
                                    MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.35f)
                                }
                            ),
                            modifier = Modifier.testTag("search_media_type_${type.name}")
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 12.dp, vertical = 7.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                Icon(
                                    imageVector = mediaTypeIcon(type),
                                    contentDescription = null,
                                    tint = if (selected) {
                                        MaterialTheme.colorScheme.primary
                                    } else {
                                        MaterialTheme.colorScheme.onSurfaceVariant
                                    },
                                    modifier = Modifier.size(15.dp)
                                )
                                Text(
                                    text = mediaTypeShortLabel(type),
                                    style = MaterialTheme.typography.labelMedium,
                                    fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
                                    color = if (selected) {
                                        MaterialTheme.colorScheme.onPrimaryContainer
                                    } else {
                                        MaterialTheme.colorScheme.onSurface
                                    }
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun ActiveAdvancedFiltersBar(
    query: SearchQuery,
    onRemoveFilter: ((SearchQuery) -> SearchQuery) -> Unit,
    onClearAll: () -> Unit
) {
    val scrollState = rememberScrollState()
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .background(MaterialTheme.colorScheme.surface.copy(alpha = 0.6f))
            .horizontalScroll(scrollState)
            .padding(horizontal = 16.dp, vertical = 8.dp),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        query.language?.let { lang ->
            ActiveFilterPill(
                label = "Language: $lang",
                onRemove = { onRemoveFilter { it.copy(language = null) } }
            )
        }
        query.year?.let { year ->
            ActiveFilterPill(
                label = "Year: $year",
                onRemove = { onRemoveFilter { it.copy(year = null) } }
            )
        }
        query.creator?.let { creator ->
            ActiveFilterPill(
                label = "Creator: $creator",
                onRemove = { onRemoveFilter { it.copy(creator = null) } }
            )
        }
        query.collection?.let { collection ->
            ActiveFilterPill(
                label = "Collection: $collection",
                onRemove = { onRemoveFilter { it.copy(collection = null) } }
            )
        }
        query.subject?.let { subject ->
            ActiveFilterPill(
                label = "Subject: $subject",
                onRemove = { onRemoveFilter { it.copy(subject = null) } }
            )
        }

        Surface(
            onClick = onClearAll,
            shape = RoundedCornerShape(10.dp),
            color = MaterialTheme.colorScheme.errorContainer.copy(alpha = 0.45f),
            modifier = Modifier.testTag("clear_active_filters_button")
        ) {
            Text(
                text = "Clear all",
                style = MaterialTheme.typography.labelSmall,
                fontWeight = FontWeight.SemiBold,
                color = MaterialTheme.colorScheme.error,
                modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp)
            )
        }
    }
}

@Composable
private fun ActiveFilterPill(
    label: String,
    onRemove: () -> Unit
) {
    Surface(
        onClick = onRemove,
        shape = RoundedCornerShape(10.dp),
        color = MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.8f),
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.primary.copy(alpha = 0.35f))
    ) {
        Row(
            modifier = Modifier.padding(start = 10.dp, end = 6.dp, top = 5.dp, bottom = 5.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(5.dp)
        ) {
            Text(
                text = label,
                style = MaterialTheme.typography.labelSmall,
                fontWeight = FontWeight.SemiBold,
                color = MaterialTheme.colorScheme.onPrimaryContainer
            )
            Icon(
                imageVector = Icons.Default.Close,
                contentDescription = "Remove $label",
                tint = MaterialTheme.colorScheme.primary,
                modifier = Modifier.size(14.dp)
            )
        }
    }
}

@Composable
private fun NoSearchResultsState(
    queryText: String,
    hasActiveFilters: Boolean,
    onClearFilters: () -> Unit,
    onOpenFilters: () -> Unit
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 32.dp),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Box(
            modifier = Modifier
                .size(72.dp)
                .clip(CircleShape)
                .background(MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.6f)),
            contentAlignment = Alignment.Center
        ) {
            Icon(
                imageVector = Icons.Default.Search,
                contentDescription = null,
                tint = MaterialTheme.colorScheme.primary,
                modifier = Modifier.size(34.dp)
            )
        }
        Spacer(modifier = Modifier.height(16.dp))
        Text(
            text = "No matching items found",
            style = MaterialTheme.typography.titleMedium,
            fontWeight = FontWeight.Bold,
            color = MaterialTheme.colorScheme.onSurface,
            textAlign = TextAlign.Center
        )
        Spacer(modifier = Modifier.height(6.dp))
        Text(
            text = if (queryText.isNotBlank()) {
                "We couldn't find archive items matching \"$queryText\". Try different keywords or adjust your filters."
            } else {
                "No items matched your selected filters. Try broadening your filter criteria."
            },
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            textAlign = TextAlign.Center
        )
        if (hasActiveFilters) {
            Spacer(modifier = Modifier.height(18.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                OutlinedButton(
                    onClick = onOpenFilters,
                    shape = RoundedCornerShape(14.dp)
                ) {
                    Text("Adjust Filters")
                }
                Button(
                    onClick = onClearFilters,
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.testTag("empty_clear_filters_button")
                ) {
                    Text("Reset Filters")
                }
            }
        }
    }
}

private fun mediaTypeIcon(type: MediaTypeFilter): ImageVector {
    return when (type) {
        MediaTypeFilter.ALL -> Icons.Default.Explore
        MediaTypeFilter.BOOKS -> Icons.Default.MenuBook
        MediaTypeFilter.AUDIO -> Icons.Default.Audiotrack
        MediaTypeFilter.VIDEO -> Icons.Default.Movie
        MediaTypeFilter.IMAGES -> Icons.Default.Image
        MediaTypeFilter.SOFTWARE -> Icons.Default.Android
        MediaTypeFilter.COLLECTIONS -> Icons.Default.Folder
    }
}

private fun mediaTypeShortLabel(type: MediaTypeFilter): String {
    return when (type) {
        MediaTypeFilter.BOOKS -> "Books"
        else -> type.label
    }
}

private fun countAdvancedFilters(query: SearchQuery): Int {
    return listOf(
        query.year,
        query.creator,
        query.collection,
        query.language,
        query.subject
    ).count { !it.isNullOrBlank() }
}
