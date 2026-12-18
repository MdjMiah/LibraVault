package com.example.data.remote.dto

import com.squareup.moshi.Json

data class SearchResponseDto(
    @Json(name = "response") val response: SearchBodyDto? = null,
    @Json(name = "error") val error: String? = null
)

data class SearchBodyDto(
    @Json(name = "numFound") val numFound: Long? = 0,
    @Json(name = "start") val start: Long? = 0,
    @Json(name = "docs") val docs: List<SearchDocDto>? = null
)

data class SearchDocDto(
    @Json(name = "identifier") val identifier: String,
    @FlexibleString @Json(name = "title") val title: String? = null,
    @FlexibleString @Json(name = "creator") val creator: String? = null,
    @FlexibleString @Json(name = "description") val description: String? = null,
    @FlexibleString @Json(name = "date") val date: String? = null,
    @FlexibleString @Json(name = "year") val year: String? = null,
    @FlexibleString @Json(name = "publicdate") val publicdate: String? = null,
    @FlexibleString @Json(name = "mediatype") val mediatype: String? = null,
    @FlexibleLong @Json(name = "downloads") val downloads: Long = 0,
    @FlexibleStringList @Json(name = "collection") val collection: List<String> = emptyList(),
    @FlexibleStringList @Json(name = "subject") val subject: List<String> = emptyList(),
    @FlexibleString @Json(name = "runtime") val runtime: String? = null
)
