package com.example.domain.repository

import com.example.domain.model.ArchiveFile
import com.example.domain.model.ArchiveItem
import com.example.domain.model.SearchQuery
import kotlinx.coroutines.flow.Flow

interface InternetArchiveRepository {
    suspend fun searchItems(query: SearchQuery): Result<List<ArchiveItem>>
    fun getMemoryCachedItemDetails(identifier: String): Pair<ArchiveItem, List<ArchiveFile>>?
    suspend fun getCachedItemDetails(identifier: String): Pair<ArchiveItem, List<ArchiveFile>>?
    suspend fun getItemDetails(
        identifier: String,
        forceRefresh: Boolean = false
    ): Result<Pair<ArchiveItem, List<ArchiveFile>>>
    fun getCachedRelatedItems(identifier: String): List<ArchiveItem>?
    fun cacheRelatedItems(identifier: String, items: List<ArchiveItem>)
    fun getBookmarks(): Flow<List<ArchiveItem>>
    fun isBookmarked(identifier: String): Flow<Boolean>
    suspend fun addBookmark(item: ArchiveItem)
    suspend fun removeBookmark(identifier: String)
    fun getRecentlyViewed(): Flow<List<ArchiveItem>>
    suspend fun recordRecentlyViewed(item: ArchiveItem)
    suspend fun clearHistory()
    suspend fun clearCache()
}
