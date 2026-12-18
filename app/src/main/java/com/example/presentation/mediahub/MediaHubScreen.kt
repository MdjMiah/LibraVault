package com.example.presentation.mediahub

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Menu
import androidx.compose.material.icons.filled.Sort
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.material3.pulltorefresh.PullToRefreshDefaults
import androidx.compose.material3.pulltorefresh.rememberPullToRefreshState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.nestedscroll.nestedScroll
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.example.R
import com.example.core.ads.InlineBannerAd
import com.example.core.config.appString
import com.example.domain.model.ArchiveItem
import com.example.domain.model.MediaTypeFilter
import com.example.domain.model.SortOrder
import com.example.presentation.components.ArchiveItemCard
import com.example.presentation.components.ArchiveItemGridCard
import com.example.presentation.components.EmptyState
import com.example.presentation.components.ErrorState
import com.example.presentation.components.LayoutViewToggle
import com.example.presentation.components.MediaHubLoadingSkeleton
import com.example.presentation.components.StudioAmbientAuroraBackdrop
import com.example.presentation.components.StudioCollapsingTopBar
import com.example.presentation.components.StudioInlineTopSearchField
import com.example.presentation.components.UniversalTopQuickActions
import com.example.presentation.components.rememberStudioScrollChromeState
import com.example.presentation.components.studioLuminousBorder
import com.example.presentation.components.studioTopBarTotalHeight
import com.example.ui.theme.LocalStudioBrand
import kotlinx.coroutines.launch

// 5 Dedicated Per-Format Hub Entry Points
@Composable
fun BooksHubScreen(
    initialTopicQuery: String = "",
    onOpenDrawer: (() -> Unit)? = null,
    onNavigateToSaved: () -> Unit = {},
    onNavigateToDownloads: () -> Unit = {},
    bookmarksCount: Int = 0,
    downloadsCount: Int = 0,
    onNavigateBack: () -> Unit,
    onNavigateToDetails: (identifier: String) -> Unit
) = MediaHubScreen(
    mediaType = MediaTypeFilter.BOOKS,
    initialTopicQuery = initialTopicQuery,
    onOpenDrawer = onOpenDrawer,
    onNavigateToSaved = onNavigateToSaved,
    onNavigateToDownloads = onNavigateToDownloads,
    bookmarksCount = bookmarksCount,
    downloadsCount = downloadsCount,
    onNavigateBack = onNavigateBack,
    onNavigateToDetails = onNavigateToDetails
)

@Composable
fun AudioHubScreen(
    initialTopicQuery: String = "",
    onOpenDrawer: (() -> Unit)? = null,
    onNavigateToSaved: () -> Unit = {},
    onNavigateToDownloads: () -> Unit = {},
    bookmarksCount: Int = 0,
    downloadsCount: Int = 0,
    onNavigateBack: () -> Unit,
    onNavigateToDetails: (identifier: String) -> Unit
) = MediaHubScreen(
    mediaType = MediaTypeFilter.AUDIO,
    initialTopicQuery = initialTopicQuery,
    onOpenDrawer = onOpenDrawer,
    onNavigateToSaved = onNavigateToSaved,
    onNavigateToDownloads = onNavigateToDownloads,
    bookmarksCount = bookmarksCount,
    downloadsCount = downloadsCount,
    onNavigateBack = onNavigateBack,
    onNavigateToDetails = onNavigateToDetails
)

@Composable
fun VideoHubScreen(
    initialTopicQuery: String = "",
    onOpenDrawer: (() -> Unit)? = null,
    onNavigateToSaved: () -> Unit = {},
    onNavigateToDownloads: () -> Unit = {},
    bookmarksCount: Int = 0,
    downloadsCount: Int = 0,
    onNavigateBack: () -> Unit,
    onNavigateToDetails: (identifier: String) -> Unit,
    onOpenVideoPlayer: (identifier: String, title: String, mediaUrl: String) -> Unit = { id, _, _ ->
        onNavigateToDetails(id)
    }
) = VideoCinemaHubScreen(
    initialTopicQuery = initialTopicQuery,
    onOpenDrawer = onOpenDrawer,
    onNavigateToSaved = onNavigateToSaved,
    onNavigateToDownloads = onNavigateToDownloads,
    bookmarksCount = bookmarksCount,
    downloadsCount = downloadsCount,
    onNavigateBack = onNavigateBack,
    onNavigateToDetails = onNavigateToDetails,
    onOpenVideoPlayer = onOpenVideoPlayer
)

@Composable
fun ImagesHubScreen(
    initialTopicQuery: String = "",
    onOpenDrawer: (() -> Unit)? = null,
    onNavigateToSaved: () -> Unit = {},
    onNavigateToDownloads: () -> Unit = {},
    bookmarksCount: Int = 0,
    downloadsCount: Int = 0,
    onNavigateBack: () -> Unit,
    onNavigateToDetails: (identifier: String) -> Unit
) = MediaHubScreen(
    mediaType = MediaTypeFilter.IMAGES,
    initialTopicQuery = initialTopicQuery,
    onOpenDrawer = onOpenDrawer,
    onNavigateToSaved = onNavigateToSaved,
    onNavigateToDownloads = onNavigateToDownloads,
    bookmarksCount = bookmarksCount,
    downloadsCount = downloadsCount,
    onNavigateBack = onNavigateBack,
    onNavigateToDetails = onNavigateToDetails
)

@Composable
fun SoftwareHubScreen(
    initialTopicQuery: String = "",
    onOpenDrawer: (() -> Unit)? = null,
    onNavigateToSaved: () -> Unit = {},
    onNavigateToDownloads: () -> Unit = {},
    bookmarksCount: Int = 0,
    downloadsCount: Int = 0,
    onNavigateBack: () -> Unit,
    onNavigateToDetails: (identifier: String) -> Unit
) = MediaHubScreen(
    mediaType = MediaTypeFilter.SOFTWARE,
    initialTopicQuery = initialTopicQuery,
    onOpenDrawer = onOpenDrawer,
    onNavigateToSaved = onNavigateToSaved,
    onNavigateToDownloads = onNavigateToDownloads,
    bookmarksCount = bookmarksCount,
    downloadsCount = downloadsCount,
    onNavigateBack = onNavigateBack,
    onNavigateToDetails = onNavigateToDetails
)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MediaHubScreen(
    mediaType: MediaTypeFilter,
    initialTopicQuery: String = "",
    onOpenDrawer: (() -> Unit)? = null,
    onNavigateToSaved: () -> Unit = {},
    onNavigateToDownloads: () -> Unit = {},
    bookmarksCount: Int = 0,
    downloadsCount: Int = 0,
    onNavigateBack: () -> Unit,
    onNavigateToDetails: (identifier: String) -> Unit,
    viewModel: MediaHubViewModel = viewModel()
) {
    LaunchedEffect(mediaType, initialTopicQuery) {
        viewModel.initialize(mediaType = mediaType, initialTopicQuery = initialTopicQuery)
    }

    val uiState by viewModel.uiState.collectAsStateWithLifecycle()
    val config = uiState.config
    val hubTitle = appString(config.titleRes)
    val hubSubtitle = appString(config.subtitleRes)
    val accent = config.accentColor

    val listState = rememberLazyListState()
    val coroutineScope = rememberCoroutineScope()
    val isAtTop by remember {
        derivedStateOf { listState.firstVisibleItemIndex == 0 && listState.firstVisibleItemScrollOffset < 20 }
    }
    val chromeState = rememberStudioScrollChromeState(isAtTop = isAtTop, syncBottomBar = true)

    // Auto-load next page when user nears the bottom of the list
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

    val topBarTotalHeight = studioTopBarTotalHeight()
    val brand = LocalStudioBrand.current

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background)
            .nestedScroll(chromeState.nestedScrollConnection)
            .testTag("media_hub_screen_${mediaType.name.lowercase()}")
    ) {
        // Living format-accented studio aurora seamlessly flowing behind status bar & top header
        StudioAmbientAuroraBackdrop(
            primaryAccent = accent.copy(alpha = if (brand.isDark) 0.24f else 0.30f),
            secondaryAccent = brand.ambientGlowSecondary,
            modifier = Modifier
                .fillMaxWidth()
                .height(topBarTotalHeight + 190.dp)
        )

        val pullToRefreshState = rememberPullToRefreshState()
        PullToRefreshBox(
            isRefreshing = uiState.isRefreshing,
            onRefresh = { viewModel.refresh() },
            state = pullToRefreshState,
            indicator = {
                PullToRefreshDefaults.Indicator(
                    state = pullToRefreshState,
                    isRefreshing = uiState.isRefreshing,
                    containerColor = brand.elevatedCardSurface,
                    color = accent,
                    modifier = Modifier
                        .align(Alignment.TopCenter)
                        .padding(top = topBarTotalHeight)
                )
            },
            modifier = Modifier.fillMaxSize()
        ) {
            LazyColumn(
                state = listState,
                modifier = Modifier
                    .fillMaxSize()
                    .navigationBarsPadding(),
                contentPadding = PaddingValues(top = topBarTotalHeight + 6.dp, bottom = 112.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                // 1. Compact Format-Accented Studio Hero Banner
                item(key = "hub_hero_header") {
                    MediaHubHeroCard(
                        hubTitle = hubTitle,
                        hubSubtitle = hubSubtitle,
                        config = config,
                        modifier = Modifier.padding(horizontal = 16.dp)
                    )
                }

                // 2. Format-Specific Sub-Topic Chips
                item(key = "hub_topic_chips") {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .horizontalScroll(rememberScrollState())
                            .padding(horizontal = 16.dp),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        config.topics.forEach { topic ->
                            val isSelected = uiState.selectedTopicId == topic.id && uiState.customTopicClause.isEmpty()
                            val topicLabel = topic.labelRes?.let { appString(it) } ?: topic.label
                            FilterChip(
                                selected = isSelected,
                                onClick = { viewModel.selectTopic(topic.id) },
                                label = {
                                    Text(
                                        text = topicLabel,
                                        style = MaterialTheme.typography.labelMedium,
                                        fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium
                                    )
                                },
                                leadingIcon = {
                                    Icon(
                                        imageVector = topic.icon,
                                        contentDescription = null,
                                        modifier = Modifier.size(16.dp)
                                    )
                                },
                                colors = FilterChipDefaults.filterChipColors(
                                    selectedContainerColor = accent.copy(alpha = 0.2f),
                                    selectedLabelColor = accent,
                                    selectedLeadingIconColor = accent
                                ),
                                border = FilterChipDefaults.filterChipBorder(
                                    enabled = true,
                                    selected = isSelected,
                                    selectedBorderColor = accent.copy(alpha = 0.55f),
                                    borderColor = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.45f)
                                ),
                                shape = RoundedCornerShape(12.dp),
                                modifier = Modifier.testTag("media_hub_topic_${topic.id}")
                            )
                        }
                    }
                }

                // 3. Sort Bar + Grid/List View Toggle Row
                item(key = "hub_sort_bar") {
                    MediaHubSortRow(
                        selectedSort = uiState.sortOrder,
                        isGridView = uiState.isGridView,
                        accent = accent,
                        onSelectSort = { viewModel.selectSortOrder(it) },
                        onSelectGridView = { viewModel.setGridView(it) },
                        modifier = Modifier.padding(horizontal = 16.dp)
                    )
                }

                // 4. Content States (Loading / Error / Empty / Strictly Filtered Format Items)
                when {
                    uiState.isLoading && uiState.items.isEmpty() -> {
                        item(key = "hub_loading") {
                            MediaHubLoadingSkeleton(
                                mediaType = mediaType,
                                isGridView = uiState.isGridView,
                                accentColor = accent,
                                modifier = Modifier.padding(top = 6.dp, bottom = 24.dp)
                            )
                        }
                    }

                    uiState.errorMessage != null && uiState.items.isEmpty() -> {
                        item(key = "hub_error") {
                            ErrorState(
                                message = uiState.errorMessage ?: appString(R.string.error_generic),
                                onRetry = { viewModel.retry() },
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(vertical = 32.dp)
                            )
                        }
                    }

                    uiState.items.isEmpty() -> {
                        item(key = "hub_empty") {
                            EmptyState(
                                title = appString(R.string.hub_empty_title),
                                subtitle = appString(R.string.hub_empty_sub, hubTitle),
                                icon = config.icon,
                                actionText = appString(R.string.hub_reset_filters),
                                onAction = { viewModel.resetFilters() },
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(vertical = 32.dp)
                            )
                        }
                    }

                    else -> {
                        val firstBatch = uiState.items.take(6)
                        val remainingBatch = if (uiState.items.size > 6) uiState.items.drop(6) else emptyList()

                        if (uiState.isGridView) {
                            items(
                                items = firstBatch.chunked(2),
                                key = { row -> "hub_grid_top_${row.joinToString("_") { it.identifier }}" }
                            ) { rowItems ->
                                MediaHubGridRow(
                                    rowItems = rowItems,
                                    onNavigateToDetails = onNavigateToDetails,
                                    onBookmarkToggle = { viewModel.toggleBookmark(it) }
                                )
                            }
                        } else {
                            items(
                                items = firstBatch,
                                key = { "hub_list_top_${it.identifier}" }
                            ) { item ->
                                ArchiveItemCard(
                                    item = item,
                                    onClick = { onNavigateToDetails(item.identifier) },
                                    onBookmarkToggle = { viewModel.toggleBookmark(item) },
                                    modifier = Modifier.padding(horizontal = 16.dp)
                                )
                            }
                        }

                        // Natural Mid-Feed Inline Ad
                        if (uiState.items.size >= 4) {
                            item(key = "hub_inline_ad") {
                                InlineBannerAd(
                                    modifier = Modifier.padding(horizontal = 16.dp, vertical = 2.dp)
                                )
                            }
                        }

                        if (remainingBatch.isNotEmpty()) {
                            if (uiState.isGridView) {
                                items(
                                    items = remainingBatch.chunked(2),
                                    key = { row -> "hub_grid_rest_${row.joinToString("_") { it.identifier }}" }
                                ) { rowItems ->
                                    MediaHubGridRow(
                                        rowItems = rowItems,
                                        onNavigateToDetails = onNavigateToDetails,
                                        onBookmarkToggle = { viewModel.toggleBookmark(it) }
                                    )
                                }
                            } else {
                                items(
                                    items = remainingBatch,
                                    key = { "hub_list_rest_${it.identifier}" }
                                ) { item ->
                                    ArchiveItemCard(
                                        item = item,
                                        onClick = { onNavigateToDetails(item.identifier) },
                                        onBookmarkToggle = { viewModel.toggleBookmark(item) },
                                        modifier = Modifier.padding(horizontal = 16.dp)
                                    )
                                }
                            }
                        }

                        // Pagination Footer
                        item(key = "hub_pagination_footer") {
                            Box(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(vertical = 10.dp),
                                contentAlignment = Alignment.Center
                            ) {
                                when {
                                    uiState.isLoadingMore -> {
                                        CircularProgressIndicator(
                                            color = accent,
                                            strokeWidth = 2.5.dp,
                                            modifier = Modifier.size(28.dp)
                                        )
                                    }

                                    uiState.canLoadMore -> {
                                        OutlinedButton(
                                            onClick = { viewModel.loadNextPage() },
                                            shape = RoundedCornerShape(14.dp),
                                            border = BorderStroke(1.dp, accent.copy(alpha = 0.5f)),
                                            modifier = Modifier
                                                .height(48.dp)
                                                .testTag("media_hub_load_more_button")
                                        ) {
                                            Text(
                                                text = appString(R.string.hub_load_more),
                                                style = MaterialTheme.typography.labelLarge,
                                                fontWeight = FontWeight.SemiBold,
                                                color = accent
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

        // Universal Main-Page Top Header: Side Drawer + Format-Icon Scoped Search + Saved/Downloads Quick Pill
        StudioCollapsingTopBar(
            isCollapsed = chromeState.isCollapsed,
            navigationIcon = if (onOpenDrawer != null) Icons.Default.Menu else Icons.AutoMirrored.Filled.ArrowBack,
            navigationContentDescription = if (onOpenDrawer != null) "Open Navigation Menu" else "Back",
            onNavigationClick = onOpenDrawer ?: onNavigateBack,
            navigationTestTag = if (onOpenDrawer != null) "media_hub_drawer_button" else "media_hub_back_button",
            accentTint = accent,
            transparentBackground = isAtTop,
            title = {
                StudioInlineTopSearchField(
                    placeholder = appString(R.string.hub_search_in, hubTitle),
                    value = uiState.searchInput,
                    onValueChange = { viewModel.onSearchInputChanged(it) },
                    onSubmitQuery = { viewModel.submitSearch() },
                    onClear = { viewModel.clearSearch() },
                    leadingIcon = config.icon,
                    leadingIconTint = accent,
                    showLeadingBadge = true,
                    borderAccentColor = accent,
                    containerColor = brand.dockSurfaceColor,
                    shadowElevation = if (brand.isDark) 0.dp else 3.dp,
                    searchContentDescription = appString(R.string.hub_search_in, hubTitle),
                    testTagName = "media_hub_search",
                    modifier = Modifier.padding(end = 4.dp)
                )
            },
            actions = {
                UniversalTopQuickActions(
                    bookmarksCount = bookmarksCount,
                    downloadsCount = downloadsCount,
                    onNavigateToSaved = onNavigateToSaved,
                    onNavigateToDownloads = onNavigateToDownloads,
                    accentColor = accent,
                    savedContentDescription = appString(R.string.nav_saved),
                    downloadsContentDescription = appString(R.string.nav_downloads)
                )
            },
            collapsedActions = {
                UniversalTopQuickActions(
                    bookmarksCount = bookmarksCount,
                    downloadsCount = downloadsCount,
                    onNavigateToSaved = onNavigateToSaved,
                    onNavigateToDownloads = onNavigateToDownloads,
                    accentColor = accent,
                    savedContentDescription = appString(R.string.nav_saved),
                    downloadsContentDescription = appString(R.string.nav_downloads)
                )
            },
            onScrollToTop = {
                coroutineScope.launch { listState.animateScrollToItem(0) }
            },
            modifier = Modifier.align(Alignment.TopCenter)
        )
    }
}

@Composable
private fun MediaHubHeroCard(
    hubTitle: String,
    hubSubtitle: String,
    config: MediaHubConfig,
    modifier: Modifier = Modifier
) {
    val accent = config.accentColor
    Surface(
        shape = RoundedCornerShape(20.dp),
        color = MaterialTheme.colorScheme.surfaceContainer,
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(20.dp))
            .studioLuminousBorder(
                cornerRadius = 20.dp,
                borderWidth = 1.15.dp,
                accentColor = accent,
                durationMillis = 5200
            )
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .background(
                    Brush.horizontalGradient(
                        colors = listOf(
                            accent.copy(alpha = 0.16f),
                            accent.copy(alpha = 0.05f),
                            Color.Transparent
                        )
                    )
                )
                .padding(horizontal = 14.dp, vertical = 12.dp)
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Surface(
                    shape = RoundedCornerShape(14.dp),
                    color = accent.copy(alpha = 0.18f),
                    border = BorderStroke(1.dp, accent.copy(alpha = 0.42f)),
                    modifier = Modifier.size(44.dp)
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Icon(
                            imageVector = config.icon,
                            contentDescription = hubTitle,
                            tint = accent,
                            modifier = Modifier.size(23.dp)
                        )
                    }
                }

                Column(
                    modifier = Modifier.weight(1f),
                    verticalArrangement = Arrangement.spacedBy(2.dp)
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Text(
                            text = hubTitle,
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.Bold,
                            color = MaterialTheme.colorScheme.onSurface,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        Surface(
                            shape = RoundedCornerShape(6.dp),
                            color = accent.copy(alpha = 0.18f)
                        ) {
                            Text(
                                text = appString(R.string.hub_only_badge, hubTitle),
                                style = MaterialTheme.typography.labelSmall,
                                fontWeight = FontWeight.ExtraBold,
                                color = accent,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                                modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                            )
                        }
                    }
                    Text(
                        text = hubSubtitle,
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }
        }
    }
}

@Composable
private fun MediaHubSortRow(
    selectedSort: SortOrder,
    isGridView: Boolean,
    accent: Color,
    onSelectSort: (SortOrder) -> Unit,
    onSelectGridView: (Boolean) -> Unit,
    modifier: Modifier = Modifier
) {
    val sortChoices = listOf(
        SortOrder.MOST_DOWNLOADS to R.string.hub_sort_popular,
        SortOrder.RECENTLY_ADDED to R.string.hub_sort_recent,
        SortOrder.NEWEST_DATE to R.string.hub_sort_newest
    )

    Row(
        modifier = modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Row(
            modifier = Modifier
                .weight(1f)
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
                        if (isSelected) accent.copy(alpha = 0.5f) else Color.Transparent
                    ),
                    modifier = Modifier.testTag("media_hub_sort_${order.name.lowercase()}")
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

        Spacer(modifier = Modifier.width(8.dp))
        LayoutViewToggle(
            isGridView = isGridView,
            onSelectGridView = onSelectGridView,
            testTagPrefix = "media_hub_view"
        )
    }
}

@Composable
private fun MediaHubGridRow(
    rowItems: List<ArchiveItem>,
    onNavigateToDetails: (String) -> Unit,
    onBookmarkToggle: (ArchiveItem) -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp),
        horizontalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        rowItems.forEach { item ->
            ArchiveItemGridCard(
                item = item,
                onClick = { onNavigateToDetails(item.identifier) },
                onBookmarkToggle = { onBookmarkToggle(item) },
                modifier = Modifier.weight(1f)
            )
        }
        if (rowItems.size == 1) {
            Spacer(modifier = Modifier.weight(1f))
        }
    }
}
