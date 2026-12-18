package com.example.domain.model

enum class MediaTypeFilter(val label: String, val apiValue: String?) {
    ALL("All", null),
    BOOKS("Books/Texts", "texts"),
    AUDIO("Audio", "audio"),
    VIDEO("Video", "movies"),
    IMAGES("Images", "image"),
    SOFTWARE("Apps", "software"),
    COLLECTIONS("Collections", "collection")
}

enum class SortOrder(val label: String, val apiQuery: String?) {
    RELEVANCE("Best Match", null),
    MOST_DOWNLOADS("Most Downloads", "downloads desc"),
    RECENTLY_ADDED("Recently Added", "publicdate desc"),
    NEWEST_DATE("Newest Date", "date desc"),
    OLDEST_DATE("Oldest Date", "date asc")
}
