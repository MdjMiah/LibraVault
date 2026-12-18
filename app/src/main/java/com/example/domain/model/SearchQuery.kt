package com.example.domain.model

data class SearchQuery(
    val text: String = "",
    val mediaType: MediaTypeFilter = MediaTypeFilter.ALL,
    val creator: String? = null,
    val collection: String? = null,
    val language: String? = null,
    val year: String? = null,
    val subject: String? = null,
    val sortOrder: SortOrder = SortOrder.RELEVANCE,
    val page: Int = 1,
    val rows: Int = 24
) {
    fun buildSolrQuery(): String {
        val clauses = mutableListOf<String>()

        val trimmedText = text.trim()
        if (trimmedText.isNotEmpty()) {
            val isExplicitSolr = trimmedText.contains(":") ||
                    trimmedText.startsWith("-") ||
                    trimmedText.startsWith("(") ||
                    trimmedText.startsWith("*") ||
                    trimmedText.contains(" AND ") ||
                    trimmedText.contains(" OR ")

            if (isExplicitSolr) {
                clauses.add(trimmedText)
            } else {
                val sanitized = trimmedText.replace("\"", "\\\"")
                clauses.add("($sanitized OR title:($sanitized) OR creator:($sanitized) OR description:($sanitized))")
            }
        } else {
            // Default query for discovery
            clauses.add("-mediatype:(web) AND -mediatype:(data)")
        }

        // Always hide collection containers from search results so users see real media items
        if (mediaType != MediaTypeFilter.COLLECTIONS) {
            clauses.add("-mediatype:(collection)")
        }

        mediaType.apiValue?.let {
            clauses.add("mediatype:($it)")
        }

        // Scope Apps category strictly to Android APK archives instead of legacy PC/DOS software
        if (mediaType == MediaTypeFilter.SOFTWARE && !trimmedText.contains("apkarchive", ignoreCase = true)) {
            clauses.add("(collection:(apkarchive) OR format:(\"Android Package Archive\") OR subject:(android OR apk))")
        }

        creator?.trim()?.takeIf { it.isNotEmpty() }?.let {
            clauses.add("creator:($it)")
        }

        collection?.trim()?.takeIf { it.isNotEmpty() }?.let {
            clauses.add("collection:($it)")
        }

        language?.trim()?.takeIf { it.isNotEmpty() }?.let {
            clauses.add("language:($it)")
        }

        year?.trim()?.takeIf { it.isNotEmpty() }?.let {
            clauses.add("year:($it)")
        }

        subject?.trim()?.takeIf { it.isNotEmpty() }?.let {
            clauses.add("subject:($it)")
        }

        return if (clauses.isEmpty()) "*:*" else clauses.joinToString(" AND ")
    }
}
