package com.example.domain.model

enum class FileCategory(val label: String) {
    ALL("All"),
    DOCUMENTS("Documents"),
    AUDIO("Audio"),
    VIDEO("Video"),
    IMAGES("Images"),
    OTHER("Other")
}

data class ArchiveFile(
    val name: String,
    val source: String? = null,
    val format: String? = null,
    val size: Long? = null,
    val title: String? = null,
    val url: String,
    val category: FileCategory = FileCategory.OTHER,
    val isPlayable: Boolean = false,
    val isPreviewablePdf: Boolean = false,
    val isDownloadable: Boolean = true,
    val duration: String? = null,
    val height: Int? = null,
    val width: Int? = null
) {
    val formattedSize: String
        get() {
            val bytes = size ?: return "Unknown size"
            if (bytes <= 0) return "0 B"
            val units = arrayOf("B", "KB", "MB", "GB", "TB")
            val digitGroups = (Math.log10(bytes.toDouble()) / Math.log10(1024.0)).toInt().coerceIn(0, units.size - 1)
            val df = String.format("%.1f", bytes / Math.pow(1024.0, digitGroups.toDouble()))
            return "$df ${units[digitGroups]}"
        }
}

val ArchiveFile.isPdf: Boolean
    get() = isPreviewablePdf || name.endsWith(".pdf", ignoreCase = true) || format?.contains("pdf", ignoreCase = true) == true

val ArchiveFile.isEpub: Boolean
    get() = name.endsWith(".epub", ignoreCase = true) || format?.contains("epub", ignoreCase = true) == true

val ArchiveFile.isMobi: Boolean
    get() = name.endsWith(".mobi", ignoreCase = true) || format?.contains("mobi", ignoreCase = true) == true

val ArchiveFile.isReaderBookFormat: Boolean
    get() = isPdf || isEpub || isMobi
