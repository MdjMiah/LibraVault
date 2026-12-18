package com.example.presentation.search

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.example.ArchiveMelaApplication
import com.example.core.config.InternetArchiveConfig
import com.example.domain.model.ArchiveItem
import com.example.domain.model.MediaTypeFilter
import com.example.domain.model.SearchQuery
import com.example.domain.model.SortOrder
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch

data class SearchUiState(
    val query: SearchQuery = SearchQuery(),
    val searchInput: String = "",
    val results: List<ArchiveItem> = emptyList(),
    val hasSearched: Boolean = false,
    val isLoading: Boolean = false,
    val isRefreshing: Boolean = false,
    val isLoadingMore: Boolean = false,
    val canLoadMore: Boolean = true,
    val errorMessage: String? = null,
    val isFilterSheetOpen: Boolean = false
)

class SearchViewModel(application: Application) : AndroidViewModel(application) {

    private val app = application as ArchiveMelaApplication
    private val searchUseCase = app.searchUseCase
    private val bookmarkUseCases = app.bookmarkUseCases
    private val searchHistoryRepository = app.searchHistoryRepository

    private val _uiState = MutableStateFlow(SearchUiState())
    val uiState: StateFlow<SearchUiState> = _uiState.asStateFlow()

    val recentSearches: StateFlow<List<String>> = searchHistoryRepository.observeRecentQueries()
        .let { flow ->
            val state = MutableStateFlow<List<String>>(emptyList())
            viewModelScope.launch {
                flow.collect { state.value = it }
            }
            state.asStateFlow()
        }

    private var searchJob: Job? = null

    fun initialize(initialQuery: String, initialType: String) {
        val mediaType = try {
            MediaTypeFilter.valueOf(initialType)
        } catch (_: Exception) {
            MediaTypeFilter.ALL
        }

        val query = _uiState.value.query.copy(
            text = initialQuery,
            mediaType = mediaType,
            page = 1
        )
        _uiState.value = _uiState.value.copy(
            query = query,
            searchInput = initialQuery
        )

        if (initialQuery.isNotBlank() || mediaType != MediaTypeFilter.ALL) {
            executeSearch(reset = true)
        }
    }

    fun onSearchInputChanged(newInput: String) {
        _uiState.value = _uiState.value.copy(searchInput = newInput)
        searchJob?.cancel()

        val currentQuery = _uiState.value.query
        val hasAnyFilter = hasActiveConstraints(currentQuery)
        if (newInput.isBlank() && !hasAnyFilter) {
            _uiState.value = _uiState.value.copy(
                query = currentQuery.copy(text = "", page = 1),
                results = emptyList(),
                hasSearched = false,
                isLoading = false,
                errorMessage = null
            )
            return
        }

        searchJob = viewModelScope.launch {
            delay(InternetArchiveConfig.SEARCH_DEBOUNCE_MS)
            _uiState.value = _uiState.value.copy(
                query = _uiState.value.query.copy(text = newInput, page = 1)
            )
            executeSearch(reset = true)
        }
    }

    fun clearSearchInput() {
        searchJob?.cancel()
        val currentQuery = _uiState.value.query
        val updatedQuery = currentQuery.copy(text = "", page = 1)
        if (!hasActiveConstraints(updatedQuery)) {
            _uiState.value = _uiState.value.copy(
                searchInput = "",
                query = updatedQuery,
                results = emptyList(),
                hasSearched = false,
                isLoading = false,
                errorMessage = null
            )
        } else {
            _uiState.value = _uiState.value.copy(
                searchInput = "",
                query = updatedQuery
            )
            executeSearch(reset = true)
        }
    }

    fun submitSearch() {
        searchJob?.cancel()
        val text = _uiState.value.searchInput.trim()
        if (text.isEmpty() && !hasActiveConstraints(_uiState.value.query)) {
            return
        }
        if (text.isNotEmpty()) {
            viewModelScope.launch { searchHistoryRepository.recordQuery(text) }
        }
        _uiState.value = _uiState.value.copy(
            query = _uiState.value.query.copy(text = text, page = 1)
        )
        executeSearch(reset = true)
    }

    fun selectMediaType(mediaType: MediaTypeFilter) {
        val current = _uiState.value
        if (current.query.mediaType == mediaType) return
        val updatedQuery = current.query.copy(mediaType = mediaType, page = 1)
        _uiState.value = current.copy(query = updatedQuery)

        if (current.searchInput.isNotBlank() || hasActiveConstraints(updatedQuery)) {
            executeSearch(reset = true)
        } else {
            // Back to ALL with no text or filters -> show discovery hub cleanly
            searchJob?.cancel()
            _uiState.value = _uiState.value.copy(
                results = emptyList(),
                hasSearched = false,
                isLoading = false,
                errorMessage = null
            )
        }
    }

    fun selectQuickSuggestion(
        displayInput: String = "",
        mediaType: MediaTypeFilter = MediaTypeFilter.ALL,
        collection: String? = null,
        language: String? = null,
        subject: String? = null,
        sortOrder: SortOrder = SortOrder.MOST_DOWNLOADS,
        recordHistoryTerm: String? = null
    ) {
        searchJob?.cancel()
        val newQuery = SearchQuery(
            text = displayInput,
            mediaType = mediaType,
            collection = collection,
            language = language,
            subject = subject,
            sortOrder = sortOrder,
            page = 1
        )
        _uiState.value = _uiState.value.copy(
            searchInput = displayInput,
            query = newQuery
        )
        recordHistoryTerm?.trim()?.takeIf { it.isNotEmpty() }?.let { term ->
            viewModelScope.launch { searchHistoryRepository.recordQuery(term) }
        }
        executeSearch(reset = true)
    }

    fun selectRecentSearch(term: String) {
        searchJob?.cancel()
        _uiState.value = _uiState.value.copy(
            searchInput = term,
            query = _uiState.value.query.copy(text = term, page = 1)
        )
        viewModelScope.launch { searchHistoryRepository.recordQuery(term) }
        executeSearch(reset = true)
    }

    fun fillSearchInput(term: String) {
        _uiState.value = _uiState.value.copy(searchInput = term)
    }

    fun deleteRecentSearch(term: String) {
        viewModelScope.launch { searchHistoryRepository.deleteQuery(term) }
    }

    fun clearRecentSearches() {
        viewModelScope.launch { searchHistoryRepository.clearAll() }
    }

    fun updateFilters(newQuery: SearchQuery) {
        val updated = newQuery.copy(text = _uiState.value.searchInput.trim(), page = 1)
        _uiState.value = _uiState.value.copy(
            query = updated,
            isFilterSheetOpen = false
        )
        if (updated.text.isNotBlank() || hasActiveConstraints(updated)) {
            executeSearch(reset = true)
        } else {
            searchJob?.cancel()
            _uiState.value = _uiState.value.copy(
                results = emptyList(),
                hasSearched = false,
                isLoading = false,
                errorMessage = null
            )
        }
    }

    fun removeFilter(removeAction: (SearchQuery) -> SearchQuery) {
        val updated = removeAction(_uiState.value.query).copy(page = 1)
        _uiState.value = _uiState.value.copy(query = updated)
        if (updated.text.isNotBlank() || hasActiveConstraints(updated)) {
            executeSearch(reset = true)
        } else {
            searchJob?.cancel()
            _uiState.value = _uiState.value.copy(
                results = emptyList(),
                hasSearched = false,
                isLoading = false,
                errorMessage = null
            )
        }
    }

    fun clearAllFilters() {
        val text = _uiState.value.searchInput.trim()
        val resetQuery = SearchQuery(text = text, page = 1)
        _uiState.value = _uiState.value.copy(query = resetQuery)
        if (text.isNotBlank()) {
            executeSearch(reset = true)
        } else {
            searchJob?.cancel()
            _uiState.value = _uiState.value.copy(
                results = emptyList(),
                hasSearched = false,
                isLoading = false,
                errorMessage = null
            )
        }
    }

    fun setFilterSheetOpen(isOpen: Boolean) {
        _uiState.value = _uiState.value.copy(isFilterSheetOpen = isOpen)
    }

    fun loadNextPage() {
        if (_uiState.value.isLoading || _uiState.value.isLoadingMore || !_uiState.value.canLoadMore) return
        val nextPage = _uiState.value.query.page + 1
        _uiState.value = _uiState.value.copy(
            query = _uiState.value.query.copy(page = nextPage)
        )
        executeSearch(reset = false)
    }

    fun refresh() {
        _uiState.value = _uiState.value.copy(
            query = _uiState.value.query.copy(page = 1)
        )
        executeSearch(reset = true, isRefresh = true)
    }

    fun retry() {
        executeSearch(reset = _uiState.value.query.page == 1)
    }

    private fun hasActiveConstraints(query: SearchQuery): Boolean {
        return query.mediaType != MediaTypeFilter.ALL ||
            query.year != null ||
            query.creator != null ||
            query.collection != null ||
            query.language != null ||
            query.subject != null
    }

    private fun executeSearch(reset: Boolean, isRefresh: Boolean = false) {
        searchJob?.cancel()
        searchJob = viewModelScope.launch {
            if (isRefresh) {
                _uiState.value = _uiState.value.copy(isRefreshing = true, errorMessage = null, hasSearched = true)
            } else if (reset) {
                _uiState.value = _uiState.value.copy(isLoading = true, errorMessage = null, hasSearched = true)
            } else {
                _uiState.value = _uiState.value.copy(isLoadingMore = true, errorMessage = null)
            }

            val result = searchUseCase(_uiState.value.query)
            result.fold(
                onSuccess = { rawItems ->
                    val items = if (_uiState.value.query.mediaType == MediaTypeFilter.COLLECTIONS) {
                        rawItems
                    } else {
                        rawItems.filter { it.mediatype?.trim()?.lowercase() != "collection" }
                    }
                    val combined = if (reset) items else (_uiState.value.results + items).distinctBy { it.identifier }
                    _uiState.value = _uiState.value.copy(
                        results = combined,
                        isLoading = false,
                        isRefreshing = false,
                        isLoadingMore = false,
                        canLoadMore = rawItems.size >= _uiState.value.query.rows,
                        errorMessage = null
                    )
                },
                onFailure = { err ->
                    _uiState.value = _uiState.value.copy(
                        isLoading = false,
                        isRefreshing = false,
                        isLoadingMore = false,
                        errorMessage = err.localizedMessage ?: "Failed to load search results"
                    )
                }
            )
        }
    }

    fun toggleBookmark(item: ArchiveItem) {
        viewModelScope.launch {
            if (item.isBookmarked) {
                bookmarkUseCases.removeBookmark(item.identifier)
            } else {
                bookmarkUseCases.addBookmark(item)
            }
            val updated = _uiState.value.results.map {
                if (it.identifier == item.identifier) it.copy(isBookmarked = !item.isBookmarked) else it
            }
            _uiState.value = _uiState.value.copy(results = updated)
        }
    }
}
