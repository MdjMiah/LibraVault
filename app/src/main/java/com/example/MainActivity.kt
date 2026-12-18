package com.example

import android.content.Context
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.core.ads.AdConsentManager
import com.example.core.config.AppSettingsRepository
import com.example.core.config.AppThemeMode
import com.example.core.config.ProvideAppLocale
import com.example.core.config.createLocalizedContext
import com.example.presentation.navigation.ArchiveMelaNavHost
import com.example.ui.theme.ArchiveMelaTheme
import com.example.util.FullscreenHelper

class MainActivity : ComponentActivity() {

    override fun attachBaseContext(newBase: Context) {
        val savedLanguage = AppSettingsRepository.readSavedLanguage(newBase)
        super.attachBaseContext(newBase.createLocalizedContext(savedLanguage))
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.auto(
                android.graphics.Color.TRANSPARENT,
                android.graphics.Color.TRANSPARENT
            ),
            navigationBarStyle = SystemBarStyle.auto(
                android.graphics.Color.TRANSPARENT,
                android.graphics.Color.TRANSPARENT
            )
        )
        AdConsentManager.gatherConsent(this)

        val app = application as ArchiveMelaApplication

        setContent {
            val settingsState by app.settingsRepository.settings.collectAsStateWithLifecycle()

            LaunchedEffect(settingsState.isFullscreenEnabled) {
                FullscreenHelper.setFullscreen(this@MainActivity, settingsState.isFullscreenEnabled)
            }

            val isDark = when (settingsState.themeMode) {
                AppThemeMode.SYSTEM -> isSystemInDarkTheme()
                AppThemeMode.LIGHT -> false
                AppThemeMode.DARK -> true
            }

            ProvideAppLocale(language = settingsState.appLanguage) {
                ArchiveMelaTheme(darkTheme = isDark) {
                    Surface(
                        modifier = Modifier.fillMaxSize(),
                        color = MaterialTheme.colorScheme.background
                    ) {
                        // Draw full-bleed edge-to-edge so every screen's real background
                        // seamlessly flows behind both the top header and mobile status bar icons.
                        Box(modifier = Modifier.fillMaxSize()) {
                            ArchiveMelaNavHost()
                        }
                    }
                }
            }
        }
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) {
            val app = application as ArchiveMelaApplication
            val isFullscreen = app.settingsRepository.settings.value.isFullscreenEnabled
            if (isFullscreen) {
                FullscreenHelper.enterFullscreen(this)
            } else {
                FullscreenHelper.exitFullscreen(this)
            }
        }
    }
}
