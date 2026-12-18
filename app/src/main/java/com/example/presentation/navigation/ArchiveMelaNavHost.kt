package com.example.presentation.navigation

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.provider.OpenableColumns
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.animation.slideOutVertically
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Explore
import androidx.compose.material.icons.filled.Headphones
import androidx.compose.material.icons.filled.Image
import androidx.compose.material.icons.filled.MenuBook
import androidx.compose.material.icons.filled.Movie
import androidx.compose.material.icons.outlined.Explore
import androidx.compose.material.icons.outlined.Headphones
import androidx.compose.material.icons.outlined.Image
import androidx.compose.material.icons.outlined.MenuBook
import androidx.compose.material.icons.outlined.Movie
import androidx.compose.ui.graphics.Color
import androidx.compose.material3.DrawerValue
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalNavigationDrawer
import androidx.compose.material3.rememberDrawerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import androidx.navigation.navDeepLink
import com.example.ArchiveMelaApplication
import com.example.core.ads.InterstitialAdManager
import com.example.core.player.GlobalAudioPlayerManager
import com.example.presentation.bookmarks.BookmarksScreen
import com.example.presentation.components.BottomBarScrollVisibility
import com.example.presentation.components.LocalBottomBarVisibility
import com.example.presentation.components.MiniAudioPlayer
import com.example.presentation.creator.CreatorProfileScreen
import com.example.presentation.details.ItemDetailsScreen
import com.example.presentation.downloads.DownloadsScreen
import com.example.presentation.home.HomeScreen
import com.example.domain.model.MediaTypeFilter
import com.example.presentation.image.ImageViewerScreen
import com.example.presentation.mediahub.AudioHubScreen
import com.example.presentation.mediahub.BooksHubScreen
import com.example.presentation.mediahub.ImagesHubScreen
import com.example.presentation.mediahub.SoftwareHubScreen
import com.example.presentation.mediahub.VideoHubScreen
import com.example.presentation.mediahub.parseDedicatedMediaType
import com.example.presentation.account.LoginScreen
import com.example.presentation.account.SignUpScreen
import com.example.presentation.account.UserProfileScreen
import com.example.presentation.player.MediaPlaybackScreen
import com.example.presentation.reader.PdfReaderScreen
import com.example.presentation.search.SearchScreen
import com.example.presentation.settings.SettingsScreen
import com.example.presentation.tools.ToolsScreen
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

import androidx.annotation.StringRes
import com.example.R
import com.example.ui.theme.MediaAudioAccent
import com.example.ui.theme.MediaImageAccent
import com.example.ui.theme.MediaTextAccent
import com.example.ui.theme.MediaVideoAccent

data class NavItem(
    val route: String,
    val title: String,
    @StringRes val titleRes: Int,
    val selectedIcon: ImageVector,
    val unselectedIcon: ImageVector,
    val testTag: String,
    val mediaType: MediaTypeFilter? = null,
    val accentColor: Color? = null
)

val bottomNavItems = listOf(
    NavItem(
        route = Screen.Home.route,
        title = "Explore",
        titleRes = R.string.nav_explore,
        selectedIcon = Icons.Filled.Explore,
        unselectedIcon = Icons.Outlined.Explore,
        testTag = "nav_explore"
    ),
    NavItem(
        route = Screen.MediaHub.createRoute(MediaTypeFilter.BOOKS.name),
        title = "Books",
        titleRes = R.string.nav_books,
        selectedIcon = Icons.Filled.MenuBook,
        unselectedIcon = Icons.Outlined.MenuBook,
        testTag = "nav_books",
        mediaType = MediaTypeFilter.BOOKS,
        accentColor = MediaTextAccent
    ),
    NavItem(
        route = Screen.MediaHub.createRoute(MediaTypeFilter.AUDIO.name),
        title = "Audio",
        titleRes = R.string.nav_audio,
        selectedIcon = Icons.Filled.Headphones,
        unselectedIcon = Icons.Outlined.Headphones,
        testTag = "nav_audio",
        mediaType = MediaTypeFilter.AUDIO,
        accentColor = MediaAudioAccent
    ),
    NavItem(
        route = Screen.MediaHub.createRoute(MediaTypeFilter.VIDEO.name),
        title = "Video",
        titleRes = R.string.nav_video,
        selectedIcon = Icons.Filled.Movie,
        unselectedIcon = Icons.Outlined.Movie,
        testTag = "nav_video",
        mediaType = MediaTypeFilter.VIDEO,
        accentColor = MediaVideoAccent
    ),
    NavItem(
        route = Screen.MediaHub.createRoute(MediaTypeFilter.IMAGES.name),
        title = "Images",
        titleRes = R.string.nav_images,
        selectedIcon = Icons.Filled.Image,
        unselectedIcon = Icons.Outlined.Image,
        testTag = "nav_images",
        mediaType = MediaTypeFilter.IMAGES,
        accentColor = MediaImageAccent
    )
)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ArchiveMelaNavHost() {
    val context = LocalContext.current
    val app = context.applicationContext as ArchiveMelaApplication
    val navController = rememberNavController()
    val navBackStackEntry by navController.currentBackStackEntryAsState()
    val currentRoute = navBackStackEntry?.destination?.route
    val drawerState = rememberDrawerState(initialValue = DrawerValue.Closed)
    val coroutineScope = rememberCoroutineScope()

    val playbackState by GlobalAudioPlayerManager.state.collectAsStateWithLifecycle()
    val appSettings by app.settingsRepository.settings.collectAsStateWithLifecycle()
    val bookmarks by app.bookmarkUseCases.getBookmarks().collectAsStateWithLifecycle(initialValue = emptyList())
    var downloadsCount by remember { mutableIntStateOf(0) }
    val bottomBarVisibility = remember { BottomBarScrollVisibility() }

    LaunchedEffect(currentRoute) {
        bottomBarVisibility.show()
    }

    LaunchedEffect(drawerState.isOpen, currentRoute) {
        downloadsCount = withContext(Dispatchers.IO) {
            app.downloadHelper.queryDownloads().size
        }
    }

    BackHandler(enabled = drawerState.isOpen) {
        coroutineScope.launch { drawerState.close() }
    }

    val drawerOpenPdfLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.OpenDocument()
    ) { uri: Uri? ->
        if (uri != null) {
            try {
                context.contentResolver.takePersistableUriPermission(
                    uri,
                    Intent.FLAG_GRANT_READ_URI_PERMISSION
                )
            } catch (_: SecurityException) {
                // Non-persistable URI is still readable for active session
            }
            val displayName = resolveDrawerPdfName(context, uri)
            navController.navigate(
                Screen.PdfReader.createRoute(
                    identifier = "local_${uri.toString().hashCode()}",
                    title = displayName,
                    fileUrl = uri.toString()
                )
            )
        }
    }

    val currentMediaHubType: MediaTypeFilter? = if (currentRoute == Screen.MediaHub.route) {
        parseDedicatedMediaType(navBackStackEntry?.arguments?.getString("mediaType"))
    } else {
        null
    }

    val isPrimaryTab = currentRoute == Screen.Home.route || currentRoute == Screen.MediaHub.route
    val isUtilityDestination = currentRoute in listOf(
        Screen.Search.route,
        "search?query={query}&type={type}",
        Screen.Bookmarks.route,
        Screen.Downloads.route,
        Screen.Tools.route
    )

    // Show bottom toolbar on all 5 primary media hubs/explore, utility destinations, item details, and Video Watch Page
    val isVideoPlayerRoute = currentRoute == Screen.Player.route &&
        (navBackStackEntry?.arguments?.getBoolean("isVideo") == true)
    val showBottomBar = isPrimaryTab ||
        isUtilityDestination ||
        currentRoute == Screen.Details.route ||
        currentRoute == Screen.Creator.route ||
        isVideoPlayerRoute

    val showMiniPlayer = currentRoute?.startsWith("player/") != true &&
        currentRoute?.startsWith("pdf_reader/") != true &&
        currentRoute?.startsWith("image_viewer") != true &&
        currentRoute != Screen.Login.route &&
        currentRoute != Screen.SignUp.route

    val openDrawerAction: () -> Unit = {
        coroutineScope.launch { drawerState.open() }
    }
    val navigateToSavedAction: () -> Unit = {
        navController.navigate(Screen.Bookmarks.route) {
            launchSingleTop = true
        }
    }
    val navigateToDownloadsAction: () -> Unit = {
        navController.navigate(Screen.Downloads.route) {
            launchSingleTop = true
        }
    }
    val navigateToToolsAction: () -> Unit = {
        navController.navigate(Screen.Tools.route) {
            launchSingleTop = true
        }
    }

    ModalNavigationDrawer(
        drawerState = drawerState,
        gesturesEnabled = isPrimaryTab || isUtilityDestination,
        drawerContent = {
            LibraVaultDrawerContent(
                currentRoute = currentRoute,
                bookmarksCount = bookmarks.size,
                downloadsCount = downloadsCount,
                themeMode = appSettings.themeMode,
                appLanguage = appSettings.appLanguage,
                onSelectThemeMode = { mode ->
                    app.settingsRepository.setThemeMode(mode)
                },
                onSelectLanguage = { lang ->
                    app.settingsRepository.setAppLanguage(lang)
                },
                onNavigateToSearch = { query, mediaType ->
                    coroutineScope.launch { drawerState.close() }
                    navController.navigate(Screen.Search.createRoute(query, mediaType))
                },
                onOpenMediaHub = { mediaType, topicQuery ->
                    coroutineScope.launch { drawerState.close() }
                    navController.navigate(Screen.MediaHub.createRoute(mediaType.name, topicQuery)) {
                        popUpTo(Screen.Home.route) { saveState = false }
                        launchSingleTop = true
                    }
                },
                onOpenLocalPdf = {
                    coroutineScope.launch { drawerState.close() }
                    drawerOpenPdfLauncher.launch(arrayOf("application/pdf"))
                },
                onNavigateToSaved = {
                    coroutineScope.launch { drawerState.close() }
                    navigateToSavedAction()
                },
                onNavigateToDownloads = {
                    coroutineScope.launch { drawerState.close() }
                    navigateToDownloadsAction()
                },
                onNavigateToTools = {
                    coroutineScope.launch { drawerState.close() }
                    navigateToToolsAction()
                },
                onNavigateToSettings = {
                    coroutineScope.launch { drawerState.close() }
                    navController.navigate(Screen.Settings.route)
                },
                onNavigateToProfile = {
                    coroutineScope.launch { drawerState.close() }
                    navController.navigate(Screen.Profile.route) {
                        launchSingleTop = true
                    }
                },
                onNavigateToLogin = {
                    coroutineScope.launch { drawerState.close() }
                    navController.navigate(Screen.Login.route) {
                        launchSingleTop = true
                    }
                }
            )
        }
    ) {
        CompositionLocalProvider(LocalBottomBarVisibility provides bottomBarVisibility) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(MaterialTheme.colorScheme.background)
            ) {
                NavHost(
                    navController = navController,
                    startDestination = Screen.Home.route,
                    enterTransition = {
                        fadeIn(animationSpec = tween(240, easing = FastOutSlowInEasing)) +
                            slideInHorizontally(
                                initialOffsetX = { it / 12 },
                                animationSpec = tween(260, easing = FastOutSlowInEasing)
                            )
                    },
                    exitTransition = {
                        fadeOut(animationSpec = tween(190, easing = FastOutSlowInEasing))
                    },
                    popEnterTransition = {
                        fadeIn(animationSpec = tween(240, easing = FastOutSlowInEasing)) +
                            slideInHorizontally(
                                initialOffsetX = { -it / 12 },
                                animationSpec = tween(260, easing = FastOutSlowInEasing)
                            )
                    },
                    popExitTransition = {
                        fadeOut(animationSpec = tween(190, easing = FastOutSlowInEasing)) +
                            slideOutHorizontally(
                                targetOffsetX = { it / 12 },
                                animationSpec = tween(220, easing = FastOutSlowInEasing)
                            )
                    },
                    modifier = Modifier.fillMaxSize()
                ) {
                // Home
                composable(Screen.Home.route) {
                    HomeScreen(
                        onOpenDrawer = {
                            coroutineScope.launch { drawerState.open() }
                        },
                        onNavigateToSearch = { query, type ->
                            navController.navigate(Screen.Search.createRoute(query, type))
                        },
                        onOpenMediaHub = { mediaType, topicQuery ->
                            navController.navigate(Screen.MediaHub.createRoute(mediaType.name, topicQuery))
                        },
                        onNavigateToDetails = { identifier ->
                            navController.navigate(Screen.Details.createRoute(identifier))
                        },
                        onNavigateToSettings = {
                            navController.navigate(Screen.Settings.route)
                        },
                        onNavigateToPlayer = { identifier, title, mediaUrl ->
                            navController.navigate(Screen.Player.createRoute(identifier, title, mediaUrl, isVideo = false))
                        },
                        onOpenVideoPlayer = { identifier, title, mediaUrl ->
                            navController.navigate(Screen.Player.createRoute(identifier, title, mediaUrl, isVideo = true))
                        },
                        onNavigateToSaved = {
                            navController.navigate(Screen.Bookmarks.route) {
                                popUpTo(navController.graph.findStartDestination().id) { saveState = true }
                                launchSingleTop = true
                                restoreState = true
                            }
                        },
                        onNavigateToDownloads = {
                            navController.navigate(Screen.Downloads.route) {
                                popUpTo(navController.graph.findStartDestination().id) { saveState = true }
                                launchSingleTop = true
                                restoreState = true
                            }
                        },
                        onOpenPdf = { identifier, title, fileUrl ->
                            navController.navigate(Screen.PdfReader.createRoute(identifier, title, fileUrl))
                        }
                    )
                }

            // Search
            composable(
                route = Screen.Search.route,
                arguments = listOf(
                    navArgument("query") {
                        type = NavType.StringType
                        defaultValue = ""
                    },
                    navArgument("type") {
                        type = NavType.StringType
                        defaultValue = "ALL"
                    }
                )
            ) { backStack ->
                val query = backStack.arguments?.getString("query").orEmpty()
                val type = backStack.arguments?.getString("type") ?: "ALL"
                val canNavigateBack = (query.isNotBlank() || type != "ALL") && navController.previousBackStackEntry != null
                SearchScreen(
                    initialQuery = query,
                    initialType = type,
                    onNavigateBack = if (canNavigateBack) {
                        { navController.popBackStack() }
                    } else null,
                    onNavigateToDetails = { identifier ->
                        navController.navigate(Screen.Details.createRoute(identifier))
                    }
                )
            }

            // Dedicated Per-Format Media Hub Screens
            composable(
                route = Screen.MediaHub.route,
                arguments = listOf(
                    navArgument("mediaType") {
                        type = NavType.StringType
                        defaultValue = MediaTypeFilter.BOOKS.name
                    },
                    navArgument("topicQuery") {
                        type = NavType.StringType
                        defaultValue = ""
                    }
                )
            ) { backStack ->
                val rawMediaType = backStack.arguments?.getString("mediaType")
                val topicQuery = Uri.decode(backStack.arguments?.getString("topicQuery").orEmpty())
                val onBack: () -> Unit = { navController.popBackStack() }
                val parsedMediaType = parseDedicatedMediaType(rawMediaType)
                val onDetails: (String) -> Unit = { identifier ->
                    navController.navigate(Screen.Details.createRoute(identifier, parsedMediaType.name))
                }
                when (parsedMediaType) {
                    MediaTypeFilter.BOOKS -> BooksHubScreen(
                        initialTopicQuery = topicQuery,
                        onOpenDrawer = openDrawerAction,
                        onNavigateToSaved = navigateToSavedAction,
                        onNavigateToDownloads = navigateToDownloadsAction,
                        bookmarksCount = bookmarks.size,
                        downloadsCount = downloadsCount,
                        onNavigateBack = onBack,
                        onNavigateToDetails = onDetails
                    )
                    MediaTypeFilter.AUDIO -> AudioHubScreen(
                        initialTopicQuery = topicQuery,
                        onOpenDrawer = openDrawerAction,
                        onNavigateToSaved = navigateToSavedAction,
                        onNavigateToDownloads = navigateToDownloadsAction,
                        bookmarksCount = bookmarks.size,
                        downloadsCount = downloadsCount,
                        onNavigateBack = onBack,
                        onNavigateToDetails = onDetails
                    )
                    MediaTypeFilter.VIDEO -> VideoHubScreen(
                        initialTopicQuery = topicQuery,
                        onOpenDrawer = openDrawerAction,
                        onNavigateToSaved = navigateToSavedAction,
                        onNavigateToDownloads = navigateToDownloadsAction,
                        bookmarksCount = bookmarks.size,
                        downloadsCount = downloadsCount,
                        onNavigateBack = onBack,
                        onNavigateToDetails = onDetails,
                        onOpenVideoPlayer = { id, title, mediaUrl ->
                            navController.navigate(Screen.Player.createRoute(id, title, mediaUrl, isVideo = true))
                        }
                    )
                    MediaTypeFilter.IMAGES -> ImagesHubScreen(
                        initialTopicQuery = topicQuery,
                        onOpenDrawer = openDrawerAction,
                        onNavigateToSaved = navigateToSavedAction,
                        onNavigateToDownloads = navigateToDownloadsAction,
                        bookmarksCount = bookmarks.size,
                        downloadsCount = downloadsCount,
                        onNavigateBack = onBack,
                        onNavigateToDetails = onDetails
                    )
                    MediaTypeFilter.SOFTWARE -> SoftwareHubScreen(
                        initialTopicQuery = topicQuery,
                        onOpenDrawer = openDrawerAction,
                        onNavigateToSaved = navigateToSavedAction,
                        onNavigateToDownloads = navigateToDownloadsAction,
                        bookmarksCount = bookmarks.size,
                        downloadsCount = downloadsCount,
                        onNavigateBack = onBack,
                        onNavigateToDetails = onDetails
                    )
                    else -> BooksHubScreen(
                        initialTopicQuery = topicQuery,
                        onOpenDrawer = openDrawerAction,
                        onNavigateToSaved = navigateToSavedAction,
                        onNavigateToDownloads = navigateToDownloadsAction,
                        bookmarksCount = bookmarks.size,
                        downloadsCount = downloadsCount,
                        onNavigateBack = onBack,
                        onNavigateToDetails = onDetails
                    )
                }
            }

            // Details
            composable(
                route = Screen.Details.route,
                arguments = listOf(
                    navArgument("identifier") { type = NavType.StringType },
                    navArgument("mediaType") {
                        type = NavType.StringType
                        defaultValue = ""
                    }
                ),
                deepLinks = listOf(navDeepLink { uriPattern = "archivemela://item/{identifier}" })
            ) { backStack ->
                val identifier = backStack.arguments?.getString("identifier").orEmpty()
                val mediaTypeHint = backStack.arguments?.getString("mediaType").orEmpty()
                ItemDetailsScreen(
                    identifier = identifier,
                    mediaTypeHint = mediaTypeHint,
                    onNavigateBack = { navController.popBackStack() },
                    onOpenPdfReader = { id, title, fileUrl ->
                        navController.navigate(Screen.PdfReader.createRoute(id, title, fileUrl))
                    },
                    onOpenPlayer = { id, title, mediaUrl, isVideo ->
                        navController.navigate(Screen.Player.createRoute(id, title, mediaUrl, isVideo))
                    },
                    onOpenImageViewer = { title, imageUrl ->
                        navController.navigate(Screen.ImageViewer.createRoute(title, imageUrl))
                    },
                    onNavigateToItem = { relatedId ->
                        navController.navigate(Screen.Details.createRoute(relatedId))
                    },
                    onSearchQuery = { searchQuery ->
                        navController.navigate(Screen.Search.createRoute(searchQuery, "ALL"))
                    },
                    onCreatorClick = { creatorName ->
                        navController.navigate(Screen.Creator.createRoute(creatorName))
                    }
                )
            }

            // Dedicated Creator / Author Profile Screen
            composable(
                route = Screen.Creator.route,
                arguments = listOf(
                    navArgument("creatorName") {
                        type = NavType.StringType
                        defaultValue = ""
                    }
                )
            ) { backStack ->
                val creatorName = Uri.decode(backStack.arguments?.getString("creatorName").orEmpty())
                CreatorProfileScreen(
                    creatorName = creatorName,
                    onNavigateBack = { navController.popBackStack() },
                    onNavigateToDetails = { itemId ->
                        navController.navigate(Screen.Details.createRoute(itemId))
                    }
                )
            }

            // Bookmarks
            composable(Screen.Bookmarks.route) {
                BookmarksScreen(
                    onOpenDrawer = {
                        coroutineScope.launch { drawerState.open() }
                    },
                    onNavigateToDetails = { identifier ->
                        navController.navigate(Screen.Details.createRoute(identifier))
                    },
                    onNavigateToHome = {
                        bottomBarVisibility.show()
                        if (!navController.popBackStack(Screen.Home.route, inclusive = false)) {
                            navController.navigate(Screen.Home.route) {
                                popUpTo(navController.graph.id) { inclusive = true }
                                launchSingleTop = true
                            }
                        }
                    }
                )
            }

            // Downloads
            composable(Screen.Downloads.route) {
                DownloadsScreen(
                    onOpenDrawer = {
                        coroutineScope.launch { drawerState.open() }
                    },
                    onNavigateToHome = {
                        bottomBarVisibility.show()
                        if (!navController.popBackStack(Screen.Home.route, inclusive = false)) {
                            navController.navigate(Screen.Home.route) {
                                popUpTo(navController.graph.id) { inclusive = true }
                                launchSingleTop = true
                            }
                        }
                    },
                    onOpenPdf = { title, localUri ->
                        navController.navigate(
                            Screen.PdfReader.createRoute(
                                identifier = "local_${localUri.hashCode()}",
                                title = title,
                                fileUrl = localUri
                            )
                        )
                    },
                    onOpenMedia = { title, localUri, isVideo ->
                        navController.navigate(
                            Screen.Player.createRoute(
                                identifier = "",
                                title = title,
                                mediaUrl = localUri,
                                isVideo = isVideo
                            )
                        )
                    },
                    onOpenImage = { title, localUri ->
                        navController.navigate(Screen.ImageViewer.createRoute(title, localUri))
                    }
                )
            }

            // Studio Tools Hub
            composable(Screen.Tools.route) {
                ToolsScreen(
                    onOpenDrawer = {
                        coroutineScope.launch { drawerState.open() }
                    },
                    onOpenPdf = { identifier, title, fileUrl ->
                        navController.navigate(Screen.PdfReader.createRoute(identifier, title, fileUrl))
                    },
                    onNavigateToSearch = { query, mediaType ->
                        navController.navigate(Screen.Search.createRoute(query, mediaType))
                    },
                    onNavigateToSaved = {
                        navController.navigate(Screen.Bookmarks.route) {
                            popUpTo(navController.graph.findStartDestination().id) { saveState = true }
                            launchSingleTop = true
                            restoreState = true
                        }
                    },
                    onNavigateToDownloads = {
                        navController.navigate(Screen.Downloads.route) {
                            popUpTo(navController.graph.findStartDestination().id) { saveState = true }
                            launchSingleTop = true
                            restoreState = true
                        }
                    },
                    onNavigateToSettings = {
                        navController.navigate(Screen.Settings.route)
                    }
                )
            }

            // PDF Reader
            composable(
                route = Screen.PdfReader.route,
                arguments = listOf(
                    navArgument("identifier") { type = NavType.StringType },
                    navArgument("title") {
                        type = NavType.StringType
                        defaultValue = "PDF Document"
                    },
                    navArgument("fileUrl") {
                        type = NavType.StringType
                        defaultValue = ""
                    }
                )
            ) { backStack ->
                val identifier = backStack.arguments?.getString("identifier").orEmpty()
                val title = Uri.decode(backStack.arguments?.getString("title").orEmpty())
                val fileUrl = Uri.decode(backStack.arguments?.getString("fileUrl").orEmpty())
                PdfReaderScreen(
                    identifier = identifier,
                    title = title,
                    fileUrl = fileUrl,
                    onNavigateBack = {
                        InterstitialAdManager.maybeShowAtNaturalBreak(context as? Activity) {
                            navController.popBackStack()
                        }
                    }
                )
            }

            // Media Player
            composable(
                route = Screen.Player.route,
                arguments = listOf(
                    navArgument("identifier") { type = NavType.StringType },
                    navArgument("title") {
                        type = NavType.StringType
                        defaultValue = "Media Player"
                    },
                    navArgument("mediaUrl") {
                        type = NavType.StringType
                        defaultValue = ""
                    },
                    navArgument("isVideo") {
                        type = NavType.BoolType
                        defaultValue = false
                    }
                )
            ) { backStack ->
                val identifier = backStack.arguments?.getString("identifier").orEmpty()
                val title = Uri.decode(backStack.arguments?.getString("title").orEmpty())
                val mediaUrl = Uri.decode(backStack.arguments?.getString("mediaUrl").orEmpty())
                val isVideo = backStack.arguments?.getBoolean("isVideo") ?: false
                MediaPlaybackScreen(
                    identifier = identifier,
                    title = title,
                    mediaUrl = mediaUrl,
                    isVideo = isVideo,
                    onNavigateBack = {
                        InterstitialAdManager.maybeShowAtNaturalBreak(context as? Activity) {
                            navController.popBackStack()
                        }
                    },
                    onCreatorClick = { creatorName ->
                        navController.navigate(Screen.Creator.createRoute(creatorName))
                    }
                )
            }

            // Image Viewer
            composable(
                route = Screen.ImageViewer.route,
                arguments = listOf(
                    navArgument("title") {
                        type = NavType.StringType
                        defaultValue = "Image Viewer"
                    },
                    navArgument("imageUrl") {
                        type = NavType.StringType
                        defaultValue = ""
                    }
                )
            ) { backStack ->
                val title = Uri.decode(backStack.arguments?.getString("title").orEmpty())
                val imageUrl = Uri.decode(backStack.arguments?.getString("imageUrl").orEmpty())
                ImageViewerScreen(
                    title = title,
                    imageUrl = imageUrl,
                    onNavigateBack = { navController.popBackStack() }
                )
            }

            // Settings
            composable(Screen.Settings.route) {
                SettingsScreen(
                    onNavigateBack = { navController.popBackStack() }
                )
            }

            // Commercial Account Mockup: Login, Sign Up & User Profile
            composable(Screen.Login.route) {
                LoginScreen(
                    onNavigateBack = { navController.popBackStack() },
                    onLoginSuccess = {
                        navController.navigate(Screen.Profile.route) {
                            popUpTo(Screen.Login.route) { inclusive = true }
                            launchSingleTop = true
                        }
                    },
                    onNavigateToSignUp = {
                        navController.navigate(Screen.SignUp.route) {
                            launchSingleTop = true
                        }
                    },
                    onContinueAsGuest = {
                        navController.popBackStack()
                    }
                )
            }

            composable(Screen.SignUp.route) {
                SignUpScreen(
                    onNavigateBack = { navController.popBackStack() },
                    onSignUpSuccess = {
                        navController.navigate(Screen.Profile.route) {
                            popUpTo(Screen.Login.route) { inclusive = true }
                            launchSingleTop = true
                        }
                    },
                    onNavigateToLogin = {
                        navController.navigate(Screen.Login.route) {
                            popUpTo(Screen.SignUp.route) { inclusive = true }
                            launchSingleTop = true
                        }
                    }
                )
            }

            composable(Screen.Profile.route) {
                UserProfileScreen(
                    bookmarksCount = bookmarks.size,
                    downloadsCount = downloadsCount,
                    onNavigateBack = { navController.popBackStack() },
                    onNavigateToLogin = {
                        navController.navigate(Screen.Login.route) {
                            launchSingleTop = true
                        }
                    },
                    onNavigateToSignUp = {
                        navController.navigate(Screen.SignUp.route) {
                            launchSingleTop = true
                        }
                    },
                    onNavigateToSaved = navigateToSavedAction,
                    onNavigateToDownloads = navigateToDownloadsAction
                )
            }
                }

                // Floating MiniAudioPlayer & Auto-Hiding Studio Bottom Dock
                Column(
                    modifier = Modifier
                        .align(Alignment.BottomCenter)
                        .fillMaxWidth()
                ) {
                    if (showMiniPlayer) {
                        MiniAudioPlayer(
                            playbackState = playbackState,
                            onExpandPlayer = {
                                navController.navigate(
                                    Screen.Player.createRoute(
                                        playbackState.identifier,
                                        playbackState.title,
                                        playbackState.mediaUrl,
                                        isVideo = false
                                    )
                                )
                            },
                            onTogglePlayPause = {
                                GlobalAudioPlayerManager.togglePlayPause()
                            },
                            onClose = {
                                GlobalAudioPlayerManager.closeMiniPlayer()
                            },
                            modifier = if (!showBottomBar || !bottomBarVisibility.isVisible) {
                                Modifier.navigationBarsPadding()
                            } else {
                                Modifier
                            }
                        )
                    }
                    AnimatedVisibility(
                        visible = showBottomBar && bottomBarVisibility.isVisible,
                        enter = slideInVertically { it } + fadeIn(),
                        exit = slideOutVertically { it } + fadeOut()
                    ) {
                        StudioBottomNavigationBar(
                            items = bottomNavItems,
                            currentRoute = currentRoute,
                            currentMediaHubType = currentMediaHubType,
                            bookmarksCount = bookmarks.size,
                            downloadsCount = downloadsCount,
                            forceDarkCinemaBackdrop = isVideoPlayerRoute,
                            onSelectItem = { item ->
                                bottomBarVisibility.show()
                                if (item.mediaType != null &&
                                    currentRoute == Screen.MediaHub.route &&
                                    currentMediaHubType == item.mediaType
                                ) {
                                    return@StudioBottomNavigationBar
                                }
                                if (item.route == Screen.Home.route) {
                                    val popped = navController.popBackStack(
                                        route = Screen.Home.route,
                                        inclusive = false
                                    )
                                    if (!popped) {
                                        navController.navigate(Screen.Home.route) {
                                            popUpTo(navController.graph.id) { inclusive = true }
                                            launchSingleTop = true
                                        }
                                    }
                                } else {
                                    navController.navigate(item.route) {
                                        popUpTo(Screen.Home.route) {
                                            saveState = false
                                        }
                                        launchSingleTop = true
                                    }
                                }
                            }
                        )
                    }
                }
            }
        }
    }
}

private fun resolveDrawerPdfName(context: android.content.Context, uri: Uri): String {
    return try {
        context.contentResolver.query(
            uri,
            arrayOf(OpenableColumns.DISPLAY_NAME),
            null,
            null,
            null
        )?.use { cursor ->
            val nameIdx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
            if (cursor.moveToFirst() && nameIdx != -1) {
                cursor.getString(nameIdx)?.substringBeforeLast('.')?.takeIf { it.isNotBlank() }
            } else null
        } ?: uri.lastPathSegment?.substringAfterLast('/')?.substringBeforeLast('.') ?: "Local PDF"
    } catch (_: Exception) {
        "Local PDF"
    }
}
