package com.example.data.local.db

import android.content.Context
import androidx.room.Database
import androidx.room.Room
import androidx.room.RoomDatabase
import androidx.room.migration.Migration
import androidx.sqlite.db.SupportSQLiteDatabase
import com.example.data.local.dao.BookmarkDao
import com.example.data.local.dao.CacheDao
import com.example.data.local.dao.CustomShelfDao
import com.example.data.local.dao.DailyReadingLogDao
import com.example.data.local.dao.HistoryDao
import com.example.data.local.dao.PdfReaderDao
import com.example.data.local.dao.SearchHistoryDao
import com.example.data.local.entity.BookmarkEntity
import com.example.data.local.entity.CachedItemEntity
import com.example.data.local.entity.CustomShelfEntity
import com.example.data.local.entity.DailyReadingLogEntity
import com.example.data.local.entity.HistoryEntity
import com.example.data.local.entity.PdfPageBookmarkEntity
import com.example.data.local.entity.PdfReadingProgressEntity
import com.example.data.local.entity.SearchHistoryEntity

@Database(
    entities = [
        BookmarkEntity::class,
        CustomShelfEntity::class,
        DailyReadingLogEntity::class,
        HistoryEntity::class,
        CachedItemEntity::class,
        PdfReadingProgressEntity::class,
        PdfPageBookmarkEntity::class,
        SearchHistoryEntity::class
    ],
    version = 4,
    exportSchema = false
)
abstract class ArchiveDatabase : RoomDatabase() {

    abstract fun bookmarkDao(): BookmarkDao
    abstract fun customShelfDao(): CustomShelfDao
    abstract fun dailyReadingLogDao(): DailyReadingLogDao
    abstract fun historyDao(): HistoryDao
    abstract fun cacheDao(): CacheDao
    abstract fun pdfReaderDao(): PdfReaderDao
    abstract fun searchHistoryDao(): SearchHistoryDao

    companion object {
        @Volatile
        private var INSTANCE: ArchiveDatabase? = null

        private val MIGRATION_3_4 = object : Migration(3, 4) {
            override fun migrate(db: SupportSQLiteDatabase) {
                db.execSQL("ALTER TABLE bookmarks ADD COLUMN shelfName TEXT NOT NULL DEFAULT 'General'")
                db.execSQL(
                    """
                    CREATE TABLE IF NOT EXISTS custom_shelves (
                        name TEXT NOT NULL PRIMARY KEY,
                        createdAt INTEGER NOT NULL
                    )
                    """.trimIndent()
                )
                db.execSQL(
                    """
                    CREATE TABLE IF NOT EXISTS daily_reading_logs (
                        dateKey TEXT NOT NULL PRIMARY KEY,
                        minutesRead INTEGER NOT NULL,
                        pagesRead INTEGER NOT NULL,
                        updatedAt INTEGER NOT NULL
                    )
                    """.trimIndent()
                )
            }
        }

        fun getDatabase(context: Context): ArchiveDatabase {
            return INSTANCE ?: synchronized(this) {
                val instance = Room.databaseBuilder(
                    context.applicationContext,
                    ArchiveDatabase::class.java,
                    "archivemela_db"
                )
                    .addMigrations(MIGRATION_3_4)
                    .fallbackToDestructiveMigration()
                    .build()
                INSTANCE = instance
                instance
            }
        }
    }
}
