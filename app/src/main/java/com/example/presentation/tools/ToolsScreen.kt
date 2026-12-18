package com.example.presentation.tools

import android.content.Intent
import android.net.Uri
import android.provider.OpenableColumns
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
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
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.Bookmark
import androidx.compose.material.icons.filled.DarkMode
import androidx.compose.material.icons.filled.DownloadDone
import androidx.compose.material.icons.filled.Explore
import androidx.compose.material.icons.filled.FolderOpen
import androidx.compose.material.icons.filled.LightMode
import androidx.compose.material.icons.filled.Menu
import androidx.compose.material.icons.filled.MenuBook
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.SettingsBrightness
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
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
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.input.nestedscroll.nestedScroll
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.example.R
import com.example.core.ads.InlineBannerAd
import com.example.core.config.AppThemeMode
import com.example.core.config.appString
import com.example.domain.model.MediaTypeFilter
import com.example.presentation.components.StudioAmbientAuroraBackdrop
import com.example.presentation.components.StudioCollapsingTopBar
import com.example.presentation.components.rememberStudioScrollChromeState
import com.example.presentation.components.studioTopBarTotalHeight
import kotlinx.coroutines.launch

@Composable
fun ToolsScreen(
    onOpenDrawer: (() -> Unit)? = null,
    onOpenPdf: (identifier: String, title: String, fileUrl: String) -> Unit,
    onNavigateToSearch: (query: String, mediaType: String) -> Unit,
    onNavigateToSaved: () -> Unit,
    onNavigateToDownloads: () -> Unit,
    onNavigateToSettings: () -> Unit,
    viewModel: ToolsViewModel = viewModel()
) {
    val context = LocalContext.current
    val readingShelf by viewModel.readingShelf.collectAsStateWithLifecycle()
    val readingNotes by viewModel.readingNotes.collectAsStateWithLifecycle()
    val vaultStats by viewModel.vaultStats.collectAsStateWithLifecycle()
    val timerState by viewModel.timerState.collectAsStateWithLifecycle()
    val themeMode by viewModel.themeMode.collectAsStateWithLifecycle()
    val readingGoal by viewModel.readingGoal.collectAsStateWithLifecycle()
    val listState = rememberLazyListState()
    val coroutineScope = rememberCoroutineScope()
    val isAtTop by remember {
        derivedStateOf { listState.firstVisibleItemIndex == 0 && listState.firstVisibleItemScrollOffset < 20 }
    }
    val chromeState = rememberStudioScrollChromeState(isAtTop = isAtTop)

    LaunchedEffect(Unit) {
        viewModel.refreshDownloadsStats()
    }

    val openPhonePdfLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.OpenDocument()
    ) { uri: Uri? ->
        if (uri != null) {
            try {
                context.contentResolver.takePersistableUriPermission(
                    uri,
                    Intent.FLAG_GRANT_READ_URI_PERMISSION
                )
            } catch (_: SecurityException) {
                // Readable for active session
            }
            val displayName = resolveLocalPdfTitle(context, uri)
            onOpenPdf(
                "local_${uri.toString().hashCode()}",
                displayName,
                uri.toString()
            )
        }
    }

    val topBarTotalHeight = studioTopBarTotalHeight()
    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background)
            .nestedScroll(chromeState.nestedScrollConnection)
    ) {
        StudioAmbientAuroraBackdrop(
            modifier = Modifier
                .fillMaxWidth()
                .height(topBarTotalHeight + 180.dp)
        )
        LazyColumn(
            state = listState,
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(
                start = 16.dp,
                end = 16.dp,
                top = topBarTotalHeight + 8.dp,
                bottom = 112.dp
            ),
            verticalArrangement = Arrangement.spacedBy(18.dp)
        ) {
            // 1. Live Vault Overview Stats Strip
            item(key = "tools_stats_strip") {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    VaultStatTile(
                        icon = Icons.Default.MenuBook,
                        value = vaultStats.totalPagesRead.toString(),
                        label = appString(R.string.tools_pages_read),
                        accent = MaterialTheme.colorScheme.primary,
                        onClick = {
                            readingShelf.firstOrNull()?.let { latest ->
                                onOpenPdf(latest.identifier, latest.title, latest.fileUrl)
                            } ?: openPhonePdfLauncher.launch(arrayOf("application/pdf"))
                        },
                        modifier = Modifier.weight(1f)
                    )
                    VaultStatTile(
                        icon = Icons.Default.Bookmark,
                        value = vaultStats.savedLibraryCount.toString(),
                        label = appString(R.string.nav_saved),
                        accent = Color(0xFF4F9D9D),
                        onClick = onNavigateToSaved,
                        modifier = Modifier.weight(1f)
                    )
                    VaultStatTile(
                        icon = Icons.Default.DownloadDone,
                        value = vaultStats.offlineFilesCount.toString(),
                        label = appString(R.string.tools_offline),
                        accent = Color(0xFFD97757),
                        onClick = onNavigateToDownloads,
                        modifier = Modifier.weight(1f)
                    )
                }
            }

            // 2. Quick Studio Launchers (Open Phone PDF + Browse Classic Books)
            item(key = "tools_quick_launchers") {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    StudioQuickActionCard(
                        icon = Icons.Default.FolderOpen,
                        title = appString(R.string.tools_open_pdf_title),
                        subtitle = appString(R.string.tools_open_pdf_sub),
                        accent = MaterialTheme.colorScheme.primary,
                        onClick = { openPhonePdfLauncher.launch(arrayOf("application/pdf")) },
                        modifier = Modifier
                            .weight(1f)
                            .testTag("tools_open_phone_pdf_button")
                    )
                    StudioQuickActionCard(
                        icon = Icons.Default.Explore,
                        title = appString(R.string.tools_classics_title),
                        subtitle = appString(R.string.tools_classics_sub),
                        accent = Color(0xFF4F9D9D),
                        onClick = {
                            onNavigateToSearch("collection:(gutenberg)", MediaTypeFilter.BOOKS.name)
                        },
                        modifier = Modifier
                            .weight(1f)
                            .testTag("tools_browse_classics_button")
                    )
                }
            }

            // 2.5. Daily Reading Goal & 7-Day Streak Tracker
            item(key = "tools_reading_goal_tracker") {
                ReadingGoalTrackerCard(
                    snapshot = readingGoal,
                    onSelectDailyGoal = { viewModel.setDailyGoalMinutes(it) },
                    onQuickLogMinutes = { viewModel.logQuickReadingMinutes(it) }
                )
            }

            // 3. Focus Reading Timer
            item(key = "tools_focus_timer") {
                FocusReadingTimerCard(
                    timerState = timerState,
                    onSelectPreset = { viewModel.selectTimerPreset(it) },
                    onToggleTimer = { viewModel.toggleTimer() },
                    onResetTimer = { viewModel.resetTimer() }
                )
            }

            // 4. Reading Shelf (All in-progress PDFs & books)
            item(key = "tools_reading_shelf_header") {
                ToolsSectionHeader(
                    icon = Icons.Default.MenuBook,
                    title = appString(R.string.tools_reading_shelf),
                    subtitle = if (readingShelf.isNotEmpty()) {
                        "${readingShelf.size} ${if (readingShelf.size == 1) "book" else "books"} in progress"
                    } else {
                        "Your recently opened PDFs appear here"
                    }
                )
            }

            if (readingShelf.isEmpty()) {
                item(key = "tools_reading_shelf_empty") {
                    Surface(
                        onClick = { openPhonePdfLauncher.launch(arrayOf("application/pdf")) },
                        shape = RoundedCornerShape(18.dp),
                        color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.4f),
                        border = BorderStroke(
                            1.dp,
                            MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f)
                        ),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(16.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(12.dp)
                        ) {
                            Surface(
                                shape = CircleShape,
                                color = MaterialTheme.colorScheme.primaryContainer,
                                modifier = Modifier.size(44.dp)
                            ) {
                                Box(contentAlignment = Alignment.Center) {
                                    Icon(
                                        imageVector = Icons.Default.FolderOpen,
                                        contentDescription = null,
                                        tint = MaterialTheme.colorScheme.primary,
                                        modifier = Modifier.size(22.dp)
                                    )
                                }
                            }
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = "Start your Reading Shelf",
                                    style = MaterialTheme.typography.titleSmall,
                                    fontWeight = FontWeight.Bold,
                                    color = MaterialTheme.colorScheme.onSurface
                                )
                                Text(
                                    text = "Open any archive book or local PDF and LibraVault will save your exact page automatically.",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                        }
                    }
                }
            } else {
                items(readingShelf.take(5), key = { "shelf_${it.documentKey}" }) { progress ->
                    ReadingShelfBookCard(
                        progress = progress,
                        onResume = {
                            onOpenPdf(
                                progress.identifier,
                                progress.title.ifBlank { "PDF Document" },
                                progress.fileUrl
                            )
                        },
                        onRemove = { viewModel.removeFromReadingShelf(progress.documentKey) }
                    )
                }
            }

            // 5. Saved Page Bookmarks & Notes (from PDF Reader)
            if (readingNotes.isNotEmpty()) {
                item(key = "tools_notes_header") {
                    ToolsSectionHeader(
                        icon = Icons.Default.Bookmark,
                        title = "Saved Page Notes",
                        subtitle = "${readingNotes.size} ${if (readingNotes.size == 1) "bookmark" else "bookmarks"} across your PDFs"
                    )
                }
                items(
                    items = readingNotes.take(6),
                    key = { "note_${it.bookmark.documentKey}_${it.bookmark.pageIndex}" }
                ) { entry ->
                    SavedPageNoteCard(
                        item = entry,
                        onOpenBook = entry.book?.let { book ->
                            {
                                onOpenPdf(
                                    book.identifier,
                                    book.title.ifBlank { "PDF Document" },
                                    book.fileUrl
                                )
                            }
                        },
                        onDeleteNote = {
                            viewModel.deletePageNote(
                                entry.bookmark.documentKey,
                                entry.bookmark.pageIndex
                            )
                        }
                    )
                }
            }

            // Inline Sponsored Banner placed cleanly in the middle of Tools content
            item(key = "tools_inline_banner_ad") {
                InlineBannerAd()
            }

            // 6. Explore Curated Vault Collections
            item(key = "tools_collections_header") {
                ToolsSectionHeader(
                    icon = Icons.Default.AutoAwesome,
                    title = "Explore Vaults",
                    subtitle = "1-tap access to curated open archives"
                )
            }

            items(
                items = vaultExploreCollections.chunked(2),
                key = { row -> "vault_row_${row.joinToString("_") { it.title }}" }
            ) { rowItems ->
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    rowItems.forEach { collection ->
                        VaultCollectionCard(
                            collection = collection,
                            onClick = { onNavigateToSearch(collection.query, collection.mediaType) },
                            modifier = Modifier.weight(1f)
                        )
                    }
                    if (rowItems.size == 1) {
                        Spacer(modifier = Modifier.weight(1f))
                    }
                }
            }
        }

        StudioCollapsingTopBar(
            isCollapsed = chromeState.isCollapsed,
            navigationIcon = if (onOpenDrawer != null) Icons.Default.Menu else null,
            navigationContentDescription = "Open Navigation Menu",
            onNavigationClick = onOpenDrawer,
            navigationTestTag = "tools_drawer_menu_button",
            transparentBackground = isAtTop,
            title = {
                Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    Text(
                        text = appString(R.string.tools_title),
                        style = MaterialTheme.typography.headlineSmall,
                        fontWeight = FontWeight.Bold,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                    Text(
                        text = appString(R.string.tools_subtitle),
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.primary
                    )
                }
            },
            actions = {
                val themeIcon = when (themeMode) {
                    AppThemeMode.DARK -> Icons.Default.DarkMode
                    AppThemeMode.LIGHT -> Icons.Default.LightMode
                    AppThemeMode.SYSTEM -> Icons.Default.SettingsBrightness
                }
                Surface(
                    onClick = { viewModel.cycleAppThemeMode() },
                    shape = CircleShape,
                    color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.55f),
                    border = BorderStroke(
                        1.dp,
                        MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.45f)
                    ),
                    modifier = Modifier
                        .size(38.dp)
                        .testTag("tools_theme_toggle_button")
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Icon(
                            imageVector = themeIcon,
                            contentDescription = "Switch Theme",
                            tint = MaterialTheme.colorScheme.primary,
                            modifier = Modifier.size(19.dp)
                        )
                    }
                }

                Surface(
                    onClick = onNavigateToSettings,
                    shape = CircleShape,
                    color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.55f),
                    border = BorderStroke(
                        1.dp,
                        MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.45f)
                    ),
                    modifier = Modifier
                        .size(38.dp)
                        .testTag("tools_settings_button")
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Icon(
                            imageVector = Icons.Default.Settings,
                            contentDescription = "Settings",
                            tint = MaterialTheme.colorScheme.onSurface,
                            modifier = Modifier.size(19.dp)
                        )
                    }
                }
            },
            collapsedActions = {
                val themeIcon = when (themeMode) {
                    AppThemeMode.DARK -> Icons.Default.DarkMode
                    AppThemeMode.LIGHT -> Icons.Default.LightMode
                    AppThemeMode.SYSTEM -> Icons.Default.SettingsBrightness
                }
                IconButton(
                    onClick = { viewModel.cycleAppThemeMode() },
                    modifier = Modifier
                        .size(36.dp)
                        .testTag("tools_toolbar_theme_toggle")
                ) {
                    Icon(
                        imageVector = themeIcon,
                        contentDescription = "Switch Theme",
                        tint = MaterialTheme.colorScheme.primary,
                        modifier = Modifier.size(19.dp)
                    )
                }
                IconButton(
                    onClick = onNavigateToSettings,
                    modifier = Modifier
                        .size(36.dp)
                        .testTag("tools_toolbar_settings")
                ) {
                    Icon(
                        imageVector = Icons.Default.Settings,
                        contentDescription = "Settings",
                        tint = MaterialTheme.colorScheme.onSurface,
                        modifier = Modifier.size(19.dp)
                    )
                }
            },
            onScrollToTop = {
                coroutineScope.launch { listState.animateScrollToItem(0) }
            },
            modifier = Modifier.align(Alignment.TopCenter)
        )
    }
}

@Composable
private fun VaultStatTile(
    icon: ImageVector,
    value: String,
    label: String,
    accent: Color,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(18.dp),
        color = MaterialTheme.colorScheme.surface,
        border = BorderStroke(1.dp, accent.copy(alpha = 0.25f)),
        tonalElevation = 1.dp,
        modifier = modifier
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(
                    Brush.verticalGradient(
                        colors = listOf(accent.copy(alpha = 0.10f), Color.Transparent)
                    )
                )
                .padding(horizontal = 12.dp, vertical = 12.dp),
            horizontalAlignment = Alignment.Start,
            verticalArrangement = Arrangement.spacedBy(4.dp)
        ) {
            Box(
                modifier = Modifier
                    .size(30.dp)
                    .clip(RoundedCornerShape(9.dp))
                    .background(accent.copy(alpha = 0.16f)),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = icon,
                    contentDescription = null,
                    tint = accent,
                    modifier = Modifier.size(16.dp)
                )
            }
            Text(
                text = value,
                style = MaterialTheme.typography.titleLarge,
                fontWeight = FontWeight.Bold,
                color = MaterialTheme.colorScheme.onSurface,
                maxLines = 1
            )
            Text(
                text = label,
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
    }
}

@Composable
private fun StudioQuickActionCard(
    icon: ImageVector,
    title: String,
    subtitle: String,
    accent: Color,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(18.dp),
        color = accent.copy(alpha = 0.12f),
        border = BorderStroke(1.dp, accent.copy(alpha = 0.32f)),
        modifier = modifier
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 14.dp, vertical = 14.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Surface(
                shape = RoundedCornerShape(12.dp),
                color = accent,
                modifier = Modifier.size(40.dp)
            ) {
                Box(contentAlignment = Alignment.Center) {
                    Icon(
                        imageVector = icon,
                        contentDescription = title,
                        tint = Color.White,
                        modifier = Modifier.size(20.dp)
                    )
                }
            }
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = title,
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.Bold,
                    color = MaterialTheme.colorScheme.onSurface,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Text(
                    text = subtitle,
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
        }
    }
}

@Composable
private fun ToolsSectionHeader(
    icon: ImageVector,
    title: String,
    subtitle: String
) {
    Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        Icon(
            imageVector = icon,
            contentDescription = null,
            tint = MaterialTheme.colorScheme.primary,
            modifier = Modifier.size(18.dp)
        )
        Column {
            Text(
                text = title,
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.Bold,
                color = MaterialTheme.colorScheme.onSurface
            )
            Text(
                text = subtitle,
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
    }
}

private fun resolveLocalPdfTitle(context: android.content.Context, uri: Uri): String {
    return try {
        context.contentResolver.query(
            uri,
            arrayOf(OpenableColumns.DISPLAY_NAME),
            null,
            null,
            null
        )?.use { cursor ->
            val idx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
            if (cursor.moveToFirst() && idx != -1) {
                cursor.getString(idx)?.substringBeforeLast('.')?.takeIf { it.isNotBlank() }
            } else null
        } ?: uri.lastPathSegment?.substringAfterLast('/')?.substringBeforeLast('.') ?: "Local PDF"
    } catch (_: Exception) {
        "Local PDF"
    }
}
