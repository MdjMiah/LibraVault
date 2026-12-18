package com.example.presentation.details

import android.app.Application
import android.net.Uri
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.example.ArchiveMelaApplication
import com.example.domain.model.ArchiveFile
import com.example.domain.model.ArchiveItem
import com.example.domain.model.FileCategory
import com.example.domain.model.SearchQuery
import com.example.domain.model.SortOrder
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch

data class ItemDetailsUiState(
    val isLoading: Boolean = true,
    val item: ArchiveItem? = null,
    val files: List<ArchiveFile> = emptyList(),
    val relatedItems: List<ArchiveItem> = emptyList(),
    val selectedFileCategory: FileCategory = FileCategory.ALL,
    val fileSearchQuery: String = "",
    val isBookmarked: Boolean = false,
    val isImageZoomDialogVisible: Boolean = false,
    val isCitationDialogVisible: Boolean = false,
    val savedPdfPageIndex: Int? = null,
    val readPdfDocumentKeys: Set<String> = emptySet(),
    val readPdfUrls: Set<String> = emptySet(),
    val downloadedLocalUris: Map<String, String> = emptyMap(),
    val downloadingUrls: Set<String> = emptySet(),
    val errorMessage: String? = null,
    val downloadSuccessMessage: String? = null
) {
    fun resolveLocalUri(remoteUrl: String): String? {
        if (remoteUrl.isBlank()) return null
        downloadedLocalUris[remoteUrl]?.let { return it }
        val normalized = try {
            Uri.decode(remoteUrl.trim()).lowercase()
        } catch (_: Exception) {
            remoteUrl.trim().lowercase()
        }
        return downloadedLocalUris[normalized]
    }

    fun isUrlDownloaded(remoteUrl: String): Boolean = resolveLocalUri(remoteUrl) != null

    fun isUrlDownloading(remoteUrl: String): Boolean {
        if (remoteUrl.isBlank()) return false
        if (remoteUrl in downloadingUrls) return true
        val normalized = try {
            Uri.decode(remoteUrl.trim()).lowercase()
        } catch (_: Exception) {
            remoteUrl.trim().lowercase()
        }
        return normalized in downloadingUrls
    }
}

class ItemDetailsViewModel(application: Application) : AndroidViewModel(application) {

    private val app = application as ArchiveMelaApplication
    private val detailsUseCase = app.detailsUseCase
    private val searchUseCase = app.searchUseCase
    private val bookmarkUseCases = app.bookmarkUseCases
    private val historyUseCases = app.historyUseCases
    private val downloadHelper = app.downloadHelper
    private val pdfReaderRepository = app.pdfReaderRepository

    private val _uiState = MutableStateFlow(
        ItemDetailsUiState(
            downloadedLocalUris = downloadHelper.downloadedLocalUris.value,
            downloadingUrls = downloadHelper.inProgressUrls.value
        )
    )
    val uiState: StateFlow<ItemDetailsUiState> = _uiState.asStateFlow()

    init {
        viewModelScope.launch {
            pdfReaderRepository.observeAllProgress().collect { allProgress ->
                val keys = allProgress.map { it.documentKey }.toSet()
                val urls = allProgress.map { it.fileUrl }.toSet()
                val current = _uiState.value
                val currentItem = current.item
                val primaryPdf = current.files.firstOrNull { it.isPreviewablePdf }
                val updatedSavedPage = if (currentItem != null && primaryPdf != null) {
                    val docKey = pdfReaderRepository.buildDocumentKey(currentItem.identifier, primaryPdf.url)
                    allProgress.firstOrNull { it.documentKey == docKey || it.fileUrl == primaryPdf.url }
                        ?.lastPageIndex
                        ?.takeIf { it > 0 }
                } else {
                    current.savedPdfPageIndex
                }
                _uiState.value = current.copy(
                    readPdfDocumentKeys = keys,
                    readPdfUrls = urls,
                    savedPdfPageIndex = updatedSavedPage
                )
            }
        }

        viewModelScope.launch {
            downloadHelper.downloadedLocalUris.collect { map ->
                _uiState.value = _uiState.value.copy(downloadedLocalUris = map)
            }
        }

        viewModelScope.launch {
            downloadHelper.inProgressUrls.collect { active ->
                _uiState.value = _uiState.value.copy(downloadingUrls = active)
            }
        }
    }

    fun loadItem(identifier: String) {
        downloadHelper.refreshDownloadIndexAsync()

        // Skip redundant work if the exact item is already displayed
        val existing = _uiState.value
        if (existing.item?.identifier == identifier && !existing.isLoading && existing.errorMessage == null) {
            return
        }

        // L1 In-Memory Instant Path (0ms — zero loading spinner flash!)
        val memHit = detailsUseCase.peekMemoryCache(identifier)
        if (memHit != null) {
            val (item, files) = memHit
            val cachedRelated = detailsUseCase.getCachedRelated(identifier).orEmpty()
            _uiState.value = _uiState.value.copy(
                isLoading = false,
                item = item,
                files = files,
                relatedItems = cachedRelated,
                selectedFileCategory = resolveDefaultCategory(item, files),
                isBookmarked = item.isBookmarked,
                errorMessage = null
            )
            viewModelScope.launch {
                hydrateProgressAndHistory(item, files)
                if (cachedRelated.isEmpty()) {
                    loadRelatedItems(item)
                }
            }
            return
        }

        viewModelScope.launch {
            // L2 Persistent Room Cache Path (~5-15ms — opens immediately without waiting on internet!)
            val roomHit = detailsUseCase.getCached(identifier)
            if (roomHit != null) {
                val (item, files) = roomHit
                val cachedRelated = detailsUseCase.getCachedRelated(identifier).orEmpty()
                _uiState.value = _uiState.value.copy(
                    isLoading = false,
                    item = item,
                    files = files,
                    relatedItems = cachedRelated,
                    selectedFileCategory = resolveDefaultCategory(item, files),
                    isBookmarked = item.isBookmarked,
                    errorMessage = null
                )
                hydrateProgressAndHistory(item, files)
                if (cachedRelated.isEmpty()) {
                    loadRelatedItems(item)
                }
                return@launch
            }

            // Cold Miss (never visited before): show loading state and fetch from Internet Archive
            _uiState.value = _uiState.value.copy(
                isLoading = true,
                errorMessage = null,
                savedPdfPageIndex = null
            )

            val result = detailsUseCase(identifier)
            result.fold(
                onSuccess = { (item, files) ->
                    _uiState.value = _uiState.value.copy(
                        isLoading = false,
                        item = item,
                        files = files,
                        selectedFileCategory = resolveDefaultCategory(item, files),
                        isBookmarked = item.isBookmarked,
                        errorMessage = null
                    )
                    hydrateProgressAndHistory(item, files)
                    loadRelatedItems(item)
                },
                onFailure = { err ->
                    _uiState.value = _uiState.value.copy(
                        isLoading = false,
                        errorMessage = err.localizedMessage ?: "Failed to load item details"
                    )
                }
            )
        }
    }

    private fun resolveDefaultCategory(item: ArchiveItem, files: List<ArchiveFile>): FileCategory {
        return when (item.mediatype?.lowercase()) {
            "audio", "sound", "etree", "audio_book", "podcasts", "music" ->
                if (files.any { it.category == FileCategory.AUDIO }) FileCategory.AUDIO else FileCategory.ALL
            "texts", "books", "texts_collection", "periodicals", "journals", "magazine" ->
                if (files.any { it.category == FileCategory.DOCUMENTS }) FileCategory.DOCUMENTS else FileCategory.ALL
            "movies", "video", "film", "animation", "television", "movies_and_films" ->
                if (files.any { it.category == FileCategory.VIDEO }) FileCategory.VIDEO else FileCategory.ALL
            "image", "photographs", "graphics", "art", "images" ->
                if (files.any { it.category == FileCategory.IMAGES }) FileCategory.IMAGES else FileCategory.ALL
            else -> FileCategory.ALL
        }
    }

    private suspend fun hydrateProgressAndHistory(item: ArchiveItem, files: List<ArchiveFile>) {
        val primaryPdf = files.firstOrNull { it.isPreviewablePdf }
        val savedPage = primaryPdf?.let { pdf ->
            val docKey = pdfReaderRepository.buildDocumentKey(item.identifier, pdf.url)
            pdfReaderRepository.getReadingProgress(docKey)?.lastPageIndex?.takeIf { it > 0 }
        }
        if (savedPage != null) {
            _uiState.value = _uiState.value.copy(savedPdfPageIndex = savedPage)
        }
        historyUseCases.recordRecentlyViewed(item)
    }

    private fun loadRelatedItems(item: ArchiveItem) {
        val cached = detailsUseCase.getCachedRelated(item.identifier)
        if (!cached.isNullOrEmpty()) {
            _uiState.value = _uiState.value.copy(relatedItems = cached)
            return
        }

        viewModelScope.launch {
            val mediaLower = item.mediatype?.lowercase().orEmpty()
            val isImageItem = mediaLower in setOf("image", "photographs", "graphics", "art", "images")
            val isAudioItem = mediaLower in setOf("audio", "sound", "etree", "audio_book", "podcasts", "music")
            val mediaClause = when {
                isImageItem -> "mediatype:(image)"
                isAudioItem -> "mediatype:(audio)"
                mediaLower.isNotBlank() -> "mediatype:($mediaLower)"
                else -> "mediatype:(texts)"
            }
            val desiredRows = if (isImageItem) 14 else 10

            val primaryQuery = when {
                !item.creator.isNullOrBlank() ->
                    "$mediaClause AND creator:(\"${item.creator.replace("\"", "")}\") AND -identifier:(${item.identifier})"
                item.collection.isNotEmpty() ->
                    "$mediaClause AND collection:(${item.collection.first()}) AND -identifier:(${item.identifier})"
                else ->
                    "$mediaClause AND -identifier:(${item.identifier})"
            }

            val primaryList = searchUseCase(
                SearchQuery(
                    text = primaryQuery,
                    sortOrder = SortOrder.MOST_DOWNLOADS,
                    rows = desiredRows
                )
            ).getOrNull().orEmpty()

            // If creator/collection returned few matches, top up with popular same-format discoveries
            val combined = if (primaryList.size >= 6) {
                primaryList
            } else {
                val fallbackQuery = when {
                    isImageItem && item.collection.isNotEmpty() ->
                        "mediatype:(image) AND collection:(${item.collection.first()}) AND -identifier:(${item.identifier})"
                    isImageItem ->
                        "mediatype:(image) AND (collection:(metropolitanmuseumofart-gallery) OR collection:(NASA-Image-Gallery) OR subject:(art OR photography)) AND -identifier:(${item.identifier})"
                    isAudioItem ->
                        "mediatype:(audio) AND (collection:(librivoxaudio) OR collection:(oldtimeradio)) AND -identifier:(${item.identifier})"
                    else ->
                        "$mediaClause AND -identifier:(${item.identifier})"
                }
                val fallbackList = searchUseCase(
                    SearchQuery(
                        text = fallbackQuery,
                        sortOrder = SortOrder.MOST_DOWNLOADS,
                        rows = desiredRows
                    )
                ).getOrNull().orEmpty()
                (primaryList + fallbackList).distinctBy { it.identifier }.take(desiredRows)
            }

            detailsUseCase.cacheRelated(item.identifier, combined)
            if (_uiState.value.item?.identifier == item.identifier) {
                _uiState.value = _uiState.value.copy(relatedItems = combined)
            }
        }
    }

    fun setFileCategory(category: FileCategory) {
        _uiState.value = _uiState.value.copy(selectedFileCategory = category)
    }

    fun setFileSearchQuery(query: String) {
        _uiState.value = _uiState.value.copy(fileSearchQuery = query)
    }

    fun setImageZoomDialogVisible(visible: Boolean) {
        _uiState.value = _uiState.value.copy(isImageZoomDialogVisible = visible)
    }

    fun setCitationDialogVisible(visible: Boolean) {
        _uiState.value = _uiState.value.copy(isCitationDialogVisible = visible)
    }

    fun toggleBookmark() {
        val currentItem = _uiState.value.item ?: return
        viewModelScope.launch {
            if (_uiState.value.isBookmarked) {
                bookmarkUseCases.removeBookmark(currentItem.identifier)
                _uiState.value = _uiState.value.copy(isBookmarked = false)
            } else {
                bookmarkUseCases.addBookmark(currentItem)
                _uiState.value = _uiState.value.copy(isBookmarked = true)
            }
        }
    }

    fun isFileDownloaded(remoteUrl: String): Boolean {
        return downloadHelper.isDownloaded(remoteUrl)
    }

    fun downloadFile(file: ArchiveFile) {
        val currentItem = _uiState.value.item ?: return
        downloadHelper.enqueueDownload(
            title = file.title ?: currentItem.title,
            url = file.url,
            filename = file.name
        )
    }
}
