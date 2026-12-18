package com.example.domain.model

import java.util.Locale
import kotlin.math.abs

/**
 * Represents a logical item/track/document that may exist in multiple format variants
 * on the Internet Archive (e.g. VBR MP3, Ogg Vorbis, 64Kbps MP3, or 720p/480p/512K MP4).
 */
data class GroupedArchiveFile(
    val id: String,
    val stem: String,
    val displayName: String,
    val category: FileCategory,
    val defaultFile: ArchiveFile,
    val variants: List<ArchiveFile>
)

/**
 * Canonical grouping utility that merges duplicate format and quality variants of the same
 * track, video, or document so quality/format derivatives never create fake duplicate playlists.
 */
object ArchiveFileGrouper {

    private val trailingQualityTokenRegex = Regex(
        pattern = """(?i)([_.\-\s]+|\()(?:ia|archive|vbr|abr|hq|lq|hi|lo|high|low|med|medium|small|large|full|mobile|web|stream|hd|sd|fhd|uhd|4k|2k|2160p|1440p|1080p|720p|540p|480p|360p|240p|\d{2,5}k(?:b|bps)?|\d+(?:\.\d+)?mbps|h\.?26[45]|x26[45]|hevc|mpeg[124]?|mp4|webm|ogv|vp[89]|av1|divx|xvid|quicktime|spectrogram|waveform|text|djvu|ocr|chp|thumb|itemimage)\)?$"""
    )

    private val leadingPathRegex = Regex("""^.*/""")

    /**
     * Extracts a normalized canonical stem from a filename by stripping extensions
     * and repeatedly stripping known Internet Archive derivative / quality / codec suffixes
     * (e.g., .ia, _512kb, _720p, _h264, _vbr, _text, _djvu).
     */
    fun getCanonicalStem(filename: String): String {
        val baseFileName = filename.replace(leadingPathRegex, "")
        val lastDot = baseFileName.lastIndexOf('.')
        val rawStem = if (lastDot > 0) baseFileName.substring(0, lastDot) else baseFileName
        var key = rawStem.trim()

        // Repeatedly strip stacked derivative suffixes (e.g. "Movie_720p_h264.ia" -> "Movie")
        var previous: String
        var guard = 0
        do {
            previous = key
            key = key.replace(trailingQualityTokenRegex, "").trimEnd('_', '-', '.', ' ')
            guard++
        } while (key != previous && key.isNotEmpty() && guard < 6)

        return key.ifEmpty { rawStem }
    }

    /**
     * Aggressive alphanumeric comparison key for matching video variants that differ only in
     * punctuation, spacing, casing, or derivative suffixes (e.g. "DuckandC1951.ia.mp4" vs
     * "Duckand_C1951_512kb.mp4" vs "Duckand C1951.ogv").
     */
    private fun normalizedComparisonKey(text: String): String {
        return text.lowercase(Locale.US).replace(Regex("[^a-z0-9]"), "")
    }

    /**
     * Parses duration strings like "09:14", "1:02:15", or raw seconds "554.2" into seconds.
     */
    private fun parseDurationSeconds(duration: String?): Double? {
        val raw = duration?.trim()?.takeIf { it.isNotBlank() } ?: return null
        raw.toDoubleOrNull()?.let { if (it > 0.0) return it }
        val parts = raw.split(':')
        if (parts.size == 2) {
            val m = parts[0].toDoubleOrNull() ?: return null
            val s = parts[1].toDoubleOrNull() ?: return null
            return m * 60.0 + s
        }
        if (parts.size == 3) {
            val h = parts[0].toDoubleOrNull() ?: return null
            val m = parts[1].toDoubleOrNull() ?: return null
            val s = parts[2].toDoubleOrNull() ?: return null
            return h * 3600.0 + m * 60.0 + s
        }
        return null
    }

    /**
     * Returns true when two video groups within the same Archive item clearly represent
     * different encodings/qualities of the same single video rather than separate episodes.
     */
    private fun areSameVideoContent(
        firstFiles: List<ArchiveFile>,
        secondFiles: List<ArchiveFile>
    ): Boolean {
        val a = firstFiles.firstOrNull() ?: return false
        val b = secondFiles.firstOrNull() ?: return false

        val aStemKey = normalizedComparisonKey(getCanonicalStem(a.name))
        val bStemKey = normalizedComparisonKey(getCanonicalStem(b.name))
        if (aStemKey.isNotEmpty() && aStemKey == bStemKey) return true

        val aTitleKey = a.title?.takeIf { it.isNotBlank() }?.let { normalizedComparisonKey(getCanonicalStem(it)) }
        val bTitleKey = b.title?.takeIf { it.isNotBlank() }?.let { normalizedComparisonKey(getCanonicalStem(it)) }
        if (!aTitleKey.isNullOrEmpty() && aTitleKey == bTitleKey) return true

        // Same duration (within 2.5s for videos >= 5s) + related stem or missing distinct episode numbers
        val durA = firstFiles.firstNotNullOfOrNull { parseDurationSeconds(it.duration) }
        val durB = secondFiles.firstNotNullOfOrNull { parseDurationSeconds(it.duration) }
        if (durA != null && durB != null && durA >= 5.0 && durB >= 5.0 && abs(durA - durB) <= 2.5) {
            val prefixOverlap = aStemKey.length >= 4 && bStemKey.length >= 4 &&
                (aStemKey.startsWith(bStemKey.take(6)) || bStemKey.startsWith(aStemKey.take(6)))
            if (prefixOverlap) return true

            // If both share identical duration and neither has a distinct trailing part/episode number
            val epNumRegex = Regex("""(?:ep|episode|part|pt|ch|chapter|vol|disc|reel|track|clip)[_.\-\s]*(\d+)|\b(\d{1,3})$""", RegexOption.IGNORE_CASE)
            val epA = epNumRegex.find(getCanonicalStem(a.name))?.groupValues?.drop(1)?.firstOrNull { it.isNotBlank() }
            val epB = epNumRegex.find(getCanonicalStem(b.name))?.groupValues?.drop(1)?.firstOrNull { it.isNotBlank() }
            if (epA == epB) return true
        }

        return false
    }

    /**
     * Preference score for format selection (higher score = better primary default).
     */
    fun getFormatScore(file: ArchiveFile): Int {
        val lowerName = file.name.lowercase(Locale.US)
        val lowerFormat = file.format.orEmpty().lowercase(Locale.US)

        return when (file.category) {
            FileCategory.AUDIO -> when {
                lowerFormat.contains("vbr mp3") || lowerName.contains("_vbr") -> 100
                lowerName.endsWith(".flac") || lowerFormat.contains("flac") -> 95
                lowerName.endsWith(".wav") || lowerFormat.contains("wav") -> 90
                lowerName.endsWith(".mp3") && !lowerName.contains("64kb") && !lowerName.contains("128kb") -> 85
                lowerName.endsWith(".m4a") || lowerFormat.contains("m4a") -> 80
                lowerName.endsWith(".m4b") || lowerFormat.contains("m4b") -> 75
                lowerFormat.contains("ogg") || lowerName.endsWith(".ogg") -> 70
                lowerFormat.contains("128kbps") || lowerName.contains("128kb") -> 55
                lowerFormat.contains("64kbps") || lowerName.contains("64kb") -> 40
                else -> 20
            }
            FileCategory.DOCUMENTS -> when {
                lowerName.endsWith(".pdf") && !lowerName.contains("_text") -> 100
                lowerName.endsWith(".pdf") || lowerFormat.contains("pdf") -> 95
                lowerName.endsWith(".epub") || lowerFormat.contains("epub") -> 90
                lowerName.endsWith(".mobi") || lowerFormat.contains("mobi") -> 80
                lowerName.endsWith(".djvu") || lowerFormat.contains("djvu") -> 60
                lowerName.endsWith(".txt") || lowerFormat.contains("text") -> 40
                else -> 20
            }
            FileCategory.VIDEO -> {
                val baseScore = when {
                    lowerName.endsWith(".mp4") && !lowerName.contains("512kb") -> 100
                    lowerFormat.contains("h.264") || lowerFormat.contains("mpeg4") -> 95
                    lowerName.endsWith(".webm") || lowerFormat.contains("webm") -> 80
                    lowerName.endsWith(".mkv") || lowerFormat.contains("mkv") -> 70
                    lowerName.endsWith(".ogv") || lowerFormat.contains("ogv") -> 60
                    lowerName.contains("512kb") || lowerFormat.contains("512kbps") -> 50
                    else -> 20
                }
                val heightBonus = when {
                    (file.height ?: 0) >= 1080 -> 15
                    (file.height ?: 0) >= 720 -> 12
                    (file.height ?: 0) >= 480 -> 8
                    else -> 0
                }
                baseScore + heightBonus
            }
            FileCategory.IMAGES -> when {
                lowerName.endsWith(".jpg") || lowerName.endsWith(".jpeg") -> 100
                lowerName.endsWith(".png") -> 95
                lowerName.endsWith(".webp") -> 90
                lowerName.endsWith(".jp2") -> 70
                else -> 40
            }
            else -> 10
        }
    }

    /**
     * User-friendly short format chip label (e.g. "MP3 (VBR)", "OGG", "64K MP3", "PDF").
     */
    fun getCleanFormatLabel(file: ArchiveFile): String {
        val lowerName = file.name.lowercase(Locale.US)
        val format = file.format.orEmpty()
        val lowerFormat = format.lowercase(Locale.US)

        return when (file.category) {
            FileCategory.AUDIO -> when {
                lowerName.contains("64kb") || lowerFormat.contains("64kbps") -> "64K MP3"
                lowerName.contains("128kb") || lowerFormat.contains("128kbps") -> "128K MP3"
                lowerFormat.contains("vbr mp3") || lowerName.contains("_vbr") -> "VBR MP3"
                lowerName.endsWith(".mp3") -> "MP3"
                lowerName.endsWith(".ogg") || lowerFormat.contains("ogg") -> "OGG"
                lowerName.endsWith(".flac") -> "FLAC"
                lowerName.endsWith(".wav") -> "WAV"
                lowerName.endsWith(".m4b") -> "M4B"
                lowerName.endsWith(".m4a") -> "M4A"
                format.isNotBlank() -> format
                else -> "Audio"
            }
            FileCategory.DOCUMENTS -> when {
                lowerName.endsWith(".epub") || lowerFormat.contains("epub") -> "EPUB"
                lowerName.endsWith(".pdf") || lowerFormat.contains("pdf") -> "PDF"
                lowerName.endsWith(".mobi") -> "MOBI"
                lowerName.endsWith(".djvu") -> "DjVu"
                lowerName.endsWith(".txt") -> "Text"
                format.isNotBlank() -> format
                else -> "Document"
            }
            FileCategory.VIDEO -> when {
                lowerName.contains("512kb") || lowerFormat.contains("512kbps") -> "512K MP4"
                lowerName.endsWith(".mp4") -> "MP4"
                lowerName.endsWith(".webm") -> "WebM"
                lowerName.endsWith(".mkv") -> "MKV"
                lowerName.endsWith(".ogv") -> "OGV"
                format.isNotBlank() -> format
                else -> "Video"
            }
            FileCategory.IMAGES -> when {
                lowerName.endsWith(".jpg") || lowerName.endsWith(".jpeg") -> "JPEG"
                lowerName.endsWith(".png") -> "PNG"
                lowerName.endsWith(".webp") -> "WebP"
                lowerName.endsWith(".jp2") -> "JP2"
                format.isNotBlank() -> format
                else -> "Image"
            }
            else -> format.ifBlank { "File" }
        }
    }

    /**
     * Detects Internet Archive internal system files and auto-generated tiny thumbnails
     * (e.g. __ia_thumb.jpg, .thumbs/ storyboard frames, item tiles, audio spectrograms)
     * that clutter user-facing file lists.
     */
    fun isSystemJunkFile(file: ArchiveFile): Boolean {
        val lowerName = file.name.lowercase(Locale.US)
        val fileNameOnly = lowerName.substringAfterLast('/')
        val lowerFormat = file.format.orEmpty().lowercase(Locale.US)

        if (fileNameOnly.startsWith("__ia")) return true
        if (lowerName.contains(".thumbs/") || lowerName.contains("/thumbs/")) return true
        if (fileNameOnly.endsWith("_thumb.jpg") || fileNameOnly.endsWith("_thumb.jpeg") || fileNameOnly.endsWith("_thumb.png")) return true
        if (fileNameOnly.endsWith("_itemimage.jpg") || fileNameOnly.endsWith("_itemimage.png")) return true
        if (fileNameOnly.endsWith("_spectrogram.png") || fileNameOnly.endsWith("_waveform.png")) return true
        if (fileNameOnly.contains("_hocr_searchtext") || fileNameOnly.contains("_hocr_pageindex") || fileNameOnly.endsWith("_hocr.html") || fileNameOnly.endsWith("_chocr.html.gz")) return true
        if (fileNameOnly.endsWith("_page_numbers.json") || fileNameOnly.endsWith("_scandata.xml") || fileNameOnly.endsWith("_abbyy.gz") || fileNameOnly.endsWith("_djvu.xml") || fileNameOnly.endsWith("_meta.xml") || fileNameOnly.endsWith("_files.xml")) return true
        if (lowerFormat.contains("item tile") || lowerFormat == "thumbnail" || lowerFormat.contains("spectrogram")) return true
        if (lowerFormat.contains("ocr search text") || lowerFormat.contains("page index") || lowerFormat == "hocr" || lowerFormat == "chocr" || lowerFormat.contains("scandata") || lowerFormat.contains("djvu xml")) return true
        if (file.source.equals("metadata", ignoreCase = true) && file.category == FileCategory.IMAGES) return true
        return false
    }

    /**
     * Groups a flat list of ArchiveFile into canonical GroupedArchiveFile items,
     * merging format/quality variants of the same file and sorting variants by quality priority.
     */
    fun groupFiles(files: List<ArchiveFile>): List<GroupedArchiveFile> {
        val cleanedFiles = files.filterNot { isSystemJunkFile(it) }.ifEmpty { files }
        val groupedMap = LinkedHashMap<String, MutableList<ArchiveFile>>()

        for (file in cleanedFiles) {
            val stem = getCanonicalStem(file.name)
            val normKey = if (file.category == FileCategory.VIDEO) {
                normalizedComparisonKey(stem).ifEmpty { stem.lowercase(Locale.US) }
            } else {
                stem.lowercase(Locale.US)
            }
            val groupKey = "${file.category.name}:$normKey"
            groupedMap.getOrPut(groupKey) { mutableListOf() }.add(file)
        }

        // Secondary merge for VIDEO groups that share identical video content (same cleaned title or same duration)
        val mergedEntries = mutableListOf<Pair<String, MutableList<ArchiveFile>>>()
        for ((key, fileList) in groupedMap) {
            val isVideoGroup = fileList.firstOrNull()?.category == FileCategory.VIDEO
            if (isVideoGroup) {
                val existingMatch = mergedEntries.firstOrNull { (_, existingList) ->
                    existingList.firstOrNull()?.category == FileCategory.VIDEO &&
                        areSameVideoContent(existingList, fileList)
                }
                if (existingMatch != null) {
                    existingMatch.second.addAll(fileList)
                    continue
                }
            }
            mergedEntries.add(key to fileList)
        }

        return mergedEntries.map { (key, fileList) ->
            // Sort variants so highest score (best default) is first
            val sortedVariants = fileList
                .distinctBy { it.url }
                .sortedWith(
                    compareByDescending<ArchiveFile> { getFormatScore(it) }
                        .thenByDescending { it.height ?: 0 }
                        .thenByDescending { it.size ?: 0L }
                )
            val defaultFile = sortedVariants.first()
            val stem = getCanonicalStem(defaultFile.name)

            // Derive user-friendly display name
            val displayName = if (!defaultFile.title.isNullOrBlank() &&
                defaultFile.title != defaultFile.name &&
                !defaultFile.title.endsWith(".mp3", ignoreCase = true) &&
                !defaultFile.title.endsWith(".ogg", ignoreCase = true)
            ) {
                defaultFile.title.trim()
            } else {
                stem
            }

            GroupedArchiveFile(
                id = key,
                stem = stem,
                displayName = displayName,
                category = defaultFile.category,
                defaultFile = defaultFile,
                variants = sortedVariants
            )
        }
    }
}

/**
 * Extension function on List<ArchiveFile> for clean call sites.
 */
fun List<ArchiveFile>.groupVariants(): List<GroupedArchiveFile> {
    return ArchiveFileGrouper.groupFiles(this)
}
