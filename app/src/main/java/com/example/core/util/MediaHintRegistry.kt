package com.example.core.util

import com.example.domain.model.MediaTypeFilter

/**
 * Lightweight in-memory LRU lookup mapping Archive item identifiers to their known
 * MediaTypeFilter so ItemDetailsScreen can immediately render the matching format-aware
 * Studio shimmer skeleton (Book / Image / Audio / Video / Software) on the first frame
 * before remote metadata returns.
 */
object MediaHintRegistry {
    private const val MAX_ENTRIES = 400
    private val lock = Any()
    private val cache = object : LinkedHashMap<String, MediaTypeFilter>(128, 0.75f, true) {
        override fun removeEldestEntry(eldest: MutableMap.MutableEntry<String, MediaTypeFilter>?): Boolean {
            return size > MAX_ENTRIES
        }
    }

    fun remember(identifier: String, rawMediaType: String?) {
        val parsed = parseMediaTypeHint(rawMediaType) ?: return
        if (identifier.isBlank()) return
        synchronized(lock) {
            cache[identifier] = parsed
        }
    }

    fun rememberFilter(identifier: String, filter: MediaTypeFilter) {
        if (identifier.isBlank() || filter == MediaTypeFilter.ALL) return
        synchronized(lock) {
            cache[identifier] = filter
        }
    }

    fun resolve(identifier: String, explicitHint: String? = null): MediaTypeFilter {
        parseMediaTypeHint(explicitHint)?.let { return it }
        if (identifier.isNotBlank()) {
            synchronized(lock) {
                cache[identifier]?.let { return it }
            }
        }
        return MediaTypeFilter.BOOKS
    }

    fun parseMediaTypeHint(raw: String?): MediaTypeFilter? {
        val lower = raw?.trim()?.lowercase().orEmpty()
        if (lower.isBlank() || lower == "all") return null
        return when (lower) {
            "image", "images", "photographs", "graphics", "art" -> MediaTypeFilter.IMAGES
            "audio", "sound", "etree", "audio_book", "audiobook", "podcasts", "music" -> MediaTypeFilter.AUDIO
            "movies", "video", "film", "animation", "television", "movies_and_films" -> MediaTypeFilter.VIDEO
            "software", "web", "data" -> MediaTypeFilter.SOFTWARE
            "texts", "books", "texts_collection", "periodicals", "journals", "magazine" -> MediaTypeFilter.BOOKS
            else -> runCatching { MediaTypeFilter.valueOf(raw.orEmpty().trim().uppercase()) }
                .getOrNull()
                ?.takeIf { it != MediaTypeFilter.ALL }
        }
    }
}
