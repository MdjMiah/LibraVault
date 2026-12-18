package com.example.data.repository

import com.example.data.local.dao.PdfReaderDao
import com.example.data.local.entity.PdfPageBookmarkEntity
import com.example.data.local.entity.PdfReadingProgressEntity
import kotlinx.coroutines.flow.Flow

class PdfReaderRepository(
    private val pdfReaderDao: PdfReaderDao,
    private val readingGoalRepository: ReadingGoalRepository? = null
) {

    fun buildDocumentKey(identifier: String, fileUrl: String): String {
        return "${identifier}_${fileUrl.hashCode()}"
    }

    suspend fun getReadingProgress(documentKey: String): PdfReadingProgressEntity? {
        return pdfReaderDao.getProgress(documentKey)
    }

    fun observeLatestProgress(): Flow<PdfReadingProgressEntity?> {
        return pdfReaderDao.observeLatestProgress()
    }

    fun observeAllProgress(): Flow<List<PdfReadingProgressEntity>> {
        return pdfReaderDao.observeAllProgress()
    }

    suspend fun removeReadingProgress(documentKey: String) {
        pdfReaderDao.deleteProgress(documentKey)
    }

    suspend fun saveReadingProgress(
        documentKey: String,
        identifier: String,
        title: String,
        fileUrl: String,
        lastPageIndex: Int,
        totalPages: Int,
        isDarkMode: Boolean,
        isContinuousScroll: Boolean
    ) {
        val previous = pdfReaderDao.getProgress(documentKey)
        pdfReaderDao.upsertProgress(
            PdfReadingProgressEntity(
                documentKey = documentKey,
                identifier = identifier,
                title = title,
                fileUrl = fileUrl,
                lastPageIndex = lastPageIndex,
                totalPages = totalPages,
                isDarkMode = isDarkMode,
                isContinuousScroll = isContinuousScroll,
                updatedAt = System.currentTimeMillis()
            )
        )
        val pagesAdvanced = if (previous == null) {
            if (lastPageIndex >= 0) 1 else 0
        } else {
            (lastPageIndex - previous.lastPageIndex).coerceIn(0, 12)
        }
        if (pagesAdvanced > 0) {
            // Estimate ~1 min per page advanced so the daily reading goal fills naturally as you read
            readingGoalRepository?.logReadingActivity(
                minutesDelta = pagesAdvanced.coerceAtMost(5),
                pagesDelta = pagesAdvanced
            )
        }
    }

    fun observeBookmarks(documentKey: String): Flow<List<PdfPageBookmarkEntity>> {
        return pdfReaderDao.observePageBookmarks(documentKey)
    }

    fun observeAllPageBookmarks(): Flow<List<PdfPageBookmarkEntity>> {
        return pdfReaderDao.observeAllPageBookmarks()
    }

    suspend fun saveBookmark(documentKey: String, pageIndex: Int, note: String) {
        pdfReaderDao.upsertPageBookmark(
            PdfPageBookmarkEntity(
                documentKey = documentKey,
                pageIndex = pageIndex,
                note = note,
                createdAt = System.currentTimeMillis()
            )
        )
    }

    suspend fun removeBookmark(documentKey: String, pageIndex: Int) {
        pdfReaderDao.deletePageBookmark(documentKey, pageIndex)
    }
}
