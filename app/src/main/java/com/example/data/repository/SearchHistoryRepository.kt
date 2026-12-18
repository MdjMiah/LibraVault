package com.example.data.repository

import com.example.data.local.dao.SearchHistoryDao
import com.example.data.local.entity.SearchHistoryEntity
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map

class SearchHistoryRepository(private val searchHistoryDao: SearchHistoryDao) {

    fun observeRecentQueries(limit: Int = 12): Flow<List<String>> {
        return searchHistoryDao.observeRecentSearches(limit).map { list ->
            list.map { it.query }
        }
    }

    suspend fun recordQuery(rawQuery: String) {
        val cleaned = rawQuery.trim()
        if (cleaned.isNotEmpty() && !cleaned.startsWith("collection:(")) {
            searchHistoryDao.insertQuery(
                SearchHistoryEntity(
                    query = cleaned,
                    searchedAt = System.currentTimeMillis()
                )
            )
        }
    }

    suspend fun deleteQuery(query: String) {
        searchHistoryDao.deleteQuery(query)
    }

    suspend fun clearAll() {
        searchHistoryDao.clearAll()
    }
}
