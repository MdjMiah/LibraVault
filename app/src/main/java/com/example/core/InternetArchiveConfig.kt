package com.example.core

import java.net.URLEncoder
import java.nio.charset.StandardCharsets

/**
 * Centralized configuration object containing constants for Internet Archive endpoints,
 * pagination defaults, search debouncing, cache durations, and URL builders.
 */
object InternetArchiveConfig {
    const val API_BASE_URL = "https://archive.org/"
    const val BASE_URL = API_BASE_URL
    const val DEFAULT_PAGE_SIZE = 24
    const val SEARCH_DEBOUNCE_MS = 400L
    const val CACHE_DURATION = 24 * 60 * 60 * 1000L // 24 hours in milliseconds
    const val CACHE_EXPIRATION_MS = CACHE_DURATION
    const val MAX_HISTORY_ITEMS = 60

    fun getThumbnailUrl(identifier: String): String {
        return "${API_BASE_URL}services/img/$identifier"
    }

    fun getItemDetailsUrl(identifier: String): String {
        return "${API_BASE_URL}details/$identifier"
    }

    fun getFileDownloadUrl(identifier: String, filename: String): String {
        val encodedName = URLEncoder.encode(filename, StandardCharsets.UTF_8.name())
            .replace("+", "%20")
            .replace("%2F", "/") // keep path slashes if subpath
        return "${API_BASE_URL}download/$identifier/$encodedName"
    }
}
