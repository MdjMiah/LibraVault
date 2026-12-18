package com.example.presentation.creator

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.example.ArchiveMelaApplication
import com.example.domain.model.ArchiveItem
import com.example.domain.model.MediaTypeFilter
import com.example.domain.model.SearchQuery
import com.example.domain.model.SortOrder
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch

data class CreatorProfileUiState(
    val creatorName: String = "",
    val selectedFilter: MediaTypeFilter = MediaTypeFilter.ALL,
    val sortOrder: SortOrder = SortOrder.MOST_DOWNLOADS,
    val isGridView: Boolean = false,
    val items: List<ArchiveItem> = emptyList(),
    val page: Int = 1,
    val isLoading: Boolean = true,
    val isRefreshing: Boolean = false,
    val isLoadingMore: Boolean = false,
    val canLoadMore: Boolean = true,
    val errorMessage: String? = null
)

class CreatorProfileViewModel(application: Application) : AndroidViewModel(application) {

    private val app = application as ArchiveMelaApplication
    private val searchUseCase = app.searchUseCase
    private val bookmarkUseCases = app.bookmarkUseCases

    private val _uiState = MutableStateFlow(CreatorProfileUiState())
    val uiState: StateFlow<CreatorProfileUiState> = _uiState.asStateFlow()

    private var fetchJob: Job? = null
    private var loadedCreatorKey: String? = null
    private var useBroadFallbackQuery: Boolean = false

    fun initialize(creatorName: String) {
        val cleaned = creatorName.trim()
        if (cleaned.isEmpty()) return
        if (loadedCreatorKey == cleaned && (_uiState.value.items.isNotEmpty() || _uiState.value.isLoading)) {
            return
        }
        loadedCreatorKey = cleaned
        useBroadFallbackQuery = false
        _uiState.value = CreatorProfileUiState(
            creatorName = cleaned,
            selectedFilter = MediaTypeFilter.ALL,
            sortOrder = SortOrder.MOST_DOWNLOADS,
            isGridView = false,
            isLoading = true
        )
        loadItems(reset = true)
    }

    fun selectMediaFilter(filter: MediaTypeFilter) {
        val current = _uiState.value
        if (current.selectedFilter == filter) return
        _uiState.value = current.copy(selectedFilter = filter, page = 1)
        loadItems(reset = true)
    }

    fun selectSortOrder(sortOrder: SortOrder) {
        val current = _uiState.value
        if (current.sortOrder == sortOrder) return
        _uiState.value = current.copy(sortOrder = sortOrder, page = 1)
        loadItems(reset = true)
    }

    fun setGridView(isGrid: Boolean) {
        _uiState.value = _uiState.value.copy(isGridView = isGrid)
    }

    fun refresh() {
        _uiState.value = _uiState.value.copy(page = 1)
        loadItems(reset = true, isRefresh = true)
    }

    fun retry() {
        loadItems(reset = _uiState.value.page == 1)
    }

    fun loadNextPage() {
        val current = _uiState.value
        if (current.isLoading || current.isLoadingMore || !current.canLoadMore) return
        _uiState.value = current.copy(page = current.page + 1)
        loadItems(reset = false)
    }

    fun toggleBookmark(item: ArchiveItem) {
        viewModelScope.launch {
            if (item.isBookmarked) {
                bookmarkUseCases.removeBookmark(item.identifier)
            } else {
                bookmarkUseCases.addBookmark(item)
            }
            val updated = _uiState.value.items.map { existing ->
                if (existing.identifier == item.identifier) {
                    existing.copy(isBookmarked = !existing.isBookmarked)
                } else {
                    existing
                }
            }
            _uiState.value = _uiState.value.copy(items = updated)
        }
    }

    private fun buildCreatorQuery(state: CreatorProfileUiState, broad: Boolean): SearchQuery {
        val sanitized = state.creatorName.replace("\"", "").trim()
        val creatorClause = if (broad) {
            "(creator:($sanitized) OR \"$sanitized\")"
        } else {
            "creator:(\"$sanitized\")"
        }
        val queryText = "$creatorClause AND -mediatype:(collection) AND -mediatype:(web) AND -mediatype:(data)"
        return SearchQuery(
            text = queryText,
            mediaType = state.selectedFilter,
            sortOrder = state.sortOrder,
            page = state.page,
            rows = 24
        )
    }

    private fun loadItems(reset: Boolean, isRefresh: Boolean = false) {
        fetchJob?.cancel()
        fetchJob = viewModelScope.launch {
            val current = _uiState.value
            _uiState.value = when {
                isRefresh -> current.copy(isRefreshing = true, errorMessage = null)
                reset -> current.copy(isLoading = true, errorMessage = null)
                else -> current.copy(isLoadingMore = true, errorMessage = null)
            }

            val query = buildCreatorQuery(_uiState.value, broad = useBroadFallbackQuery)
            val result = searchUseCase(query)
            result.fold(
                onSuccess = { fetched ->
                    // If strict quoted creator query returns 0 items on page 1, automatically retry once with broader creator match
                    if (reset && fetched.isEmpty() && !useBroadFallbackQuery) {
                        useBroadFallbackQuery = true
                        val broadQuery = buildCreatorQuery(_uiState.value, broad = true)
                        val broadResult = searchUseCase(broadQuery)
                        broadResult.fold(
                            onSuccess = { broadFetched ->
                                _uiState.value = _uiState.value.copy(
                                    items = broadFetched.distinctBy { it.identifier },
                                    isLoading = false,
                                    isRefreshing = false,
                                    isLoadingMore = false,
                                    canLoadMore = broadFetched.size >= broadQuery.rows,
                                    errorMessage = null
                                )
                            },
                            onFailure = { err ->
                                _uiState.value = _uiState.value.copy(
                                    isLoading = false,
                                    isRefreshing = false,
                                    isLoadingMore = false,
                                    errorMessage = err.localizedMessage ?: "Failed to load creator works"
                                )
                            }
                        )
                    } else {
                        val combined = if (reset) {
                            fetched.distinctBy { it.identifier }
                        } else {
                            (_uiState.value.items + fetched).distinctBy { it.identifier }
                        }
                        _uiState.value = _uiState.value.copy(
                            items = combined,
                            isLoading = false,
                            isRefreshing = false,
                            isLoadingMore = false,
                            canLoadMore = fetched.size >= query.rows,
                            errorMessage = null
                        )
                    }
                },
                onFailure = { err ->
                    _uiState.value = _uiState.value.copy(
                        isLoading = false,
                        isRefreshing = false,
                        isLoadingMore = false,
                        errorMessage = err.localizedMessage ?: "Failed to load creator works"
                    )
                }
            )
        }
    }
}
