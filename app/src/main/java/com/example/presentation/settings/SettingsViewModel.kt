package com.example.presentation.settings

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.example.ArchiveMelaApplication
import com.example.core.config.AppLanguage
import com.example.core.config.AppThemeMode
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

data class SettingsUiState(
    val themeMode: AppThemeMode = AppThemeMode.SYSTEM,
    val appLanguage: AppLanguage = AppLanguage.SYSTEM,
    val isWifiOnlyDownload: Boolean = false,
    val isAutoPlayMedia: Boolean = true,
    val isFullscreenEnabled: Boolean = false,
    val cachedPdfBytes: Long = 0L,
    val cachedPdfCount: Int = 0,
    val message: String? = null
)

class SettingsViewModel(application: Application) : AndroidViewModel(application) {

    private val app = application as ArchiveMelaApplication
    private val historyUseCases = app.historyUseCases
    private val settingsRepository = app.settingsRepository

    private val _message = MutableStateFlow<String?>(null)
    private val _cacheStats = MutableStateFlow(0L to 0)

    val uiState: StateFlow<SettingsUiState> = combine(
        settingsRepository.settings,
        _cacheStats,
        _message
    ) { settings, cacheStats, message ->
        SettingsUiState(
            themeMode = settings.themeMode,
            appLanguage = settings.appLanguage,
            isWifiOnlyDownload = settings.isWifiOnlyDownload,
            isAutoPlayMedia = settings.isAutoPlayMedia,
            isFullscreenEnabled = settings.isFullscreenEnabled,
            cachedPdfBytes = cacheStats.first,
            cachedPdfCount = cacheStats.second,
            message = message
        )
    }.stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(5000),
        initialValue = SettingsUiState(
            themeMode = settingsRepository.settings.value.themeMode,
            appLanguage = settingsRepository.settings.value.appLanguage,
            isWifiOnlyDownload = settingsRepository.settings.value.isWifiOnlyDownload,
            isAutoPlayMedia = settingsRepository.settings.value.isAutoPlayMedia,
            isFullscreenEnabled = settingsRepository.settings.value.isFullscreenEnabled
        )
    )

    init {
        refreshCacheStats()
    }

    fun refreshCacheStats() {
        viewModelScope.launch {
            val stats = withContext(Dispatchers.IO) {
                val files = app.cacheDir.listFiles()?.filter {
                    it.name.startsWith("temp_") && (it.name.endsWith(".pdf") || it.name.endsWith(".pdf.part"))
                }.orEmpty()
                files.sumOf { it.length() } to files.count { it.name.endsWith(".pdf") }
            }
            _cacheStats.value = stats
        }
    }

    fun setThemeMode(mode: AppThemeMode) {
        settingsRepository.setThemeMode(mode)
    }

    fun setAppLanguage(language: AppLanguage) {
        settingsRepository.setAppLanguage(language)
    }

    fun setFullscreenEnabled(enabled: Boolean) {
        settingsRepository.setFullscreenEnabled(enabled)
    }

    fun setWifiOnlyDownload(enabled: Boolean) {
        settingsRepository.setWifiOnlyDownload(enabled)
    }

    fun setAutoPlayMedia(enabled: Boolean) {
        settingsRepository.setAutoPlayMedia(enabled)
    }

    fun clearHistory() {
        viewModelScope.launch {
            historyUseCases.clearHistory()
            app.searchHistoryRepository.clearAll()
            _message.value = "Search and viewing history cleared"
        }
    }

    fun clearCache() {
        viewModelScope.launch {
            historyUseCases.clearCache()
            withContext(Dispatchers.IO) {
                app.cacheDir.listFiles()?.filter {
                    it.name.startsWith("temp_") && (it.name.endsWith(".pdf") || it.name.endsWith(".pdf.part"))
                }?.forEach { it.delete() }
            }
            refreshCacheStats()
            _message.value = "Offline metadata and PDF cache cleared"
        }
    }

    fun clearMessage() {
        _message.value = null
    }
}
