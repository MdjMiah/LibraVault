package com.example.data.local.dao

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import com.example.data.local.entity.BookmarkEntity
import com.example.data.local.entity.CachedItemEntity
import com.example.data.local.entity.CustomShelfEntity
import com.example.data.local.entity.DailyReadingLogEntity
import com.example.data.local.entity.HistoryEntity
import com.example.data.local.entity.PdfPageBookmarkEntity
import com.example.data.local.entity.PdfReadingProgressEntity
import com.example.data.local.entity.SearchHistoryEntity
import kotlinx.coroutines.flow.Flow

@Dao
interface BookmarkDao {
    @Query("SELECT * FROM bookmarks ORDER BY addedAt DESC")
    fun getAllBookmarks(): Flow<List<BookmarkEntity>>

    @Query("SELECT EXISTS(SELECT 1 FROM bookmarks WHERE identifier = :identifier)")
    fun isBookmarked(identifier: String): Flow<Boolean>

    @Query("SELECT EXISTS(SELECT 1 FROM bookmarks WHERE identifier = :identifier)")
    suspend fun isBookmarkedSync(identifier: String): Boolean

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertBookmark(bookmark: BookmarkEntity)

    @Query("UPDATE bookmarks SET shelfName = :shelfName WHERE identifier = :identifier")
    suspend fun updateBookmarkShelf(identifier: String, shelfName: String)

    @Query("UPDATE bookmarks SET shelfName = 'General' WHERE shelfName = :shelfName")
    suspend fun resetShelfToGeneral(shelfName: String)

    @Query("DELETE FROM bookmarks WHERE identifier = :identifier")
    suspend fun deleteBookmarkById(identifier: String)
}

@Dao
interface CustomShelfDao {
    @Query("SELECT * FROM custom_shelves ORDER BY createdAt ASC")
    fun observeShelves(): Flow<List<CustomShelfEntity>>

    @Insert(onConflict = OnConflictStrategy.IGNORE)
    suspend fun insertShelf(shelf: CustomShelfEntity)

    @Query("DELETE FROM custom_shelves WHERE name = :name")
    suspend fun deleteShelf(name: String)
}

@Dao
interface DailyReadingLogDao {
    @Query("SELECT * FROM daily_reading_logs ORDER BY dateKey DESC LIMIT 60")
    fun observeRecentLogs(): Flow<List<DailyReadingLogEntity>>

    @Query("SELECT * FROM daily_reading_logs WHERE dateKey = :dateKey LIMIT 1")
    suspend fun getLogForDate(dateKey: String): DailyReadingLogEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertLog(log: DailyReadingLogEntity)
}

@Dao
interface HistoryDao {
    @Query("SELECT * FROM recently_viewed ORDER BY viewedAt DESC LIMIT :limit")
    fun getHistory(limit: Int = 60): Flow<List<HistoryEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertHistory(item: HistoryEntity)

    @Query("DELETE FROM recently_viewed WHERE identifier NOT IN (SELECT identifier FROM recently_viewed ORDER BY viewedAt DESC LIMIT :keepCount)")
    suspend fun trimHistory(keepCount: Int = 60)

    @Query("DELETE FROM recently_viewed")
    suspend fun clearHistory()
}

@Dao
interface CacheDao {
    @Query("SELECT * FROM cached_items WHERE identifier = :identifier LIMIT 1")
    suspend fun getCachedItem(identifier: String): CachedItemEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertCachedItem(item: CachedItemEntity)

    @Query("DELETE FROM cached_items")
    suspend fun clearCache()
}

@Dao
interface PdfReaderDao {
    @Query("SELECT * FROM pdf_reading_progress WHERE documentKey = :documentKey LIMIT 1")
    suspend fun getProgress(documentKey: String): PdfReadingProgressEntity?

    @Query("SELECT * FROM pdf_reading_progress WHERE totalPages > 0 AND fileUrl != '' ORDER BY updatedAt DESC LIMIT 1")
    fun observeLatestProgress(): Flow<PdfReadingProgressEntity?>

    @Query("SELECT * FROM pdf_reading_progress WHERE totalPages > 0 AND fileUrl != '' ORDER BY updatedAt DESC")
    fun observeAllProgress(): Flow<List<PdfReadingProgressEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertProgress(progress: PdfReadingProgressEntity)

    @Query("DELETE FROM pdf_reading_progress WHERE documentKey = :documentKey")
    suspend fun deleteProgress(documentKey: String)

    @Query("SELECT * FROM pdf_page_bookmarks WHERE documentKey = :documentKey ORDER BY pageIndex ASC")
    fun observePageBookmarks(documentKey: String): Flow<List<PdfPageBookmarkEntity>>

    @Query("SELECT * FROM pdf_page_bookmarks ORDER BY createdAt DESC LIMIT 50")
    fun observeAllPageBookmarks(): Flow<List<PdfPageBookmarkEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertPageBookmark(bookmark: PdfPageBookmarkEntity)

    @Query("DELETE FROM pdf_page_bookmarks WHERE documentKey = :documentKey AND pageIndex = :pageIndex")
    suspend fun deletePageBookmark(documentKey: String, pageIndex: Int)
}

@Dao
interface SearchHistoryDao {
    @Query("SELECT * FROM search_history ORDER BY searchedAt DESC LIMIT :limit")
    fun observeRecentSearches(limit: Int = 12): Flow<List<SearchHistoryEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertQuery(entry: SearchHistoryEntity)

    @Query("DELETE FROM search_history WHERE `query` = :query")
    suspend fun deleteQuery(query: String)

    @Query("DELETE FROM search_history")
    suspend fun clearAll()
}

