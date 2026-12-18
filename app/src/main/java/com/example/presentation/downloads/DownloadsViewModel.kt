package com.example.presentation.downloads

import android.app.Application
import android.app.DownloadManager
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.example.ArchiveMelaApplication
import com.example.core.util.DownloadItem
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

enum class DownloadFilter(val label: String) {
    ALL("All"),
    PDF("PDF"),
    AUDIO("Audio"),
    VIDEO("Video"),
    ACTIVE("Active")
}

class DownloadsViewModel(application: Application) : AndroidViewModel(application) {

    private val app = application as ArchiveMelaApplication
    private val downloadHelper = app.downloadHelper

    private val _downloads = MutableStateFlow<List<DownloadItem>>(emptyList())
    val downloads: StateFlow<List<DownloadItem>> = _downloads.asStateFlow()

    val searchQuery = MutableStateFlow("")
    val selectedFilter = MutableStateFlow(DownloadFilter.ALL)

    private val _isRefreshing = MutableStateFlow(false)
    val isRefreshing: StateFlow<Boolean> = _isRefreshing.asStateFlow()

    val totalDownloadedBytes: StateFlow<Long> = _downloads
        .map { list ->
            list.filter { it.status == DownloadManager.STATUS_SUCCESSFUL }
                .sumOf { if (it.totalBytes > 0L) it.totalBytes else it.downloadedBytes }
        }
        .stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(5000),
            initialValue = 0L
        )

    val filteredDownloads: StateFlow<List<DownloadItem>> = combine(
        _downloads,
        searchQuery,
        selectedFilter
    ) { list, query, filter ->
        val byType = when (filter) {
            DownloadFilter.ALL -> list
            DownloadFilter.PDF -> list.filter { item ->
                item.fileName.lowercase().endsWith(".pdf") ||
                        item.mimeType?.lowercase()?.contains("pdf") == true
            }
            DownloadFilter.AUDIO -> list.filter { item ->
                val lower = item.fileName.lowercase()
                item.mimeType?.lowercase()?.startsWith("audio/") == true ||
                        lower.endsWith(".mp3") || lower.endsWith(".ogg") ||
                        lower.endsWith(".flac") || lower.endsWith(".wav") || lower.endsWith(".m4a")
            }
            DownloadFilter.VIDEO -> list.filter { item ->
                val lower = item.fileName.lowercase()
                item.mimeType?.lowercase()?.startsWith("video/") == true ||
                        lower.endsWith(".mp4") || lower.endsWith(".mkv") ||
                        lower.endsWith(".webm") || lower.endsWith(".ogv")
            }
            DownloadFilter.ACTIVE -> list.filter { item ->
                item.status == DownloadManager.STATUS_RUNNING ||
                        item.status == DownloadManager.STATUS_PENDING
            }
        }

        if (query.isBlank()) {
            byType
        } else {
            byType.filter { item ->
                item.fileName.contains(query, ignoreCase = true) ||
                        item.title.contains(query, ignoreCase = true)
            }
        }
    }.stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(5000),
        initialValue = emptyList()
    )

    init {
        pollDownloads()
    }

    private fun pollDownloads() {
        viewModelScope.launch {
            while (isActive) {
                val items = withContext(Dispatchers.IO) { downloadHelper.queryDownloads() }
                _downloads.value = items
                val hasActive = items.any {
                    it.status == DownloadManager.STATUS_RUNNING || it.status == DownloadManager.STATUS_PENDING
                }
                delay(if (hasActive) 1500L else 5000L)
            }
        }
    }

    fun onSearchQueryChanged(query: String) {
        searchQuery.value = query
    }

    fun setFilter(filter: DownloadFilter) {
        selectedFilter.value = filter
    }

    fun clearFilters() {
        searchQuery.value = ""
        selectedFilter.value = DownloadFilter.ALL
    }

    fun refresh() {
        viewModelScope.launch {
            _isRefreshing.value = true
            _downloads.value = withContext(Dispatchers.IO) { downloadHelper.queryDownloads() }
            _isRefreshing.value = false
        }
    }

    fun removeDownload(downloadId: Long) {
        viewModelScope.launch {
            withContext(Dispatchers.IO) { downloadHelper.removeDownload(downloadId) }
            _downloads.value = withContext(Dispatchers.IO) { downloadHelper.queryDownloads() }
        }
    }

    fun retryDownload(item: DownloadItem) {
        viewModelScope.launch {
            withContext(Dispatchers.IO) { downloadHelper.retryDownload(item) }
            _downloads.value = withContext(Dispatchers.IO) { downloadHelper.queryDownloads() }
        }
    }

    fun openExternal(localUri: String) {
        downloadHelper.openDownloadedFile(localUri)
    }
}
