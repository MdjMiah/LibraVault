package com.example.presentation.player

import android.net.Uri
import androidx.compose.ui.graphics.Color
import java.util.Locale
import kotlin.math.abs

private val HTML_TAG_REGEX = Regex("<[^>]*>")
private val FULL_URL_REGEX = Regex("(?i)\\b(?:https?|ftp)://[^\\s<>\"'()\\[\\]{}]+")
private val EMAIL_REGEX = Regex("(?i)\\b[\\w.%+-]+@[\\w.-]+\\.[a-z]{2,}\\b")
private val SOCIAL_AND_WEB_DOMAIN_REGEX = Regex(
    "(?i)(?:www\\.)?(?:[a-z0-9-]+\\.)*(?:youtube|youtu|facebook|fb|instagram|tiktok|twitter|vimeo|dailymotion|archive|twitch|reddit|linkedin|pinterest|soundcloud|blogspot|wordpress|telegram|whatsapp|snapchat|google|yahoo|bit|tinyurl|goo)\\.(?:com|org|net|be|watch|io|tv|co|me|ly|gl|gg|in|bd|uk|info|biz|app|live|site|xyz)(?:/[^\\s<>\"'()\\[\\]{}]*)?"
)
private val GENERIC_DOMAIN_REGEX = Regex(
    "(?i)\\b(?:www\\.)?[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*\\.(?:com|org|net|io|tv|co|me|info|biz|edu|gov|uk|in|bd|pk|us|ca|de|fr|jp|ru|be|gg|ly|to|cc|xyz|app|site|live|online|stream|video)(?:/[^\\s<>\"'()\\[\\]{}]*)?"
)
private val PROTOCOL_NOISE_REGEX = Regex("(?i)\\b(?:https?|www|ftp)\\b")
private val MEDIA_EXT_REGEX = Regex(
    "(?i)\\.(?:mp4|mkv|avi|mov|webm|ogv|flv|wmv|m4v|3gp|mpeg|mpg|ts|m3u8|mp3|m4a|m4b|ogg|wav|flac|opus|ia)\\b"
)
private val TECH_TAG_REGEX = Regex(
    "(?i)\\b(?:1080p|720p|480p|360p|240p|2160p|4k|hd|uhd|fhd|x264|x265|h264|h265|hevc|avc|aac|webrip|web-dl|bluray|dvdrip|hdrip|librivox|64kb|128kb|32kb|vbr|512kb)\\b"
)
private val BRACKETED_TECH_REGEX = Regex("[\\[\\(\\{]\\s*[\\]\\)\\}]")
private val CAMEL_CASE_ASCII_REGEX = Regex("([a-z])([A-Z])")
private val SPECIAL_CHAR_REPLACE_REGEX = Regex("[^\\p{L}\\p{M}\\p{N}\\s'-]")
private val MULTI_HYPHEN_REGEX = Regex("\\s*-+\\s*")
private val MULTI_SPACE_REGEX = Regex("\\s{2,}")

/**
 * Produces a clean, human-readable video title:
 * - Strips URLs (http/https), domains (youtube.com, facebook.com, www.*, .com, .org, etc.), emails
 * - Strips file extensions (.mp4, .mkv, etc.) and technical resolution/codec noise
 * - Removes underscores and messy special characters while preserving Unicode scripts (Bengali, Arabic, Hindi, Latin, etc.)
 */
internal fun cleanWatchVideoTitle(
    raw: String?,
    fallback: String = "Archive Video"
): String {
    if (raw.isNullOrBlank()) return fallback

    val decoded = try {
        Uri.decode(raw)
    } catch (_: Exception) {
        raw
    }

    var text = decoded
        .replace(HTML_TAG_REGEX, " ")
        .replace(FULL_URL_REGEX, " ")
        .replace(EMAIL_REGEX, " ")
        .replace(SOCIAL_AND_WEB_DOMAIN_REGEX, " ")
        .replace(GENERIC_DOMAIN_REGEX, " ")
        .replace(PROTOCOL_NOISE_REGEX, " ")
        .replace(MEDIA_EXT_REGEX, " ")
        .replace("_", " ")
        .replace("+", " ")
        .replace(TECH_TAG_REGEX, " ")
        .replace(BRACKETED_TECH_REGEX, " ")
        .replace(SPECIAL_CHAR_REPLACE_REGEX, " ")
        .replace(CAMEL_CASE_ASCII_REGEX, "$1 $2")
        .replace(MULTI_HYPHEN_REGEX, " - ")
        .replace(MULTI_SPACE_REGEX, " ")
        .trim()
        .trim('-', '\'', ' ')

    // Remove stray leading/trailing lone hyphens left after domain removal
    while (text.startsWith("- ") || text.endsWith(" -")) {
        text = text.removePrefix("- ").removeSuffix(" -").trim()
    }

    // If only meaningless digits or 1-char punctuation remain, use fallback
    val hasLetter = text.any { it.isLetter() }
    if (text.isBlank() || (!hasLetter && text.length < 3)) {
        return fallback
    }

    return text
}

/**
 * Produces a clean, YouTube-style creator/channel display name:
 * - Removes URLs, https/http, youtube.com, facebook.com, and all web domains/emails
 * - Strips underscores and messy special characters
 * - Falls back gracefully to a clean collection name or "Archive Creator"
 */
internal fun cleanWatchCreatorName(
    rawCreator: String?,
    fallbackCollections: List<String> = emptyList(),
    fallback: String = "Archive Creator"
): String {
    val cleanedPrimary = rawCreator
        ?.takeIf { it.isNotBlank() }
        ?.let { sanitizeCreatorString(it) }
        ?.takeIf { !isGenericCreatorPlaceholder(it) }

    if (!cleanedPrimary.isNullOrBlank()) {
        return cleanedPrimary
    }

    // Fallback to a meaningful collection name if creator was missing or only a domain/URL
    val preferredCollection = fallbackCollections
        .firstOrNull { col ->
            col.isNotBlank() &&
                !col.startsWith("fav-", ignoreCase = true) &&
                !col.equals("opensource_movies", ignoreCase = true) &&
                !col.equals("community_video", ignoreCase = true) &&
                !col.equals("movies", ignoreCase = true)
        }
        ?.let { sanitizeCreatorString(it) }
        ?.takeIf { it.isNotBlank() && !isGenericCreatorPlaceholder(it) }

    return preferredCollection ?: fallback
}

private fun sanitizeCreatorString(raw: String): String {
    val decoded = try {
        Uri.decode(raw)
    } catch (_: Exception) {
        raw
    }

    var text = decoded
        .replace(HTML_TAG_REGEX, " ")
        .replace(FULL_URL_REGEX, " ")
        .replace(EMAIL_REGEX, " ")
        .replace(SOCIAL_AND_WEB_DOMAIN_REGEX, " ")
        .replace(GENERIC_DOMAIN_REGEX, " ")
        .replace(PROTOCOL_NOISE_REGEX, " ")
        .replace(MEDIA_EXT_REGEX, " ")
        .replace("_", " ")
        .replace("+", " ")
        .replace(SPECIAL_CHAR_REPLACE_REGEX, " ")
        .replace(CAMEL_CASE_ASCII_REGEX, "$1 $2")
        .replace(MULTI_HYPHEN_REGEX, " ")
        .replace(MULTI_SPACE_REGEX, " ")
        .trim()
        .trim('-', '\'', ' ')

    // Strip standalone platform words if the creator was literally just "YouTube" or "Facebook"
    val lower = text.lowercase(Locale.US)
    if (lower in setOf("youtube", "facebook", "fb", "vimeo", "tiktok", "instagram", "twitter", "dailymotion", "http", "https", "www")) {
        return ""
    }

    val hasLetter = text.any { it.isLetter() }
    if (!hasLetter) return ""

    // Capitalize first letter of words if entirely lowercase ASCII
    if (text.all { it.code < 128 } && text == text.lowercase(Locale.US)) {
        text = text.split(' ')
            .filter { it.isNotBlank() }
            .joinToString(" ") { word ->
                word.replaceFirstChar { ch ->
                    if (ch.isLowerCase()) ch.titlecase(Locale.US) else ch.toString()
                }
            }
    }

    return text
}

private fun isGenericCreatorPlaceholder(name: String): Boolean {
    val normalized = name.trim().lowercase(Locale.US)
    return normalized.isBlank() ||
        normalized in setOf("unknown", "none", "n a", "na", "null", "anonymous", "uploader", "user")
}

/**
 * Extracts 1-2 crisp monogram characters for the creator's circular avatar.
 */
internal fun extractCreatorInitials(cleanCreatorName: String): String {
    val parts = cleanCreatorName
        .trim()
        .split(Regex("\\s+"))
        .filter { it.isNotBlank() }

    return when {
        parts.isEmpty() -> "A"
        parts.size == 1 -> parts[0].take(2).uppercase(Locale.US)
        else -> "${parts[0].first()}${parts[1].first()}".uppercase(Locale.US)
    }
}

/**
 * Deterministic rich Studio avatar gradient pair based on creator name.
 */
internal fun creatorAvatarColors(cleanCreatorName: String): List<Color> {
    val palettes = listOf(
        listOf(Color(0xFFF5B749), Color(0xFFC97A18)), // Cinema Gold
        listOf(Color(0xFF4CC9F0), Color(0xFF2B6CB0)), // Studio Azure
        listOf(Color(0xFFFF758F), Color(0xFFC9184A)), // Crimson Rose
        listOf(Color(0xFF52B788), Color(0xFF1B7A54)), // Emerald Jade
        listOf(Color(0xFFB388FF), Color(0xFF5E35B1)), // Royal Violet
        listOf(Color(0xFFFF9F43), Color(0xFFD65108))  // Amber Sunset
    )
    val index = abs(cleanCreatorName.hashCode()) % palettes.size
    return palettes[index]
}

/**
 * Deterministic YouTube-style simulated follower count based on creator name,
 * keeping Video Player and Creator Profile counts 100% consistent and incrementing on Follow.
 */
internal fun formatCreatorFollowerCount(
    cleanCreatorName: String,
    isFollowing: Boolean = false
): String {
    val normalized = cleanCreatorName.trim().lowercase(Locale.US)
    var hash = 1125899906842597L
    for (ch in normalized) {
        hash = 31L * hash + ch.code.toLong()
    }
    val positive = abs(hash)
    val baseCount: Long = when ((positive % 10L).toInt()) {
        0, 1 -> 420L + (positive % 540L)               // 420 - 959
        2, 3, 4 -> 1_200L + (positive % 14_800L)       // 1.2K - 15.9K
        5, 6, 7 -> 16_000L + (positive % 68_000L)      // 16.0K - 83.9K
        8 -> 85_000L + (positive % 165_000L)           // 85K - 249K
        else -> 250_000L + (positive % 640_000L)       // 250K - 889K
    }
    val total = baseCount + if (isFollowing) 1L else 0L
    val formatted = when {
        total >= 1_000_000L -> String.format(Locale.US, "%.1fM", total / 1_000_000.0)
        total >= 100_000L -> "${total / 1_000L}K"
        total >= 1_000L -> String.format(Locale.US, "%.1fK", total / 1_000.0)
        else -> total.toString()
    }
    return "$formatted followers"
}
