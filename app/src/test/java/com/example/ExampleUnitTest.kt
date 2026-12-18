package com.example

import com.example.data.remote.NetworkModule
import com.example.domain.model.SearchQuery
import com.example.domain.model.SortOrder
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test

class ExampleUnitTest {
    @Test
    fun testRealApiCall() = runBlocking {
        val query = SearchQuery(
            text = "collection:(gutenberg OR librivoxaudio OR feature_films) AND -mediatype:(collection)",
            sortOrder = SortOrder.MOST_DOWNLOADS,
            rows = 5
        )
        val solrQuery = query.buildSolrQuery()
        val response = NetworkModule.apiService.search(
            query = solrQuery,
            sort = query.sortOrder.apiQuery,
            rows = query.rows
        )
        assertNotNull(response.response)
        val docs = response.response?.docs
        assertNotNull(docs)
        assertTrue(docs!!.isNotEmpty())
    }
}
