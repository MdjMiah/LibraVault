package com.example.data.remote.api

import com.example.data.remote.dto.MetadataResponseDto
import com.example.data.remote.dto.SearchResponseDto
import retrofit2.http.GET
import retrofit2.http.Path
import retrofit2.http.Query

/**
 * Retrofit API service interface for Internet Archive endpoints.
 * Provides advanced search capabilities and item metadata retrieval.
 */
interface InternetArchiveApiService {

    /**
     * Executes advanced search query against advancedsearch.php.
     *
     * @param query Solr formatted query string (e.g., 'title:(Hamlet) AND mediatype:(texts)')
     * @param fields Fields to retrieve in the search response
     * @param sort Optional Solr sort parameter (e.g., 'downloads desc', 'publicdate desc')
     * @param rows Page size / number of rows to return (default: 24)
     * @param page 1-indexed page number
     * @param output Format specifier, set to 'json'
     */
    @GET("advancedsearch.php")
    suspend fun search(
        @Query("q") query: String,
        @Query("fl[]") fields: List<String> = listOf(
            "identifier",
            "title",
            "creator",
            "mediatype",
            "description",
            "date",
            "year",
            "publicdate",
            "downloads",
            "collection",
            "subject",
            "runtime"
        ),
        @Query("sort[]") sort: String? = null,
        @Query("rows") rows: Int = 24,
        @Query("page") page: Int = 1,
        @Query("output") output: String = "json"
    ): SearchResponseDto

    /**
     * Fetches complete item metadata, files list, and server directory info.
     *
     * @param identifier Unique Internet Archive identifier for the item
     */
    @GET("metadata/{identifier}")
    suspend fun getMetadata(
        @Path("identifier") identifier: String
    ): MetadataResponseDto
}
