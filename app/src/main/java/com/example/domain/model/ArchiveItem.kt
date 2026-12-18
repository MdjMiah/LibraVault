package com.example.domain.model

data class ArchiveReview(
    val reviewer: String,
    val title: String? = null,
    val body: String,
    val stars: Int? = null,
    val date: String? = null
)

data class ArchiveItem(
    val identifier: String,
    val title: String,
    val creator: String? = null,
    val description: String? = null,
    val date: String? = null,
    val year: String? = null,
    val language: String? = null,
    val mediatype: String? = null,
    val collection: List<String> = emptyList(),
    val subject: List<String> = emptyList(),
    val downloads: Long = 0,
    val favorites: Long = 0,
    val reviews: Long = 0,
    val rights: String? = null,
    val licenseUrl: String? = null,
    val thumbnailUrl: String,
    val itemUrl: String,
    val isBookmarked: Boolean = false,
    val duration: String? = null,
    val itemReviews: List<ArchiveReview> = emptyList()
)
