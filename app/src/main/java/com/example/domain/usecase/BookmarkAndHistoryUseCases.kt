package com.example.domain.usecase

import com.example.domain.model.ArchiveItem
import com.example.domain.repository.InternetArchiveRepository
import kotlinx.coroutines.flow.Flow

class BookmarkUseCases(
    private val repository: InternetArchiveRepository
) {
    fun getBookmarks(): Flow<List<ArchiveItem>> = repository.getBookmarks()

    fun isBookmarked(identifier: String): Flow<Boolean> = repository.isBookmarked(identifier)

    suspend fun addBookmark(item: ArchiveItem) = repository.addBookmark(item)

    suspend fun removeBookmark(identifier: String) = repository.removeBookmark(identifier)
}

class HistoryUseCases(
    private val repository: InternetArchiveRepository
) {
    fun getRecentlyViewed(): Flow<List<ArchiveItem>> = repository.getRecentlyViewed()

    suspend fun recordRecentlyViewed(item: ArchiveItem) = repository.recordRecentlyViewed(item)

    suspend fun clearHistory() = repository.clearHistory()

    suspend fun clearCache() = repository.clearCache()
}
