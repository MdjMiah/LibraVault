package com.example.presentation.home

import android.content.Intent
import android.net.Uri
import android.provider.OpenableColumns
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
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
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowForward
import androidx.compose.material.icons.automirrored.filled.ArrowForwardIos
import androidx.compose.material.icons.filled.Explore
import androidx.compose.material.icons.filled.Menu
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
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
import androidx.compose.ui.graphics.graphicsLayer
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
import com.example.R
import com.example.core.ads.InlineBannerAd
import com.example.core.config.appString
import com.example.core.player.GlobalAudioPlayerManager
import com.example.domain.model.FileCategory
import com.example.domain.model.MediaTypeFilter
import com.example.domain.model.SearchQuery
import com.example.domain.model.SortOrder
import com.example.domain.model.groupVariants
import com.example.presentation.components.StudioAmbientAuroraBackdrop
import com.example.presentation.components.StudioCollapsingTopBar
import com.example.presentation.components.StudioInlineTopSearchField
import com.example.presentation.components.UniversalTopQuickActions
import com.example.presentation.components.rememberStudioScrollChromeState
import com.example.presentation.components.studioCardCornerGlow
import com.example.presentation.components.studioGlassBevel
import com.example.presentation.components.studioPressScale
import com.example.presentation.components.studioTopBarTotalHeight
import com.example.presentation.mediahub.CuratedCinemaVideo
import com.example.presentation.mediahub.MediaHubConfig
import com.example.presentation.mediahub.curatedCinemaVideos
import com.example.presentation.mediahub.dedicatedMediaHubConfigs
import com.example.presentation.mediahub.parseDedicatedMediaType
import com.example.ui.theme.LocalStudioBrand
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

@Composable
fun HomeScreen(
    onOpenDrawer: (() -> Unit)? = null,
    onNavigateToSearch: (query: String, mediaType: String) -> Unit,
    onOpenMediaHub: (mediaType: MediaTypeFilter, topicQuery: String) -> Unit = { mediaType, topicQuery ->
        onNavigateToSearch(topicQuery, mediaType.name)
    },
    onNavigateToDetails: (identifier: String) -> Unit,
    onNavigateToSettings: () -> Unit,
    onNavigateToPlayer: ((identifier: String, title: String, mediaUrl: String) -> Unit)? = null,
    onOpenVideoPlayer: ((identifier: String, title: String, mediaUrl: String) -> Unit)? = null,
    onNavigateToSaved: () -> Unit = {},
    onNavigateToDownloads: () -> Unit = {},
    onOpenPdf: ((identifier: String, title: String, fileUrl: String) -> Unit)? = null,
    viewModel: HomeViewModel = viewModel()
) {
    val context = LocalContext.current
    val app = remember(context) { context.applicationContext as ArchiveMelaApplication }
    val uiState by viewModel.uiState.collectAsStateWithLifecycle()
    val recentlyViewed by viewModel.recentlyViewed.collectAsStateWithLifecycle()
    val latestReadingProgress by viewModel.latestReadingProgress.collectAsStateWithLifecycle()
    val recentSearches by viewModel.recentSearches.collectAsStateWithLifecycle()
    val bookmarksCount by viewModel.bookmarksCount.collectAsStateWithLifecycle()
    val downloadsCount by viewModel.downloadsCount.collectAsStateWithLifecycle()
    val audioPlaybackState by GlobalAudioPlayerManager.state.collectAsStateWithLifecycle()
    var resolvingCinemaId by remember { mutableStateOf<String?>(null) }

    val homeCinemaShelf = remember { curatedCinemaVideos.take(6) }

    LaunchedEffect(Unit) {
        viewModel.refreshDownloadsCount()
    }

    val openLocalPdfLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.OpenDocument()
    ) { uri: Uri? ->
        if (uri != null) {
            try {
                context.contentResolver.takePersistableUriPermission(
                    uri,
                    Intent.FLAG_GRANT_READ_URI_PERMISSION
                )
            } catch (_: SecurityException) {
                // Non-persistable URI is still readable for the active session
            }
            val displayName = resolveDocumentDisplayName(context, uri)
            onOpenPdf?.invoke(
                "local_${uri.toString().hashCode()}",
                displayName,
                uri.toString()
            )
        }
    }

    val activeReadingProgress = latestReadingProgress?.takeIf { it.fileUrl.isNotBlank() }
    val listState = rememberLazyListState()
    val coroutineScope = rememberCoroutineScope()
    val isAtTop by remember {
        derivedStateOf { listState.firstVisibleItemIndex == 0 && listState.firstVisibleItemScrollOffset < 20 }
    }
    val chromeState = rememberStudioScrollChromeState(isAtTop = isAtTop)
    val topBarTotalHeight = studioTopBarTotalHeight()

    fun launchCuratedCinemaVideo(video: CuratedCinemaVideo) {
        if (onOpenVideoPlayer == null) {
            onNavigateToDetails(video.archiveIdentifier)
            return
        }
        if (resolvingCinemaId != null) return
        resolvingCinemaId = video.id
        coroutineScope.launch {
            val resolved = withContext(Dispatchers.IO) {
                val direct = app.detailsUseCase(video.archiveIdentifier).getOrNull()?.let { (item, files) ->
                    val playable = files
                        .filter { it.category == FileCategory.VIDEO && it.isPlayable }
                        .groupVariants()
                        .map { it.defaultFile }
                        .firstOrNull()
                    if (playable != null) Triple(item.identifier, video.title, playable.url) else null
                }
                if (direct != null) return@withContext direct

                val candidates = app.searchUseCase(
                    SearchQuery(
                        text = video.fallbackSearchQuery,
                        mediaType = MediaTypeFilter.VIDEO,
                        sortOrder = SortOrder.MOST_DOWNLOADS,
                        rows = 5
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
            resolvingCinemaId = null
            if (resolved != null) {
                onOpenVideoPlayer(resolved.first, resolved.second, resolved.third)
            } else {
                onNavigateToDetails(video.archiveIdentifier)
            }
        }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background)
    ) {
        // Ambient Sovereign Gold + Sapphire studio aurora flowing behind status bar & top header
        StudioAmbientAuroraBackdrop(
            modifier = Modifier
                .fillMaxWidth()
                .height(topBarTotalHeight + 190.dp)
        )

        LazyColumn(
            state = listState,
            modifier = Modifier
                .fillMaxSize()
                .nestedScroll(chromeState.nestedScrollConnection),
            contentPadding = PaddingValues(top = topBarTotalHeight + 6.dp, bottom = 112.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            // 1. Recent Searches Strip (1-tap repeat search)
            if (recentSearches.isNotEmpty()) {
                item(key = "home_recent_searches") {
                    RecentSearchesStrip(
                        recentSearches = recentSearches,
                        onQueryClick = { query ->
                            onNavigateToSearch(query, uiState.selectedMediaType.name)
                        }
                    )
                }
            }

            // 2. Continue Reading Card (resumes last opened PDF & page)
            if (activeReadingProgress != null && onOpenPdf != null) {
                item(key = "home_continue_reading") {
                    ContinueReadingCard(
                        progress = activeReadingProgress,
                        onResume = {
                            onOpenPdf(
                                activeReadingProgress.identifier,
                                activeReadingProgress.title.ifBlank { "PDF Document" },
                                activeReadingProgress.fileUrl
                            )
                        },
                        modifier = Modifier.padding(horizontal = 16.dp)
                    )
                }
            }

            // 3. Continue Listening Card (resumes active/paused audiobook)
            if (audioPlaybackState.hasTrack && audioPlaybackState.mediaUrl.isNotBlank() && onNavigateToPlayer != null) {
                item(key = "home_continue_listening") {
                    ContinueListeningCard(
                        audioState = audioPlaybackState,
                        onTogglePlayPause = { GlobalAudioPlayerManager.togglePlayPause() },
                        onOpenPlayer = {
                            onNavigateToPlayer(
                                audioPlaybackState.identifier,
                                audioPlaybackState.title,
                                audioPlaybackState.mediaUrl
                            )
                        },
                        modifier = Modifier.padding(horizontal = 16.dp)
                    )
                }
            }

            // 4. Flagship Studio Hero Card
            item(key = "home_studio_hero") {
                HomeStudioHeroCard(
                    onExploreArchive = { onNavigateToSearch("", MediaTypeFilter.ALL.name) },
                    onSurprisePick = {
                        onNavigateToDetails(curatedSurpriseIdentifiers.random())
                    },
                    modifier = Modifier.padding(horizontal = 16.dp)
                )
            }

            // 5. Quick Shortcuts Row (Phone PDF, Downloads, Saved, Bangla)
            item(key = "home_quick_shortcuts") {
                QuickShortcutsRow(
                    bookmarksCount = bookmarksCount,
                    downloadsCount = downloadsCount,
                    onOpenLocalPdf = {
                        openLocalPdfLauncher.launch(arrayOf("application/pdf"))
                    },
                    onOpenDownloads = onNavigateToDownloads,
                    onOpenSaved = onNavigateToSaved,
                    onOpenBanglaBooks = {
                        onOpenMediaHub(MediaTypeFilter.BOOKS, "language:(ben OR bengali)")
                    }
                )
            }

            // 6. Dedicated Media Hubs Showcase (Books, Audio, Movies, Images, Software)
            item(key = "home_media_hubs_showcase") {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    SectionHeader(
                        eyebrow = "STUDIO SPACES",
                        title = appString(R.string.home_media_hubs_title),
                        subtitle = appString(R.string.home_media_hubs_sub)
                    )
                    MediaHubsShowcaseRow(
                        onHubClick = { hub ->
                            onOpenMediaHub(hub.mediaType, "")
                        }
                    )
                }
            }

            // 7. Curated Essential Books Shelf (Collector Hardcover Editions)
            item(key = "home_essential_books") {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    SectionHeader(
                        eyebrow = "READING ROOM",
                        title = "Essential Books",
                        subtitle = "Timeless collector classics ready to read & download",
                        onSeeAll = { onOpenMediaHub(MediaTypeFilter.BOOKS, "") }
                    )
                    LazyRow(
                        contentPadding = PaddingValues(horizontal = 16.dp),
                        horizontalArrangement = Arrangement.spacedBy(13.dp)
                    ) {
                        items(curatedHomeBooks, key = { it.id }) { book ->
                            HomeEditorialBookCard(
                                book = book,
                                onClick = { onNavigateToDetails(book.archiveIdentifier) }
                            )
                        }
                    }
                }
            }

            // 8. Cinema Spotlight Shelf (Bespoke 16:9 Artwork + Direct Video Player Launch)
            item(key = "home_cinema_spotlight") {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    SectionHeader(
                        eyebrow = "THEATER",
                        title = "Cinema Spotlight",
                        subtitle = "Handpicked HD movies & open documentaries",
                        onSeeAll = { onOpenMediaHub(MediaTypeFilter.VIDEO, "") }
                    )
                    LazyRow(
                        contentPadding = PaddingValues(horizontal = 16.dp),
                        horizontalArrangement = Arrangement.spacedBy(13.dp)
                    ) {
                        items(homeCinemaShelf, key = { it.id }) { video ->
                            HomeEditorialCinemaCard(
                                video = video,
                                isResolving = resolvingCinemaId == video.id,
                                onClick = { launchCuratedCinemaVideo(video) }
                            )
                        }
                    }
                }
            }

            // 9. Studio Audiobooks & Radio Shelf
            item(key = "home_studio_audio") {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    SectionHeader(
                        eyebrow = "LISTENING STUDIO",
                        title = "Audiobooks & Radio",
                        subtitle = "Listen free with LibriVox & vintage drama",
                        onSeeAll = { onOpenMediaHub(MediaTypeFilter.AUDIO, "") }
                    )
                    LazyRow(
                        contentPadding = PaddingValues(horizontal = 16.dp),
                        horizontalArrangement = Arrangement.spacedBy(13.dp)
                    ) {
                        items(curatedHomeAudio, key = { it.id }) { audio ->
                            HomeEditorialAudioCard(
                                audio = audio,
                                onClick = { onNavigateToDetails(audio.archiveIdentifier) }
                            )
                        }
                    }
                }
            }

            // 10. Natural Inline Banner Placement
            item(key = "home_inline_banner_ad") {
                InlineBannerAd(
                    modifier = Modifier.padding(horizontal = 16.dp)
                )
            }

            // 11. Curated Archive Vaults (2-Column Grid)
            item(key = "home_curated_vaults") {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    SectionHeader(
                        eyebrow = "CURATED VAULTS",
                        title = appString(R.string.home_curated_collections),
                        subtitle = appString(R.string.home_curated_collections_sub)
                    )
                    HomeVaultGridSection(
                        vaults = curatedHomeVaults,
                        onVaultClick = { vault ->
                            onOpenMediaHub(vault.mediaType, vault.topicQuery)
                        }
                    )
                }
            }

            // 12. Popular Topics Strip
            item(key = "home_popular_topics") {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    SectionHeader(
                        eyebrow = "DISCOVERY",
                        title = appString(R.string.home_popular_topics),
                        subtitle = appString(R.string.home_popular_topics_sub)
                    )
                    PopularTopicsRow(
                        onTopicClick = { topic ->
                            if (topic.filterType == MediaTypeFilter.ALL.name) {
                                onNavigateToSearch(topic.query, topic.filterType)
                            } else {
                                onOpenMediaHub(parseDedicatedMediaType(topic.filterType), topic.query)
                            }
                        }
                    )
                }
            }

            // 13. Recently Viewed (Clean compact cards from Room history)
            if (recentlyViewed.isNotEmpty()) {
                item(key = "home_recently_viewed") {
                    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        SectionHeader(
                            eyebrow = "RECENT",
                            title = appString(R.string.home_recently_viewed),
                            subtitle = appString(R.string.home_recently_viewed_sub)
                        )
                        LazyRow(
                            contentPadding = PaddingValues(horizontal = 16.dp),
                            horizontalArrangement = Arrangement.spacedBy(11.dp)
                        ) {
                            items(recentlyViewed, key = { "history_${it.identifier}" }) { item ->
                                HomeRecentlyViewedCompactCard(
                                    item = item,
                                    onClick = { onNavigateToDetails(item.identifier) }
                                )
                            }
                        }
                    }
                }
            }

            // 14. Full Internet Archive Gateway Footer CTA
            item(key = "home_explore_archive_footer") {
                HomeExploreArchiveFooterCard(
                    onOpenSearch = { onNavigateToSearch("", MediaTypeFilter.ALL.name) },
                    onOpenVideoHub = { onOpenMediaHub(MediaTypeFilter.VIDEO, "") }
                )
            }
        }

        StudioCollapsingTopBar(
            isCollapsed = chromeState.isCollapsed,
            navigationIcon = if (onOpenDrawer != null) Icons.Default.Menu else null,
            navigationContentDescription = "Open Navigation Menu",
            onNavigationClick = onOpenDrawer,
            navigationTestTag = "home_drawer_menu_button",
            transparentBackground = isAtTop,
            title = {
                val brand = LocalStudioBrand.current
                StudioInlineTopSearchField(
                    placeholder = appString(R.string.home_search_placeholder),
                    onSubmitQuery = { query ->
                        onNavigateToSearch(query, uiState.selectedMediaType.name)
                    },
                    leadingIcon = Icons.Default.Explore,
                    leadingIconTint = MaterialTheme.colorScheme.primary,
                    showLeadingBadge = true,
                    borderAccentColor = MaterialTheme.colorScheme.primary,
                    containerColor = brand.dockSurfaceColor,
                    shadowElevation = if (brand.isDark) 0.dp else 3.dp,
                    searchContentDescription = appString(R.string.nav_search),
                    testTagName = "home_search_bar",
                    modifier = Modifier.padding(end = 4.dp)
                )
            },
            actions = {
                UniversalTopQuickActions(
                    bookmarksCount = bookmarksCount,
                    downloadsCount = downloadsCount,
                    onNavigateToSaved = onNavigateToSaved,
                    onNavigateToDownloads = onNavigateToDownloads,
                    accentColor = MaterialTheme.colorScheme.primary,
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
                    accentColor = MaterialTheme.colorScheme.primary,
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

private fun resolveDocumentDisplayName(context: android.content.Context, uri: Uri): String {
    return try {
        context.contentResolver.query(
            uri,
            arrayOf(OpenableColumns.DISPLAY_NAME),
            null,
            null,
            null
        )?.use { cursor ->
            if (cursor.moveToFirst()) {
                val index = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
                if (index >= 0) cursor.getString(index)?.removeSuffix(".pdf") else null
            } else {
                null
            }
        } ?: uri.lastPathSegment?.substringAfterLast('/')?.removeSuffix(".pdf") ?: "Local PDF"
    } catch (_: Exception) {
        "Local PDF"
    }
}

@Composable
fun SectionHeader(
    title: String,
    subtitle: String? = null,
    eyebrow: String? = null,
    onSeeAll: (() -> Unit)? = null
) {
    val brand = LocalStudioBrand.current
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp, vertical = 2.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.Bottom
    ) {
        Column(
            modifier = Modifier.weight(1f),
            verticalArrangement = Arrangement.spacedBy(2.dp)
        ) {
            if (!eyebrow.isNullOrBlank()) {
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
                        text = eyebrow,
                        style = com.example.ui.theme.StudioTextStyles.eyebrow,
                        color = brand.brandPrimary
                    )
                }
            }
            Text(
                text = title,
                style = com.example.ui.theme.StudioTextStyles.sectionHeading,
                color = MaterialTheme.colorScheme.onSurface
            )
            subtitle?.let {
                Text(
                    text = it,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }
        if (onSeeAll != null) {
            Surface(
                onClick = onSeeAll,
                shape = RoundedCornerShape(12.dp),
                color = brand.brandPrimary.copy(alpha = if (brand.isDark) 0.14f else 0.10f),
                border = BorderStroke(0.85.dp, brand.brandPrimary.copy(alpha = 0.28f)),
                modifier = Modifier.padding(start = 8.dp)
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    Text(
                        text = appString(R.string.home_see_all),
                        style = MaterialTheme.typography.labelMedium,
                        fontWeight = FontWeight.Bold,
                        color = brand.brandPrimary
                    )
                    Icon(
                        imageVector = Icons.AutoMirrored.Filled.ArrowForwardIos,
                        contentDescription = null,
                        tint = brand.brandPrimary,
                        modifier = Modifier.size(10.dp)
                    )
                }
            }
        }
    }
}

@Composable
private fun MediaHubsShowcaseRow(
    onHubClick: (MediaHubConfig) -> Unit,
    modifier: Modifier = Modifier
) {
    LazyRow(
        modifier = modifier.fillMaxWidth(),
        contentPadding = PaddingValues(horizontal = 16.dp),
        horizontalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        items(dedicatedMediaHubConfigs, key = { it.mediaType.name }) { hub ->
            val accent = hub.accentColor
            val title = appString(hub.titleRes)
            val subtitle = appString(hub.subtitleRes)
            val brand = LocalStudioBrand.current
            val (volumeBadge, formatTag) = when (hub.mediaType) {
                MediaTypeFilter.BOOKS -> "42M+ TITLES" to "PDF • EPUB"
                MediaTypeFilter.AUDIO -> "15M+ TRACKS" to "MP3 • FLAC"
                MediaTypeFilter.VIDEO -> "11M+ FILMS" to "4K • HD"
                MediaTypeFilter.IMAGES -> "5M+ WORKS" to "HI-RES ART"
                MediaTypeFilter.SOFTWARE -> "APK VAULT" to "ANDROID • APK"
                else -> "ARCHIVE" to "OPEN ACCESS"
            }

            Surface(
                onClick = { onHubClick(hub) },
                shape = RoundedCornerShape(22.dp),
                color = brand.cardSurfaceBottom,
                shadowElevation = if (brand.isDark) 0.dp else 4.dp,
                modifier = Modifier
                    .width(206.dp)
                    .height(152.dp)
                    .studioPressScale(0.96f)
                    .testTag("home_media_hub_${hub.mediaType.name.lowercase()}")
            ) {
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(brand.cardSurfaceBrush)
                        .background(
                            brush = Brush.linearGradient(
                                colors = listOf(
                                    accent.copy(alpha = if (brand.isDark) 0.16f else 0.10f),
                                    Color.Transparent,
                                    accent.copy(alpha = if (brand.isDark) 0.05f else 0.02f)
                                )
                            )
                        )
                        .studioCardCornerGlow(accentColor = accent, isDark = brand.isDark)
                        .studioGlassBevel(
                            cornerRadius = 22.dp,
                            accentColor = accent,
                            borderWidth = 1.1.dp
                        )
                ) {
                    // Top edge anodized luminous accent hairline
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(2.5.dp)
                            .align(Alignment.TopCenter)
                            .background(
                                brush = Brush.horizontalGradient(
                                    colors = listOf(
                                        accent.copy(alpha = 0.92f),
                                        accent.copy(alpha = 0.35f),
                                        Color.Transparent
                                    )
                                )
                            )
                    )

                    // Subtle oversized editorial watermark icon tucked into lower-right corner
                    Icon(
                        imageVector = hub.icon,
                        contentDescription = null,
                        tint = accent.copy(alpha = if (brand.isDark) 0.085f else 0.075f),
                        modifier = Modifier
                            .size(84.dp)
                            .align(Alignment.BottomEnd)
                            .graphicsLayer {
                                translationX = 14.dp.toPx()
                                translationY = 12.dp.toPx()
                                rotationZ = -12f
                            }
                    )

                    Column(
                        modifier = Modifier
                            .fillMaxSize()
                            .padding(horizontal = 15.dp, vertical = 14.dp),
                        verticalArrangement = Arrangement.SpaceBetween
                    ) {
                        // Top Row: Sculpted gradient emblem + mono catalog stat pill
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(40.dp)
                                    .clip(RoundedCornerShape(13.dp))
                                    .background(
                                        brush = Brush.linearGradient(
                                            colors = listOf(
                                                accent,
                                                accent.copy(alpha = 0.72f)
                                            )
                                        )
                                    ),
                                contentAlignment = Alignment.Center
                            ) {
                                Icon(
                                    imageVector = hub.icon,
                                    contentDescription = title,
                                    tint = Color.White,
                                    modifier = Modifier.size(21.dp)
                                )
                            }

                            Surface(
                                shape = RoundedCornerShape(8.dp),
                                color = accent.copy(alpha = if (brand.isDark) 0.18f else 0.13f),
                                border = BorderStroke(
                                    0.75.dp,
                                    accent.copy(alpha = if (brand.isDark) 0.42f else 0.32f)
                                )
                            ) {
                                Text(
                                    text = volumeBadge,
                                    style = com.example.ui.theme.StudioTextStyles.monoPill,
                                    fontSize = 9.sp,
                                    color = if (brand.isDark) {
                                        accent.copy(alpha = 0.96f)
                                    } else {
                                        accent
                                    },
                                    maxLines = 1,
                                    modifier = Modifier.padding(horizontal = 7.dp, vertical = 3.dp)
                                )
                            }
                        }

                        // Middle: Crisp bold display title & legible subtitle
                        Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
                            Text(
                                text = title,
                                style = com.example.ui.theme.StudioTextStyles.sectionHeading,
                                fontSize = 16.sp,
                                color = MaterialTheme.colorScheme.onSurface,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            Text(
                                text = subtitle,
                                style = MaterialTheme.typography.bodySmall,
                                fontSize = 12.sp,
                                lineHeight = 16.sp,
                                color = MaterialTheme.colorScheme.onSurface.copy(
                                    alpha = if (brand.isDark) 0.72f else 0.68f
                                ),
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }

                        // Footer: Format capability spec + circular open arrow
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = formatTag,
                                style = com.example.ui.theme.StudioTextStyles.monoPill,
                                fontSize = 9.5.sp,
                                color = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.88f),
                                maxLines = 1
                            )

                            Surface(
                                shape = CircleShape,
                                color = accent.copy(alpha = if (brand.isDark) 0.20f else 0.14f),
                                border = BorderStroke(
                                    0.75.dp,
                                    accent.copy(alpha = if (brand.isDark) 0.45f else 0.35f)
                                ),
                                modifier = Modifier.size(26.dp)
                            ) {
                                Box(contentAlignment = Alignment.Center) {
                                    Icon(
                                        imageVector = Icons.AutoMirrored.Filled.ArrowForward,
                                        contentDescription = "Open $title",
                                        tint = accent,
                                        modifier = Modifier.size(14.dp)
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
