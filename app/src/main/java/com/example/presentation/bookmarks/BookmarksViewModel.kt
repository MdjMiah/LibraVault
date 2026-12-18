package com.example.presentation.bookmarks

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.example.ArchiveMelaApplication
import com.example.data.local.entity.BookmarkEntity
import com.example.data.local.entity.CustomShelfEntity
import com.example.domain.model.ArchiveItem
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

enum class BookmarkSort {
    RECENT, TITLE
}

enum class BookmarkCategoryFilter(val label: String) {
    ALL("All"),
    BOOKS("Books"),
    AUDIO("Audio"),
    VIDEO("Video"),
    OTHER("Other")
}

data class SavedLibraryItem(
    val item: ArchiveItem,
    val shelfName: String
)

data class ShelfInfo(
    val name: String,
    val count: Int,
    val isCustom: Boolean
)

class BookmarksViewModel(application: Application) : AndroidViewModel(application) {

    private val app = application as ArchiveMelaApplication
    private val bookmarkUseCases = app.bookmarkUseCases
    private val bookmarkDao = app.database.bookmarkDao()
    private val customShelfDao = app.database.customShelfDao()

    val searchQuery = MutableStateFlow("")
    val sortOrder = MutableStateFlow(BookmarkSort.RECENT)
    val selectedCategory = MutableStateFlow(BookmarkCategoryFilter.ALL)
    val selectedShelf = MutableStateFlow(SHELF_ALL)

    private val allBookmarkEntitiesFlow = bookmarkDao.getAllBookmarks()
    private val customShelvesFlow = customShelfDao.observeShelves()

    val totalCount: StateFlow<Int> = allBookmarkEntitiesFlow
        .map { it.size }
        .stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(5000),
            initialValue = 0
        )

    val shelves: StateFlow<List<ShelfInfo>> = combine(
        allBookmarkEntitiesFlow,
        customShelvesFlow
    ) { entities, customEntities ->
        val counts = entities.groupingBy { it.shelfName.ifBlank { DEFAULT_SHELF } }.eachCount()
        val presetNames = PRESET_SHELVES
        val customNames = customEntities
            .map { it.name.trim() }
            .filter { it.isNotBlank() && it !in presetNames && it != SHELF_ALL && it != DEFAULT_SHELF }
            .distinct()

        buildList {
            add(ShelfInfo(name = SHELF_ALL, count = entities.size, isCustom = false))
            presetNames.forEach { preset ->
                add(ShelfInfo(name = preset, count = counts[preset] ?: 0, isCustom = false))
            }
            customNames.forEach { custom ->
                add(ShelfInfo(name = custom, count = counts[custom] ?: 0, isCustom = true))
            }
        }
    }.stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(5000),
        initialValue = listOf(ShelfInfo(SHELF_ALL, 0, false))
    )

    val assignableShelves: StateFlow<List<String>> = customShelvesFlow
        .map { customEntities ->
            val customNames = customEntities
                .map { it.name.trim() }
                .filter { it.isNotBlank() && it !in PRESET_SHELVES && it != DEFAULT_SHELF && it != SHELF_ALL }
                .distinct()
            listOf(DEFAULT_SHELF) + PRESET_SHELVES + customNames
        }
        .stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(5000),
            initialValue = listOf(DEFAULT_SHELF) + PRESET_SHELVES
        )

    val savedItems: StateFlow<List<SavedLibraryItem>> = combine(
        allBookmarkEntitiesFlow,
        searchQuery,
        selectedCategory,
        selectedShelf,
        sortOrder
    ) { entities, query, category, shelf, sort ->
        val mapped = entities.map { it.toSavedLibraryItem() }

        val byShelf = if (shelf == SHELF_ALL) {
            mapped
        } else {
            mapped.filter { it.shelfName.equals(shelf, ignoreCase = true) }
        }

        val byCategory = when (category) {
            BookmarkCategoryFilter.ALL -> byShelf
            BookmarkCategoryFilter.BOOKS -> byShelf.filter {
                it.item.mediatype?.lowercase() in listOf("texts", "books", "periodicals", "journals")
            }
            BookmarkCategoryFilter.AUDIO -> byShelf.filter {
                it.item.mediatype?.lowercase() in listOf("audio", "etree", "sound", "audio_book", "music")
            }
            BookmarkCategoryFilter.VIDEO -> byShelf.filter {
                it.item.mediatype?.lowercase() in listOf("movies", "video", "film", "animation")
            }
            BookmarkCategoryFilter.OTHER -> byShelf.filter {
                it.item.mediatype?.lowercase() !in listOf(
                    "texts", "books", "periodicals", "journals",
                    "audio", "etree", "sound", "audio_book", "music",
                    "movies", "video", "film", "animation"
                )
            }
        }

        val filtered = if (query.isBlank()) {
            byCategory
        } else {
            byCategory.filter {
                it.item.title.contains(query, ignoreCase = true) ||
                    it.item.creator?.contains(query, ignoreCase = true) == true ||
                    it.shelfName.contains(query, ignoreCase = true)
            }
        }

        when (sort) {
            BookmarkSort.RECENT -> filtered
            BookmarkSort.TITLE -> filtered.sortedBy { it.item.title.lowercase() }
        }
    }.stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(5000),
        initialValue = emptyList()
    )

    fun onSearchQueryChanged(q: String) {
        searchQuery.value = q
    }

    fun setSortOrder(sort: BookmarkSort) {
        sortOrder.value = sort
    }

    fun setCategoryFilter(category: BookmarkCategoryFilter) {
        selectedCategory.value = category
    }

    fun selectShelf(shelfName: String) {
        selectedShelf.value = shelfName
    }

    fun clearFilters() {
        searchQuery.value = ""
        selectedCategory.value = BookmarkCategoryFilter.ALL
        selectedShelf.value = SHELF_ALL
    }

    fun createCustomShelf(rawName: String, assignToIdentifier: String? = null) {
        val clean = rawName.trim().take(28)
        if (clean.isBlank() || clean.equals(SHELF_ALL, ignoreCase = true)) return
        viewModelScope.launch {
            if (clean !in PRESET_SHELVES && clean != DEFAULT_SHELF) {
                customShelfDao.insertShelf(CustomShelfEntity(name = clean))
            }
            if (assignToIdentifier != null) {
                bookmarkDao.updateBookmarkShelf(assignToIdentifier, clean)
            }
        }
    }

    fun deleteCustomShelf(shelfName: String) {
        viewModelScope.launch {
            bookmarkDao.resetShelfToGeneral(shelfName)
            customShelfDao.deleteShelf(shelfName)
            if (selectedShelf.value == shelfName) {
                selectedShelf.value = SHELF_ALL
            }
        }
    }

    fun assignItemToShelf(identifier: String, shelfName: String) {
        viewModelScope.launch {
            bookmarkDao.updateBookmarkShelf(identifier, shelfName)
        }
    }

    fun removeBookmark(identifier: String) {
        viewModelScope.launch {
            bookmarkUseCases.removeBookmark(identifier)
        }
    }

    fun restoreBookmark(item: ArchiveItem, shelfName: String = DEFAULT_SHELF) {
        viewModelScope.launch {
            bookmarkUseCases.addBookmark(item)
            if (shelfName != DEFAULT_SHELF) {
                bookmarkDao.updateBookmarkShelf(item.identifier, shelfName)
            }
        }
    }

    private fun BookmarkEntity.toSavedLibraryItem(): SavedLibraryItem {
        return SavedLibraryItem(
            item = ArchiveItem(
                identifier = identifier,
                title = title,
                creator = creator,
                mediatype = mediatype,
                thumbnailUrl = thumbnailUrl,
                itemUrl = itemUrl,
                isBookmarked = true
            ),
            shelfName = shelfName.ifBlank { DEFAULT_SHELF }
        )
    }

    companion object {
        const val SHELF_ALL = "All"
        const val DEFAULT_SHELF = "General"
        val PRESET_SHELVES = listOf("Reading Now", "Favorites", "Audiobooks", "Research")
    }
}
