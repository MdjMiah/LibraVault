package com.example.presentation.tools

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.example.ArchiveMelaApplication
import com.example.core.config.AppThemeMode
import com.example.data.local.entity.PdfPageBookmarkEntity
import com.example.data.local.entity.PdfReadingProgressEntity
import com.example.data.repository.ReadingGoalSnapshot
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

data class ReadingNoteWithBook(
    val bookmark: PdfPageBookmarkEntity,
    val book: PdfReadingProgressEntity?
)

data class FocusTimerState(
    val selectedMinutes: Int = 25,
    val remainingSeconds: Int = 25 * 60,
    val isRunning: Boolean = false,
    val completedSessions: Int = 0,
    val justFinished: Boolean = false
) {
    val totalSeconds: Int get() = (selectedMinutes * 60).coerceAtLeast(1)
    val progress: Float
        get() = (1f - (remainingSeconds.toFloat() / totalSeconds.toFloat())).coerceIn(0f, 1f)
}

data class VaultStats(
    val readingBooksCount: Int = 0,
    val totalPagesRead: Int = 0,
    val savedLibraryCount: Int = 0,
    val pageNotesCount: Int = 0,
    val offlineFilesCount: Int = 0,
    val offlineStorageBytes: Long = 0L
)

class ToolsViewModel(application: Application) : AndroidViewModel(application) {
    private val app = application as ArchiveMelaApplication

    val readingShelf: StateFlow<List<PdfReadingProgressEntity>> =
        app.pdfReaderRepository.observeAllProgress()
            .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    val readingNotes: StateFlow<List<ReadingNoteWithBook>> = combine(
        app.pdfReaderRepository.observeAllPageBookmarks(),
        readingShelf
    ) { notes, shelf ->
        val bookByKey = shelf.associateBy { it.documentKey }
        notes.map { note ->
            ReadingNoteWithBook(bookmark = note, book = bookByKey[note.documentKey])
        }
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    val themeMode: StateFlow<AppThemeMode> = app.settingsRepository.settings
        .combine(MutableStateFlow(Unit)) { settings, _ -> settings.themeMode }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), AppThemeMode.SYSTEM)

    val readingGoal: StateFlow<ReadingGoalSnapshot> = app.readingGoalRepository
        .observeGoalSnapshot()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), ReadingGoalSnapshot())

    private val _downloadsSummary = MutableStateFlow(0 to 0L)

    val vaultStats: StateFlow<VaultStats> = combine(
        readingShelf,
        app.bookmarkUseCases.getBookmarks(),
        readingNotes,
        _downloadsSummary
    ) { shelf, bookmarks, notes, downloads ->
        VaultStats(
            readingBooksCount = shelf.size,
            totalPagesRead = shelf.sumOf { (it.lastPageIndex + 1).coerceAtLeast(0) },
            savedLibraryCount = bookmarks.size,
            pageNotesCount = notes.size,
            offlineFilesCount = downloads.first,
            offlineStorageBytes = downloads.second
        )
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), VaultStats())

    private val _timerState = MutableStateFlow(FocusTimerState())
    val timerState: StateFlow<FocusTimerState> = _timerState.asStateFlow()

    private var timerJob: Job? = null

    init {
        refreshDownloadsStats()
    }

    fun refreshDownloadsStats() {
        viewModelScope.launch {
            val summary = withContext(Dispatchers.IO) {
                val items = app.downloadHelper.queryDownloads()
                val bytes = items.sumOf { if (it.totalBytes > 0L) it.totalBytes else it.downloadedBytes }
                items.size to bytes
            }
            _downloadsSummary.value = summary
        }
    }

    fun selectTimerPreset(minutes: Int) {
        timerJob?.cancel()
        _timerState.update {
            it.copy(
                selectedMinutes = minutes,
                remainingSeconds = minutes * 60,
                isRunning = false,
                justFinished = false
            )
        }
    }

    fun toggleTimer() {
        val current = _timerState.value
        if (current.isRunning) {
            timerJob?.cancel()
            _timerState.update { it.copy(isRunning = false) }
        } else {
            val startFrom = if (current.remainingSeconds <= 0) current.totalSeconds else current.remainingSeconds
            _timerState.update {
                it.copy(
                    remainingSeconds = startFrom,
                    isRunning = true,
                    justFinished = false
                )
            }
            timerJob?.cancel()
            timerJob = viewModelScope.launch {
                while (_timerState.value.remainingSeconds > 0 && _timerState.value.isRunning) {
                    delay(1000L)
                    var completedMinutes = 0
                    _timerState.update { state ->
                        val next = (state.remainingSeconds - 1).coerceAtLeast(0)
                        if (next == 0) {
                            completedMinutes = state.selectedMinutes
                            state.copy(
                                remainingSeconds = 0,
                                isRunning = false,
                                completedSessions = state.completedSessions + 1,
                                justFinished = true
                            )
                        } else {
                            state.copy(remainingSeconds = next)
                        }
                    }
                    if (completedMinutes > 0) {
                        app.readingGoalRepository.logReadingActivity(minutesDelta = completedMinutes)
                    }
                }
            }
        }
    }

    fun resetTimer() {
        timerJob?.cancel()
        _timerState.update {
            it.copy(
                remainingSeconds = it.selectedMinutes * 60,
                isRunning = false,
                justFinished = false
            )
        }
    }

    fun removeFromReadingShelf(documentKey: String) {
        viewModelScope.launch {
            app.pdfReaderRepository.removeReadingProgress(documentKey)
        }
    }

    fun deletePageNote(documentKey: String, pageIndex: Int) {
        viewModelScope.launch {
            app.pdfReaderRepository.removeBookmark(documentKey, pageIndex)
        }
    }

    fun setDailyGoalMinutes(minutes: Int) {
        app.readingGoalRepository.setDailyGoalMinutes(minutes)
    }

    fun logQuickReadingMinutes(minutes: Int) {
        viewModelScope.launch {
            app.readingGoalRepository.logReadingActivity(minutesDelta = minutes)
        }
    }

    fun cycleAppThemeMode() {
        val next = when (themeMode.value) {
            AppThemeMode.SYSTEM -> AppThemeMode.DARK
            AppThemeMode.DARK -> AppThemeMode.LIGHT
            AppThemeMode.LIGHT -> AppThemeMode.SYSTEM
        }
        app.settingsRepository.setThemeMode(next)
    }

    override fun onCleared() {
        timerJob?.cancel()
        super.onCleared()
    }
}
