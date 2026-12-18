package com.example.core.util

import android.app.DownloadManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.net.Uri
import android.os.Environment
import android.widget.Toast
import androidx.core.content.ContextCompat
import com.example.core.config.AppSettingsRepository
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch

data class DownloadItem(
    val downloadId: Long,
    val title: String,
    val fileName: String,
    val status: Int,
    val progress: Int,
    val localUri: String? = null,
    val remoteUrl: String? = null,
    val mimeType: String? = null,
    val downloadedBytes: Long = 0L,
    val totalBytes: Long = 0L
)

class DownloadHelper(
    private val context: Context,
    private val settingsRepository: AppSettingsRepository? = null
) {

    private val appContext = context.applicationContext
    private val downloadManager = appContext.getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
    private val ioScope = CoroutineScope(Dispatchers.IO + SupervisorJob())

    /**
     * Reactive map of normalized remote URL -> verified local URI (file:// or content://)
     * for all completed downloads currently present on the user's device.
     */
    private val _downloadedLocalUris = MutableStateFlow<Map<String, String>>(emptyMap())
    val downloadedLocalUris: StateFlow<Map<String, String>> = _downloadedLocalUris.asStateFlow()

    /**
     * Reactive set of remote URLs currently running or pending in DownloadManager.
     */
    private val _inProgressUrls = MutableStateFlow<Set<String>>(emptySet())
    val inProgressUrls: StateFlow<Set<String>> = _inProgressUrls.asStateFlow()

    /**
     * Cached URL hash tags for PDFs saved inside the private LibraVaultBooks folder,
     * allowing O(1) offline lookup for books read/cached via the in-app PDF reader.
     */
    private val _offlineBookTagToUri = MutableStateFlow<Map<String, String>>(emptyMap())

    /**
     * Reactive set of lowercased Archive.org item identifiers that have at least one
     * verified completed download on this device (used for green offline card indicators).
     */
    private val _downloadedIdentifiers = MutableStateFlow<Set<String>>(emptySet())
    val downloadedIdentifiers: StateFlow<Set<String>> = _downloadedIdentifiers.asStateFlow()

    /**
     * Reactive set of normalized title keys for PDFs saved inside LibraVaultBooks,
     * so offline books opened/cached by the reader also light up green on book cards.
     */
    private val _downloadedBookTitleKeys = MutableStateFlow<Set<String>>(emptySet())
    val downloadedBookTitleKeys: StateFlow<Set<String>> = _downloadedBookTitleKeys.asStateFlow()

    private val downloadCompleteReceiver = object : BroadcastReceiver() {
        override fun onReceive(ctx: Context?, intent: Intent?) {
            if (intent?.action == DownloadManager.ACTION_DOWNLOAD_COMPLETE) {
                refreshDownloadIndexAsync()
            }
        }
    }

    init {
        registerCompletionReceiver()
        refreshDownloadIndexAsync()
    }

    private fun registerCompletionReceiver() {
        try {
            val filter = IntentFilter(DownloadManager.ACTION_DOWNLOAD_COMPLETE)
            ContextCompat.registerReceiver(
                appContext,
                downloadCompleteReceiver,
                filter,
                ContextCompat.RECEIVER_EXPORTED
            )
        } catch (_: Exception) {
            // Non-fatal; manual refresh calls still keep the index up to date
        }
    }

    fun refreshDownloadIndexAsync() {
        ioScope.launch {
            refreshDownloadIndex()
        }
    }

    /**
     * Rebuilds the in-memory index of completed & active downloads from Android's DownloadManager
     * and the local offline books directory, verifying that local files still exist on disk.
     */
    fun refreshDownloadIndex() {
        val dmItems = queryDownloadManagerOnly()
        val completedMap = LinkedHashMap<String, String>()
        val activeSet = LinkedHashSet<String>()
        val completedIds = LinkedHashSet<String>()

        for (item in dmItems) {
            val remote = item.remoteUrl?.trim()?.takeIf { it.isNotBlank() } ?: continue
            when (item.status) {
                DownloadManager.STATUS_SUCCESSFUL -> {
                    val local = item.localUri?.takeIf { isLocalUriReadable(it) }
                    if (local != null) {
                        completedMap[remote] = local
                        completedMap[normalizeUrlKey(remote)] = local
                        extractArchiveIdentifier(remote)?.let { completedIds.add(it) }
                    }
                }
                DownloadManager.STATUS_RUNNING,
                DownloadManager.STATUS_PENDING,
                DownloadManager.STATUS_PAUSED -> {
                    activeSet.add(remote)
                    activeSet.add(normalizeUrlKey(remote))
                }
            }
        }

        val bookTags = LinkedHashMap<String, String>()
        val bookTitleKeys = LinkedHashSet<String>()
        getOfflineBooksDir().listFiles()?.forEach { file ->
            if (file.isFile && file.length() > 0L && file.name.endsWith(".pdf", ignoreCase = true)) {
                val match = Regex("_([0-9a-fA-F]{6,8})\\.pdf$", RegexOption.IGNORE_CASE).find(file.name)
                val tag = match?.groupValues?.getOrNull(1)?.lowercase()
                if (!tag.isNullOrBlank()) {
                    bookTags[tag] = Uri.fromFile(file).toString()
                }
                val baseTitle = file.name
                    .removeSuffix(".pdf")
                    .replace(Regex("_[0-9a-fA-F]{6,8}$"), "")
                val key = normalizeTitleKey(baseTitle)
                if (key.isNotBlank()) {
                    bookTitleKeys.add(key)
                }
            }
        }

        _downloadedLocalUris.value = completedMap
        _inProgressUrls.value = activeSet
        _offlineBookTagToUri.value = bookTags
        _downloadedIdentifiers.value = completedIds
        _downloadedBookTitleKeys.value = bookTitleKeys
    }

    private fun extractArchiveIdentifier(remoteUrl: String): String? {
        return try {
            val path = Uri.parse(remoteUrl).path ?: return null
            val segments = path.split('/').filter { it.isNotBlank() }
            val downloadIdx = segments.indexOfFirst { it.equals("download", ignoreCase = true) }
            if (downloadIdx != -1 && downloadIdx + 1 < segments.size) {
                Uri.decode(segments[downloadIdx + 1]).trim().lowercase().takeIf { it.isNotBlank() }
            } else {
                null
            }
        } catch (_: Exception) {
            null
        }
    }

    fun normalizeTitleKey(raw: String): String {
        return raw
            .replace("+", " ")
            .replace(Regex("[^a-zA-Z0-9\\u0980-\\u09FF]"), "")
            .lowercase()
            .take(40)
    }

    private fun normalizeUrlKey(url: String): String {
        return try {
            Uri.decode(url.trim()).lowercase()
        } catch (_: Exception) {
            url.trim().lowercase()
        }
    }

    private fun urlHashTag(remoteUrl: String): String {
        return (remoteUrl.hashCode().toLong() and 0xFFFFFFFFL).toString(16).lowercase()
    }

    private fun isLocalUriReadable(localUriString: String): Boolean {
        return try {
            val uri = Uri.parse(localUriString)
            when (uri.scheme?.lowercase()) {
                "file", null -> {
                    val path = uri.path ?: return false
                    val f = java.io.File(path)
                    f.exists() && f.length() > 0L
                }
                "content" -> {
                    appContext.contentResolver.openAssetFileDescriptor(uri, "r")?.use { afd ->
                        afd.length != 0L
                    } ?: false
                }
                else -> false
            }
        } catch (_: Exception) {
            false
        }
    }

    /**
     * Resolves a verified local file/content URI if this remote URL is already downloaded on the device.
     * Returns null if not downloaded or if the local file was deleted externally.
     */
    fun resolveLocalUri(remoteUrl: String): String? {
        if (remoteUrl.isBlank()) return null
        if (!remoteUrl.startsWith("http://", ignoreCase = true) &&
            !remoteUrl.startsWith("https://", ignoreCase = true)
        ) {
            return remoteUrl.takeIf { isLocalUriReadable(it) }
        }

        val map = _downloadedLocalUris.value
        val direct = map[remoteUrl] ?: map[normalizeUrlKey(remoteUrl)]
        if (direct != null && isLocalUriReadable(direct)) {
            return direct
        }

        // Also check private offline PDF books folder via deterministic URL hash tag
        val bookUri = _offlineBookTagToUri.value[urlHashTag(remoteUrl)]
        if (bookUri != null && isLocalUriReadable(bookUri)) {
            return bookUri
        }

        return null
    }

    /**
     * Returns the verified local URI when downloaded offline, or falls back to the remote URL.
     * Ideal for ExoPlayer, Coil AsyncImage, and PDF / Image viewers.
     */
    fun resolvePlaybackUri(remoteUrl: String): String {
        return resolveLocalUri(remoteUrl) ?: remoteUrl
    }

    fun isDownloaded(remoteUrl: String): Boolean = resolveLocalUri(remoteUrl) != null

    fun isDownloading(remoteUrl: String): Boolean {
        if (remoteUrl.isBlank()) return false
        val active = _inProgressUrls.value
        return remoteUrl in active || normalizeUrlKey(remoteUrl) in active
    }

    fun enqueueDownload(title: String, url: String, filename: String): Long? {
        // Prevent duplicate downloads if already saved locally on the device
        if (isDownloaded(url)) {
            Toast.makeText(
                appContext,
                "Already downloaded — ready offline",
                Toast.LENGTH_SHORT
            ).show()
            return null
        }

        // Prevent duplicate queued downloads if already running/pending
        if (isDownloading(url)) {
            Toast.makeText(
                appContext,
                "Already downloading: $filename",
                Toast.LENGTH_SHORT
            ).show()
            return null
        }

        return try {
            val uri = Uri.parse(url)
            val wifiOnly = settingsRepository?.settings?.value?.isWifiOnlyDownload ?: false
            val request = DownloadManager.Request(uri).apply {
                setTitle(title)
                setDescription("Downloading $filename from Internet Archive")
                setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
                setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, "LibraVault/$filename")
                setAllowedOverMetered(!wifiOnly)
                setAllowedOverRoaming(!wifiOnly)
                if (wifiOnly) {
                    setAllowedNetworkTypes(DownloadManager.Request.NETWORK_WIFI)
                }
            }
            val id = downloadManager.enqueue(request)
            _inProgressUrls.value = _inProgressUrls.value + url + normalizeUrlKey(url)
            val msg = if (wifiOnly) "Queued (Wi-Fi only): $filename" else "Download started: $filename"
            Toast.makeText(appContext, msg, Toast.LENGTH_SHORT).show()
            id
        } catch (e: Exception) {
            Toast.makeText(appContext, "Failed to start download: ${e.localizedMessage}", Toast.LENGTH_LONG).show()
            null
        }
    }

    fun getOfflineBooksDir(): java.io.File {
        val baseDir = appContext.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS) ?: appContext.filesDir
        return java.io.File(baseDir, "LibraVaultBooks").apply {
            if (!exists()) mkdirs()
        }
    }

    /**
     * Builds a deterministic, filesystem-safe target PDF file for a remote book URL so
     * repeat reads open immediately from the downloaded local file.
     */
    fun getTargetBookFile(title: String, remoteUrl: String): java.io.File {
        val decodedTitle = try {
            Uri.decode(title)
        } catch (_: Exception) {
            title
        }
        val safeTitle = decodedTitle
            .replace("+", " ")
            .replace(Regex("[^a-zA-Z0-9\\u0980-\\u09FF\\s_-]"), "")
            .trim()
            .replace(Regex("\\s+"), "_")
            .take(48)
            .ifBlank { "LibraVault_Book" }
        val urlTag = (remoteUrl.hashCode().toLong() and 0xFFFFFFFFL).toString(16)
        return java.io.File(getOfflineBooksDir(), "${safeTitle}_$urlTag.pdf")
    }

    /**
     * Looks up an already-downloaded local PDF for the given remote URL—first checking our
     * persistent LibraVaultBooks folder, then completed DownloadManager entries.
     */
    fun findDownloadedBook(title: String, remoteUrl: String): java.io.File? {
        val expected = getTargetBookFile(title, remoteUrl)
        if (expected.exists() && expected.length() > 0L) {
            return expected
        }
        val urlTag = (remoteUrl.hashCode().toLong() and 0xFFFFFFFFL).toString(16)
        val matchedByTag = getOfflineBooksDir()
            .listFiles()
            ?.firstOrNull { it.isFile && it.length() > 0L && it.name.endsWith("_$urlTag.pdf") }
        if (matchedByTag != null) return matchedByTag

        // Also check if already downloaded via DownloadManager
        val dmMatch = queryDownloadManagerOnly().firstOrNull { item ->
            item.status == DownloadManager.STATUS_SUCCESSFUL &&
                item.remoteUrl == remoteUrl &&
                !item.localUri.isNullOrBlank()
        }
        val localPath = dmMatch?.localUri?.let { Uri.parse(it).path }
        if (!localPath.isNullOrBlank()) {
            val f = java.io.File(localPath)
            if (f.exists() && f.length() > 0L) return f
        }
        return null
    }

    private fun queryDownloadManagerOnly(): List<DownloadItem> {
        val list = mutableListOf<DownloadItem>()
        val query = DownloadManager.Query()
        try {
            val cursor = downloadManager.query(query)
            cursor?.use { c ->
                val idIdx = c.getColumnIndex(DownloadManager.COLUMN_ID)
                val titleIdx = c.getColumnIndex(DownloadManager.COLUMN_TITLE)
                val statusIdx = c.getColumnIndex(DownloadManager.COLUMN_STATUS)
                val uriIdx = c.getColumnIndex(DownloadManager.COLUMN_LOCAL_URI)
                val remoteUriIdx = c.getColumnIndex(DownloadManager.COLUMN_URI)
                val mimeIdx = c.getColumnIndex(DownloadManager.COLUMN_MEDIA_TYPE)
                val downloadedIdx = c.getColumnIndex(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR)
                val totalIdx = c.getColumnIndex(DownloadManager.COLUMN_TOTAL_SIZE_BYTES)

                while (c.moveToNext()) {
                    val id = c.getLong(idIdx)
                    val title = if (titleIdx != -1) c.getString(titleIdx) ?: "Download" else "Download"
                    val status = if (statusIdx != -1) c.getInt(statusIdx) else DownloadManager.STATUS_SUCCESSFUL
                    val localUri = if (uriIdx != -1) c.getString(uriIdx) else null
                    val remoteUrl = if (remoteUriIdx != -1) c.getString(remoteUriIdx) else null
                    val mimeType = if (mimeIdx != -1) c.getString(mimeIdx) else null
                    val downloaded = if (downloadedIdx != -1) c.getLong(downloadedIdx).coerceAtLeast(0L) else 0L
                    val total = if (totalIdx != -1) c.getLong(totalIdx).coerceAtLeast(0L) else 0L
                    val progress = if (total > 0) ((downloaded * 100) / total).toInt().coerceIn(0, 100) else 0

                    val rawFileName = localUri?.substringAfterLast('/')
                        ?: remoteUrl?.substringAfterLast('/')
                        ?: title

                    list.add(
                        DownloadItem(
                            downloadId = id,
                            title = title,
                            fileName = Uri.decode(rawFileName),
                            status = status,
                            progress = progress,
                            localUri = localUri,
                            remoteUrl = remoteUrl,
                            mimeType = mimeType,
                            downloadedBytes = downloaded,
                            totalBytes = total
                        )
                    )
                }
            }
        } catch (_: Exception) {}
        return list
    }

    private fun queryLocalOfflineBooks(): List<DownloadItem> {
        val dir = getOfflineBooksDir()
        val files = dir.listFiles()
            ?.filter { it.isFile && it.length() > 0L && it.name.endsWith(".pdf", ignoreCase = true) }
            ?.sortedByDescending { it.lastModified() }
            ?: return emptyList()

        return files.map { file ->
            val stableNegativeId = -(kotlin.math.abs(file.name.hashCode().toLong()) + 1000L)
            val displayTitle = file.name
                .removeSuffix(".pdf")
                .replace(Regex("_[0-9a-fA-F]{6,8}$"), "")
                .replace("_", " ")
                .trim()
                .ifBlank { file.name }
            DownloadItem(
                downloadId = stableNegativeId,
                title = displayTitle,
                fileName = file.name,
                status = DownloadManager.STATUS_SUCCESSFUL,
                progress = 100,
                localUri = Uri.fromFile(file).toString(),
                remoteUrl = null,
                mimeType = "application/pdf",
                downloadedBytes = file.length(),
                totalBytes = file.length()
            )
        }
    }

    fun queryDownloads(): List<DownloadItem> {
        val dmItems = queryDownloadManagerOnly()
        val localBooks = queryLocalOfflineBooks()
        val existingUris = dmItems.mapNotNull { it.localUri }.toSet()
        return localBooks.filterNot { it.localUri in existingUris } + dmItems
    }

    fun removeDownload(downloadId: Long): Boolean {
        val removed = if (downloadId < 0L) {
            val match = getOfflineBooksDir()
                .listFiles()
                ?.firstOrNull { file ->
                    val id = -(kotlin.math.abs(file.name.hashCode().toLong()) + 1000L)
                    id == downloadId
                }
            match?.delete() == true
        } else {
            try {
                downloadManager.remove(downloadId) > 0
            } catch (_: Exception) {
                false
            }
        }
        if (removed) {
            refreshDownloadIndexAsync()
        }
        return removed
    }

    fun retryDownload(item: DownloadItem): Long? {
        val url = item.remoteUrl ?: return null
        removeDownload(item.downloadId)
        _inProgressUrls.value = _inProgressUrls.value - url - normalizeUrlKey(url)
        return enqueueDownload(item.title, url, item.fileName)
    }

    fun openDownloadedFile(localUriString: String) {
        try {
            val intent = Intent(Intent.ACTION_VIEW).apply {
                val uri = Uri.parse(localUriString)
                val mimeType = appContext.contentResolver.getType(uri) ?: "*/*"
                setDataAndType(uri, mimeType)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            appContext.startActivity(intent)
        } catch (_: Exception) {
            Toast.makeText(appContext, "No app available to open this file", Toast.LENGTH_SHORT).show()
        }
    }
}
