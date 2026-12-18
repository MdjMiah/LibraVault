package com.example.data.remote

import com.example.core.config.InternetArchiveConfig
import com.example.data.local.dao.BookmarkDao
import com.example.data.local.dao.CacheDao
import com.example.data.local.dao.HistoryDao
import com.example.data.local.entity.BookmarkEntity
import com.example.data.local.entity.CachedItemEntity
import com.example.data.local.entity.HistoryEntity
import com.example.data.mapper.ArchiveMapper
import com.example.data.remote.api.InternetArchiveApiService
import com.example.data.remote.dto.MetadataResponseDto
import com.example.domain.model.ArchiveFile
import com.example.domain.model.ArchiveItem
import com.example.domain.model.SearchQuery
import com.example.domain.repository.InternetArchiveRepository
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.withContext
import retrofit2.HttpException
import java.io.IOException

/**
 * Clean Architecture remote repository implementation located in data/remote.
 * Uses a two-tier cache-first strategy (L1 in-memory LRU + L2 Room SQLite) so revisited
 * item pages, related feeds, and search queries open instantaneously with zero redundant spinners,
 * while silently refreshing stale metadata in the background when online.
 */
class InternetArchiveRepositoryImpl(
    private val apiService: InternetArchiveApiService = NetworkModule.apiService,
    private val bookmarkDao: BookmarkDao,
    private val historyDao: HistoryDao,
    private val cacheDao: CacheDao
) : InternetArchiveRepository {

    private data class CachedDetailsEntry(
        val data: Pair<ArchiveItem, List<ArchiveFile>>,
        val cachedAtMs: Long
    )

    private data class CachedSearchEntry(
        val items: List<ArchiveItem>,
        val cachedAtMs: Long
    )

    private val cacheLock = Any()

    private val detailsMemCache = object : LinkedHashMap<String, CachedDetailsEntry>(64, 0.75f, true) {
        override fun removeEldestEntry(eldest: MutableMap.MutableEntry<String, CachedDetailsEntry>?): Boolean {
            return size > MAX_DETAILS_MEM_CACHE
        }
    }

    private val searchMemCache = object : LinkedHashMap<String, CachedSearchEntry>(48, 0.75f, true) {
        override fun removeEldestEntry(eldest: MutableMap.MutableEntry<String, CachedSearchEntry>?): Boolean {
            return size > MAX_SEARCH_MEM_CACHE
        }
    }

    private val relatedMemCache = object : LinkedHashMap<String, CachedSearchEntry>(64, 0.75f, true) {
        override fun removeEldestEntry(eldest: MutableMap.MutableEntry<String, CachedSearchEntry>?): Boolean {
            return size > MAX_DETAILS_MEM_CACHE
        }
    }

    override suspend fun searchItems(query: SearchQuery): Result<List<ArchiveItem>> = withContext(Dispatchers.IO) {
        val solrQuery = query.buildSolrQuery()
        val cacheKey = "${solrQuery}|${query.sortOrder.apiQuery}|${query.rows}|${query.page}"
        val now = System.currentTimeMillis()

        val cachedSearch = synchronized(cacheLock) {
            searchMemCache[cacheKey]?.takeIf { now - it.cachedAtMs < SEARCH_MEM_TTL_MS }
        }
        if (cachedSearch != null) {
            return@withContext Result.success(cachedSearch.items)
        }

        try {
            val response = apiService.search(
                query = solrQuery,
                sort = query.sortOrder.apiQuery,
                rows = query.rows,
                page = query.page
            )

            if (response.response == null) {
                val errorMsg = response.error ?: "Unable to retrieve items from Internet Archive"
                return@withContext Result.failure(Exception(errorMsg))
            }

            val docs = response.response.docs.orEmpty()
            val domainItems = docs.map { doc ->
                val isBookmarked = bookmarkDao.isBookmarkedSync(doc.identifier)
                ArchiveMapper.toDomain(dto = doc, isBookmarked = isBookmarked)
            }

            synchronized(cacheLock) {
                searchMemCache[cacheKey] = CachedSearchEntry(domainItems, System.currentTimeMillis())
            }

            Result.success(domainItems)
        } catch (e: IOException) {
            // Serve stale search cache if available while offline
            val stale = synchronized(cacheLock) { searchMemCache[cacheKey] }
            if (stale != null) {
                return@withContext Result.success(stale.items)
            }
            Result.failure(Exception("Network error. Please check your internet connection.", e))
        } catch (e: HttpException) {
            Result.failure(Exception("Internet Archive server returned error (${e.code()}). Please try again later.", e))
        } catch (e: Exception) {
            Result.failure(Exception(e.localizedMessage ?: "Failed to fetch archive results", e))
        }
    }

    override fun getMemoryCachedItemDetails(identifier: String): Pair<ArchiveItem, List<ArchiveFile>>? {
        if (identifier.isBlank()) return null
        return synchronized(cacheLock) {
            detailsMemCache[identifier]?.data
        }
    }

    override suspend fun getCachedItemDetails(identifier: String): Pair<ArchiveItem, List<ArchiveFile>>? =
        withContext(Dispatchers.IO) {
            if (identifier.isBlank()) return@withContext null

            val memEntry = synchronized(cacheLock) { detailsMemCache[identifier] }
            if (memEntry != null) {
                val isBookmarked = bookmarkDao.isBookmarkedSync(identifier)
                val updated = Pair(memEntry.data.first.copy(isBookmarked = isBookmarked), memEntry.data.second)
                synchronized(cacheLock) {
                    detailsMemCache[identifier] = memEntry.copy(data = updated)
                }
                return@withContext updated
            }

            val cached = cacheDao.getCachedItem(identifier) ?: return@withContext null
            parseCachedEntity(identifier, cached)?.also { parsed ->
                synchronized(cacheLock) {
                    detailsMemCache[identifier] = CachedDetailsEntry(parsed, cached.cachedAt)
                }
            }
        }

    override suspend fun getItemDetails(
        identifier: String,
        forceRefresh: Boolean
    ): Result<Pair<ArchiveItem, List<ArchiveFile>>> = withContext(Dispatchers.IO) {
        val now = System.currentTimeMillis()

        // Cache-first path when not forcing a fresh network sync:
        // 1) Check L1 Memory cache (< 30 min) -> sub-millisecond return
        // 2) Check L2 Room SQLite cache (< 24 hours) -> ~5-15ms return with zero network wait
        if (!forceRefresh) {
            val memEntry = synchronized(cacheLock) { detailsMemCache[identifier] }
            if (memEntry != null && now - memEntry.cachedAtMs < DETAILS_MEM_TTL_MS) {
                val isBookmarked = bookmarkDao.isBookmarkedSync(identifier)
                val synced = Pair(memEntry.data.first.copy(isBookmarked = isBookmarked), memEntry.data.second)
                synchronized(cacheLock) {
                    detailsMemCache[identifier] = memEntry.copy(data = synced)
                }
                return@withContext Result.success(synced)
            }

            val roomCached = cacheDao.getCachedItem(identifier)
            if (roomCached != null && now - roomCached.cachedAt < DETAILS_ROOM_FRESH_TTL_MS) {
                val parsed = parseCachedEntity(identifier, roomCached)
                if (parsed != null) {
                    synchronized(cacheLock) {
                        detailsMemCache[identifier] = CachedDetailsEntry(parsed, now)
                    }
                    return@withContext Result.success(parsed)
                }
            }
        }

        try {
            val response = apiService.getMetadata(identifier)
            val isBookmarked = bookmarkDao.isBookmarkedSync(identifier)

            val item = ArchiveMapper.toDomain(
                identifier = identifier,
                metadataDto = response.metadata,
                isBookmarked = isBookmarked,
                reviewsDto = response.reviews
            )

            val parsedFiles = response.files.orEmpty().map { fileDto ->
                ArchiveMapper.toDomain(identifier = identifier, fileDto = fileDto)
            }

            val resultPair = Pair(item, parsedFiles)
            val savedAt = System.currentTimeMillis()

            // Warm L1 Memory Cache immediately
            synchronized(cacheLock) {
                detailsMemCache[identifier] = CachedDetailsEntry(resultPair, savedAt)
            }

            // Persist in L2 Room Cache for instant subsequent app sessions & offline access
            try {
                val jsonAdapter = NetworkModule.moshi.adapter(MetadataResponseDto::class.java)
                val jsonStr = jsonAdapter.toJson(response)
                cacheDao.insertCachedItem(
                    CachedItemEntity(
                        identifier = identifier,
                        title = item.title,
                        creator = item.creator,
                        description = item.description,
                        date = item.date,
                        mediatype = item.mediatype,
                        metadataJson = jsonStr,
                        cachedAt = savedAt
                    )
                )
            } catch (_: Exception) {
                // Non-fatal cache failure
            }

            Result.success(resultPair)
        } catch (e: Exception) {
            // Offline fallback: return Room cached item regardless of age
            val cached = cacheDao.getCachedItem(identifier)
            if (cached != null) {
                val parsed = parseCachedEntity(identifier, cached)
                if (parsed != null) {
                    synchronized(cacheLock) {
                        detailsMemCache[identifier] = CachedDetailsEntry(parsed, cached.cachedAt)
                    }
                    return@withContext Result.success(parsed)
                }
            }

            val friendlyMsg = when (e) {
                is IOException -> "Network error loading details. Check your internet connection."
                is HttpException -> "Archive server error (${e.code()})."
                else -> e.localizedMessage ?: "Failed to load item details"
            }
            Result.failure(Exception(friendlyMsg, e))
        }
    }

    private suspend fun parseCachedEntity(
        identifier: String,
        cached: CachedItemEntity
    ): Pair<ArchiveItem, List<ArchiveFile>>? {
        return try {
            val jsonAdapter = NetworkModule.moshi.adapter(MetadataResponseDto::class.java)
            val cachedDto = jsonAdapter.fromJson(cached.metadataJson)
            val isBookmarked = bookmarkDao.isBookmarkedSync(identifier)

            val item = ArchiveMapper.toDomain(
                identifier = identifier,
                metadataDto = cachedDto?.metadata,
                isBookmarked = isBookmarked,
                reviewsDto = cachedDto?.reviews
            )

            val files = cachedDto?.files.orEmpty().map { fileDto ->
                ArchiveMapper.toDomain(identifier = identifier, fileDto = fileDto)
            }

            Pair(item, files)
        } catch (_: Exception) {
            null
        }
    }

    override fun getCachedRelatedItems(identifier: String): List<ArchiveItem>? {
        if (identifier.isBlank()) return null
        val now = System.currentTimeMillis()
        return synchronized(cacheLock) {
            relatedMemCache[identifier]?.takeIf { now - it.cachedAtMs < DETAILS_MEM_TTL_MS }?.items
        }
    }

    override fun cacheRelatedItems(identifier: String, items: List<ArchiveItem>) {
        if (identifier.isBlank() || items.isEmpty()) return
        synchronized(cacheLock) {
            relatedMemCache[identifier] = CachedSearchEntry(items, System.currentTimeMillis())
        }
    }

    override fun getBookmarks(): Flow<List<ArchiveItem>> {
        return bookmarkDao.getAllBookmarks().map { list ->
            list.map { entity ->
                ArchiveItem(
                    identifier = entity.identifier,
                    title = entity.title,
                    creator = entity.creator,
                    mediatype = entity.mediatype,
                    thumbnailUrl = entity.thumbnailUrl,
                    itemUrl = entity.itemUrl,
                    isBookmarked = true
                )
            }
        }
    }

    override fun isBookmarked(identifier: String): Flow<Boolean> {
        return bookmarkDao.isBookmarked(identifier)
    }

    override suspend fun addBookmark(item: ArchiveItem) = withContext(Dispatchers.IO) {
        bookmarkDao.insertBookmark(
            BookmarkEntity(
                identifier = item.identifier,
                title = item.title,
                creator = item.creator,
                mediatype = item.mediatype,
                thumbnailUrl = item.thumbnailUrl,
                itemUrl = item.itemUrl,
                addedAt = System.currentTimeMillis()
            )
        )
        updateMemCacheBookmark(item.identifier, true)
    }

    override suspend fun removeBookmark(identifier: String) = withContext(Dispatchers.IO) {
        bookmarkDao.deleteBookmarkById(identifier)
        updateMemCacheBookmark(identifier, false)
    }

    private fun updateMemCacheBookmark(identifier: String, bookmarked: Boolean) {
        synchronized(cacheLock) {
            val existing = detailsMemCache[identifier] ?: return
            detailsMemCache[identifier] = existing.copy(
                data = Pair(existing.data.first.copy(isBookmarked = bookmarked), existing.data.second)
            )
        }
    }

    override fun getRecentlyViewed(): Flow<List<ArchiveItem>> {
        return historyDao.getHistory(InternetArchiveConfig.MAX_HISTORY_ITEMS).map { list ->
            list.map { entity ->
                ArchiveItem(
                    identifier = entity.identifier,
                    title = entity.title,
                    creator = entity.creator,
                    mediatype = entity.mediatype,
                    thumbnailUrl = entity.thumbnailUrl,
                    itemUrl = entity.itemUrl
                )
            }
        }
    }

    override suspend fun recordRecentlyViewed(item: ArchiveItem) = withContext(Dispatchers.IO) {
        historyDao.insertHistory(
            HistoryEntity(
                identifier = item.identifier,
                title = item.title,
                creator = item.creator,
                mediatype = item.mediatype,
                thumbnailUrl = item.thumbnailUrl,
                itemUrl = item.itemUrl,
                viewedAt = System.currentTimeMillis()
            )
        )
        historyDao.trimHistory(InternetArchiveConfig.MAX_HISTORY_ITEMS)
    }

    override suspend fun clearHistory() = withContext(Dispatchers.IO) {
        historyDao.clearHistory()
    }

    override suspend fun clearCache() = withContext(Dispatchers.IO) {
        synchronized(cacheLock) {
            detailsMemCache.clear()
            searchMemCache.clear()
            relatedMemCache.clear()
        }
        cacheDao.clearCache()
    }

    companion object {
        private const val MAX_DETAILS_MEM_CACHE = 60
        private const val MAX_SEARCH_MEM_CACHE = 45
        private const val DETAILS_MEM_TTL_MS = 30L * 60L * 1000L // 30 minutes
        private const val SEARCH_MEM_TTL_MS = 10L * 60L * 1000L // 10 minutes
        private const val DETAILS_ROOM_FRESH_TTL_MS = 24L * 60L * 60L * 1000L // 24 hours
    }
}
