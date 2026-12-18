package com.example.presentation.downloads

import android.app.DownloadManager
import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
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
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Audiotrack
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Clear
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Description
import androidx.compose.material.icons.filled.Download
import androidx.compose.material.icons.filled.Error
import androidx.compose.material.icons.filled.FileOpen
import androidx.compose.material.icons.filled.Image
import androidx.compose.material.icons.filled.Menu
import androidx.compose.material.icons.filled.MenuBook
import androidx.compose.material.icons.filled.Movie
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.SearchOff
import androidx.compose.material.icons.filled.Share
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.material3.pulltorefresh.PullToRefreshDefaults
import androidx.compose.material3.pulltorefresh.rememberPullToRefreshState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.StrokeCap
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
import com.example.core.config.appString
import com.example.core.util.DownloadItem
import com.example.presentation.components.EmptyState
import com.example.presentation.components.StudioAmbientAuroraBackdrop
import com.example.presentation.components.StudioCollapsingTopBar
import com.example.presentation.components.rememberStudioScrollChromeState
import com.example.presentation.components.studioTopBarTotalHeight
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun DownloadsScreen(
    onOpenDrawer: (() -> Unit)? = null,
    onNavigateToHome: () -> Unit,
    onOpenPdf: ((title: String, localUri: String) -> Unit)? = null,
    onOpenMedia: ((title: String, localUri: String, isVideo: Boolean) -> Unit)? = null,
    onOpenImage: ((title: String, localUri: String) -> Unit)? = null,
    viewModel: DownloadsViewModel = viewModel()
) {
    val allDownloads by viewModel.downloads.collectAsStateWithLifecycle()
    val filteredDownloads by viewModel.filteredDownloads.collectAsStateWithLifecycle()
    val searchQuery by viewModel.searchQuery.collectAsStateWithLifecycle()
    val selectedFilter by viewModel.selectedFilter.collectAsStateWithLifecycle()
    val isRefreshing by viewModel.isRefreshing.collectAsStateWithLifecycle()
    val totalBytes by viewModel.totalDownloadedBytes.collectAsStateWithLifecycle()
    val context = LocalContext.current
    val listState = rememberLazyListState()
    val coroutineScope = rememberCoroutineScope()
    val isAtTop by remember {
        derivedStateOf { listState.firstVisibleItemIndex == 0 && listState.firstVisibleItemScrollOffset < 20 }
    }
    val chromeState = rememberStudioScrollChromeState(isAtTop = isAtTop)

    var pendingDeleteItem by remember { mutableStateOf<DownloadItem?>(null) }

    fun openDownloadedItem(item: DownloadItem) {
        val localUri = item.localUri ?: return
        val lowerName = item.fileName.lowercase()
        val lowerMime = item.mimeType?.lowercase().orEmpty()

        when {
            (lowerName.endsWith(".pdf") || lowerMime.contains("pdf")) && onOpenPdf != null -> {
                onOpenPdf(item.title, localUri)
            }
            (lowerMime.startsWith("audio/") ||
                lowerName.endsWith(".mp3") || lowerName.endsWith(".ogg") ||
                lowerName.endsWith(".flac") || lowerName.endsWith(".wav") ||
                lowerName.endsWith(".m4a") || lowerName.endsWith(".m4b")) && onOpenMedia != null -> {
                onOpenMedia(item.title, localUri, false)
            }
            (lowerMime.startsWith("video/") ||
                lowerName.endsWith(".mp4") || lowerName.endsWith(".mkv") ||
                lowerName.endsWith(".webm") || lowerName.endsWith(".ogv")) && onOpenMedia != null -> {
                onOpenMedia(item.title, localUri, true)
            }
            (lowerMime.startsWith("image/") ||
                lowerName.endsWith(".jpg") || lowerName.endsWith(".jpeg") ||
                lowerName.endsWith(".png") || lowerName.endsWith(".webp") ||
                lowerName.endsWith(".gif")) && onOpenImage != null -> {
                onOpenImage(item.title, localUri)
            }
            else -> {
                viewModel.openExternal(localUri)
            }
        }
    }

    pendingDeleteItem?.let { target ->
        val isActive = target.status == DownloadManager.STATUS_RUNNING ||
            target.status == DownloadManager.STATUS_PENDING
        AlertDialog(
            onDismissRequest = { pendingDeleteItem = null },
            shape = RoundedCornerShape(22.dp),
            title = {
                Text(
                    text = if (isActive) "Cancel Download?" else "Delete Downloaded File?",
                    style = MaterialTheme.typography.titleLarge,
                    fontWeight = FontWeight.Bold
                )
            },
            text = {
                Text(
                    text = if (isActive) {
                        "Stop downloading \"${target.fileName}\"?"
                    } else {
                        "Remove \"${target.fileName}\" from your device? You can download it again later."
                    },
                    style = MaterialTheme.typography.bodyMedium
                )
            },
            confirmButton = {
                TextButton(
                    onClick = {
                        viewModel.removeDownload(target.downloadId)
                        pendingDeleteItem = null
                    },
                    colors = ButtonDefaults.textButtonColors(contentColor = MaterialTheme.colorScheme.error),
                    modifier = Modifier.testTag("download_confirm_delete")
                ) {
                    Text(
                        text = if (isActive) "Cancel Download" else "Delete",
                        fontWeight = FontWeight.SemiBold
                    )
                }
            },
            dismissButton = {
                TextButton(onClick = { pendingDeleteItem = null }) {
                    Text("Keep")
                }
            }
        )
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background)
            .nestedScroll(chromeState.nestedScrollConnection)
    ) {
        val topBarTotalHeight = studioTopBarTotalHeight()
        StudioAmbientAuroraBackdrop(
            modifier = Modifier
                .fillMaxWidth()
                .height(topBarTotalHeight + 170.dp)
        )
        val pullToRefreshState = rememberPullToRefreshState()
        PullToRefreshBox(
            isRefreshing = isRefreshing,
            onRefresh = { viewModel.refresh() },
            state = pullToRefreshState,
            indicator = {
                PullToRefreshDefaults.Indicator(
                    state = pullToRefreshState,
                    isRefreshing = isRefreshing,
                    modifier = Modifier
                        .align(Alignment.TopCenter)
                        .padding(top = topBarTotalHeight)
                )
            },
            modifier = Modifier.fillMaxSize()
        ) {
            if (allDownloads.isEmpty()) {
                EmptyState(
                    title = "No offline files yet",
                    subtitle = "Download books, audio, or media from LibraVault to access them anytime offline.",
                    icon = Icons.Default.Download,
                    actionText = "Explore Archive",
                    onAction = onNavigateToHome,
                    modifier = Modifier.padding(top = topBarTotalHeight)
                )
            } else {
                LazyColumn(
                    state = listState,
                    modifier = Modifier.fillMaxSize(),
                    contentPadding = PaddingValues(
                        start = 16.dp,
                        end = 16.dp,
                        top = topBarTotalHeight + 6.dp,
                        bottom = 112.dp
                    ),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    item(key = "downloads_controls") {
                        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                            Surface(
                                shape = RoundedCornerShape(24.dp),
                                color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.55f),
                                border = BorderStroke(
                                    width = 1.dp,
                                    color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f)
                                ),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(48.dp)
                            ) {
                                Row(
                                    modifier = Modifier
                                        .fillMaxSize()
                                        .padding(start = 14.dp, end = 6.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Icon(
                                        imageVector = Icons.Default.Search,
                                        contentDescription = null,
                                        tint = MaterialTheme.colorScheme.primary,
                                        modifier = Modifier.size(20.dp)
                                    )
                                    Spacer(modifier = Modifier.width(10.dp))
                                    Box(
                                        modifier = Modifier.weight(1f),
                                        contentAlignment = Alignment.CenterStart
                                    ) {
                                        if (searchQuery.isEmpty()) {
                                            Text(
                                                text = "Search downloaded files…",
                                                style = MaterialTheme.typography.bodyMedium,
                                                color = MaterialTheme.colorScheme.onSurfaceVariant
                                            )
                                        }
                                        BasicTextField(
                                            value = searchQuery,
                                            onValueChange = { viewModel.onSearchQueryChanged(it) },
                                            singleLine = true,
                                            textStyle = MaterialTheme.typography.bodyMedium.copy(
                                                color = MaterialTheme.colorScheme.onSurface
                                            ),
                                            cursorBrush = SolidColor(MaterialTheme.colorScheme.primary),
                                            modifier = Modifier
                                                .fillMaxWidth()
                                                .testTag("downloads_search_input")
                                        )
                                    }
                                    if (searchQuery.isNotEmpty()) {
                                        IconButton(
                                            onClick = { viewModel.onSearchQueryChanged("") },
                                            modifier = Modifier
                                                .size(36.dp)
                                                .testTag("downloads_clear_search")
                                        ) {
                                            Icon(
                                                imageVector = Icons.Default.Clear,
                                                contentDescription = "Clear search",
                                                tint = MaterialTheme.colorScheme.onSurfaceVariant,
                                                modifier = Modifier.size(18.dp)
                                            )
                                        }
                                    }
                                }
                            }

                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .horizontalScroll(rememberScrollState()),
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                DownloadFilter.entries.forEach { filter ->
                                    val isSelected = selectedFilter == filter
                                    Surface(
                                        onClick = { viewModel.setFilter(filter) },
                                        shape = CircleShape,
                                        color = if (isSelected) {
                                            MaterialTheme.colorScheme.primaryContainer
                                        } else {
                                            MaterialTheme.colorScheme.surface
                                        },
                                        border = BorderStroke(
                                            width = 1.dp,
                                            color = if (isSelected) {
                                                MaterialTheme.colorScheme.primary.copy(alpha = 0.55f)
                                            } else {
                                                MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.55f)
                                            }
                                        ),
                                        modifier = Modifier.testTag("downloads_filter_${filter.name.lowercase()}")
                                    ) {
                                        Text(
                                            text = filter.label,
                                            style = MaterialTheme.typography.labelMedium,
                                            fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                                            color = if (isSelected) {
                                                MaterialTheme.colorScheme.primary
                                            } else {
                                                MaterialTheme.colorScheme.onSurfaceVariant
                                            },
                                            modifier = Modifier.padding(horizontal = 14.dp, vertical = 8.dp)
                                        )
                                    }
                                }
                            }
                        }
                    }

                    if (filteredDownloads.isEmpty()) {
                        item(key = "downloads_no_match") {
                            EmptyState(
                                title = "No matching downloads",
                                subtitle = "Try another filename or clear your active filter.",
                                icon = Icons.Default.SearchOff,
                                actionText = "Reset Filters",
                                onAction = { viewModel.clearFilters() },
                                modifier = Modifier.padding(vertical = 48.dp)
                            )
                        }
                    } else {
                        val showMidAd = filteredDownloads.size >= 3
                        val adInsertAfterIndex = 2.coerceAtMost(filteredDownloads.lastIndex)
                        filteredDownloads.forEachIndexed { index, item ->
                            item(key = item.downloadId) {
                                DownloadItemCard(
                                    item = item,
                                    onOpen = { openDownloadedItem(item) },
                                    onShare = {
                                        item.localUri?.let { uriStr ->
                                            val shareIntent = Intent(Intent.ACTION_SEND).apply {
                                                type = item.mimeType ?: "*/*"
                                                putExtra(Intent.EXTRA_STREAM, Uri.parse(uriStr))
                                                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                                            }
                                            context.startActivity(Intent.createChooser(shareIntent, "Share Downloaded File"))
                                        }
                                    },
                                    onRetry = { viewModel.retryDownload(item) },
                                    onRemove = { pendingDeleteItem = item }
                                )
                            }
                            if (showMidAd && index == adInsertAfterIndex) {
                                item(key = "downloads_inline_banner_ad") {
                                    InlineBannerAd()
                                }
                            }
                        }
                    }
                }
            }
        }

        StudioCollapsingTopBar(
            isCollapsed = chromeState.isCollapsed,
            navigationIcon = if (onOpenDrawer != null) Icons.Default.Menu else null,
            navigationContentDescription = "Open Navigation Menu",
            onNavigationClick = onOpenDrawer,
            navigationTestTag = "downloads_drawer_menu_button",
            transparentBackground = isAtTop,
            title = {
                Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    Text(
                        text = appString(R.string.downloads_title),
                        style = MaterialTheme.typography.headlineSmall,
                        fontWeight = FontWeight.Bold,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                    if (allDownloads.isNotEmpty()) {
                        val sizeLabel = if (totalBytes > 0L) " • ${formatBytes(totalBytes)}" else ""
                        Text(
                            text = "${allDownloads.size} offline ${if (allDownloads.size == 1) "file" else "files"}$sizeLabel",
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.primary
                        )
                    }
                }
            },
            actions = {
                Surface(
                    onClick = { viewModel.refresh() },
                    shape = CircleShape,
                    color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.55f),
                    border = BorderStroke(
                        width = 1.dp,
                        color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.45f)
                    ),
                    modifier = Modifier
                        .size(40.dp)
                        .testTag("downloads_refresh_button")
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Icon(
                            imageVector = Icons.Default.Refresh,
                            contentDescription = "Refresh Downloads",
                            tint = MaterialTheme.colorScheme.onSurface,
                            modifier = Modifier.size(20.dp)
                        )
                    }
                }
            },
            collapsedActions = {
                IconButton(
                    onClick = { viewModel.refresh() },
                    modifier = Modifier
                        .size(36.dp)
                        .testTag("downloads_toolbar_refresh")
                ) {
                    Icon(
                        imageVector = Icons.Default.Refresh,
                        contentDescription = "Refresh Downloads",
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

private data class FileBadgeMeta(
    val icon: ImageVector,
    val label: String,
    val accentColor: Color
)

private fun resolveFileBadgeMeta(fileName: String, mimeType: String?, defaultAccent: Color): FileBadgeMeta {
    val lowerName = fileName.lowercase()
    val lowerMime = mimeType?.lowercase().orEmpty()
    return when {
        lowerName.endsWith(".pdf") || lowerMime.contains("pdf") ->
            FileBadgeMeta(Icons.Default.MenuBook, "PDF", Color(0xFFD97706))
        lowerMime.startsWith("audio/") ||
            lowerName.endsWith(".mp3") || lowerName.endsWith(".ogg") ||
            lowerName.endsWith(".flac") || lowerName.endsWith(".wav") ||
            lowerName.endsWith(".m4a") || lowerName.endsWith(".m4b") ->
            FileBadgeMeta(Icons.Default.Audiotrack, "AUDIO", Color(0xFF0D9488))
        lowerMime.startsWith("video/") ||
            lowerName.endsWith(".mp4") || lowerName.endsWith(".mkv") ||
            lowerName.endsWith(".webm") || lowerName.endsWith(".ogv") ->
            FileBadgeMeta(Icons.Default.Movie, "VIDEO", Color(0xFFE11D48))
        lowerMime.startsWith("image/") ||
            lowerName.endsWith(".jpg") || lowerName.endsWith(".jpeg") ||
            lowerName.endsWith(".png") || lowerName.endsWith(".webp") ||
            lowerName.endsWith(".gif") ->
            FileBadgeMeta(Icons.Default.Image, "IMAGE", Color(0xFF2563EB))
        else ->
            FileBadgeMeta(Icons.Default.Description, "FILE", defaultAccent)
    }
}

@Composable
private fun DownloadItemCard(
    item: DownloadItem,
    onOpen: () -> Unit,
    onShare: () -> Unit,
    onRetry: () -> Unit,
    onRemove: () -> Unit
) {
    val isInProgress = item.status == DownloadManager.STATUS_RUNNING || item.status == DownloadManager.STATUS_PENDING
    val isCompleted = item.status == DownloadManager.STATUS_SUCCESSFUL && item.localUri != null
    val isFailed = item.status == DownloadManager.STATUS_FAILED
    val sizeBytes = if (item.totalBytes > 0L) item.totalBytes else item.downloadedBytes
    val sizeText = if (sizeBytes > 0L) formatBytes(sizeBytes) else null
    val primaryColor = MaterialTheme.colorScheme.primary
    val errorColor = MaterialTheme.colorScheme.error
    val badgeMeta = remember(item.fileName, item.mimeType, primaryColor) {
        resolveFileBadgeMeta(item.fileName, item.mimeType, primaryColor)
    }

    Card(
        modifier = Modifier
            .fillMaxWidth()
            .testTag("download_card_${item.downloadId}")
            .clickable(enabled = isCompleted, onClick = onOpen),
        shape = RoundedCornerShape(18.dp),
        colors = CardDefaults.cardColors(
            containerColor = MaterialTheme.colorScheme.surface
        ),
        border = BorderStroke(
            width = 1.dp,
            color = if (isFailed) {
                errorColor.copy(alpha = 0.35f)
            } else {
                MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f)
            }
        ),
        elevation = CardDefaults.cardElevation(defaultElevation = 2.dp)
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically
            ) {
                // File-Type / Status Studio Icon Badge
                val badgeTint = if (isFailed) errorColor else badgeMeta.accentColor
                Surface(
                    shape = RoundedCornerShape(14.dp),
                    color = badgeTint.copy(alpha = 0.14f),
                    border = BorderStroke(1.dp, badgeTint.copy(alpha = 0.28f)),
                    modifier = Modifier.size(48.dp)
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        when {
                            isInProgress -> {
                                CircularProgressIndicator(
                                    color = primaryColor,
                                    modifier = Modifier.size(22.dp),
                                    strokeWidth = 2.5.dp
                                )
                            }
                            isFailed -> {
                                Icon(
                                    imageVector = Icons.Default.Error,
                                    contentDescription = "Failed",
                                    tint = errorColor,
                                    modifier = Modifier.size(24.dp)
                                )
                            }
                            else -> {
                                Icon(
                                    imageVector = badgeMeta.icon,
                                    contentDescription = badgeMeta.label,
                                    tint = badgeTint,
                                    modifier = Modifier.size(24.dp)
                                )
                            }
                        }
                    }
                }

                Spacer(modifier = Modifier.width(12.dp))

                Column(
                    modifier = Modifier.weight(1f),
                    verticalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    Text(
                        text = item.fileName,
                        style = MaterialTheme.typography.titleSmall,
                        fontWeight = FontWeight.Bold,
                        color = MaterialTheme.colorScheme.onSurface,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )

                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        // Format Pill
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(6.dp))
                                .background(badgeMeta.accentColor.copy(alpha = 0.14f))
                                .padding(horizontal = 6.dp, vertical = 2.dp)
                        ) {
                            Text(
                                text = badgeMeta.label,
                                style = MaterialTheme.typography.labelSmall,
                                fontWeight = FontWeight.Bold,
                                color = badgeMeta.accentColor
                            )
                        }

                        if (isCompleted) {
                            Icon(
                                imageVector = Icons.Default.CheckCircle,
                                contentDescription = null,
                                tint = primaryColor,
                                modifier = Modifier.size(13.dp)
                            )
                        }

                        Text(
                            text = when {
                                isFailed -> "Failed • Tap retry"
                                isCompleted -> buildString {
                                    if (sizeText != null) append("$sizeText • ")
                                    append("Ready offline")
                                }
                                else -> item.title
                            },
                            style = MaterialTheme.typography.bodySmall,
                            color = if (isFailed) errorColor else MaterialTheme.colorScheme.onSurfaceVariant,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                }

                // Action buttons cluster
                Row(
                    horizontalArrangement = Arrangement.spacedBy(2.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    if (isCompleted) {
                        IconButton(
                            onClick = onOpen,
                            modifier = Modifier
                                .size(38.dp)
                                .testTag("download_open_${item.downloadId}")
                        ) {
                            Icon(
                                imageVector = Icons.Default.FileOpen,
                                contentDescription = "Open Offline",
                                tint = primaryColor,
                                modifier = Modifier.size(20.dp)
                            )
                        }
                        IconButton(
                            onClick = onShare,
                            modifier = Modifier
                                .size(38.dp)
                                .testTag("download_share_${item.downloadId}")
                        ) {
                            Icon(
                                imageVector = Icons.Default.Share,
                                contentDescription = "Share",
                                tint = MaterialTheme.colorScheme.onSurfaceVariant,
                                modifier = Modifier.size(19.dp)
                            )
                        }
                    }

                    if (isFailed && item.remoteUrl != null) {
                        IconButton(
                            onClick = onRetry,
                            modifier = Modifier
                                .size(38.dp)
                                .testTag("download_retry_${item.downloadId}")
                        ) {
                            Icon(
                                imageVector = Icons.Default.Refresh,
                                contentDescription = "Retry Download",
                                tint = primaryColor,
                                modifier = Modifier.size(20.dp)
                            )
                        }
                    }

                    IconButton(
                        onClick = onRemove,
                        modifier = Modifier
                            .size(38.dp)
                            .testTag("download_remove_${item.downloadId}")
                    ) {
                        Icon(
                            imageVector = if (isInProgress) Icons.Default.Close else Icons.Default.Delete,
                            contentDescription = if (isInProgress) "Cancel Download" else "Delete Download",
                            tint = errorColor.copy(alpha = 0.85f),
                            modifier = Modifier.size(19.dp)
                        )
                    }
                }
            }

            if (isInProgress) {
                Column(verticalArrangement = Arrangement.spacedBy(5.dp)) {
                    LinearProgressIndicator(
                        progress = { (item.progress / 100f).coerceIn(0f, 1f) },
                        color = primaryColor,
                        trackColor = MaterialTheme.colorScheme.surfaceVariant,
                        strokeCap = StrokeCap.Round,
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(5.dp)
                            .clip(CircleShape)
                    )
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        val progressDetail = if (item.status == DownloadManager.STATUS_PENDING) {
                            "Waiting for network…"
                        } else if (item.totalBytes > 0L) {
                            "${formatBytes(item.downloadedBytes)} / ${formatBytes(item.totalBytes)}"
                        } else {
                            "Downloading…"
                        }
                        Text(
                            text = progressDetail,
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                        Text(
                            text = "${item.progress}%",
                            style = MaterialTheme.typography.labelSmall,
                            fontWeight = FontWeight.Bold,
                            color = primaryColor
                        )
                    }
                }
            }
        }
    }
}

private fun formatBytes(bytes: Long): String {
    if (bytes <= 0L) return "0 B"
    val kb = bytes / 1024.0
    val mb = kb / 1024.0
    val gb = mb / 1024.0
    return when {
        gb >= 1.0 -> String.format("%.2f GB", gb)
        mb >= 1.0 -> String.format("%.1f MB", mb)
        kb >= 1.0 -> String.format("%.0f KB", kb)
        else -> "$bytes B"
    }
}
