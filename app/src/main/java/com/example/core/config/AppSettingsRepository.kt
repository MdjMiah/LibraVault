package com.example.core.config

import android.content.Context
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

enum class AppThemeMode {
    SYSTEM, LIGHT, DARK
}

enum class AppLanguage(
    val languageTag: String,
    val nativeName: String,
    val shortCode: String,
    val isRtl: Boolean = false
) {
    SYSTEM("", "System", "Auto"),
    ENGLISH("en", "English", "EN"),
    BENGALI("bn", "বাংলা", "বাং"),
    HINDI("hi", "हिन्दी", "हि"),
    ARABIC("ar", "العربية", "ع", isRtl = true),
    SPANISH("es", "Español", "ES")
}

data class AppSettings(
    val themeMode: AppThemeMode = AppThemeMode.SYSTEM,
    val appLanguage: AppLanguage = AppLanguage.SYSTEM,
    val isWifiOnlyDownload: Boolean = false,
    val isAutoPlayMedia: Boolean = true,
    val isFullscreenEnabled: Boolean = false,
    val dailyReadingGoalMinutes: Int = 20
)

/**
 * Single source of truth for app-wide user settings, backed by SharedPreferences
 * and exposed reactively via StateFlow so MainActivity, SettingsScreen, DownloadHelper,
 * and Media Players stay immediately synchronized.
 */
class AppSettingsRepository(context: Context) {

    private val prefs = context.applicationContext.getSharedPreferences(
        PREFS_NAME,
        Context.MODE_PRIVATE
    )

    private val _settings = MutableStateFlow(readSettings())
    val settings: StateFlow<AppSettings> = _settings.asStateFlow()

    private fun readSettings(): AppSettings {
        val mode = try {
            AppThemeMode.valueOf(
                prefs.getString(KEY_THEME_MODE, AppThemeMode.SYSTEM.name)
                    ?: AppThemeMode.SYSTEM.name
            )
        } catch (_: Exception) {
            AppThemeMode.SYSTEM
        }
        val language = try {
            AppLanguage.valueOf(
                prefs.getString(KEY_APP_LANGUAGE, AppLanguage.SYSTEM.name)
                    ?: AppLanguage.SYSTEM.name
            )
        } catch (_: Exception) {
            AppLanguage.SYSTEM
        }
        return AppSettings(
            themeMode = mode,
            appLanguage = language,
            isWifiOnlyDownload = prefs.getBoolean(KEY_WIFI_ONLY, false),
            isAutoPlayMedia = prefs.getBoolean(KEY_AUTO_PLAY, true),
            isFullscreenEnabled = prefs.getBoolean(KEY_FULLSCREEN, false),
            dailyReadingGoalMinutes = prefs.getInt(KEY_DAILY_GOAL_MINUTES, 20)
        )
    }

    fun setAppLanguage(language: AppLanguage) {
        prefs.edit().putString(KEY_APP_LANGUAGE, language.name).apply()
        _settings.value = _settings.value.copy(appLanguage = language)
    }

    fun setThemeMode(mode: AppThemeMode) {
        prefs.edit().putString(KEY_THEME_MODE, mode.name).apply()
        _settings.value = _settings.value.copy(themeMode = mode)
    }

    fun setFullscreenEnabled(enabled: Boolean) {
        prefs.edit().putBoolean(KEY_FULLSCREEN, enabled).apply()
        _settings.value = _settings.value.copy(isFullscreenEnabled = enabled)
    }

    fun setWifiOnlyDownload(enabled: Boolean) {
        prefs.edit().putBoolean(KEY_WIFI_ONLY, enabled).apply()
        _settings.value = _settings.value.copy(isWifiOnlyDownload = enabled)
    }

    fun setAutoPlayMedia(enabled: Boolean) {
        prefs.edit().putBoolean(KEY_AUTO_PLAY, enabled).apply()
        _settings.value = _settings.value.copy(isAutoPlayMedia = enabled)
    }

    private val _followedCreators = MutableStateFlow(readFollowedCreators())
    val followedCreators: StateFlow<Set<String>> = _followedCreators.asStateFlow()

    private fun readFollowedCreators(): Set<String> {
        return prefs.getStringSet(KEY_FOLLOWED_CREATORS, emptySet())
            ?.toSet()
            ?: emptySet()
    }

    fun toggleFollowCreator(creatorKey: String): Boolean {
        val normalized = creatorKey.trim().lowercase()
        if (normalized.isBlank()) return false
        val current = _followedCreators.value.toMutableSet()
        val nowFollowing = if (current.contains(normalized)) {
            current.remove(normalized)
            false
        } else {
            current.add(normalized)
            true
        }
        prefs.edit().putStringSet(KEY_FOLLOWED_CREATORS, current.toSet()).apply()
        _followedCreators.value = current.toSet()
        return nowFollowing
    }

    private val _watchLaterIds = MutableStateFlow(readWatchLaterIds())
    val watchLaterIds: StateFlow<Set<String>> = _watchLaterIds.asStateFlow()

    private fun readWatchLaterIds(): Set<String> {
        return prefs.getStringSet(KEY_WATCH_LATER_IDS, emptySet())
            ?.toSet()
            ?: emptySet()
    }

    fun toggleWatchLater(identifier: String): Boolean {
        val normalized = identifier.trim()
        if (normalized.isBlank()) return false
        val current = _watchLaterIds.value.toMutableSet()
        val added = if (current.contains(normalized)) {
            current.remove(normalized)
            false
        } else {
            current.add(normalized)
            true
        }
        prefs.edit().putStringSet(KEY_WATCH_LATER_IDS, current.toSet()).apply()
        _watchLaterIds.value = current.toSet()
        return added
    }

    fun setDailyReadingGoalMinutes(minutes: Int) {
        val safe = minutes.coerceIn(5, 180)
        prefs.edit().putInt(KEY_DAILY_GOAL_MINUTES, safe).apply()
        _settings.value = _settings.value.copy(dailyReadingGoalMinutes = safe)
    }

    companion object {
        const val PREFS_NAME = "archivemela_settings"
        private const val KEY_THEME_MODE = "theme_mode"
        const val KEY_APP_LANGUAGE = "app_language"
        private const val KEY_WIFI_ONLY = "wifi_only"
        private const val KEY_AUTO_PLAY = "auto_play"
        private const val KEY_FULLSCREEN = "fullscreen_enabled"
        private const val KEY_DAILY_GOAL_MINUTES = "daily_goal_minutes"
        private const val KEY_FOLLOWED_CREATORS = "followed_creators"
        private const val KEY_WATCH_LATER_IDS = "watch_later_ids"

        fun readSavedLanguage(context: Context): AppLanguage {
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            return try {
                AppLanguage.valueOf(
                    prefs.getString(KEY_APP_LANGUAGE, AppLanguage.SYSTEM.name)
                        ?: AppLanguage.SYSTEM.name
                )
            } catch (_: Exception) {
                AppLanguage.SYSTEM
            }
        }
    }
}
