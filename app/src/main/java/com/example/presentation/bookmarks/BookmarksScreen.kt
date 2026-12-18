package com.example.presentation.bookmarks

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
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.BookmarkBorder
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Clear
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.CollectionsBookmark
import androidx.compose.material.icons.filled.CreateNewFolder
import androidx.compose.material.icons.filled.Folder
import androidx.compose.material.icons.filled.Menu
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.SearchOff
import androidx.compose.material.icons.filled.SortByAlpha
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.SnackbarDuration
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.SnackbarResult
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.SolidColor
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
import com.example.presentation.components.ArchiveItemCard
import com.example.presentation.components.ArchiveItemGridCard
import com.example.presentation.components.EmptyState
import com.example.presentation.components.LayoutViewToggle
import com.example.presentation.components.StudioAmbientAuroraBackdrop
import com.example.presentation.components.StudioCollapsingTopBar
import com.example.presentation.components.rememberStudioScrollChromeState
import com.example.presentation.components.studioTopBarTotalHeight
import kotlinx.coroutines.launch

@Composable
fun BookmarksScreen(
    onOpenDrawer: (() -> Unit)? = null,
    onNavigateToDetails: (identifier: String) -> Unit,
    onNavigateToHome: () -> Unit,
    viewModel: BookmarksViewModel = viewModel()
) {
    val savedItems by viewModel.savedItems.collectAsStateWithLifecycle()
    val shelves by viewModel.shelves.collectAsStateWithLifecycle()
    val assignableShelves by viewModel.assignableShelves.collectAsStateWithLifecycle()
    val selectedShelf by viewModel.selectedShelf.collectAsStateWithLifecycle()
    val totalCount by viewModel.totalCount.collectAsStateWithLifecycle()
    val query by viewModel.searchQuery.collectAsStateWithLifecycle()
    val sort by viewModel.sortOrder.collectAsStateWithLifecycle()
    val selectedCategory by viewModel.selectedCategory.collectAsStateWithLifecycle()
    var isGridView by rememberSaveable { mutableStateOf(true) }

    var showCreateShelfDialog by remember { mutableStateOf(false) }
    var newShelfName by remember { mutableStateOf("") }
    var shelfPendingDelete by remember { mutableStateOf<String?>(null) }
    var itemToAssignShelf by remember { mutableStateOf<SavedLibraryItem?>(null) }

    val snackbarHostState = remember { SnackbarHostState() }
    val scope = rememberCoroutineScope()
    val listState = rememberLazyListState()
    val isAtTop by remember {
        derivedStateOf { listState.firstVisibleItemIndex == 0 && listState.firstVisibleItemScrollOffset < 20 }
    }
    val chromeState = rememberStudioScrollChromeState(isAtTop = isAtTop)

    val handleRemoveBookmark: (SavedLibraryItem) -> Unit = { saved ->
        viewModel.removeBookmark(saved.item.identifier)
        scope.launch {
            snackbarHostState.currentSnackbarData?.dismiss()
            val result = snackbarHostState.showSnackbar(
                message = "Removed \"${saved.item.title.take(28)}\"",
                actionLabel = "Undo",
                duration = SnackbarDuration.Short
            )
            if (result == SnackbarResult.ActionPerformed) {
                viewModel.restoreBookmark(saved.item, saved.shelfName)
            }
        }
    }

    // Create Custom Shelf Dialog
    if (showCreateShelfDialog) {
        AlertDialog(
            onDismissRequest = {
                showCreateShelfDialog = false
                newShelfName = ""
            },
            title = {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Icon(
                        imageVector = Icons.Default.CreateNewFolder,
                        contentDescription = null,
                        tint = MaterialTheme.colorScheme.primary
                    )
                    Text(appString(R.string.saved_create_shelf), fontWeight = FontWeight.Bold)
                }
            },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text(
                        text = "Organize your saved books, audiobooks, and archives into personal shelves.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    OutlinedTextField(
                        value = newShelfName,
                        onValueChange = { if (it.length <= 28) newShelfName = it },
                        label = { Text("Shelf name") },
                        placeholder = { Text("e.g. Bangla Classics, Exam Notes") },
                        singleLine = true,
                        modifier = Modifier
                            .fillMaxWidth()
                            .testTag("create_shelf_name_input")
                    )
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        val trimmed = newShelfName.trim()
                        if (trimmed.isNotEmpty()) {
                            viewModel.createCustomShelf(trimmed)
                            viewModel.selectShelf(trimmed)
                        }
                        showCreateShelfDialog = false
                        newShelfName = ""
                    },
                    enabled = newShelfName.trim().isNotEmpty(),
                    modifier = Modifier.testTag("confirm_create_shelf_button")
                ) {
                    Text("Create")
                }
            },
            dismissButton = {
                TextButton(onClick = {
                    showCreateShelfDialog = false
                    newShelfName = ""
                }) {
                    Text("Cancel")
                }
            }
        )
    }

    // Delete Custom Shelf Confirmation
    shelfPendingDelete?.let { shelfName ->
        AlertDialog(
            onDismissRequest = { shelfPendingDelete = null },
            title = { Text("Delete \"$shelfName\"?") },
            text = {
                Text("Items inside this shelf will remain in your Saved Library under General.")
            },
            confirmButton = {
                TextButton(
                    onClick = {
                        viewModel.deleteCustomShelf(shelfName)
                        shelfPendingDelete = null
                    },
                    modifier = Modifier.testTag("confirm_delete_shelf_button")
                ) {
                    Text("Delete", color = MaterialTheme.colorScheme.error)
                }
            },
            dismissButton = {
                TextButton(onClick = { shelfPendingDelete = null }) {
                    Text("Cancel")
                }
            }
        )
    }

    // Assign Item to Shelf Dialog
    itemToAssignShelf?.let { savedItem ->
        AlertDialog(
            onDismissRequest = { itemToAssignShelf = null },
            title = {
                Column {
                    Text(appString(R.string.saved_move_to_shelf), fontWeight = FontWeight.Bold)
                    Text(
                        text = savedItem.item.title,
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    assignableShelves.forEach { shelfOption ->
                        val isSelected = savedItem.shelfName.equals(shelfOption, ignoreCase = true)
                        Surface(
                            onClick = {
                                viewModel.assignItemToShelf(savedItem.item.identifier, shelfOption)
                                itemToAssignShelf = null
                                scope.launch {
                                    snackbarHostState.currentSnackbarData?.dismiss()
                                    snackbarHostState.showSnackbar("Moved to \"$shelfOption\"")
                                }
                            },
                            shape = RoundedCornerShape(14.dp),
                            color = if (isSelected) {
                                MaterialTheme.colorScheme.primaryContainer
                            } else {
                                MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.45f)
                            },
                            border = BorderStroke(
                                1.dp,
                                if (isSelected) {
                                    MaterialTheme.colorScheme.primary.copy(alpha = 0.5f)
                                } else {
                                    MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.4f)
                                }
                            ),
                            modifier = Modifier
                                .fillMaxWidth()
                                .testTag("assign_shelf_option_$shelfOption")
                        ) {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(horizontal = 14.dp, vertical = 11.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                                ) {
                                    Icon(
                                        imageVector = Icons.Default.Folder,
                                        contentDescription = null,
                                        tint = if (isSelected) {
                                            MaterialTheme.colorScheme.primary
                                        } else {
                                            MaterialTheme.colorScheme.onSurfaceVariant
                                        },
                                        modifier = Modifier.size(18.dp)
                                    )
                                    Text(
                                        text = shelfOption,
                                        style = MaterialTheme.typography.bodyMedium,
                                        fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                                        color = MaterialTheme.colorScheme.onSurface
                                    )
                                }
                                if (isSelected) {
                                    Icon(
                                        imageVector = Icons.Default.Check,
                                        contentDescription = "Selected",
                                        tint = MaterialTheme.colorScheme.primary,
                                        modifier = Modifier.size(18.dp)
                                    )
                                }
                            }
                        }
                    }

                    Surface(
                        onClick = {
                            itemToAssignShelf = null
                            showCreateShelfDialog = true
                        },
                        shape = RoundedCornerShape(14.dp),
                        color = MaterialTheme.colorScheme.surface,
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.primary.copy(alpha = 0.45f)),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 14.dp, vertical = 11.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Default.Add,
                                contentDescription = null,
                                tint = MaterialTheme.colorScheme.primary,
                                modifier = Modifier.size(18.dp)
                            )
                            Text(
                                text = "Create New Shelf…",
                                style = MaterialTheme.typography.labelLarge,
                                fontWeight = FontWeight.SemiBold,
                                color = MaterialTheme.colorScheme.primary
                            )
                        }
                    }
                }
            },
            confirmButton = {
                TextButton(onClick = { itemToAssignShelf = null }) {
                    Text("Close")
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
        if (totalCount == 0) {
            EmptyState(
                title = appString(R.string.saved_empty_title),
                subtitle = appString(R.string.saved_empty_subtitle),
                icon = Icons.Default.BookmarkBorder,
                actionText = appString(R.string.saved_explore_archive),
                onAction = onNavigateToHome,
                modifier = Modifier.padding(top = topBarTotalHeight)
            )
        } else {
            LazyColumn(
                state = listState,
                contentPadding = PaddingValues(
                    start = 16.dp,
                    end = 16.dp,
                    top = topBarTotalHeight + 6.dp,
                    bottom = 112.dp
                ),
                verticalArrangement = Arrangement.spacedBy(12.dp),
                modifier = Modifier.fillMaxSize()
            ) {
                // Studio Pill Search Bar + Sort Pill + Custom Shelves Strip + Category Chips
                item(key = "bookmarks_controls") {
                    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Surface(
                                shape = RoundedCornerShape(24.dp),
                                color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.55f),
                                border = BorderStroke(
                                    width = 1.dp,
                                    color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f)
                                ),
                                modifier = Modifier
                                    .weight(1f)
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
                                        if (query.isEmpty()) {
                                            Text(
                                                text = appString(R.string.saved_filter_hint),
                                                style = MaterialTheme.typography.bodyMedium,
                                                color = MaterialTheme.colorScheme.onSurfaceVariant
                                            )
                                        }
                                        BasicTextField(
                                            value = query,
                                            onValueChange = { viewModel.onSearchQueryChanged(it) },
                                            singleLine = true,
                                            textStyle = MaterialTheme.typography.bodyMedium.copy(
                                                color = MaterialTheme.colorScheme.onSurface
                                            ),
                                            cursorBrush = SolidColor(MaterialTheme.colorScheme.primary),
                                            modifier = Modifier
                                                .fillMaxWidth()
                                                .testTag("bookmarks_search_input")
                                        )
                                    }
                                    if (query.isNotEmpty()) {
                                        IconButton(
                                            onClick = { viewModel.onSearchQueryChanged("") },
                                            modifier = Modifier
                                                .size(36.dp)
                                                .testTag("bookmarks_clear_search")
                                        ) {
                                            Icon(
                                                imageVector = Icons.Default.Clear,
                                                contentDescription = "Clear",
                                                tint = MaterialTheme.colorScheme.onSurfaceVariant,
                                                modifier = Modifier.size(18.dp)
                                            )
                                        }
                                    }
                                }
                            }

                            val isTitleSort = sort == BookmarkSort.TITLE
                            Surface(
                                onClick = {
                                    viewModel.setSortOrder(
                                        if (isTitleSort) BookmarkSort.RECENT else BookmarkSort.TITLE
                                    )
                                },
                                shape = RoundedCornerShape(24.dp),
                                color = if (isTitleSort) {
                                    MaterialTheme.colorScheme.primaryContainer
                                } else {
                                    MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.55f)
                                },
                                border = BorderStroke(
                                    width = 1.dp,
                                    color = if (isTitleSort) {
                                        MaterialTheme.colorScheme.primary.copy(alpha = 0.5f)
                                    } else {
                                        MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f)
                                    }
                                ),
                                modifier = Modifier
                                    .height(48.dp)
                                    .testTag("bookmarks_sort_chip")
                            ) {
                                Row(
                                    modifier = Modifier.padding(horizontal = 14.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                                ) {
                                    Icon(
                                        imageVector = Icons.Default.SortByAlpha,
                                        contentDescription = "Sort order",
                                        tint = if (isTitleSort) {
                                            MaterialTheme.colorScheme.primary
                                        } else {
                                            MaterialTheme.colorScheme.onSurfaceVariant
                                        },
                                        modifier = Modifier.size(18.dp)
                                    )
                                    Text(
                                        text = if (isTitleSort) appString(R.string.saved_sort_az) else appString(R.string.saved_sort_recent),
                                        style = MaterialTheme.typography.labelMedium,
                                        fontWeight = FontWeight.SemiBold,
                                        color = if (isTitleSort) {
                                            MaterialTheme.colorScheme.primary
                                        } else {
                                            MaterialTheme.colorScheme.onSurface
                                        }
                                    )
                                }
                            }
                        }

                        // Personal Shelves Strip
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .horizontalScroll(rememberScrollState()),
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            shelves.forEach { shelf ->
                                val isSelected = selectedShelf == shelf.name
                                Surface(
                                    onClick = { viewModel.selectShelf(shelf.name) },
                                    shape = RoundedCornerShape(14.dp),
                                    color = if (isSelected) {
                                        MaterialTheme.colorScheme.primary
                                    } else {
                                        MaterialTheme.colorScheme.surfaceContainerHigh
                                    },
                                    border = BorderStroke(
                                        width = 1.dp,
                                        color = if (isSelected) {
                                            MaterialTheme.colorScheme.primary
                                        } else {
                                            MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f)
                                        }
                                    ),
                                    modifier = Modifier.testTag("shelf_chip_${shelf.name}")
                                ) {
                                    Row(
                                        modifier = Modifier.padding(
                                            start = 12.dp,
                                            end = if (shelf.isCustom) 6.dp else 12.dp,
                                            top = 8.dp,
                                            bottom = 8.dp
                                        ),
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                                    ) {
                                        Icon(
                                            imageVector = if (shelf.name == BookmarksViewModel.SHELF_ALL) {
                                                Icons.Default.CollectionsBookmark
                                            } else {
                                                Icons.Default.Folder
                                            },
                                            contentDescription = null,
                                            tint = if (isSelected) {
                                                MaterialTheme.colorScheme.onPrimary
                                            } else {
                                                MaterialTheme.colorScheme.primary
                                            },
                                            modifier = Modifier.size(15.dp)
                                        )
                                        Text(
                                            text = if (shelf.count > 0) "${shelf.name} (${shelf.count})" else shelf.name,
                                            style = MaterialTheme.typography.labelMedium,
                                            fontWeight = if (isSelected) FontWeight.Bold else FontWeight.SemiBold,
                                            color = if (isSelected) {
                                                MaterialTheme.colorScheme.onPrimary
                                            } else {
                                                MaterialTheme.colorScheme.onSurface
                                            }
                                        )
                                        if (shelf.isCustom) {
                                            IconButton(
                                                onClick = { shelfPendingDelete = shelf.name },
                                                modifier = Modifier
                                                    .size(22.dp)
                                                    .testTag("delete_shelf_${shelf.name}")
                                            ) {
                                                Icon(
                                                    imageVector = Icons.Default.Close,
                                                    contentDescription = "Delete shelf ${shelf.name}",
                                                    tint = if (isSelected) {
                                                        MaterialTheme.colorScheme.onPrimary.copy(alpha = 0.85f)
                                                    } else {
                                                        MaterialTheme.colorScheme.onSurfaceVariant
                                                    },
                                                    modifier = Modifier.size(14.dp)
                                                )
                                            }
                                        }
                                    }
                                }
                            }

                            // + New Shelf Pill
                            Surface(
                                onClick = { showCreateShelfDialog = true },
                                shape = RoundedCornerShape(14.dp),
                                color = MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.65f),
                                border = BorderStroke(
                                    1.dp,
                                    MaterialTheme.colorScheme.primary.copy(alpha = 0.45f)
                                ),
                                modifier = Modifier.testTag("add_custom_shelf_button")
                            ) {
                                Row(
                                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(4.dp)
                                ) {
                                    Icon(
                                        imageVector = Icons.Default.Add,
                                        contentDescription = "New Shelf",
                                        tint = MaterialTheme.colorScheme.primary,
                                        modifier = Modifier.size(16.dp)
                                    )
                                    Text(
                                        text = appString(R.string.saved_new_shelf),
                                        style = MaterialTheme.typography.labelMedium,
                                        fontWeight = FontWeight.Bold,
                                        color = MaterialTheme.colorScheme.primary
                                    )
                                }
                            }
                        }

                        // Media Type Filter Row
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .horizontalScroll(rememberScrollState()),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            BookmarkCategoryFilter.entries.forEach { category ->
                                val isSelected = selectedCategory == category
                                Surface(
                                    onClick = { viewModel.setCategoryFilter(category) },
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
                                    modifier = Modifier.testTag("bookmarks_filter_${category.name.lowercase()}")
                                ) {
                                    Text(
                                        text = category.label,
                                        style = MaterialTheme.typography.labelMedium,
                                        fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                                        color = if (isSelected) {
                                            MaterialTheme.colorScheme.primary
                                        } else {
                                            MaterialTheme.colorScheme.onSurfaceVariant
                                        },
                                        modifier = Modifier.padding(horizontal = 14.dp, vertical = 7.dp)
                                    )
                                }
                            }
                        }
                    }
                }

                if (savedItems.isEmpty()) {
                    item(key = "bookmarks_no_match") {
                        EmptyState(
                            title = if (selectedShelf != BookmarksViewModel.SHELF_ALL) {
                                "\"$selectedShelf\" shelf is empty"
                            } else {
                                "No matching saved items"
                            },
                            subtitle = if (selectedShelf != BookmarksViewModel.SHELF_ALL) {
                                "Tap the shelf tag on any saved book or audiobook to move it here."
                            } else {
                                "Try a different keyword or switch back to another category."
                            },
                            icon = Icons.Default.SearchOff,
                            actionText = "Show All Saved",
                            onAction = { viewModel.clearFilters() },
                            modifier = Modifier.padding(vertical = 48.dp)
                        )
                    }
                } else {
                    val showMidAd = savedItems.size >= 3
                    if (isGridView) {
                        val rows = savedItems.chunked(2)
                        val adInsertAfterRow = 1.coerceAtMost(rows.lastIndex)
                        rows.forEachIndexed { rowIndex, rowItems ->
                            item(key = rowItems.joinToString("_") { it.item.identifier }) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                                ) {
                                    rowItems.forEach { saved ->
                                        Column(
                                            modifier = Modifier.weight(1f),
                                            verticalArrangement = Arrangement.spacedBy(6.dp)
                                        ) {
                                            ArchiveItemGridCard(
                                                item = saved.item,
                                                onClick = { onNavigateToDetails(saved.item.identifier) },
                                                onBookmarkToggle = { handleRemoveBookmark(saved) },
                                                modifier = Modifier.fillMaxWidth()
                                            )
                                            ShelfBadgeButton(
                                                shelfName = saved.shelfName,
                                                onClick = { itemToAssignShelf = saved },
                                                modifier = Modifier
                                                    .fillMaxWidth()
                                                    .testTag("move_shelf_${saved.item.identifier}")
                                            )
                                        }
                                    }
                                    if (rowItems.size == 1) {
                                        Spacer(modifier = Modifier.weight(1f))
                                    }
                                }
                            }
                            if (showMidAd && rowIndex == adInsertAfterRow) {
                                item(key = "bookmarks_inline_banner_ad") {
                                    InlineBannerAd()
                                }
                            }
                        }
                    } else {
                        val adInsertAfterIndex = 2.coerceAtMost(savedItems.lastIndex)
                        savedItems.forEachIndexed { index, saved ->
                            item(key = saved.item.identifier) {
                                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                    ArchiveItemCard(
                                        item = saved.item,
                                        onClick = { onNavigateToDetails(saved.item.identifier) },
                                        onBookmarkToggle = { handleRemoveBookmark(saved) }
                                    )
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.End
                                    ) {
                                        ShelfBadgeButton(
                                            shelfName = saved.shelfName,
                                            onClick = { itemToAssignShelf = saved },
                                            modifier = Modifier.testTag("move_shelf_${saved.item.identifier}")
                                        )
                                    }
                                }
                            }
                            if (showMidAd && index == adInsertAfterIndex) {
                                item(key = "bookmarks_inline_banner_ad") {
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
            navigationTestTag = "bookmarks_drawer_menu_button",
            transparentBackground = isAtTop,
            title = {
                Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    Text(
                        text = appString(R.string.saved_title),
                        style = MaterialTheme.typography.headlineSmall,
                        fontWeight = FontWeight.Bold,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                    if (totalCount > 0) {
                        Text(
                            text = appString(R.string.saved_curated_count, totalCount),
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.primary
                        )
                    }
                }
            },
            actions = {
                if (totalCount > 0) {
                    LayoutViewToggle(
                        isGridView = isGridView,
                        onSelectGridView = { isGridView = it },
                        testTagPrefix = "bookmarks_view"
                    )
                }
            },
            collapsedActions = if (totalCount > 0) {
                {
                    LayoutViewToggle(
                        isGridView = isGridView,
                        onSelectGridView = { isGridView = it },
                        testTagPrefix = "bookmarks_toolbar_view"
                    )
                }
            } else null,
            onScrollToTop = {
                scope.launch { listState.animateScrollToItem(0) }
            },
            modifier = Modifier.align(Alignment.TopCenter)
        )

        SnackbarHost(
            hostState = snackbarHostState,
            modifier = Modifier
                .align(Alignment.BottomCenter)
                .padding(bottom = 90.dp)
        )
    }
}

@Composable
private fun ShelfBadgeButton(
    shelfName: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(10.dp),
        color = MaterialTheme.colorScheme.surfaceContainerHigh.copy(alpha = 0.75f),
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.45f)),
        modifier = modifier
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.Center
        ) {
            Icon(
                imageVector = Icons.Default.Folder,
                contentDescription = "Move to shelf",
                tint = MaterialTheme.colorScheme.primary,
                modifier = Modifier.size(14.dp)
            )
            Spacer(modifier = Modifier.width(6.dp))
            Text(
                text = shelfName,
                style = MaterialTheme.typography.labelSmall,
                fontWeight = FontWeight.SemiBold,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
    }
}
