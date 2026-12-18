package com.example.presentation.reader

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.pdf.PdfRenderer
import android.net.Uri
import android.os.ParcelFileDescriptor
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import android.view.WindowManager
import android.widget.Toast
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.calculatePan
import androidx.compose.foundation.gestures.calculateZoom
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.ArrowForward
import androidx.compose.material.icons.automirrored.filled.Article
import androidx.compose.material.icons.filled.Bookmark
import androidx.compose.material.icons.filled.Brush
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.DarkMode
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Download
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material.icons.filled.Fullscreen
import androidx.compose.material.icons.filled.FullscreenExit
import androidx.compose.material.icons.filled.GridView
import androidx.compose.material.icons.filled.Headphones
import androidx.compose.material.icons.filled.LightMode
import androidx.compose.material.icons.filled.MenuBook
import androidx.compose.material.icons.filled.OpenInBrowser
import androidx.compose.material.icons.filled.MoreVert
import androidx.compose.material.icons.filled.Pause
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Share
import androidx.compose.material.icons.filled.Stop
import androidx.compose.material.icons.filled.Tune
import androidx.compose.material.icons.outlined.BookmarkBorder
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.graphics.ColorMatrix
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.ArchiveMelaApplication
import com.example.ui.theme.LocalIsDarkTheme
import com.example.ui.theme.StudioStatusBarStyle
import com.example.util.DynamicImmersiveMode
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request
import java.io.File
import java.io.FileOutputStream
import java.util.Locale
import kotlin.math.abs
import kotlin.math.roundToInt

enum class ReadingTheme {
    LIGHT, NIGHT, SEPIA
}

enum class ActiveSheet {
    NONE, PAGES, OUTLINE, TTS, SETTINGS
}

data class BookmarkItem(
    val pageIndex: Int,
    val note: String,
    val timestamp: Long = System.currentTimeMillis()
)

data class DrawStroke(
    val points: List<Offset>,
    val color: Color,
    val strokeWidth: Float,
    val isHighlighter: Boolean = false
)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun PdfReaderScreen(
    identifier: String,
    title: String,
    fileUrl: String,
    onNavigateBack: () -> Unit
) {
    val context = LocalContext.current
    val app = context.applicationContext as ArchiveMelaApplication
    val pdfReaderRepository = app.pdfReaderRepository
    val documentKey = remember(identifier, fileUrl) {
        pdfReaderRepository.buildDocumentKey(identifier, fileUrl)
    }
    val coroutineScope = rememberCoroutineScope()
    val keyboardController = LocalSoftwareKeyboardController.current
    val renderMutex = remember { Mutex() }

    var isLoading by remember { mutableStateOf(true) }
    var isDownloadingBook by remember { mutableStateOf(false) }
    var downloadedBytes by remember { mutableLongStateOf(0L) }
    var totalDownloadBytes by remember { mutableLongStateOf(-1L) }
    var downloadAttempt by remember { mutableIntStateOf(0) }
    var errorMessage by remember { mutableStateOf<String?>(null) }
    var pdfRenderer by remember { mutableStateOf<PdfRenderer?>(null) }
    var fileDescriptor by remember { mutableStateOf<ParcelFileDescriptor?>(null) }
    var pageCount by remember { mutableIntStateOf(0) }
    var pageAspectRatio by remember { mutableFloatStateOf(1.414f) }
    var hasRestoredProgress by remember { mutableStateOf(false) }

    val pageBitmaps = remember { mutableStateMapOf<Int, Bitmap>() }
    val loadingPages = remember { mutableStateMapOf<Int, Boolean>() }
    val listState = rememberLazyListState()

    // Single page mode index vs Continuous scroll mode
    var isContinuousScroll by remember { mutableStateOf(true) }
    var singlePageCurrentIndex by remember { mutableIntStateOf(0) }

    // Track active page index across modes
    val currentPageIndex by remember {
        derivedStateOf {
            if (isContinuousScroll) {
                listState.firstVisibleItemIndex.coerceIn(0, (pageCount - 1).coerceAtLeast(0))
            } else {
                singlePageCurrentIndex.coerceIn(0, (pageCount - 1).coerceAtLeast(0))
            }
        }
    }

    // Classic Scrubber Navigation state
    var isDraggingSlider by remember { mutableStateOf(false) }
    var sliderPosition by remember { mutableFloatStateOf(0f) }

    // Synchronize slider position when document is scrolled
    LaunchedEffect(currentPageIndex) {
        if (!isDraggingSlider) {
            sliderPosition = currentPageIndex.toFloat()
        }
    }

    // Displayed page number (updates live in real-time as user drags slider)
    val displayedPageNum = if (isDraggingSlider) {
        (sliderPosition.roundToInt() + 1).coerceIn(1, pageCount.coerceAtLeast(1))
    } else {
        (currentPageIndex + 1).coerceIn(1, pageCount.coerceAtLeast(1))
    }

    // Reading Themes & Options (match app theme on entry; restored progress overrides if saved)
    val appIsDark = LocalIsDarkTheme.current
    var readingTheme by remember { mutableStateOf(if (appIsDark) ReadingTheme.NIGHT else ReadingTheme.LIGHT) }
    var isViewerDarkMode by remember { mutableStateOf(appIsDark) }
    var isImmersiveFullscreen by remember { mutableStateOf(false) }
    var showReaderChrome by remember { mutableStateOf(true) }
    var isSearchActive by remember { mutableStateOf(false) }
    var searchQuery by remember { mutableStateOf("") }
    var keepScreenOn by remember { mutableStateOf(false) }
    var showPageBadgeOverlays by remember { mutableStateOf(true) }

    val cleanBookTitle = remember(title) {
        val decoded = try {
            Uri.decode(title)
        } catch (_: Exception) {
            title
        }
        decoded
            .replace("+", " ")
            .replace("_", " ")
            .replace(Regex("\\s{2,}"), " ")
            .trim()
            .ifBlank { "Document" }
    }

    // Bottom tools active state
    var activeSheet by remember { mutableStateOf(ActiveSheet.NONE) }
    var isAnnotateMode by remember { mutableStateOf(false) }

    // Annotation state
    var selectedDrawColor by remember { mutableStateOf(Color(0xFFFF3B30)) }
    var isHighlighterMode by remember { mutableStateOf(false) }
    val pageAnnotations = remember { mutableStateMapOf<Int, List<DrawStroke>>() }
    var currentStrokePoints by remember { mutableStateOf<List<Offset>>(emptyList()) }

    // Bookmarks persisted in Room
    val bookmarkEntities by remember(documentKey) {
        pdfReaderRepository.observeBookmarks(documentKey)
    }.collectAsStateWithLifecycle(initialValue = emptyList())
    val bookmarks = remember(bookmarkEntities) {
        bookmarkEntities.map { BookmarkItem(pageIndex = it.pageIndex, note = it.note, timestamp = it.createdAt) }
    }
    var showAddBookmarkDialog by remember { mutableStateOf(false) }
    var bookmarkNoteInput by remember { mutableStateOf("") }
    var editingBookmark by remember { mutableStateOf<BookmarkItem?>(null) }
    var showJumpDialog by remember { mutableStateOf(false) }
    var jumpPageInput by remember { mutableStateOf("") }

    // TTS state
    var textToSpeech by remember { mutableStateOf<TextToSpeech?>(null) }
    var isTtsPlaying by remember { mutableStateOf(false) }
    var ttsSpeechRate by remember { mutableFloatStateOf(1.0f) }

    // Initialize TTS with UtteranceProgressListener so UI state syncs when speech finishes
    DisposableEffect(context) {
        var ttsInstance: TextToSpeech? = null
        ttsInstance = TextToSpeech(context) { status ->
            if (status == TextToSpeech.SUCCESS) {
                ttsInstance?.language = Locale.getDefault()
                ttsInstance?.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
                    override fun onStart(utteranceId: String?) {}
                    override fun onDone(utteranceId: String?) {
                        coroutineScope.launch(Dispatchers.Main) { isTtsPlaying = false }
                    }
                    @Deprecated("Deprecated in Java")
                    override fun onError(utteranceId: String?) {
                        coroutineScope.launch(Dispatchers.Main) { isTtsPlaying = false }
                    }
                })
            }
        }
        textToSpeech = ttsInstance
        onDispose {
            try {
                ttsInstance.stop()
                ttsInstance.shutdown()
            } catch (_: Exception) {}
        }
    }

    // Keep screen on handler
    DisposableEffect(keepScreenOn) {
        val activity = context as? Activity
        if (keepScreenOn) {
            activity?.window?.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        } else {
            activity?.window?.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        }
        onDispose {
            activity?.window?.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        }
    }

    DynamicImmersiveMode(enabled = isImmersiveFullscreen)

    // Clean up PDF resources safely
    DisposableEffect(Unit) {
        onDispose {
            pageBitmaps.clear()
            try {
                pdfRenderer?.close()
                fileDescriptor?.close()
            } catch (_: Exception) {}
        }
    }

    // Download-first book loader: checks persistent offline library first, downloads with
    // live progress if needed, then opens the downloaded local file in the PDF reader.
    LaunchedEffect(fileUrl, downloadAttempt) {
        isLoading = true
        isDownloadingBook = false
        downloadedBytes = 0L
        totalDownloadBytes = -1L
        errorMessage = null
        hasRestoredProgress = false
        withContext(Dispatchers.IO) {
            var freshlyDownloadedFile: File? = null
            try {
                val pfd: ParcelFileDescriptor = when {
                    fileUrl.startsWith("content://") -> {
                        context.contentResolver.openFileDescriptor(Uri.parse(fileUrl), "r")
                            ?: throw Exception("Unable to open local file.")
                    }
                    fileUrl.startsWith("file://") -> {
                        val path = Uri.parse(fileUrl).path ?: throw Exception("Invalid file path.")
                        ParcelFileDescriptor.open(File(path), ParcelFileDescriptor.MODE_READ_ONLY)
                    }
                    else -> {
                        val existingBook = app.downloadHelper.findDownloadedBook(cleanBookTitle, fileUrl)
                        val bookFile: File = if (existingBook != null && existingBook.exists() && existingBook.length() > 0L) {
                            existingBook
                        } else {
                            val targetFile = app.downloadHelper.getTargetBookFile(cleanBookTitle, fileUrl)
                            val partFile = File(targetFile.parentFile, "${targetFile.name}.part")
                            withContext(Dispatchers.Main) {
                                isDownloadingBook = true
                                downloadedBytes = 0L
                                totalDownloadBytes = -1L
                            }
                            try {
                                val client = OkHttpClient.Builder()
                                    .followRedirects(true)
                                    .followSslRedirects(true)
                                    .build()
                                val request = Request.Builder().url(fileUrl).build()
                                client.newCall(request).execute().use { response ->
                                    if (!response.isSuccessful) {
                                        partFile.delete()
                                        withContext(Dispatchers.Main) {
                                            isDownloadingBook = false
                                            isLoading = false
                                            errorMessage = "HTTP ${response.code}: Unable to download book."
                                        }
                                        return@withContext
                                    }

                                    val body = response.body ?: throw Exception("Empty response body")
                                    val contentLength = body.contentLength()
                                    withContext(Dispatchers.Main) {
                                        totalDownloadBytes = contentLength
                                    }

                                    var bytesCopied = 0L
                                    var lastUpdateTime = System.currentTimeMillis()
                                    var lastReportedBytes = 0L
                                    val buffer = ByteArray(8192)

                                    body.byteStream().use { input ->
                                        FileOutputStream(partFile).use { output ->
                                            var bytesRead: Int
                                            while (input.read(buffer).also { bytesRead = it } != -1) {
                                                coroutineContext.ensureActive()
                                                output.write(buffer, 0, bytesRead)
                                                bytesCopied += bytesRead
                                                val now = System.currentTimeMillis()
                                                if (now - lastUpdateTime >= 80L || bytesCopied - lastReportedBytes >= 65536L) {
                                                    val snapshot = bytesCopied
                                                    lastUpdateTime = now
                                                    lastReportedBytes = snapshot
                                                    withContext(Dispatchers.Main) {
                                                        downloadedBytes = snapshot
                                                    }
                                                }
                                            }
                                            output.flush()
                                        }
                                    }

                                    withContext(Dispatchers.Main) {
                                        downloadedBytes = bytesCopied
                                    }

                                    if (bytesCopied <= 0L) {
                                        partFile.delete()
                                        throw Exception("Downloaded file is empty.")
                                    }
                                }

                                if (targetFile.exists()) targetFile.delete()
                                if (!partFile.renameTo(targetFile)) {
                                    partFile.copyTo(targetFile, overwrite = true)
                                    partFile.delete()
                                }
                                freshlyDownloadedFile = targetFile
                                app.downloadHelper.refreshDownloadIndexAsync()
                                withContext(Dispatchers.Main) {
                                    isDownloadingBook = false
                                }
                                targetFile
                            } catch (ce: CancellationException) {
                                partFile.delete()
                                throw ce
                            } catch (e: Exception) {
                                partFile.delete()
                                throw e
                            }
                        }
                        ParcelFileDescriptor.open(bookFile, ParcelFileDescriptor.MODE_READ_ONLY)
                    }
                }

                val renderer = try {
                    PdfRenderer(pfd)
                } catch (e: Exception) {
                    try {
                        pfd.close()
                    } catch (_: Exception) {}
                    freshlyDownloadedFile?.delete()
                    throw e
                }

                var measuredRatio = 1.414f
                if (renderer.pageCount > 0) {
                    renderMutex.withLock {
                        val firstPage = renderer.openPage(0)
                        val r = firstPage.height.toFloat() / firstPage.width.toFloat()
                        if (r in 0.3f..4.0f) {
                            measuredRatio = r
                        }
                        firstPage.close()
                    }
                }

                val savedProgress = pdfReaderRepository.getReadingProgress(documentKey)

                // Immediately record that this book has been opened/read so item read badges update live
                if (renderer.pageCount > 0) {
                    val initialPage = savedProgress?.lastPageIndex?.coerceIn(0, renderer.pageCount - 1) ?: 0
                    pdfReaderRepository.saveReadingProgress(
                        documentKey = documentKey,
                        identifier = identifier,
                        title = title,
                        fileUrl = fileUrl,
                        lastPageIndex = initialPage,
                        totalPages = renderer.pageCount,
                        isDarkMode = savedProgress?.isDarkMode ?: isViewerDarkMode,
                        isContinuousScroll = savedProgress?.isContinuousScroll ?: isContinuousScroll
                    )
                }

                withContext(Dispatchers.Main) {
                    fileDescriptor = pfd
                    pdfRenderer = renderer
                    pageCount = renderer.pageCount
                    pageAspectRatio = measuredRatio
                    if (savedProgress != null && renderer.pageCount > 0) {
                        val restoredPage = savedProgress.lastPageIndex.coerceIn(0, renderer.pageCount - 1)
                        isViewerDarkMode = savedProgress.isDarkMode
                        readingTheme = if (savedProgress.isDarkMode) ReadingTheme.NIGHT else ReadingTheme.LIGHT
                        isContinuousScroll = savedProgress.isContinuousScroll
                        singlePageCurrentIndex = restoredPage
                        sliderPosition = restoredPage.toFloat()
                        if (savedProgress.isContinuousScroll && restoredPage > 0) {
                            listState.scrollToItem(restoredPage)
                        }
                    }
                    hasRestoredProgress = true
                    isDownloadingBook = false
                    isLoading = false
                }
            } catch (ce: CancellationException) {
                throw ce
            } catch (e: Exception) {
                withContext(Dispatchers.Main) {
                    isDownloadingBook = false
                    isLoading = false
                    errorMessage = "Unable to open this PDF: ${e.localizedMessage}"
                }
            }
        }
    }

    // Persist reading progress & viewer preferences (debounced)
    LaunchedEffect(currentPageIndex, pageCount, isViewerDarkMode, isContinuousScroll, hasRestoredProgress) {
        if (hasRestoredProgress && pageCount > 0) {
            delay(400)
            pdfReaderRepository.saveReadingProgress(
                documentKey = documentKey,
                identifier = identifier,
                title = title,
                fileUrl = fileUrl,
                lastPageIndex = currentPageIndex,
                totalPages = pageCount,
                isDarkMode = isViewerDarkMode,
                isContinuousScroll = isContinuousScroll
            )
        }
    }

    // Thread-safe & memory-bounded page bitmap renderer
    fun renderPageBitmap(index: Int, maxWidthPx: Int = 1440) {
        if (pageBitmaps[index] != null || loadingPages[index] == true) return
        loadingPages[index] = true
        coroutineScope.launch(Dispatchers.IO) {
            try {
                val renderer = pdfRenderer
                if (renderer != null && index in 0 until renderer.pageCount) {
                    val bitmap = renderMutex.withLock {
                        val page = renderer.openPage(index)
                        try {
                            val targetWidth = (page.width * 2).coerceIn(400, maxWidthPx)
                            val scale = targetWidth.toFloat() / page.width.coerceAtLeast(1)
                            val targetHeight = (page.height * scale).roundToInt().coerceAtLeast(1)
                            val bmp = Bitmap.createBitmap(targetWidth, targetHeight, Bitmap.Config.ARGB_8888)
                            bmp.eraseColor(android.graphics.Color.WHITE)
                            page.render(bmp, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
                            bmp
                        } finally {
                            page.close()
                        }
                    }
                    withContext(Dispatchers.Main) {
                        // Evict pages farthest from viewport to prevent OutOfMemoryError on large books
                        val maxCachedPages = 14
                        if (pageBitmaps.size >= maxCachedPages) {
                            val farthestKey = pageBitmaps.keys.maxByOrNull { abs(it - currentPageIndex) }
                            if (farthestKey != null && farthestKey != index) {
                                pageBitmaps.remove(farthestKey)
                            }
                        }
                        pageBitmaps[index] = bitmap
                        loadingPages[index] = false
                    }
                } else {
                    withContext(Dispatchers.Main) { loadingPages[index] = false }
                }
            } catch (_: Exception) {
                withContext(Dispatchers.Main) {
                    loadingPages[index] = false
                }
            }
        }
    }

    // Navigation jump helper
    fun navigateToPage(targetPage: Int) {
        val safeIndex = targetPage.coerceIn(0, (pageCount - 1).coerceAtLeast(0))
        sliderPosition = safeIndex.toFloat()
        coroutineScope.launch {
            if (isContinuousScroll) {
                listState.scrollToItem(safeIndex)
            } else {
                singlePageCurrentIndex = safeIndex
            }
        }
    }

    val isEffectiveDarkMode = isViewerDarkMode || readingTheme == ReadingTheme.NIGHT

    // Color filter for night/sepia
    val pageColorFilter = remember(isEffectiveDarkMode, readingTheme) {
        if (isEffectiveDarkMode) {
            val matrix = floatArrayOf(
                -1f,  0f,  0f,  0f, 255f,
                 0f, -1f,  0f,  0f, 255f,
                 0f,  0f, -1f,  0f, 255f,
                 0f,  0f,  0f,  1f,   0f
            )
            ColorFilter.colorMatrix(ColorMatrix(matrix))
        } else when (readingTheme) {
            ReadingTheme.SEPIA -> {
                val matrix = floatArrayOf(
                    0.393f, 0.769f, 0.189f, 0f, 0f,
                    0.349f, 0.686f, 0.168f, 0f, 0f,
                    0.272f, 0.534f, 0.131f, 0f, 0f,
                    0f,     0f,     0f,     1f, 0f
                )
                ColorFilter.colorMatrix(ColorMatrix(matrix))
            }
            else -> null
        }
    }

    val screenBgColor = if (isEffectiveDarkMode) {
        Color(0xFF0A0D14) // Midnight Obsidian
    } else when (readingTheme) {
        ReadingTheme.SEPIA -> Color(0xFFF3E5C8) // Antique Vellum
        else -> Color(0xFFF5EFE3) // Sunlit Archival Parchment
    }

    val barBgColor = if (isEffectiveDarkMode) {
        Color(0xFF131824) // Velvet Obsidian Slate
    } else when (readingTheme) {
        ReadingTheme.SEPIA -> Color(0xFFFBF2DE) // Gilded Parchment
        else -> Color(0xFFFFFDF9) // Crisp Gallery Ivory
    }

    val barBorderColor = if (isEffectiveDarkMode) {
        Color(0xFF2B354C)
    } else when (readingTheme) {
        ReadingTheme.SEPIA -> Color(0xFFD9BE91)
        else -> Color(0xFFDECBA8)
    }

    val contentTextColor = if (isEffectiveDarkMode) {
        Color(0xFFF3EFE6)
    } else when (readingTheme) {
        ReadingTheme.SEPIA -> Color(0xFF3A2416)
        else -> Color(0xFF1A1510)
    }

    val readerAccentColor = if (isEffectiveDarkMode) {
        Color(0xFFF5B749) // Luminous Sovereign Gold
    } else when (readingTheme) {
        ReadingTheme.SEPIA -> Color(0xFFA85A00) // Burnished Amber
        else -> Color(0xFFC26C08) // Royal Sovereign Gold
    }

    val readerAccentContainer = if (isEffectiveDarkMode) {
        Color(0xFF3B280A)
    } else when (readingTheme) {
        ReadingTheme.SEPIA -> Color(0xFFF4D9A7)
        else -> Color(0xFFFDE6B8)
    }

    val isCurrentPageBookmarked = bookmarks.any { it.pageIndex == currentPageIndex }
    val chromeVisible = showReaderChrome || isSearchActive || isAnnotateMode || isLoading || errorMessage != null
    val readingProgressPct = if (pageCount > 0) {
        ((displayedPageNum.toFloat() / pageCount.toFloat()) * 100f).roundToInt().coerceIn(0, 100)
    } else 0

    StudioStatusBarStyle(darkIcons = !isEffectiveDarkMode)

    Scaffold(
        containerColor = screenBgColor,
        contentColor = contentTextColor,
        topBar = {
            AnimatedVisibility(
                visible = chromeVisible,
                enter = slideInVertically { -it } + fadeIn(),
                exit = slideOutVertically { -it } + fadeOut()
            ) {
                Surface(
                    color = barBgColor,
                    shadowElevation = if (isEffectiveDarkMode) 0.dp else 2.dp
                ) {
                    Column {
                        if (isSearchActive) {
                            TopAppBar(
                                navigationIcon = {
                                    IconButton(onClick = {
                                        isSearchActive = false
                                        searchQuery = ""
                                    }) {
                                        Icon(
                                            imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                                            contentDescription = "Close Search",
                                            tint = contentTextColor
                                        )
                                    }
                                },
                                title = {
                                    val executeSearchJump: () -> Unit = {
                                        val trimmed = searchQuery.trim()
                                        val targetPageNum = trimmed.toIntOrNull()
                                        if (targetPageNum != null && targetPageNum in 1..pageCount) {
                                            navigateToPage(targetPageNum - 1)
                                            keyboardController?.hide()
                                            isSearchActive = false
                                            searchQuery = ""
                                        } else if (trimmed.isNotEmpty()) {
                                            val matchedBookmark = bookmarks.firstOrNull {
                                                it.note.contains(trimmed, ignoreCase = true)
                                            }
                                            if (matchedBookmark != null) {
                                                navigateToPage(matchedBookmark.pageIndex)
                                                keyboardController?.hide()
                                                isSearchActive = false
                                                searchQuery = ""
                                            } else {
                                                Toast.makeText(
                                                    context,
                                                    "Enter a page number (1–$pageCount) or bookmark note",
                                                    Toast.LENGTH_SHORT
                                                ).show()
                                            }
                                        }
                                    }

                                    OutlinedTextField(
                                        value = searchQuery,
                                        onValueChange = { searchQuery = it },
                                        placeholder = { Text("Jump to page (1–$pageCount) or bookmark…") },
                                        singleLine = true,
                                        keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search),
                                        keyboardActions = KeyboardActions(onSearch = { executeSearchJump() }),
                                        modifier = Modifier.fillMaxWidth(),
                                        colors = OutlinedTextFieldDefaults.colors(
                                            focusedBorderColor = Color.Transparent,
                                            unfocusedBorderColor = Color.Transparent,
                                            focusedTextColor = contentTextColor,
                                            unfocusedTextColor = contentTextColor,
                                            cursorColor = readerAccentColor
                                        )
                                    )
                                },
                                actions = {
                                    if (searchQuery.isNotEmpty()) {
                                        IconButton(onClick = { searchQuery = "" }) {
                                            Icon(Icons.Default.Close, contentDescription = "Clear Search", tint = contentTextColor)
                                        }
                                    }
                                },
                                colors = TopAppBarDefaults.topAppBarColors(
                                    containerColor = barBgColor,
                                    titleContentColor = contentTextColor,
                                    navigationIconContentColor = contentTextColor,
                                    actionIconContentColor = contentTextColor
                                )
                            )
                        } else {
                            TopAppBar(
                                navigationIcon = {
                                    IconButton(onClick = onNavigateBack) {
                                        Icon(
                                            imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                                            contentDescription = "Back",
                                            tint = contentTextColor
                                        )
                                    }
                                },
                                title = {
                                    Column(verticalArrangement = Arrangement.spacedBy(1.dp)) {
                                        Text(
                                            text = cleanBookTitle,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis,
                                            style = MaterialTheme.typography.titleMedium,
                                            fontWeight = FontWeight.Bold,
                                            color = contentTextColor
                                        )
                                        if (pageCount > 0) {
                                            Text(
                                                text = "Page $displayedPageNum of $pageCount • $readingProgressPct%",
                                                maxLines = 1,
                                                style = MaterialTheme.typography.labelSmall,
                                                fontWeight = FontWeight.Medium,
                                                color = readerAccentColor
                                            )
                                        }
                                    }
                                },
                                actions = {
                                    // 1. Search Icon
                                    IconButton(onClick = { isSearchActive = true }) {
                                        Icon(
                                            imageVector = Icons.Default.Search,
                                            contentDescription = "Search",
                                            tint = contentTextColor
                                        )
                                    }

                                    // 2. Sovereign Gold Bookmark Icon
                                    if (pageCount > 0) {
                                        IconButton(onClick = {
                                            if (isCurrentPageBookmarked) {
                                                coroutineScope.launch {
                                                    pdfReaderRepository.removeBookmark(documentKey, currentPageIndex)
                                                }
                                            } else {
                                                bookmarkNoteInput = "Page ${currentPageIndex + 1}"
                                                showAddBookmarkDialog = true
                                            }
                                        }) {
                                            Icon(
                                                imageVector = if (isCurrentPageBookmarked) Icons.Default.Bookmark else Icons.Outlined.BookmarkBorder,
                                                contentDescription = "Bookmark",
                                                tint = if (isCurrentPageBookmarked) readerAccentColor else contentTextColor
                                            )
                                        }
                                    }

                                    // 3. Overflow Menu (Three dots ⋮)
                                    Box {
                                        var showOverflowMenu by remember { mutableStateOf(false) }

                                        IconButton(onClick = { showOverflowMenu = true }) {
                                            Icon(
                                                imageVector = Icons.Default.MoreVert,
                                                contentDescription = "More Options",
                                                tint = contentTextColor
                                            )
                                        }

                                        DropdownMenu(
                                            expanded = showOverflowMenu,
                                            onDismissRequest = { showOverflowMenu = false }
                                        ) {
                                            DropdownMenuItem(
                                                text = { Text("Share Document") },
                                                leadingIcon = { Icon(Icons.Default.Share, contentDescription = null) },
                                                onClick = {
                                                    showOverflowMenu = false
                                                    val share = Intent(Intent.ACTION_SEND).apply {
                                                        type = "text/plain"
                                                        putExtra(Intent.EXTRA_TEXT, fileUrl)
                                                    }
                                                    context.startActivity(Intent.createChooser(share, "Share PDF URL"))
                                                }
                                            )
                                            DropdownMenuItem(
                                                text = { Text("Open in Browser") },
                                                leadingIcon = { Icon(Icons.Default.OpenInBrowser, contentDescription = null) },
                                                onClick = {
                                                    showOverflowMenu = false
                                                    val intent = Intent(Intent.ACTION_VIEW, Uri.parse(fileUrl))
                                                    context.startActivity(intent)
                                                }
                                            )
                                            DropdownMenuItem(
                                                text = { Text(if (isImmersiveFullscreen) "Exit Fullscreen" else "Enter Fullscreen") },
                                                leadingIcon = {
                                                    Icon(
                                                        if (isImmersiveFullscreen) Icons.Default.FullscreenExit else Icons.Default.Fullscreen,
                                                        contentDescription = null
                                                    )
                                                },
                                                onClick = {
                                                    showOverflowMenu = false
                                                    isImmersiveFullscreen = !isImmersiveFullscreen
                                                }
                                            )
                                        }
                                    }
                                },
                                colors = TopAppBarDefaults.topAppBarColors(
                                    containerColor = barBgColor,
                                    titleContentColor = contentTextColor,
                                    navigationIconContentColor = contentTextColor,
                                    actionIconContentColor = contentTextColor
                                )
                            )
                        }
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(1.dp)
                                .background(barBorderColor.copy(alpha = 0.65f))
                        )
                    }
                }
            }
        },
        bottomBar = {
            AnimatedVisibility(
                visible = pageCount > 0 && chromeVisible,
                enter = slideInVertically { it } + fadeIn(),
                exit = slideOutVertically { it } + fadeOut()
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(Color.Transparent)
                ) {
                    // Floating Annotation Toolbar when Annotate mode is active
                    AnimatedVisibility(
                        visible = isAnnotateMode,
                        enter = slideInVertically { it } + fadeIn(),
                        exit = slideOutVertically { it } + fadeOut()
                    ) {
                        Surface(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 16.dp, vertical = 6.dp),
                            shape = RoundedCornerShape(20.dp),
                            color = barBgColor,
                            border = BorderStroke(1.dp, barBorderColor),
                            shadowElevation = 6.dp
                        ) {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(horizontal = 12.dp, vertical = 8.dp),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                // Pen / Highlighter toggle
                                Row(
                                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Surface(
                                        shape = RoundedCornerShape(12.dp),
                                        color = if (!isHighlighterMode) readerAccentContainer else Color.Transparent,
                                        modifier = Modifier.clickable { isHighlighterMode = false }
                                    ) {
                                        Icon(
                                            Icons.Default.Edit,
                                            contentDescription = "Pen",
                                            modifier = Modifier.padding(8.dp).size(20.dp),
                                            tint = if (!isHighlighterMode) readerAccentColor else contentTextColor
                                        )
                                    }
                                    Surface(
                                        shape = RoundedCornerShape(12.dp),
                                        color = if (isHighlighterMode) readerAccentContainer else Color.Transparent,
                                        modifier = Modifier.clickable { isHighlighterMode = true }
                                    ) {
                                        Icon(
                                            Icons.Default.Brush,
                                            contentDescription = "Highlighter",
                                            modifier = Modifier.padding(8.dp).size(20.dp),
                                            tint = if (isHighlighterMode) readerAccentColor else contentTextColor
                                        )
                                    }
                                }

                                // Color Palette
                                Row(
                                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    listOf(
                                        Color(0xFFFF3B30), // Red
                                        Color(0xFF007AFF), // Blue
                                        Color(0xFF34C759), // Green
                                        Color(0xFFFFCC00), // Yellow
                                        Color(0xFF1C1C1E)  // Black
                                    ).forEach { color ->
                                        Box(
                                            modifier = Modifier
                                                .size(24.dp)
                                                .clip(CircleShape)
                                                .background(color)
                                                .border(
                                                    width = if (selectedDrawColor == color) 2.5.dp else 0.dp,
                                                    color = if (selectedDrawColor == color) readerAccentColor else Color.Transparent,
                                                    shape = CircleShape
                                                )
                                                .clickable { selectedDrawColor = color }
                                        )
                                    }
                                }

                                // Clear page annotations & Close
                                Row(
                                    horizontalArrangement = Arrangement.spacedBy(4.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    IconButton(
                                        onClick = { pageAnnotations.remove(currentPageIndex) },
                                        modifier = Modifier.size(32.dp)
                                    ) {
                                        Icon(
                                            Icons.Default.Delete,
                                            contentDescription = "Clear Current Page Annotations",
                                            tint = MaterialTheme.colorScheme.error,
                                            modifier = Modifier.size(18.dp)
                                        )
                                    }
                                    IconButton(
                                        onClick = { isAnnotateMode = false },
                                        modifier = Modifier.size(32.dp)
                                    ) {
                                        Icon(
                                            Icons.Default.Close,
                                            contentDescription = "Close Annotation",
                                            tint = contentTextColor,
                                            modifier = Modifier.size(18.dp)
                                        )
                                    }
                                }
                            }
                        }
                    }

                    // 1. Sovereign Gold Floating Page Scrubber Capsule
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 16.dp),
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        // Clickable Gold-Tinted Page Indicator Pill (tap to jump to any page)
                        Surface(
                            onClick = { showJumpDialog = true },
                            shape = RoundedCornerShape(50),
                            color = readerAccentContainer,
                            border = BorderStroke(1.dp, readerAccentColor.copy(alpha = 0.38f)),
                            shadowElevation = 2.dp
                        ) {
                            Text(
                                text = "Page $displayedPageNum of $pageCount",
                                style = MaterialTheme.typography.labelMedium,
                                fontWeight = FontWeight.Bold,
                                color = if (isEffectiveDarkMode) readerAccentColor else contentTextColor,
                                modifier = Modifier.padding(horizontal = 14.dp, vertical = 5.dp)
                            )
                        }

                        Spacer(modifier = Modifier.height(6.dp))

                        // Sleek Studio Scrubber Capsule with quick prev/next step controls
                        Surface(
                            shape = RoundedCornerShape(22.dp),
                            color = barBgColor,
                            border = BorderStroke(1.dp, barBorderColor),
                            shadowElevation = if (isEffectiveDarkMode) 2.dp else 4.dp,
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(44.dp)
                        ) {
                            Row(
                                modifier = Modifier
                                    .fillMaxSize()
                                    .padding(horizontal = 6.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                IconButton(
                                    onClick = { if (currentPageIndex > 0) navigateToPage(currentPageIndex - 1) },
                                    enabled = currentPageIndex > 0,
                                    modifier = Modifier.size(34.dp)
                                ) {
                                    Icon(
                                        imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                                        contentDescription = "Previous page",
                                        tint = if (currentPageIndex > 0) contentTextColor else contentTextColor.copy(alpha = 0.28f),
                                        modifier = Modifier.size(16.dp)
                                    )
                                }

                                Box(
                                    modifier = Modifier
                                        .weight(1f)
                                        .padding(horizontal = 6.dp),
                                    contentAlignment = Alignment.Center
                                ) {
                                    ClassicScrubberSlider(
                                        value = sliderPosition,
                                        onValueChange = { newValue ->
                                            isDraggingSlider = true
                                            sliderPosition = newValue
                                        },
                                        onValueChangeFinished = {
                                            val target = sliderPosition.roundToInt().coerceIn(0, (pageCount - 1).coerceAtLeast(0))
                                            isDraggingSlider = false
                                            navigateToPage(target)
                                        },
                                        valueRange = 0f..(if (pageCount > 1) (pageCount - 1).toFloat() else 1f),
                                        activeColor = readerAccentColor,
                                        inactiveColor = barBorderColor.copy(alpha = if (isEffectiveDarkMode) 0.9f else 0.75f),
                                        thumbColor = readerAccentColor,
                                        thumbRadius = 8.5.dp,
                                        trackHeight = 3.5.dp
                                    )
                                }

                                IconButton(
                                    onClick = { if (currentPageIndex < pageCount - 1) navigateToPage(currentPageIndex + 1) },
                                    enabled = currentPageIndex < pageCount - 1,
                                    modifier = Modifier.size(34.dp)
                                ) {
                                    Icon(
                                        imageVector = Icons.AutoMirrored.Filled.ArrowForward,
                                        contentDescription = "Next page",
                                        tint = if (currentPageIndex < pageCount - 1) contentTextColor else contentTextColor.copy(alpha = 0.28f),
                                        modifier = Modifier.size(16.dp)
                                    )
                                }
                            }
                        }
                    }

                    Spacer(modifier = Modifier.height(8.dp))

                    // 2. Studio Bottom Reading Toolbar (Pages, Outline, Annotate, Theme, TTS, Settings)
                    Surface(
                        shape = RoundedCornerShape(topStart = 24.dp, topEnd = 24.dp),
                        color = barBgColor,
                        border = BorderStroke(1.dp, barBorderColor.copy(alpha = 0.8f)),
                        shadowElevation = 8.dp,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .navigationBarsPadding()
                                .padding(horizontal = 6.dp, vertical = 8.dp),
                            horizontalArrangement = Arrangement.SpaceAround,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            // Tool 1: Pages
                            BottomToolItem(
                                icon = Icons.Default.GridView,
                                label = "Pages",
                                isSelected = activeSheet == ActiveSheet.PAGES,
                                isNightMode = isEffectiveDarkMode,
                                accentColor = readerAccentColor,
                                textColor = contentTextColor,
                                onClick = { activeSheet = ActiveSheet.PAGES }
                            )

                            // Tool 2: Outline
                            BottomToolItem(
                                icon = Icons.AutoMirrored.Filled.Article,
                                label = "Outline",
                                isSelected = activeSheet == ActiveSheet.OUTLINE,
                                isNightMode = isEffectiveDarkMode,
                                accentColor = readerAccentColor,
                                textColor = contentTextColor,
                                onClick = { activeSheet = ActiveSheet.OUTLINE }
                            )

                            // Tool 3: Annotate
                            BottomToolItem(
                                icon = Icons.Default.Edit,
                                label = "Annotate",
                                isSelected = isAnnotateMode,
                                isNightMode = isEffectiveDarkMode,
                                accentColor = readerAccentColor,
                                textColor = contentTextColor,
                                onClick = { isAnnotateMode = !isAnnotateMode }
                            )

                            // Tool 4: Quick 3-Theme Reading Cycle (Light -> Sepia -> Night)
                            val themeLabel = when {
                                isEffectiveDarkMode -> "Night"
                                readingTheme == ReadingTheme.SEPIA -> "Sepia"
                                else -> "Light"
                            }
                            BottomToolItem(
                                icon = if (isEffectiveDarkMode) Icons.Default.DarkMode else Icons.Default.LightMode,
                                label = themeLabel,
                                isSelected = isEffectiveDarkMode || readingTheme == ReadingTheme.SEPIA,
                                isNightMode = isEffectiveDarkMode,
                                accentColor = readerAccentColor,
                                textColor = contentTextColor,
                                onClick = {
                                    when {
                                        !isEffectiveDarkMode && readingTheme == ReadingTheme.LIGHT -> {
                                            readingTheme = ReadingTheme.SEPIA
                                            isViewerDarkMode = false
                                        }
                                        !isEffectiveDarkMode && readingTheme == ReadingTheme.SEPIA -> {
                                            readingTheme = ReadingTheme.NIGHT
                                            isViewerDarkMode = true
                                        }
                                        else -> {
                                            readingTheme = ReadingTheme.LIGHT
                                            isViewerDarkMode = false
                                        }
                                    }
                                }
                            )

                            // Tool 5: TTS
                            BottomToolItem(
                                icon = Icons.Default.Headphones,
                                label = "TTS",
                                isSelected = activeSheet == ActiveSheet.TTS || isTtsPlaying,
                                isNightMode = isEffectiveDarkMode,
                                accentColor = readerAccentColor,
                                textColor = contentTextColor,
                                onClick = { activeSheet = ActiveSheet.TTS }
                            )

                            // Tool 6: Settings
                            BottomToolItem(
                                icon = Icons.Default.Tune,
                                label = "Settings",
                                isSelected = activeSheet == ActiveSheet.SETTINGS,
                                isNightMode = isEffectiveDarkMode,
                                accentColor = readerAccentColor,
                                textColor = contentTextColor,
                                onClick = { activeSheet = ActiveSheet.SETTINGS }
                            )
                        }
                    }
                }
            }
        }
    ) { innerPadding ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
                .background(screenBgColor),
            contentAlignment = Alignment.Center
        ) {
            when {
                isLoading -> {
                    PremiumBookOpeningView(
                        bookTitle = cleanBookTitle,
                        isDownloading = isDownloadingBook,
                        downloadedBytes = downloadedBytes,
                        totalBytes = totalDownloadBytes,
                        isDarkTheme = isEffectiveDarkMode,
                        screenBgColor = screenBgColor,
                        cardBgColor = barBgColor,
                        cardBorderColor = barBorderColor,
                        accentColor = readerAccentColor,
                        textColor = contentTextColor,
                        onCancel = onNavigateBack
                    )
                }
                errorMessage != null -> {
                    Column(
                        modifier = Modifier
                            .widthIn(max = 360.dp)
                            .padding(24.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(14.dp)
                    ) {
                        Text(
                            text = "Unable to open PDF",
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.Bold,
                            textAlign = TextAlign.Center,
                            color = contentTextColor
                        )
                        Text(
                            text = errorMessage ?: "",
                            style = MaterialTheme.typography.bodySmall,
                            textAlign = TextAlign.Center,
                            color = contentTextColor.copy(alpha = 0.7f)
                        )
                        Row(
                            horizontalArrangement = Arrangement.spacedBy(10.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Button(
                                onClick = { downloadAttempt++ },
                                colors = ButtonDefaults.buttonColors(
                                    containerColor = readerAccentColor,
                                    contentColor = Color(0xFF14120F)
                                ),
                                modifier = Modifier.testTag("pdf_retry_download_button")
                            ) {
                                Icon(
                                    Icons.Default.Refresh,
                                    contentDescription = null,
                                    modifier = Modifier.size(18.dp)
                                )
                                Spacer(modifier = Modifier.width(6.dp))
                                Text("Retry", fontWeight = FontWeight.SemiBold)
                            }
                            OutlinedButton(
                                onClick = {
                                    val intent = Intent(Intent.ACTION_VIEW, Uri.parse(fileUrl))
                                    context.startActivity(intent)
                                },
                                border = BorderStroke(1.dp, barBorderColor),
                                modifier = Modifier.testTag("pdf_open_in_browser_button")
                            ) {
                                Icon(
                                    Icons.Default.OpenInBrowser,
                                    contentDescription = null,
                                    tint = contentTextColor,
                                    modifier = Modifier.size(18.dp)
                                )
                                Spacer(modifier = Modifier.width(6.dp))
                                Text("Browser", color = contentTextColor)
                            }
                        }
                    }
                }
                isContinuousScroll -> {
                    // Continuous Vertical Scroll Mode
                    LazyColumn(
                        state = listState,
                        modifier = Modifier.fillMaxSize(),
                        contentPadding = androidx.compose.foundation.layout.PaddingValues(vertical = 12.dp),
                        verticalArrangement = Arrangement.spacedBy(14.dp),
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        items(pageCount, key = { it }) { index ->
                            LaunchedEffect(index, pageCount) {
                                renderPageBitmap(index)
                            }
                            val bitmap = pageBitmaps[index]
                            val isBookmarked = bookmarks.any { it.pageIndex == index }

                            PdfPageItem(
                                index = index,
                                pageCount = pageCount,
                                aspectRatio = pageAspectRatio,
                                bitmap = bitmap,
                                isBookmarked = isBookmarked,
                                colorFilter = pageColorFilter,
                                isNightMode = isEffectiveDarkMode,
                                showBadge = showPageBadgeOverlays && chromeVisible,
                                isAnnotateMode = isAnnotateMode && currentPageIndex == index,
                                pageStrokes = pageAnnotations[index] ?: emptyList(),
                                currentStrokePoints = if (currentPageIndex == index) currentStrokePoints else emptyList(),
                                selectedDrawColor = selectedDrawColor,
                                isHighlighterMode = isHighlighterMode,
                                onSingleTap = { showReaderChrome = !showReaderChrome },
                                onStrokeCompleted = { newStroke ->
                                    val current = pageAnnotations[index] ?: emptyList()
                                    pageAnnotations[index] = current + newStroke
                                }
                            )
                        }
                    }
                }
                else -> {
                    // Single Page Flip Mode
                    LaunchedEffect(singlePageCurrentIndex, pageCount) {
                        renderPageBitmap(singlePageCurrentIndex)
                    }
                    val bitmap = pageBitmaps[singlePageCurrentIndex]
                    val isBookmarked = bookmarks.any { it.pageIndex == singlePageCurrentIndex }

                    Box(
                        modifier = Modifier.fillMaxSize(),
                        contentAlignment = Alignment.Center
                    ) {
                        PdfPageItem(
                            index = singlePageCurrentIndex,
                            pageCount = pageCount,
                            aspectRatio = pageAspectRatio,
                            bitmap = bitmap,
                            isBookmarked = isBookmarked,
                            colorFilter = pageColorFilter,
                            isNightMode = isEffectiveDarkMode,
                            showBadge = showPageBadgeOverlays && chromeVisible,
                            isAnnotateMode = isAnnotateMode,
                            pageStrokes = pageAnnotations[singlePageCurrentIndex] ?: emptyList(),
                            currentStrokePoints = currentStrokePoints,
                            selectedDrawColor = selectedDrawColor,
                            isHighlighterMode = isHighlighterMode,
                            onSingleTap = { showReaderChrome = !showReaderChrome },
                            onStrokeCompleted = { newStroke ->
                                val current = pageAnnotations[singlePageCurrentIndex] ?: emptyList()
                                pageAnnotations[singlePageCurrentIndex] = current + newStroke
                            }
                        )
                    }
                }
            }
        }
    }

    // Modal 1: Pages Grid Bottom Sheet
    if (activeSheet == ActiveSheet.PAGES) {
        ModalBottomSheet(
            onDismissRequest = { activeSheet = ActiveSheet.NONE },
            sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 8.dp)
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(bottom = 12.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "Pages ($pageCount total)",
                        style = MaterialTheme.typography.titleLarge,
                        fontWeight = FontWeight.Bold
                    )
                    IconButton(onClick = { activeSheet = ActiveSheet.NONE }) {
                        Icon(Icons.Default.Close, contentDescription = "Close")
                    }
                }

                LazyVerticalGrid(
                    columns = GridCells.Fixed(3),
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(450.dp),
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    items(pageCount) { index ->
                        LaunchedEffect(index, pageCount) {
                            renderPageBitmap(index, maxWidthPx = 480)
                        }
                        val thumb = pageBitmaps[index]
                        val isCurrent = index == currentPageIndex
                        val isBm = bookmarks.any { it.pageIndex == index }

                        Surface(
                            modifier = Modifier
                                .fillMaxWidth()
                                .aspectRatio(1f / pageAspectRatio)
                                .clickable {
                                    navigateToPage(index)
                                    activeSheet = ActiveSheet.NONE
                                },
                            shape = RoundedCornerShape(10.dp),
                            color = if (isEffectiveDarkMode) Color(0xFF2C2C2E) else Color.White,
                            border = if (isCurrent) androidx.compose.foundation.BorderStroke(2.5.dp, MaterialTheme.colorScheme.primary) else null,
                            shadowElevation = if (isCurrent) 6.dp else 2.dp
                        ) {
                            Box(modifier = Modifier.fillMaxSize()) {
                                if (thumb != null) {
                                    Image(
                                        bitmap = thumb.asImageBitmap(),
                                        contentDescription = "Page ${index + 1}",
                                        colorFilter = pageColorFilter,
                                        modifier = Modifier.fillMaxSize()
                                    )
                                } else {
                                    Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                                        CircularProgressIndicator(modifier = Modifier.size(24.dp))
                                    }
                                }

                                // Badges
                                Row(
                                    modifier = Modifier
                                        .align(Alignment.BottomCenter)
                                        .padding(4.dp),
                                    horizontalArrangement = Arrangement.spacedBy(4.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Surface(
                                        shape = RoundedCornerShape(8.dp),
                                        color = if (isCurrent) MaterialTheme.colorScheme.primary else Color.Black.copy(alpha = 0.65f)
                                    ) {
                                        Text(
                                            text = "${index + 1}",
                                            style = MaterialTheme.typography.labelSmall,
                                            fontWeight = FontWeight.Bold,
                                            color = Color.White,
                                            modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                                        )
                                    }
                                    if (isBm) {
                                        Icon(
                                            Icons.Default.Bookmark,
                                            contentDescription = null,
                                            tint = MaterialTheme.colorScheme.primary,
                                            modifier = Modifier.size(14.dp)
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    // Modal 2: Outline & Bookmarks Bottom Sheet
    if (activeSheet == ActiveSheet.OUTLINE) {
        ModalBottomSheet(
            onDismissRequest = { activeSheet = ActiveSheet.NONE },
            sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 20.dp, vertical = 8.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "Outline & Bookmarks",
                        style = MaterialTheme.typography.titleLarge,
                        fontWeight = FontWeight.Bold
                    )
                    IconButton(onClick = { activeSheet = ActiveSheet.NONE }) {
                        Icon(Icons.Default.Close, contentDescription = "Close")
                    }
                }

                Spacer(modifier = Modifier.height(8.dp))

                Button(
                    onClick = {
                        if (isCurrentPageBookmarked) {
                            coroutineScope.launch {
                                pdfReaderRepository.removeBookmark(documentKey, currentPageIndex)
                            }
                        } else {
                            bookmarkNoteInput = "Page ${currentPageIndex + 1}"
                            showAddBookmarkDialog = true
                        }
                    },
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Icon(
                        if (isCurrentPageBookmarked) Icons.Default.Bookmark else Icons.Outlined.BookmarkBorder,
                        contentDescription = null
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(if (isCurrentPageBookmarked) "Remove Current Page Bookmark" else "Bookmark Page ${currentPageIndex + 1}")
                }

                Spacer(modifier = Modifier.height(16.dp))

                if (bookmarks.isEmpty()) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(180.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = "No bookmarks saved yet.\nBookmark pages to quickly jump here.",
                            style = MaterialTheme.typography.bodyMedium,
                            textAlign = TextAlign.Center,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                } else {
                    LazyColumn(
                        modifier = Modifier.height(280.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        items(bookmarks.sortedBy { it.pageIndex }) { bm ->
                            Surface(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clickable {
                                        navigateToPage(bm.pageIndex)
                                        activeSheet = ActiveSheet.NONE
                                    },
                                shape = RoundedCornerShape(12.dp),
                                color = if (bm.pageIndex == currentPageIndex) MaterialTheme.colorScheme.primaryContainer else MaterialTheme.colorScheme.surfaceVariant
                            ) {
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(12.dp),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(
                                            text = "Page ${bm.pageIndex + 1}",
                                            style = MaterialTheme.typography.titleSmall,
                                            fontWeight = FontWeight.Bold
                                        )
                                        if (bm.note.isNotBlank()) {
                                            Text(
                                                text = bm.note,
                                                style = MaterialTheme.typography.bodySmall,
                                                color = MaterialTheme.colorScheme.onSurfaceVariant
                                            )
                                        }
                                    }
                                    IconButton(onClick = {
                                        coroutineScope.launch {
                                            pdfReaderRepository.removeBookmark(documentKey, bm.pageIndex)
                                        }
                                    }) {
                                        Icon(
                                            Icons.Default.Delete,
                                            contentDescription = "Delete",
                                            tint = MaterialTheme.colorScheme.error
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    // Modal 3: TTS (Text to Speech) Bottom Sheet
    if (activeSheet == ActiveSheet.TTS) {
        ModalBottomSheet(
            onDismissRequest = { activeSheet = ActiveSheet.NONE },
            sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 24.dp, vertical = 12.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(16.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Icon(Icons.Default.Headphones, contentDescription = null, tint = MaterialTheme.colorScheme.primary)
                        Text(
                            text = "Text to Speech (TTS)",
                            style = MaterialTheme.typography.titleLarge,
                            fontWeight = FontWeight.Bold
                        )
                    }
                    IconButton(onClick = { activeSheet = ActiveSheet.NONE }) {
                        Icon(Icons.Default.Close, contentDescription = "Close")
                    }
                }

                Surface(
                    shape = RoundedCornerShape(16.dp),
                    color = MaterialTheme.colorScheme.surfaceVariant,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(
                        modifier = Modifier.padding(16.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Text(
                            text = "Reading: Page ${currentPageIndex + 1} of $pageCount",
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.SemiBold
                        )
                        Text(
                            text = if (isTtsPlaying) "Voice playback in progress…" else "Ready to read aloud",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }

                // TTS Playback Controls
                Row(
                    horizontalArrangement = Arrangement.spacedBy(20.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    IconButton(
                        onClick = {
                            if (currentPageIndex > 0) {
                                navigateToPage(currentPageIndex - 1)
                            }
                        },
                        modifier = Modifier.size(48.dp)
                    ) {
                        Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Previous Page", modifier = Modifier.size(28.dp))
                    }

                    // Main Play/Pause Button
                    Surface(
                        shape = CircleShape,
                        color = MaterialTheme.colorScheme.primary,
                        shadowElevation = 6.dp,
                        modifier = Modifier.size(64.dp)
                    ) {
                        IconButton(
                            onClick = {
                                if (isTtsPlaying) {
                                    textToSpeech?.stop()
                                    isTtsPlaying = false
                                } else {
                                    val textToRead = "Page ${currentPageIndex + 1} of $pageCount. Document title: $title."
                                    textToSpeech?.setSpeechRate(ttsSpeechRate)
                                    textToSpeech?.speak(textToRead, TextToSpeech.QUEUE_FLUSH, null, "PDF_TTS_${currentPageIndex}")
                                    isTtsPlaying = true
                                }
                            },
                            modifier = Modifier.fillMaxSize()
                        ) {
                            Icon(
                                imageVector = if (isTtsPlaying) Icons.Default.Pause else Icons.Default.PlayArrow,
                                contentDescription = if (isTtsPlaying) "Pause" else "Play",
                                tint = MaterialTheme.colorScheme.onPrimary,
                                modifier = Modifier.size(36.dp)
                            )
                        }
                    }

                    IconButton(
                        onClick = {
                            textToSpeech?.stop()
                            isTtsPlaying = false
                        },
                        modifier = Modifier.size(48.dp)
                    ) {
                        Icon(Icons.Default.Stop, contentDescription = "Stop", modifier = Modifier.size(32.dp))
                    }

                    IconButton(
                        onClick = {
                            if (currentPageIndex < pageCount - 1) {
                                navigateToPage(currentPageIndex + 1)
                            }
                        },
                        modifier = Modifier.size(48.dp)
                    ) {
                        Icon(Icons.AutoMirrored.Filled.ArrowForward, contentDescription = "Next Page", modifier = Modifier.size(28.dp))
                    }
                }

                // Speech Speed Selector
                Column(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalAlignment = Alignment.Start
                ) {
                    Text(
                        text = "Speech Speed: ${String.format(Locale.US, "%.2fx", ttsSpeechRate)}",
                        style = MaterialTheme.typography.bodyMedium,
                        fontWeight = FontWeight.Medium
                    )
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        listOf(0.75f, 1.0f, 1.25f, 1.5f).forEach { rate ->
                            FilterChip(
                                selected = ttsSpeechRate == rate,
                                onClick = {
                                    ttsSpeechRate = rate
                                    textToSpeech?.setSpeechRate(rate)
                                },
                                label = { Text("${rate}x") }
                            )
                        }
                    }
                }
                Spacer(modifier = Modifier.height(12.dp))
            }
        }
    }

    // Modal 4: Settings Bottom Sheet
    if (activeSheet == ActiveSheet.SETTINGS) {
        ModalBottomSheet(
            onDismissRequest = { activeSheet = ActiveSheet.NONE },
            sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 24.dp, vertical = 12.dp),
                verticalArrangement = Arrangement.spacedBy(16.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "Reader Settings",
                        style = MaterialTheme.typography.titleLarge,
                        fontWeight = FontWeight.Bold
                    )
                    IconButton(onClick = { activeSheet = ActiveSheet.NONE }) {
                        Icon(Icons.Default.Close, contentDescription = "Close")
                    }
                }

                // Reading Mode Toggle (Continuous Scroll vs Single Page)
                Surface(
                    shape = RoundedCornerShape(12.dp),
                    color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.5f),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(16.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column {
                            Text(
                                text = "Continuous Scroll",
                                style = MaterialTheme.typography.titleMedium,
                                fontWeight = FontWeight.SemiBold
                            )
                            Text(
                                text = if (isContinuousScroll) "Smooth vertical feed" else "Single page flip",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                        Switch(
                            checked = isContinuousScroll,
                            onCheckedChange = { isContinuousScroll = it }
                        )
                    }
                }

                // Document Viewer Dark Mode Switch
                Surface(
                    shape = RoundedCornerShape(12.dp),
                    color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.5f),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(16.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = "Dark Viewer Background",
                                style = MaterialTheme.typography.titleMedium,
                                fontWeight = FontWeight.SemiBold
                            )
                            Text(
                                text = if (isEffectiveDarkMode) "Dark canvas & inverted high-contrast document" else "Standard light paper canvas",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                        Switch(
                            checked = isEffectiveDarkMode,
                            onCheckedChange = { checked ->
                                isViewerDarkMode = checked
                                if (!checked && readingTheme == ReadingTheme.NIGHT) {
                                    readingTheme = ReadingTheme.LIGHT
                                }
                            }
                        )
                    }
                }

                // Reading Color Mode (Light, Night, Sepia)
                Text(
                    text = "Theme & Color Mode",
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.SemiBold
                )
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    listOf(
                        ReadingTheme.LIGHT to "Light",
                        ReadingTheme.NIGHT to "Night",
                        ReadingTheme.SEPIA to "Sepia"
                    ).forEach { (theme, label) ->
                        FilterChip(
                            selected = readingTheme == theme,
                            onClick = {
                                readingTheme = theme
                                if (theme == ReadingTheme.NIGHT) {
                                    isViewerDarkMode = true
                                } else if (theme == ReadingTheme.LIGHT) {
                                    isViewerDarkMode = false
                                }
                            },
                            label = { Text(label) },
                            leadingIcon = if (readingTheme == theme) {
                                { Icon(Icons.Default.Check, contentDescription = null, modifier = Modifier.size(16.dp)) }
                            } else null,
                            modifier = Modifier.weight(1f)
                        )
                    }
                }

                // Keep Screen On Toggle
                Surface(
                    shape = RoundedCornerShape(12.dp),
                    color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.5f),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(16.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column {
                            Text(
                                text = "Keep Screen On",
                                style = MaterialTheme.typography.titleMedium,
                                fontWeight = FontWeight.SemiBold
                            )
                            Text(
                                text = "Prevent display from sleeping while reading",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                        Switch(
                            checked = keepScreenOn,
                            onCheckedChange = { keepScreenOn = it }
                        )
                    }
                }

                // Show Page Badges Toggle
                Surface(
                    shape = RoundedCornerShape(12.dp),
                    color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.5f),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(16.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column {
                            Text(
                                text = "Page Number Badges",
                                style = MaterialTheme.typography.titleMedium,
                                fontWeight = FontWeight.SemiBold
                            )
                            Text(
                                text = "Show page indicator on each page",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                        Switch(
                            checked = showPageBadgeOverlays,
                            onCheckedChange = { showPageBadgeOverlays = it }
                        )
                    }
                }

                Spacer(modifier = Modifier.height(16.dp))
            }
        }
    }

    // Jump to page dialog
    if (showJumpDialog) {
        AlertDialog(
            onDismissRequest = { showJumpDialog = false },
            title = { Text("Jump to Page") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("Enter page number (1 to $pageCount):")
                    OutlinedTextField(
                        value = jumpPageInput,
                        onValueChange = { jumpPageInput = it.filter { char -> char.isDigit() } },
                        singleLine = true,
                        placeholder = { Text("e.g. 10") }
                    )
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        val pageNum = jumpPageInput.toIntOrNull()
                        if (pageNum != null && pageNum in 1..pageCount) {
                            navigateToPage(pageNum - 1)
                            showJumpDialog = false
                            jumpPageInput = ""
                        }
                    }
                ) {
                    Text("Go")
                }
            },
            dismissButton = {
                TextButton(onClick = { showJumpDialog = false }) {
                    Text("Cancel")
                }
            }
        )
    }

    // Add Bookmark Dialog
    if (showAddBookmarkDialog) {
        AlertDialog(
            onDismissRequest = { showAddBookmarkDialog = false },
            title = { Text("Add Bookmark (Page ${currentPageIndex + 1})") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("Enter a note or title for this bookmark:")
                    OutlinedTextField(
                        value = bookmarkNoteInput,
                        onValueChange = { bookmarkNoteInput = it },
                        singleLine = false,
                        maxLines = 3,
                        placeholder = { Text("e.g. Chapter 2 / Key Formula") }
                    )
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        val note = bookmarkNoteInput.trim()
                        val pageToSave = currentPageIndex
                        coroutineScope.launch {
                            pdfReaderRepository.saveBookmark(documentKey, pageToSave, note)
                        }
                        showAddBookmarkDialog = false
                        bookmarkNoteInput = ""
                    }
                ) {
                    Text("Save Bookmark")
                }
            },
            dismissButton = {
                TextButton(onClick = { showAddBookmarkDialog = false }) {
                    Text("Cancel")
                }
            }
        )
    }

    // Edit Bookmark Note Dialog
    if (editingBookmark != null) {
        val bm = editingBookmark!!
        AlertDialog(
            onDismissRequest = { editingBookmark = null },
            title = { Text("Edit Bookmark Note (Page ${bm.pageIndex + 1})") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("Update note:")
                    OutlinedTextField(
                        value = bookmarkNoteInput,
                        onValueChange = { bookmarkNoteInput = it },
                        singleLine = false,
                        maxLines = 3
                    )
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        val updatedNote = bookmarkNoteInput.trim()
                        coroutineScope.launch {
                            pdfReaderRepository.saveBookmark(documentKey, bm.pageIndex, updatedNote)
                        }
                        editingBookmark = null
                        bookmarkNoteInput = ""
                    }
                ) {
                    Text("Update")
                }
            },
            dismissButton = {
                TextButton(onClick = { editingBookmark = null }) {
                    Text("Cancel")
                }
            }
        )
    }
}

/**
 * Clean Classic Scrubber Slider (Thin line + round ball thumb).
 * Exactly matches the classic aesthetic in user's design reference.
 */
@Composable
fun ClassicScrubberSlider(
    value: Float,
    onValueChange: (Float) -> Unit,
    onValueChangeFinished: () -> Unit,
    modifier: Modifier = Modifier,
    valueRange: ClosedFloatingPointRange<Float> = 0f..1f,
    activeColor: Color = Color(0xFF1972E8),
    inactiveColor: Color = Color(0xFFC7CDD6),
    thumbColor: Color = Color(0xFF1972E8),
    thumbRadius: Dp = 9.dp,
    trackHeight: Dp = 3.dp
) {
    val density = LocalDensity.current
    val thumbRadiusPx = with(density) { thumbRadius.toPx() }
    val trackHeightPx = with(density) { trackHeight.toPx() }

    BoxWithConstraints(
        modifier = modifier
            .fillMaxWidth()
            .height(36.dp)
            .pointerInput(valueRange) {
                detectTapGestures { offset ->
                    val availableWidth = size.width - 2 * thumbRadiusPx
                    if (availableWidth > 0) {
                        val fraction = ((offset.x - thumbRadiusPx) / availableWidth).coerceIn(0f, 1f)
                        val newValue = valueRange.start + fraction * (valueRange.endInclusive - valueRange.start)
                        onValueChange(newValue)
                        onValueChangeFinished()
                    }
                }
            }
            .pointerInput(valueRange) {
                detectDragGestures(
                    onDragStart = { offset ->
                        val availableWidth = size.width - 2 * thumbRadiusPx
                        if (availableWidth > 0) {
                            val fraction = ((offset.x - thumbRadiusPx) / availableWidth).coerceIn(0f, 1f)
                            val newValue = valueRange.start + fraction * (valueRange.endInclusive - valueRange.start)
                            onValueChange(newValue)
                        }
                    },
                    onDrag = { change, _ ->
                        change.consume()
                        val availableWidth = size.width - 2 * thumbRadiusPx
                        if (availableWidth > 0) {
                            val fraction = ((change.position.x - thumbRadiusPx) / availableWidth).coerceIn(0f, 1f)
                            val newValue = valueRange.start + fraction * (valueRange.endInclusive - valueRange.start)
                            onValueChange(newValue)
                        }
                    },
                    onDragEnd = {
                        onValueChangeFinished()
                    },
                    onDragCancel = {
                        onValueChangeFinished()
                    }
                )
            },
        contentAlignment = Alignment.CenterStart
    ) {
        val totalWidth = constraints.maxWidth.toFloat()
        val rangeSpan = (valueRange.endInclusive - valueRange.start).coerceAtLeast(0.0001f)
        val fraction = ((value - valueRange.start) / rangeSpan).coerceIn(0f, 1f)
        val availableWidth = (totalWidth - 2 * thumbRadiusPx).coerceAtLeast(0f)
        val thumbCenterX = thumbRadiusPx + fraction * availableWidth
        val centerY = constraints.maxHeight.toFloat() / 2f

        Canvas(modifier = Modifier.fillMaxSize()) {
            // Inactive track line (light gray)
            drawLine(
                color = inactiveColor,
                start = Offset(thumbRadiusPx, centerY),
                end = Offset(totalWidth - thumbRadiusPx, centerY),
                strokeWidth = trackHeightPx,
                cap = StrokeCap.Round
            )

            // Active track line (blue)
            if (thumbCenterX > thumbRadiusPx) {
                drawLine(
                    color = activeColor,
                    start = Offset(thumbRadiusPx, centerY),
                    end = Offset(thumbCenterX, centerY),
                    strokeWidth = trackHeightPx,
                    cap = StrokeCap.Round
                )
            }

            // Circular ball thumb (with soft shadow)
            drawCircle(
                color = Color.Black.copy(alpha = 0.2f),
                radius = thumbRadiusPx + 1.5f,
                center = Offset(thumbCenterX, centerY + 1f)
            )
            drawCircle(
                color = thumbColor,
                radius = thumbRadiusPx,
                center = Offset(thumbCenterX, centerY)
            )
        }
    }
}

@Composable
fun BottomToolItem(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    label: String,
    isSelected: Boolean,
    isNightMode: Boolean,
    accentColor: Color = MaterialTheme.colorScheme.primary,
    textColor: Color = MaterialTheme.colorScheme.onSurface,
    onClick: () -> Unit
) {
    Column(
        modifier = Modifier
            .clip(RoundedCornerShape(14.dp))
            .clickable(onClick = onClick)
            .padding(horizontal = 6.dp, vertical = 4.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(3.dp)
    ) {
        Box(
            modifier = Modifier
                .size(34.dp)
                .background(
                    color = if (isSelected) {
                        accentColor.copy(alpha = if (isNightMode) 0.22f else 0.14f)
                    } else Color.Transparent,
                    shape = CircleShape
                ),
            contentAlignment = Alignment.Center
        ) {
            Icon(
                imageVector = icon,
                contentDescription = label,
                tint = if (isSelected) accentColor else textColor.copy(alpha = 0.72f),
                modifier = Modifier.size(21.dp)
            )
        }
        Text(
            text = label,
            style = MaterialTheme.typography.labelSmall,
            fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
            color = if (isSelected) accentColor else textColor.copy(alpha = 0.72f),
            maxLines = 1
        )
    }
}

@Composable
fun PdfPageItem(
    index: Int,
    pageCount: Int,
    aspectRatio: Float,
    bitmap: Bitmap?,
    isBookmarked: Boolean,
    colorFilter: ColorFilter?,
    isNightMode: Boolean,
    showBadge: Boolean,
    isAnnotateMode: Boolean,
    pageStrokes: List<DrawStroke>,
    currentStrokePoints: List<Offset>,
    selectedDrawColor: Color,
    isHighlighterMode: Boolean,
    onSingleTap: () -> Unit = {},
    onStrokeCompleted: (DrawStroke) -> Unit
) {
    var inProgressStroke by remember { mutableStateOf<List<Offset>>(emptyList()) }

    // Pinch-to-zoom & pan state
    var scale by remember { mutableFloatStateOf(1f) }
    var offsetX by remember { mutableFloatStateOf(0f) }
    var offsetY by remember { mutableFloatStateOf(0f) }

    Surface(
        modifier = Modifier
            .fillMaxWidth(0.94f)
            .aspectRatio(1f / aspectRatio)
            .shadow(if (isNightMode) 8.dp else 5.dp, RoundedCornerShape(12.dp)),
        shape = RoundedCornerShape(12.dp),
        color = if (isNightMode) Color(0xFF1A1E28) else Color.White
    ) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .then(
                    if (!isAnnotateMode) {
                        Modifier
                            .pointerInput(Unit) {
                                detectTapGestures(
                                    onTap = { onSingleTap() },
                                    onDoubleTap = { tapOffset ->
                                        if (scale > 1.05f) {
                                            scale = 1f
                                            offsetX = 0f
                                            offsetY = 0f
                                        } else {
                                            scale = 2.5f
                                            val centerX = size.width / 2f
                                            val centerY = size.height / 2f
                                            val maxOffsetX = (2.5f - 1f) * size.width / 2f
                                            val maxOffsetY = (2.5f - 1f) * size.height / 2f
                                            offsetX = ((centerX - tapOffset.x) * 1.5f).coerceIn(-maxOffsetX, maxOffsetX)
                                            offsetY = ((centerY - tapOffset.y) * 1.5f).coerceIn(-maxOffsetY, maxOffsetY)
                                        }
                                    }
                                )
                            }
                            .pointerInput(Unit) {
                                awaitEachGesture {
                                    awaitFirstDown(requireUnconsumed = false)
                                    do {
                                        val event = awaitPointerEvent()
                                        val canceled = event.changes.any { it.isConsumed }
                                        if (canceled) break

                                        val pointerCount = event.changes.size
                                        if (pointerCount >= 2) {
                                            // 2-finger pinch zoom
                                            val zoom = event.calculateZoom()
                                            val pan = event.calculatePan()

                                            scale = (scale * zoom).coerceIn(0.9f, 5.0f)
                                            val maxOffsetX = ((scale - 1f) * size.width / 2f).coerceAtLeast(0f)
                                            val maxOffsetY = ((scale - 1f) * size.height / 2f).coerceAtLeast(0f)

                                            offsetX = (offsetX + pan.x * scale).coerceIn(-maxOffsetX, maxOffsetX)
                                            offsetY = (offsetY + pan.y * scale).coerceIn(-maxOffsetY, maxOffsetY)

                                            event.changes.forEach { it.consume() }
                                        } else if (scale > 1.05f && pointerCount == 1) {
                                            // 1-finger pan when zoomed in
                                            val pan = event.calculatePan()
                                            val maxOffsetX = ((scale - 1f) * size.width / 2f).coerceAtLeast(0f)
                                            val maxOffsetY = ((scale - 1f) * size.height / 2f).coerceAtLeast(0f)

                                            offsetX = (offsetX + pan.x).coerceIn(-maxOffsetX, maxOffsetX)
                                            offsetY = (offsetY + pan.y).coerceIn(-maxOffsetY, maxOffsetY)

                                            event.changes.forEach { it.consume() }
                                        }
                                    } while (event.changes.any { it.pressed })

                                    // Snap back if scale was pinched below 1f
                                    if (scale < 1.05f) {
                                        scale = 1f
                                        offsetX = 0f
                                        offsetY = 0f
                                    }
                                }
                            }
                    } else Modifier
                ),
            contentAlignment = Alignment.Center
        ) {
            if (bitmap != null) {
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .clipToBounds()
                        .graphicsLayer {
                            scaleX = scale
                            scaleY = scale
                            translationX = offsetX
                            translationY = offsetY
                        }
                ) {
                    Image(
                        bitmap = bitmap.asImageBitmap(),
                        contentDescription = "PDF Page ${index + 1}",
                        colorFilter = colorFilter,
                        modifier = Modifier.fillMaxSize()
                    )

                    // Annotation drawing layer
                    Canvas(
                        modifier = Modifier
                            .matchParentSize()
                            .then(
                                if (isAnnotateMode) {
                                    Modifier.pointerInput(Unit) {
                                        detectDragGestures(
                                            onDragStart = { offset ->
                                                inProgressStroke = listOf(offset)
                                            },
                                            onDrag = { change, _ ->
                                                change.consume()
                                                inProgressStroke = inProgressStroke + change.position
                                            },
                                            onDragEnd = {
                                                if (inProgressStroke.isNotEmpty()) {
                                                    onStrokeCompleted(
                                                        DrawStroke(
                                                            points = inProgressStroke,
                                                            color = selectedDrawColor,
                                                            strokeWidth = if (isHighlighterMode) 22f else 5f,
                                                            isHighlighter = isHighlighterMode
                                                        )
                                                    )
                                                    inProgressStroke = emptyList()
                                                }
                                            },
                                            onDragCancel = {
                                                inProgressStroke = emptyList()
                                            }
                                        )
                                    }
                                } else Modifier
                            )
                    ) {
                        // Render saved strokes
                        pageStrokes.forEach { stroke ->
                            if (stroke.points.size > 1) {
                                val path = Path().apply {
                                    moveTo(stroke.points.first().x, stroke.points.first().y)
                                    for (i in 1 until stroke.points.size) {
                                        lineTo(stroke.points[i].x, stroke.points[i].y)
                                    }
                                }
                                drawPath(
                                    path = path,
                                    color = stroke.color.copy(alpha = if (stroke.isHighlighter) 0.35f else 1.0f),
                                    style = Stroke(
                                        width = stroke.strokeWidth,
                                        cap = StrokeCap.Round,
                                        join = StrokeJoin.Round
                                    )
                                )
                            }
                        }

                        // Render active drawing stroke
                        if (inProgressStroke.size > 1) {
                            val path = Path().apply {
                                moveTo(inProgressStroke.first().x, inProgressStroke.first().y)
                                for (i in 1 until inProgressStroke.size) {
                                    lineTo(inProgressStroke[i].x, inProgressStroke[i].y)
                                }
                            }
                            drawPath(
                                path = path,
                                color = selectedDrawColor.copy(alpha = if (isHighlighterMode) 0.35f else 1.0f),
                                style = Stroke(
                                    width = if (isHighlighterMode) 22f else 5f,
                                    cap = StrokeCap.Round,
                                    join = StrokeJoin.Round
                                )
                            )
                        }
                    }
                }
            } else {
                CircularProgressIndicator(
                    modifier = Modifier.size(36.dp),
                    color = MaterialTheme.colorScheme.primary
                )
            }

            // Floating Reset Zoom Badge (shows when zoomed in)
            if (scale > 1.05f) {
                Surface(
                    shape = RoundedCornerShape(12.dp),
                    color = MaterialTheme.colorScheme.primaryContainer,
                    shadowElevation = 3.dp,
                    modifier = Modifier
                        .align(Alignment.BottomEnd)
                        .padding(8.dp)
                        .clickable {
                            scale = 1f
                            offsetX = 0f
                            offsetY = 0f
                        }
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        Icon(
                            Icons.Default.Close,
                            contentDescription = "Reset Zoom",
                            modifier = Modifier.size(12.dp),
                            tint = MaterialTheme.colorScheme.onPrimaryContainer
                        )
                        Text(
                            text = "${(scale * 100).roundToInt()}% Reset",
                            style = MaterialTheme.typography.labelSmall,
                            fontWeight = FontWeight.Bold,
                            color = MaterialTheme.colorScheme.onPrimaryContainer
                        )
                    }
                }
            }

            // Page Number Badge & Bookmark Indicator
            if (showBadge) {
                Row(
                    modifier = Modifier
                        .align(Alignment.TopEnd)
                        .padding(8.dp),
                    horizontalArrangement = Arrangement.spacedBy(4.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    if (isBookmarked) {
                        Surface(
                            shape = RoundedCornerShape(12.dp),
                            color = MaterialTheme.colorScheme.primary
                        ) {
                            Icon(
                                imageVector = Icons.Default.Bookmark,
                                contentDescription = "Bookmarked",
                                tint = MaterialTheme.colorScheme.onPrimary,
                                modifier = Modifier
                                    .padding(6.dp)
                                    .size(16.dp)
                            )
                        }
                    }
                    Surface(
                        shape = RoundedCornerShape(12.dp),
                        color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.85f)
                    ) {
                        Text(
                            text = "${index + 1} / $pageCount",
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
                            style = MaterialTheme.typography.labelSmall,
                            fontWeight = FontWeight.Bold,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }
            }
        }
    }
}
