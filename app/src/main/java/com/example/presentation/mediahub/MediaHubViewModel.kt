package com.example.presentation.mediahub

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

data class MediaHubUiState(
    val mediaType: MediaTypeFilter = MediaTypeFilter.BOOKS,
    val config: MediaHubConfig = getMediaHubConfig(MediaTypeFilter.BOOKS),
    val selectedTopicId: String = "all",
    val customTopicClause: String = "",
    val searchInput: String = "",
    val activeSearchText: String = "",
    val sortOrder: SortOrder = SortOrder.MOST_DOWNLOADS,
    val isGridView: Boolean = true,
    val items: List<ArchiveItem> = emptyList(),
    val page: Int = 1,
    val isLoading: Boolean = true,
    val isRefreshing: Boolean = false,
    val isLoadingMore: Boolean = false,
    val canLoadMore: Boolean = true,
    val errorMessage: String? = null
)

class MediaHubViewModel(application: Application) : AndroidViewModel(application) {

    private val app = application as ArchiveMelaApplication
    private val searchUseCase = app.searchUseCase
    private val bookmarkUseCases = app.bookmarkUseCases
    private val searchHistoryRepository = app.searchHistoryRepository

    private val _uiState = MutableStateFlow(MediaHubUiState())
    val uiState: StateFlow<MediaHubUiState> = _uiState.asStateFlow()

    private var fetchJob: Job? = null
    private var initializedKey: String? = null

    fun initialize(mediaType: MediaTypeFilter, initialTopicQuery: String = "") {
        val trimmedTopic = initialTopicQuery.trim()
        val key = "${mediaType.name}|$trimmedTopic"
        if (initializedKey == key && (_uiState.value.items.isNotEmpty() || _uiState.value.isLoading)) {
            return
        }
        initializedKey = key

        val config = getMediaHubConfig(mediaType)
        val matchedTopic = if (trimmedTopic.isNotEmpty()) {
            config.topics.firstOrNull { topic ->
                topic.solrClause.equals(trimmedTopic, ignoreCase = true) ||
                    topic.id.equals(trimmedTopic, ignoreCase = true)
            }
        } else {
            null
        }

        val resolvedTopicId = matchedTopic?.id ?: config.defaultTopicId
        val resolvedCustomClause = if (matchedTopic == null && trimmedTopic.isNotEmpty()) trimmedTopic else ""

        _uiState.value = MediaHubUiState(
            mediaType = config.mediaType,
            config = config,
            selectedTopicId = resolvedTopicId,
            customTopicClause = resolvedCustomClause,
            isGridView = config.defaultGridView,
            sortOrder = SortOrder.MOST_DOWNLOADS,
            isLoading = true
        )

        loadItems(reset = true)
    }

    fun selectTopic(topicId: String) {
        val current = _uiState.value
        if (current.selectedTopicId == topicId && current.customTopicClause.isEmpty()) return
        _uiState.value = current.copy(
            selectedTopicId = topicId,
            customTopicClause = "",
            page = 1
        )
        loadItems(reset = true)
    }

    fun selectSortOrder(sortOrder: SortOrder) {
        val current = _uiState.value
        if (current.sortOrder == sortOrder) return
        _uiState.value = current.copy(
            sortOrder = sortOrder,
            page = 1
        )
        loadItems(reset = true)
    }

    fun setGridView(isGrid: Boolean) {
        _uiState.value = _uiState.value.copy(isGridView = isGrid)
    }

    fun onSearchInputChanged(input: String) {
        _uiState.value = _uiState.value.copy(searchInput = input)
        fetchJob?.cancel()
        fetchJob = viewModelScope.launch {
            delay(InternetArchiveConfig.SEARCH_DEBOUNCE_MS)
            _uiState.value = _uiState.value.copy(
                activeSearchText = input.trim(),
                page = 1
            )
            loadItems(reset = true)
        }
    }

    fun submitSearch() {
        fetchJob?.cancel()
        val trimmed = _uiState.value.searchInput.trim()
        if (trimmed.isNotEmpty()) {
            viewModelScope.launch { searchHistoryRepository.recordQuery(trimmed) }
        }
        _uiState.value = _uiState.value.copy(
            activeSearchText = trimmed,
            page = 1
        )
        loadItems(reset = true)
    }

    fun clearSearch() {
        fetchJob?.cancel()
        if (_uiState.value.searchInput.isEmpty() && _uiState.value.activeSearchText.isEmpty()) return
        _uiState.value = _uiState.value.copy(
            searchInput = "",
            activeSearchText = "",
            page = 1
        )
        loadItems(reset = true)
    }

    fun resetFilters() {
        fetchJob?.cancel()
        val defaultTopic = _uiState.value.config.defaultTopicId
        _uiState.value = _uiState.value.copy(
            selectedTopicId = defaultTopic,
            customTopicClause = "",
            searchInput = "",
            activeSearchText = "",
            sortOrder = SortOrder.MOST_DOWNLOADS,
            page = 1
        )
        loadItems(reset = true)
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

    private fun buildLockedQuery(state: MediaHubUiState): SearchQuery {
        val clauses = mutableListOf<String>()

        // Exclude non-media container types so only real playable/readable records appear
        clauses.add("-mediatype:(collection)")
        clauses.add("-mediatype:(web)")
        clauses.add("-mediatype:(data)")

        val activeTopicClause = state.config.topics
            .firstOrNull { it.id == state.selectedTopicId }
            ?.solrClause
            .orEmpty()
            .ifBlank { state.customTopicClause }

        if (activeTopicClause.isNotBlank()) {
            clauses.add("($activeTopicClause)")
        }

        val userText = state.activeSearchText.trim()
        if (userText.isNotEmpty()) {
            val isExplicitSolr = userText.contains(":") ||
                userText.contains(" AND ") ||
                userText.contains(" OR ")
            if (isExplicitSolr) {
                clauses.add("($userText)")
            } else {
                val sanitized = userText.replace("\"", "\\\"")
                clauses.add("($sanitized OR title:($sanitized) OR creator:($sanitized) OR description:($sanitized))")
            }
        }

        // MediaTypeFilter is ALWAYS locked to state.config.mediaType
        return SearchQuery(
            text = clauses.joinToString(" AND "),
            mediaType = state.config.mediaType,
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

            val query = buildLockedQuery(_uiState.value)
            val result = searchUseCase(query)
            result.fold(
                onSuccess = { fetched ->
                    val config = _uiState.value.config
                    // Strict format isolation: keep ONLY items matching this hub's media format
                    val strictItems = fetched.filter { config.matchesMediaType(it.mediatype) }
                    val combined = if (reset) {
                        strictItems.distinctBy { it.identifier }
                    } else {
                        (_uiState.value.items + strictItems).distinctBy { it.identifier }
                    }
                    _uiState.value = _uiState.value.copy(
                        items = combined,
                        isLoading = false,
                        isRefreshing = false,
                        isLoadingMore = false,
                        canLoadMore = fetched.size >= query.rows,
                        errorMessage = null
                    )
                },
                onFailure = { err ->
                    _uiState.value = _uiState.value.copy(
                        isLoading = false,
                        isRefreshing = false,
                        isLoadingMore = false,
                        errorMessage = err.localizedMessage ?: "Failed to load items"
                    )
                }
            )
        }
    }
}
