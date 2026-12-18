package com.example.data.local.entity

import androidx.room.Entity
import androidx.room.PrimaryKey

@Entity(tableName = "bookmarks")
data class BookmarkEntity(
    @PrimaryKey val identifier: String,
    val title: String,
    val creator: String?,
    val mediatype: String?,
    val thumbnailUrl: String,
    val itemUrl: String,
    val shelfName: String = "General",
    val addedAt: Long = System.currentTimeMillis()
)

@Entity(tableName = "custom_shelves")
data class CustomShelfEntity(
    @PrimaryKey val name: String,
    val createdAt: Long = System.currentTimeMillis()
)

@Entity(tableName = "daily_reading_logs")
data class DailyReadingLogEntity(
    @PrimaryKey val dateKey: String, // yyyy-MM-dd
    val minutesRead: Int = 0,
    val pagesRead: Int = 0,
    val updatedAt: Long = System.currentTimeMillis()
)

@Entity(tableName = "recently_viewed")
data class HistoryEntity(
    @PrimaryKey val identifier: String,
    val title: String,
    val creator: String?,
    val mediatype: String?,
    val thumbnailUrl: String,
    val itemUrl: String,
    val viewedAt: Long = System.currentTimeMillis()
)

@Entity(tableName = "cached_items")
data class CachedItemEntity(
    @PrimaryKey val identifier: String,
    val title: String,
    val creator: String?,
    val description: String?,
    val date: String?,
    val mediatype: String?,
    val metadataJson: String,
    val cachedAt: Long = System.currentTimeMillis()
)

@Entity(tableName = "pdf_reading_progress")
data class PdfReadingProgressEntity(
    @PrimaryKey val documentKey: String,
    val identifier: String,
    val title: String = "",
    val fileUrl: String = "",
    val lastPageIndex: Int = 0,
    val totalPages: Int = 0,
    val isDarkMode: Boolean = false,
    val isContinuousScroll: Boolean = true,
    val updatedAt: Long = System.currentTimeMillis()
)

@Entity(tableName = "pdf_page_bookmarks", primaryKeys = ["documentKey", "pageIndex"])
data class PdfPageBookmarkEntity(
    val documentKey: String,
    val pageIndex: Int,
    val note: String,
    val createdAt: Long = System.currentTimeMillis()
)

@Entity(tableName = "search_history")
data class SearchHistoryEntity(
    @PrimaryKey val query: String,
    val searchedAt: Long = System.currentTimeMillis()
)

