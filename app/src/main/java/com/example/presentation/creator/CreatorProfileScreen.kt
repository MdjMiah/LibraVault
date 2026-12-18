package com.example.presentation.creator

import android.widget.Toast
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
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Android
import androidx.compose.material.icons.filled.Audiotrack
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Image
import androidx.compose.material.icons.filled.MenuBook
import androidx.compose.material.icons.filled.Movie
import androidx.compose.material.icons.filled.Sort
import androidx.compose.material.icons.filled.Verified
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.material3.pulltorefresh.PullToRefreshDefaults
import androidx.compose.material3.pulltorefresh.rememberPullToRefreshState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.input.nestedscroll.nestedScroll
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.example.ArchiveMelaApplication
import com.example.domain.model.MediaTypeFilter
import com.example.domain.model.SortOrder
import com.example.presentation.components.ArchiveItemCard
import com.example.presentation.components.ArchiveItemGridCard
import com.example.presentation.components.EmptyState
import com.example.presentation.components.ErrorState
import com.example.presentation.components.LayoutViewToggle
import com.example.presentation.components.MediaHubLoadingSkeleton
import com.example.presentation.components.StudioAmbientAuroraBackdrop
import com.example.presentation.components.rememberStudioScrollChromeState
import com.example.presentation.components.studioCardCornerGlow
import com.example.presentation.components.studioGlassBevel
import com.example.presentation.player.cleanWatchCreatorName
import com.example.presentation.player.creatorAvatarColors
import com.example.presentation.player.extractCreatorInitials
import com.example.presentation.player.formatCreatorFollowerCount
import com.example.ui.theme.LocalStudioBrand
import com.example.ui.theme.MediaAudioAccent
import com.example.ui.theme.MediaImageAccent
import com.example.ui.theme.MediaSoftwareAccent
import com.example.ui.theme.MediaTextAccent
import com.example.ui.theme.MediaVideoAccent
import com.example.ui.theme.StudioTextStyles

private data class CreatorFilterChipItem(
    val filter: MediaTypeFilter,
    val label: String,
    val icon: ImageVector,
    val accent: Color
)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun CreatorProfileScreen(
    creatorName: String,
    onNavigateBack: () -> Unit,
    onNavigateToDetails: (identifier: String) -> Unit,
    viewModel: CreatorProfileViewModel = viewModel()
) {
    LaunchedEffect(creatorName) {
        viewModel.initialize(creatorName)
    }

    val uiState by viewModel.uiState.collectAsStateWithLifecycle()
    val context = LocalContext.current
    val app = context.applicationContext as ArchiveMelaApplication
    val brand = LocalStudioBrand.current
    val displayCreator = remember(creatorName) { cleanWatchCreatorName(creatorName) }
    val (avatarStart, avatarEnd) = remember(displayCreator) { creatorAvatarColors(displayCreator) }
    val initials = remember(displayCreator) { extractCreatorInitials(displayCreator) }
    val followedCreators by app.settingsRepository.followedCreators.collectAsStateWithLifecycle()
    val isFollowing = remember(followedCreators, displayCreator) {
        followedCreators.contains(displayCreator.trim().lowercase())
    }
    val followerCountLabel = remember(displayCreator, isFollowing) {
        formatCreatorFollowerCount(displayCreator, isFollowing = isFollowing)
    }

    val listState = rememberLazyListState()
    val isAtTop by remember {
        derivedStateOf { listState.firstVisibleItemIndex == 0 && listState.firstVisibleItemScrollOffset < 20 }
    }
    val chromeState = rememberStudioScrollChromeState(isAtTop = isAtTop, syncBottomBar = true)

    // Infinite scroll trigger near bottom
    val shouldLoadMore by remember {
        derivedStateOf {
            val layoutInfo = listState.layoutInfo
            val lastVisible = layoutInfo.visibleItemsInfo.lastOrNull()?.index ?: 0
            val totalItems = layoutInfo.totalItemsCount
            totalItems > 5 && lastVisible >= totalItems - 3
        }
    }
    LaunchedEffect(shouldLoadMore, uiState.isLoading, uiState.isLoadingMore, uiState.canLoadMore) {
        if (shouldLoadMore && !uiState.isLoading && !uiState.isLoadingMore && uiState.canLoadMore && uiState.items.isNotEmpty()) {
            viewModel.loadNextPage()
        }
    }

    val filterTabs = remember(brand.brandPrimary) {
        listOf(
            CreatorFilterChipItem(MediaTypeFilter.ALL, "All", Icons.Default.AutoAwesome, brand.brandPrimary),
            CreatorFilterChipItem(MediaTypeFilter.BOOKS, "Books", Icons.Default.MenuBook, MediaTextAccent),
            CreatorFilterChipItem(MediaTypeFilter.AUDIO, "Audio", Icons.Default.Audiotrack, MediaAudioAccent),
            CreatorFilterChipItem(MediaTypeFilter.VIDEO, "Video", Icons.Default.Movie, MediaVideoAccent),
            CreatorFilterChipItem(MediaTypeFilter.IMAGES, "Images", Icons.Default.Image, MediaImageAccent),
            CreatorFilterChipItem(MediaTypeFilter.SOFTWARE, "Apps", Icons.Default.Android, MediaSoftwareAccent)
        )
    }

    val sortOptions = remember {
        listOf(
            SortOrder.MOST_DOWNLOADS to "Most Popular",
            SortOrder.RECENTLY_ADDED to "Recent",
            SortOrder.NEWEST_DATE to "Newest"
        )
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background)
            .nestedScroll(chromeState.nestedScrollConnection)
            .testTag("creator_profile_screen")
    ) {
        // Unified Professional Top Creator Header Card (Back Arrow + Avatar + Role + Name + Works Count)
        Surface(
            shape = RoundedCornerShape(bottomStart = 24.dp, bottomEnd = 24.dp),
            color = brand.cardSurfaceBottom,
            shadowElevation = if (brand.isDark) 0.dp else 5.dp,
            modifier = Modifier
                .fillMaxWidth()
                .testTag("creator_hero_card")
        ) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(
                        Brush.verticalGradient(
                            colors = listOf(
                                avatarStart.copy(alpha = if (brand.isDark) 0.22f else 0.14f),
                                brand.cardSurfaceBottom
                            )
                        )
                    )
                    .studioCardCornerGlow(accentColor = avatarStart, isDark = brand.isDark)
            ) {
                StudioAmbientAuroraBackdrop(
                    primaryAccent = avatarStart.copy(alpha = if (brand.isDark) 0.24f else 0.20f),
                    secondaryAccent = avatarEnd.copy(alpha = if (brand.isDark) 0.16f else 0.14f),
                    modifier = Modifier.matchParentSize()
                )

                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .statusBarsPadding()
                        .padding(start = 6.dp, end = 16.dp, top = 10.dp, bottom = 14.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    // Integrated Back Button inside the Top Creator Card
                    IconButton(
                        onClick = onNavigateBack,
                        modifier = Modifier.testTag("creator_back_button")
                    ) {
                        Box(
                            modifier = Modifier
                                .size(38.dp)
                                .clip(CircleShape)
                                .background(MaterialTheme.colorScheme.surface.copy(alpha = if (brand.isDark) 0.55f else 0.85f))
                                .border(0.85.dp, brand.cardBorderColor, CircleShape),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(
                                imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                                contentDescription = "Back",
                                tint = MaterialTheme.colorScheme.onSurface,
                                modifier = Modifier.size(20.dp)
                            )
                        }
                    }

                    // Creator Monogram Gradient Avatar
                    Box(
                        modifier = Modifier
                            .size(54.dp)
                            .clip(CircleShape)
                            .background(Brush.linearGradient(listOf(avatarStart, avatarEnd)))
                            .border(1.5.dp, Color.White.copy(alpha = 0.28f), CircleShape),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = initials,
                            style = MaterialTheme.typography.titleLarge,
                            fontSize = 20.sp,
                            fontWeight = FontWeight.ExtraBold,
                            color = Color.White
                        )
                    }

                    // Creator Role Badge + Editorial Name + Catalog Stats
                    Column(
                        modifier = Modifier.weight(1f),
                        verticalArrangement = Arrangement.spacedBy(3.dp)
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            Surface(
                                shape = RoundedCornerShape(7.dp),
                                color = avatarStart.copy(alpha = if (brand.isDark) 0.22f else 0.13f),
                                border = BorderStroke(0.75.dp, avatarStart.copy(alpha = 0.45f))
                            ) {
                                Row(
                                    modifier = Modifier.padding(horizontal = 7.dp, vertical = 2.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(3.dp)
                                ) {
                                    Icon(
                                        imageVector = Icons.Default.Verified,
                                        contentDescription = null,
                                        tint = avatarStart,
                                        modifier = Modifier.size(11.dp)
                                    )
                                    Text(
                                        text = "ARCHIVE CREATOR",
                                        style = StudioTextStyles.eyebrow,
                                        fontSize = 8.5.sp,
                                        color = avatarStart
                                    )
                                }
                            }
                        }

                        Text(
                            text = displayCreator,
                            style = StudioTextStyles.editorialHero,
                            fontSize = 19.sp,
                            lineHeight = 23.sp,
                            color = MaterialTheme.colorScheme.onSurface,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )

                        Text(
                            text = when {
                                uiState.isLoading -> followerCountLabel
                                uiState.items.isNotEmpty() -> {
                                    val suffix = if (uiState.canLoadMore) "+" else ""
                                    "$followerCountLabel • ${uiState.items.size}$suffix works"
                                }
                                else -> followerCountLabel
                            },
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                            modifier = Modifier.testTag("creator_profile_followers")
                        )
                    }

                    // Synced Follow / Following Pill Button (48.dp touch target around 34.dp visual pill)
                    val followAccent = brand.brandPrimary
                    val followHighlight = if (brand.isDark) Color(0xFFFFD97D) else followAccent
                    Box(
                        modifier = Modifier
                            .height(48.dp)
                            .clip(RoundedCornerShape(50))
                            .clickable {
                                val nowFollowing = app.settingsRepository.toggleFollowCreator(displayCreator)
                                Toast.makeText(
                                    context,
                                    if (nowFollowing) "Following $displayCreator" else "Unfollowed $displayCreator",
                                    Toast.LENGTH_SHORT
                                ).show()
                            }
                            .testTag("creator_profile_follow_button"),
                        contentAlignment = Alignment.Center
                    ) {
                        Surface(
                            shape = RoundedCornerShape(50),
                            color = if (isFollowing) brand.cardSurfaceBottom else followAccent,
                            border = BorderStroke(
                                width = 1.dp,
                                color = if (isFollowing) followAccent.copy(alpha = 0.60f) else followAccent
                            ),
                            modifier = Modifier.height(34.dp)
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 12.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(4.dp)
                            ) {
                                Icon(
                                    imageVector = if (isFollowing) Icons.Default.Check else Icons.Default.Add,
                                    contentDescription = if (isFollowing) "Following creator" else "Follow creator",
                                    tint = if (isFollowing) followHighlight else MaterialTheme.colorScheme.onPrimary,
                                    modifier = Modifier.size(15.dp)
                                )
                                Text(
                                    text = if (isFollowing) "Following" else "Follow",
                                    style = MaterialTheme.typography.labelSmall,
                                    fontWeight = FontWeight.Bold,
                                    color = if (isFollowing) followHighlight else MaterialTheme.colorScheme.onPrimary,
                                    maxLines = 1
                                )
                            }
                        }
                    }
                }
            }
        }

        // Scrollable Catalog Body with Pull-to-Refresh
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
                    color = avatarStart,
                    modifier = Modifier.align(Alignment.TopCenter)
                )
            },
            modifier = Modifier
                .fillMaxWidth()
                .weight(1f)
        ) {
            LazyColumn(
                state = listState,
                modifier = Modifier.fillMaxSize(),
                contentPadding = PaddingValues(top = 12.dp, bottom = 116.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                // 1. Media Format Filter Strip
                item(key = "creator_media_filters") {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .horizontalScroll(rememberScrollState())
                            .padding(horizontal = 16.dp),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        filterTabs.forEach { tab ->
                            val isSelected = uiState.selectedFilter == tab.filter
                            FilterChip(
                                selected = isSelected,
                                onClick = { viewModel.selectMediaFilter(tab.filter) },
                                leadingIcon = {
                                    Icon(
                                        imageVector = tab.icon,
                                        contentDescription = null,
                                        modifier = Modifier.size(16.dp)
                                    )
                                },
                                label = {
                                    Text(
                                        text = tab.label,
                                        fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium
                                    )
                                },
                                shape = RoundedCornerShape(12.dp),
                                colors = FilterChipDefaults.filterChipColors(
                                    selectedContainerColor = tab.accent.copy(alpha = if (brand.isDark) 0.24f else 0.16f),
                                    selectedLabelColor = tab.accent,
                                    selectedLeadingIconColor = tab.accent
                                ),
                                border = FilterChipDefaults.filterChipBorder(
                                    enabled = true,
                                    selected = isSelected,
                                    selectedBorderColor = tab.accent.copy(alpha = 0.55f),
                                    borderColor = brand.cardBorderColor
                                ),
                                modifier = Modifier.testTag("creator_filter_${tab.filter.name.lowercase()}")
                            )
                        }
                    }
                }

                // 2. Sort Controls + Grid/List Toggle
                item(key = "creator_sort_bar") {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 16.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Default.Sort,
                            contentDescription = "Sort",
                            tint = MaterialTheme.colorScheme.onSurfaceVariant,
                            modifier = Modifier.size(18.dp)
                        )
                        Row(
                            modifier = Modifier
                                .weight(1f)
                                .horizontalScroll(rememberScrollState()),
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            sortOptions.forEach { (order, label) ->
                                val selected = uiState.sortOrder == order
                                Surface(
                                    onClick = { viewModel.selectSortOrder(order) },
                                    shape = RoundedCornerShape(10.dp),
                                    color = if (selected) {
                                        brand.brandPrimary.copy(alpha = if (brand.isDark) 0.22f else 0.14f)
                                    } else {
                                        brand.cardSurfaceBottom
                                    },
                                    border = BorderStroke(
                                        0.85.dp,
                                        if (selected) brand.brandPrimary.copy(alpha = 0.55f) else brand.cardBorderColor
                                    ),
                                    modifier = Modifier.testTag("creator_sort_${order.name.lowercase()}")
                                ) {
                                    Text(
                                        text = label,
                                        style = MaterialTheme.typography.labelSmall,
                                        fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
                                        color = if (selected) brand.brandPrimary else MaterialTheme.colorScheme.onSurfaceVariant,
                                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 7.dp)
                                    )
                                }
                            }
                        }

                        LayoutViewToggle(
                            isGridView = uiState.isGridView,
                            onSelectGridView = { viewModel.setGridView(it) },
                            testTagPrefix = "creator_view"
                        )
                    }
                }

                // 3. Content Results
                when {
                    uiState.isLoading && uiState.items.isEmpty() -> {
                        item(key = "creator_loading") {
                            MediaHubLoadingSkeleton(
                                mediaType = uiState.selectedFilter,
                                isGridView = uiState.isGridView,
                                modifier = Modifier.padding(horizontal = 16.dp)
                            )
                        }
                    }
                    uiState.errorMessage != null && uiState.items.isEmpty() -> {
                        item(key = "creator_error") {
                            ErrorState(
                                message = uiState.errorMessage ?: "Unable to load creator works",
                                onRetry = { viewModel.retry() },
                                modifier = Modifier.height(340.dp)
                            )
                        }
                    }
                    uiState.items.isEmpty() -> {
                        item(key = "creator_empty") {
                            EmptyState(
                                title = "No works found",
                                subtitle = if (uiState.selectedFilter != MediaTypeFilter.ALL) {
                                    "Try switching the filter to All formats for $displayCreator."
                                } else {
                                    "No public archive entries matched $displayCreator."
                                },
                                actionText = if (uiState.selectedFilter != MediaTypeFilter.ALL) "Show All Formats" else null,
                                onAction = if (uiState.selectedFilter != MediaTypeFilter.ALL) {
                                    { viewModel.selectMediaFilter(MediaTypeFilter.ALL) }
                                } else null,
                                modifier = Modifier.height(340.dp)
                            )
                        }
                    }
                    else -> {
                        if (uiState.isGridView) {
                            val rows = uiState.items.chunked(2)
                            items(
                                items = rows,
                                key = { row -> "creator_grid_${row.joinToString("_") { it.identifier }}" }
                            ) { rowItems ->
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
                                            onBookmarkToggle = { viewModel.toggleBookmark(item) },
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
                                key = { item -> "creator_list_${item.identifier}" }
                            ) { item ->
                                ArchiveItemCard(
                                    item = item,
                                    onClick = { onNavigateToDetails(item.identifier) },
                                    onBookmarkToggle = { viewModel.toggleBookmark(item) },
                                    modifier = Modifier.padding(horizontal = 16.dp)
                                )
                            }
                        }

                        if (uiState.isLoadingMore) {
                            item(key = "creator_loading_more") {
                                Box(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(vertical = 18.dp),
                                    contentAlignment = Alignment.Center
                                ) {
                                    CircularProgressIndicator(
                                        modifier = Modifier.size(28.dp),
                                        strokeWidth = 2.6.dp,
                                        color = brand.brandPrimary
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
