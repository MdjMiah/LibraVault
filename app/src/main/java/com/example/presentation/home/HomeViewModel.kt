package com.example.presentation.home

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.example.ArchiveMelaApplication
import com.example.data.local.entity.PdfReadingProgressEntity
import com.example.domain.model.ArchiveItem
import com.example.domain.model.MediaTypeFilter
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

data class HomeUiState(
    val selectedMediaType: MediaTypeFilter = MediaTypeFilter.ALL
)

class HomeViewModel(application: Application) : AndroidViewModel(application) {

    private val app = application as ArchiveMelaApplication
    private val bookmarkUseCases = app.bookmarkUseCases
    private val historyUseCases = app.historyUseCases

    private val _uiState = MutableStateFlow(HomeUiState())
    val uiState: StateFlow<HomeUiState> = _uiState.asStateFlow()

    val recentlyViewed: StateFlow<List<ArchiveItem>> = historyUseCases.getRecentlyViewed()
        .stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(5000),
            initialValue = emptyList()
        )

    val latestReadingProgress: StateFlow<PdfReadingProgressEntity?> =
        app.pdfReaderRepository.observeLatestProgress()
            .stateIn(
                scope = viewModelScope,
                started = SharingStarted.WhileSubscribed(5000),
                initialValue = null
            )

    val recentSearches: StateFlow<List<String>> =
        app.searchHistoryRepository.observeRecentQueries(limit = 6)
            .stateIn(
                scope = viewModelScope,
                started = SharingStarted.WhileSubscribed(5000),
                initialValue = emptyList()
            )

    val bookmarksCount: StateFlow<Int> =
        bookmarkUseCases.getBookmarks()
            .map { it.size }
            .stateIn(
                scope = viewModelScope,
                started = SharingStarted.WhileSubscribed(5000),
                initialValue = 0
            )

    private val _downloadsCount = MutableStateFlow(0)
    val downloadsCount: StateFlow<Int> = _downloadsCount.asStateFlow()

    init {
        refreshDownloadsCount()
    }

    fun refreshDownloadsCount() {
        viewModelScope.launch {
            _downloadsCount.value = withContext(Dispatchers.IO) {
                app.downloadHelper.queryDownloads().size
            }
        }
    }

    fun selectMediaTypeFilter(filter: MediaTypeFilter) {
        _uiState.value = _uiState.value.copy(selectedMediaType = filter)
    }

    fun toggleBookmark(item: ArchiveItem) {
        viewModelScope.launch {
            if (item.isBookmarked) {
                bookmarkUseCases.removeBookmark(item.identifier)
            } else {
                bookmarkUseCases.addBookmark(item)
            }
        }
    }
}
