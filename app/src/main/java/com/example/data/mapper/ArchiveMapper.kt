package com.example.data.mapper

import com.example.core.config.InternetArchiveConfig
import com.example.core.util.MediaHintRegistry
import com.example.data.remote.dto.ItemMetadataDto
import com.example.data.remote.dto.MetadataFileDto
import com.example.data.remote.dto.MetadataReviewDto
import com.example.data.remote.dto.SearchDocDto
import com.example.domain.model.ArchiveFile
import com.example.domain.model.ArchiveItem
import com.example.domain.model.ArchiveReview
import com.example.domain.model.FileCategory

/**
 * Dedicated clean mapper converting raw Retrofit DTO objects into immutable Domain models.
 */
object ArchiveMapper {

    /**
     * Maps a raw SearchDocDto from advancedsearch.php to a domain ArchiveItem.
     */
    fun toDomain(dto: SearchDocDto, isBookmarked: Boolean = false): ArchiveItem {
        val identifier = dto.identifier
        val mediaType = dto.mediatype?.trim()?.takeIf { it.isNotEmpty() }
        MediaHintRegistry.remember(identifier, mediaType)
        return ArchiveItem(
            identifier = identifier,
            title = dto.title?.trim()?.takeIf { it.isNotEmpty() } ?: identifier,
            creator = dto.creator?.trim()?.takeIf { it.isNotEmpty() },
            description = dto.description?.trim()?.takeIf { it.isNotEmpty() },
            date = dto.date?.trim()?.takeIf { it.isNotEmpty() }
                ?: dto.year?.trim()?.takeIf { it.isNotEmpty() }
                ?: dto.publicdate?.trim()?.takeIf { it.isNotEmpty() },
            year = dto.year?.trim()?.takeIf { it.isNotEmpty() },
            language = null,
            mediatype = mediaType,
            collection = dto.collection.filter { it.isNotBlank() },
            subject = dto.subject.filter { it.isNotBlank() },
            downloads = dto.downloads.coerceAtLeast(0L),
            favorites = 0L,
            reviews = 0L,
            rights = null,
            licenseUrl = null,
            thumbnailUrl = InternetArchiveConfig.getThumbnailUrl(identifier),
            itemUrl = InternetArchiveConfig.getItemDetailsUrl(identifier),
            isBookmarked = isBookmarked,
            duration = formatArchiveDuration(dto.runtime)
        )
    }

    /**
     * Maps item metadata from metadata/{identifier} API to a domain ArchiveItem.
     */
    fun toDomain(
        identifier: String,
        metadataDto: ItemMetadataDto?,
        isBookmarked: Boolean = false,
        reviewsDto: List<MetadataReviewDto>? = null
    ): ArchiveItem {
        val mediaType = metadataDto?.mediatype?.trim()?.takeIf { it.isNotEmpty() }
        MediaHintRegistry.remember(identifier, mediaType)
        val parsedReviews = reviewsDto.orEmpty().mapNotNull { r ->
            val body = r.reviewBody?.replace(Regex("<[^>]*>"), " ")?.replace(Regex("\\s+"), " ")?.trim()
            val title = r.reviewTitle?.replace(Regex("<[^>]*>"), " ")?.replace(Regex("\\s+"), " ")?.trim()?.takeIf { it.isNotEmpty() }
            if (body.isNullOrEmpty() && title == null) return@mapNotNull null
            ArchiveReview(
                reviewer = r.reviewer?.trim()?.takeIf { it.isNotEmpty() } ?: "Archive User",
                title = title,
                body = body ?: title.orEmpty(),
                stars = r.stars?.trim()?.toDoubleOrNull()?.toInt()?.coerceIn(1, 5),
                date = r.reviewDate?.trim()?.take(10)?.takeIf { it.isNotEmpty() }
            )
        }
        return ArchiveItem(
            identifier = identifier,
            title = metadataDto?.title?.trim()?.takeIf { it.isNotEmpty() } ?: identifier,
            creator = metadataDto?.creator?.trim()?.takeIf { it.isNotEmpty() },
            description = metadataDto?.description?.trim()?.takeIf { it.isNotEmpty() },
            date = metadataDto?.date?.trim()?.takeIf { it.isNotEmpty() }
                ?: metadataDto?.year?.trim()?.takeIf { it.isNotEmpty() }
                ?: metadataDto?.publicdate?.trim()?.takeIf { it.isNotEmpty() },
            year = metadataDto?.year?.trim()?.takeIf { it.isNotEmpty() },
            language = metadataDto?.language?.trim()?.takeIf { it.isNotEmpty() },
            mediatype = mediaType,
            collection = metadataDto?.collection?.filter { it.isNotBlank() }.orEmpty(),
            subject = metadataDto?.subject?.filter { it.isNotBlank() }.orEmpty(),
            downloads = (metadataDto?.downloads ?: 0L).coerceAtLeast(0L),
            favorites = 0L,
            reviews = parsedReviews.size.toLong(),
            rights = metadataDto?.rights?.trim()?.takeIf { it.isNotEmpty() },
            licenseUrl = metadataDto?.licenseUrl?.trim()?.takeIf { it.isNotEmpty() },
            thumbnailUrl = InternetArchiveConfig.getThumbnailUrl(identifier),
            itemUrl = InternetArchiveConfig.getItemDetailsUrl(identifier),
            isBookmarked = isBookmarked,
            duration = formatArchiveDuration(metadataDto?.runtime),
            itemReviews = parsedReviews
        )
    }

    /**
     * Maps raw MetadataFileDto to a clean domain ArchiveFile, with category classification,
     * streamability/playability flags, and direct CDN download URL.
     */
    fun toDomain(identifier: String, fileDto: MetadataFileDto): ArchiveFile {
        val name = fileDto.name
        val format = fileDto.format.orEmpty()
        val lowerName = name.lowercase()
        val lowerFormat = format.lowercase()

        val category = determineCategory(lowerName, lowerFormat)
        val isPlayable = determinePlayability(category, lowerName)
        val isPreviewablePdf = lowerName.endsWith(".pdf") || lowerFormat.contains("pdf")

        return ArchiveFile(
            name = name,
            source = fileDto.source?.trim()?.takeIf { it.isNotEmpty() },
            format = fileDto.format?.trim()?.takeIf { it.isNotEmpty() },
            size = fileDto.size.takeIf { it > 0L },
            title = fileDto.title?.trim()?.takeIf { it.isNotEmpty() } ?: name,
            url = InternetArchiveConfig.getFileDownloadUrl(identifier, name),
            category = category,
            isPlayable = isPlayable,
            isPreviewablePdf = isPreviewablePdf,
            isDownloadable = true,
            duration = formatArchiveDuration(fileDto.length),
            height = fileDto.height?.trim()?.toDoubleOrNull()?.toInt()?.takeIf { it > 0 },
            width = fileDto.width?.trim()?.toDoubleOrNull()?.toInt()?.takeIf { it > 0 }
        )
    }

    private fun determineCategory(lowerName: String, lowerFormat: String): FileCategory {
        return when {
            lowerName.endsWith(".pdf") || lowerFormat.contains("pdf") ||
                    lowerName.endsWith(".epub") || lowerName.endsWith(".mobi") ||
                    lowerName.endsWith(".txt") || lowerName.endsWith(".djvu") ||
                    lowerFormat.contains("text") || lowerFormat.contains("djvu") -> FileCategory.DOCUMENTS

            lowerName.endsWith(".mp3") || lowerFormat.contains("mp3") ||
                    lowerName.endsWith(".ogg") || lowerFormat.contains("ogg") || lowerFormat.contains("vorbis") ||
                    lowerName.endsWith(".flac") || lowerFormat.contains("flac") ||
                    lowerName.endsWith(".wav") || lowerFormat.contains("wav") || lowerFormat.contains("wave") ||
                    lowerName.endsWith(".m4a") || lowerFormat.contains("m4a") ||
                    lowerName.endsWith(".m4b") || lowerFormat.contains("m4b") ||
                    lowerName.endsWith(".aac") || lowerFormat.contains("aac") ||
                    lowerName.endsWith(".opus") || lowerFormat.contains("opus") ||
                    lowerName.endsWith(".wma") || lowerFormat.contains("wma") ||
                    lowerFormat.contains("audio") || lowerFormat.contains("vbr mp3") -> FileCategory.AUDIO

            lowerName.endsWith(".mp4") || lowerName.endsWith(".webm") ||
                    lowerName.endsWith(".mkv") || lowerName.endsWith(".avi") ||
                    lowerName.endsWith(".mov") || lowerFormat.contains("video") ||
                    lowerFormat.contains("mpeg4") || lowerFormat.contains("h.264") -> FileCategory.VIDEO

            lowerName.endsWith(".jpg") || lowerName.endsWith(".jpeg") ||
                    lowerName.endsWith(".png") || lowerName.endsWith(".gif") ||
                    lowerName.endsWith(".jp2") || lowerName.endsWith(".webp") ||
                    lowerFormat.contains("image") || lowerFormat.contains("jpeg") -> FileCategory.IMAGES

            else -> FileCategory.OTHER
        }
    }

    private fun determinePlayability(category: FileCategory, lowerName: String): Boolean {
        if (category != FileCategory.AUDIO && category != FileCategory.VIDEO) return false
        return lowerName.endsWith(".mp3") ||
                lowerName.endsWith(".ogg") ||
                lowerName.endsWith(".wav") ||
                lowerName.endsWith(".m4a") ||
                lowerName.endsWith(".m4b") ||
                lowerName.endsWith(".flac") ||
                lowerName.endsWith(".aac") ||
                lowerName.endsWith(".mp4") ||
                lowerName.endsWith(".webm")
    }

    /**
     * Normalizes heterogeneous Internet Archive duration/runtime strings such as
     * "01:35:52", "00:12:14", "734.5", "95 min", or "1h 20m" into crisp "MM:SS" / "H:MM:SS" labels.
     */
    fun formatArchiveDuration(raw: String?): String? {
        val text = raw?.trim()?.takeIf { it.isNotEmpty() } ?: return null

        // Case 1: HH:MM:SS or MM:SS (with optional fractional seconds)
        val colonMatch = Regex("^(\\d{1,3}):(\\d{1,2})(?::(\\d{1,2}))?(?:\\.\\d+)?$").find(text)
        if (colonMatch != null) {
            val p1 = colonMatch.groupValues[1].toLongOrNull() ?: return null
            val p2 = colonMatch.groupValues[2].toLongOrNull() ?: return null
            val p3 = colonMatch.groupValues[3].takeIf { it.isNotEmpty() }?.toLongOrNull()
            val totalSeconds = if (p3 != null) p1 * 3600 + p2 * 60 + p3 else p1 * 60 + p2
            return formatSecondsToBadge(totalSeconds)
        }

        // Case 2: Pure numeric seconds (e.g. "734.22" or "3620")
        text.toDoubleOrNull()?.let { seconds ->
            val totalSeconds = seconds.toLong()
            if (totalSeconds > 0L) return formatSecondsToBadge(totalSeconds)
        }

        // Case 3: Human text like "1h 25m", "95 min", "48 minutes", "30 sec"
        val lower = text.lowercase()
        val hours = Regex("(\\d+)\\s*(?:h|hr|hrs|hour|hours)\\b").find(lower)?.groupValues?.get(1)?.toLongOrNull() ?: 0L
        val minutes = Regex("(\\d+)\\s*(?:m|min|mins|minute|minutes)\\b").find(lower)?.groupValues?.get(1)?.toLongOrNull() ?: 0L
        val seconds = Regex("(\\d+)\\s*(?:s|sec|secs|second|seconds)\\b").find(lower)?.groupValues?.get(1)?.toLongOrNull() ?: 0L
        val parsedTotal = hours * 3600 + minutes * 60 + seconds
        if (parsedTotal > 0L) {
            return formatSecondsToBadge(parsedTotal)
        }

        return null
    }

    private fun formatSecondsToBadge(totalSeconds: Long): String? {
        if (totalSeconds <= 0L) return null
        val h = totalSeconds / 3600L
        val m = (totalSeconds % 3600L) / 60L
        val s = totalSeconds % 60L
        return if (h > 0L) {
            String.format("%d:%02d:%02d", h, m, s)
        } else {
            String.format("%02d:%02d", m, s)
        }
    }
}
