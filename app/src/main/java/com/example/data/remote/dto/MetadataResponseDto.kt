package com.example.data.remote.dto

import com.squareup.moshi.Json

data class MetadataResponseDto(
    @Json(name = "server") val server: String? = null,
    @Json(name = "dir") val dir: String? = null,
    @Json(name = "files") val files: List<MetadataFileDto>? = null,
    @Json(name = "metadata") val metadata: ItemMetadataDto? = null,
    @Json(name = "reviews") val reviews: List<MetadataReviewDto>? = null,
    @FlexibleLong @Json(name = "item_size") val itemSize: Long = 0,
    @FlexibleLong @Json(name = "files_count") val filesCount: Long = 0
)

data class MetadataReviewDto(
    @FlexibleString @Json(name = "reviewer") val reviewer: String? = null,
    @FlexibleString @Json(name = "reviewtitle") val reviewTitle: String? = null,
    @FlexibleString @Json(name = "reviewbody") val reviewBody: String? = null,
    @FlexibleString @Json(name = "stars") val stars: String? = null,
    @FlexibleString @Json(name = "reviewdate") val reviewDate: String? = null
)

data class ItemMetadataDto(
    @Json(name = "identifier") val identifier: String? = null,
    @FlexibleString @Json(name = "title") val title: String? = null,
    @FlexibleString @Json(name = "creator") val creator: String? = null,
    @FlexibleString @Json(name = "description") val description: String? = null,
    @FlexibleString @Json(name = "mediatype") val mediatype: String? = null,
    @FlexibleStringList @Json(name = "collection") val collection: List<String> = emptyList(),
    @FlexibleStringList @Json(name = "subject") val subject: List<String> = emptyList(),
    @FlexibleString @Json(name = "date") val date: String? = null,
    @FlexibleString @Json(name = "year") val year: String? = null,
    @FlexibleString @Json(name = "language") val language: String? = null,
    @FlexibleString @Json(name = "licenseurl") val licenseUrl: String? = null,
    @FlexibleString @Json(name = "rights") val rights: String? = null,
    @FlexibleString @Json(name = "publicdate") val publicdate: String? = null,
    @FlexibleLong @Json(name = "downloads") val downloads: Long = 0,
    @FlexibleString @Json(name = "runtime") val runtime: String? = null
)

data class MetadataFileDto(
    @Json(name = "name") val name: String,
    @FlexibleString @Json(name = "source") val source: String? = null,
    @FlexibleString @Json(name = "format") val format: String? = null,
    @FlexibleLong @Json(name = "size") val size: Long = 0,
    @FlexibleString @Json(name = "title") val title: String? = null,
    @FlexibleString @Json(name = "md5") val md5: String? = null,
    @FlexibleString @Json(name = "length") val length: String? = null,
    @FlexibleString @Json(name = "height") val height: String? = null,
    @FlexibleString @Json(name = "width") val width: String? = null
)
