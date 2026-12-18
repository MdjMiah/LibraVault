package com.example.util

import android.app.Activity
import android.content.Context
import android.content.ContextWrapper
import android.view.Window
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalView
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat

/**
 * Robust WindowInsetsController & SystemUi helper for managing status and navigation bar visibility
 * both system-wide and dynamically inside media playback, reader, and viewer screens.
 */
object FullscreenHelper {

    /**
     * Finds the host Activity from a given Context.
     */
    fun findActivity(context: Context): Activity? {
        var currentContext = context
        while (currentContext is ContextWrapper) {
            if (currentContext is Activity) {
                return currentContext
            }
            currentContext = currentContext.baseContext
        }
        return null
    }

    /**
     * Enter immersive sticky fullscreen mode (hides status bar and navigation bar).
     * System bars reappear temporarily on swipe from edges and auto-hide again.
     */
    fun enterFullscreen(activity: Activity) {
        val window = activity.window ?: return
        WindowCompat.setDecorFitsSystemWindows(window, false)

        val controller = WindowCompat.getInsetsController(window, window.decorView)
        controller.systemBarsBehavior =
            WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        controller.hide(WindowInsetsCompat.Type.systemBars())
    }

    /**
     * Exit fullscreen mode, restoring system status bar and navigation bar.
     */
    fun exitFullscreen(activity: Activity) {
        val window = activity.window ?: return
        val controller = WindowCompat.getInsetsController(window, window.decorView)
        controller.show(WindowInsetsCompat.Type.systemBars())
    }

    /**
     * Apply or toggle fullscreen mode dynamically.
     */
    fun setFullscreen(activity: Activity, enabled: Boolean) {
        if (enabled) {
            enterFullscreen(activity)
        } else {
            exitFullscreen(activity)
        }
    }

    /**
     * Hide or show specific system bar types (status bar or navigation bar).
     */
    fun setSystemBarsVisibility(
        activity: Activity,
        showStatusBar: Boolean = true,
        showNavigationBar: Boolean = true
    ) {
        val window = activity.window ?: return
        val controller = WindowCompat.getInsetsController(window, window.decorView)
        controller.systemBarsBehavior =
            WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE

        if (showStatusBar) {
            controller.show(WindowInsetsCompat.Type.statusBars())
        } else {
            controller.hide(WindowInsetsCompat.Type.statusBars())
        }

        if (showNavigationBar) {
            controller.show(WindowInsetsCompat.Type.navigationBars())
        } else {
            controller.hide(WindowInsetsCompat.Type.navigationBars())
        }
    }
}

/**
 * Composable side-effect that dynamically enters fullscreen immersive mode
 * for the lifetime of the composable (e.g. Video player, Audio playback, Photo Viewer, PDF Reader)
 * and safely restores previous or system-configured state upon exit.
 */
@Composable
fun DynamicImmersiveMode(
    enabled: Boolean = true,
    restoreFullscreenOnExit: Boolean? = null
) {
    val context = LocalContext.current
    val activity = FullscreenHelper.findActivity(context) ?: return

    DisposableEffect(enabled) {
        if (enabled) {
            FullscreenHelper.enterFullscreen(activity)
        } else {
            val prefs = activity.getSharedPreferences("archivemela_settings", Context.MODE_PRIVATE)
            val appFullscreen = prefs.getBoolean("fullscreen_enabled", false)
            FullscreenHelper.setFullscreen(activity, appFullscreen)
        }

        onDispose {
            val restoreState = restoreFullscreenOnExit ?: run {
                val prefs = activity.getSharedPreferences("archivemela_settings", Context.MODE_PRIVATE)
                prefs.getBoolean("fullscreen_enabled", false)
            }
            FullscreenHelper.setFullscreen(activity, restoreState)
        }
    }
}
