package com.example.ui.theme

import android.app.Activity
import android.os.Build
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.dynamicDarkColorScheme
import androidx.compose.material3.dynamicLightColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.compositionLocalOf
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalView
import androidx.core.view.WindowCompat

/**
 * ArchiveMela Custom Material 3 Dark Color Scheme
 * Deep nocturnal leather and obsidian reading environment.
 */
val ArchiveMelaDarkColorScheme = darkColorScheme(
    primary = ArchiveAmberPrimaryDark,
    onPrimary = ArchiveOnPrimaryDark,
    primaryContainer = ArchivePrimaryContainerDark,
    onPrimaryContainer = ArchiveOnPrimaryContainerDark,
    inversePrimary = ArchiveAmberPrimaryLight,

    secondary = ArchiveIndigoSecondaryDark,
    onSecondary = ArchiveOnSecondaryDark,
    secondaryContainer = ArchiveSecondaryContainerDark,
    onSecondaryContainer = ArchiveOnSecondaryContainerDark,

    tertiary = ArchiveAntiqueBrassTertiaryDark,
    onTertiary = ArchiveOnTertiaryDark,
    tertiaryContainer = ArchiveTertiaryContainerDark,
    onTertiaryContainer = ArchiveOnTertiaryContainerDark,

    background = ArchiveBackgroundDark,
    onBackground = ArchiveOnBackgroundDark,
    surface = ArchiveSurfaceDark,
    onSurface = ArchiveOnSurfaceDark,
    surfaceVariant = ArchiveSurfaceVariantDark,
    onSurfaceVariant = ArchiveOnSurfaceVariantDark,
    surfaceTint = ArchiveAmberPrimaryDark,
    inverseSurface = ArchiveSurfaceLight,
    inverseOnSurface = ArchiveOnSurfaceLight,

    surfaceContainerLowest = ArchiveSurfaceContainerLowestDark,
    surfaceContainerLow = ArchiveSurfaceContainerLowDark,
    surfaceContainer = ArchiveSurfaceContainerDark,
    surfaceContainerHigh = ArchiveSurfaceContainerHighDark,
    surfaceContainerHighest = ArchiveSurfaceContainerHighestDark,

    outline = ArchiveOutlineDark,
    outlineVariant = ArchiveOutlineVariantDark,

    error = ArchiveErrorDark,
    onError = ArchiveOnErrorDark,
    errorContainer = ArchiveErrorContainerDark,
    onErrorContainer = ArchiveOnErrorContainerDark
)

/**
 * ArchiveMela Custom Material 3 Light Color Scheme
 * Archival parchment, warm vellum, rich amber leather, and scholarly ink.
 */
val ArchiveMelaLightColorScheme = lightColorScheme(
    primary = ArchiveAmberPrimaryLight,
    onPrimary = ArchiveOnPrimaryLight,
    primaryContainer = ArchivePrimaryContainerLight,
    onPrimaryContainer = ArchiveOnPrimaryContainerLight,
    inversePrimary = ArchiveAmberPrimaryDark,

    secondary = ArchiveIndigoSecondaryLight,
    onSecondary = ArchiveOnSecondaryLight,
    secondaryContainer = ArchiveSecondaryContainerLight,
    onSecondaryContainer = ArchiveOnSecondaryContainerLight,

    tertiary = ArchiveAntiqueBrassTertiaryLight,
    onTertiary = ArchiveOnTertiaryLight,
    tertiaryContainer = ArchiveTertiaryContainerLight,
    onTertiaryContainer = ArchiveOnTertiaryContainerLight,

    background = ArchiveBackgroundLight,
    onBackground = ArchiveOnBackgroundLight,
    surface = ArchiveSurfaceLight,
    onSurface = ArchiveOnSurfaceLight,
    surfaceVariant = ArchiveSurfaceVariantLight,
    onSurfaceVariant = ArchiveOnSurfaceVariantLight,
    surfaceTint = ArchiveAmberPrimaryLight,
    inverseSurface = ArchiveSurfaceDark,
    inverseOnSurface = ArchiveOnSurfaceDark,

    surfaceContainerLowest = ArchiveSurfaceContainerLowestLight,
    surfaceContainerLow = ArchiveSurfaceContainerLowLight,
    surfaceContainer = ArchiveSurfaceContainerLight,
    surfaceContainerHigh = ArchiveSurfaceContainerHighLight,
    surfaceContainerHighest = ArchiveSurfaceContainerHighestLight,

    outline = ArchiveOutlineLight,
    outlineVariant = ArchiveOutlineVariantLight,

    error = ArchiveErrorLight,
    onError = ArchiveOnErrorLight,
    errorContainer = ArchiveErrorContainerLight,
    onErrorContainer = ArchiveOnErrorContainerLight
)

data class StudioBrandTokens(
    val isDark: Boolean,
    val brandPrimary: Color,
    val brandHighlight: Color,
    val brandDeep: Color,
    val brandSecondary: Color,
    val brandEmerald: Color,
    val goldGradient: Brush,
    val sheenColors: List<Color>,
    val topWashColor: Color,
    val ambientGlowPrimary: Color,
    val ambientGlowSecondary: Color,
    val dockSurfaceColor: Color,
    val elevatedCardSurface: Color,
    val cardSurfaceTop: Color,
    val cardSurfaceBottom: Color,
    val cardSurfaceBrush: Brush,
    val cardRimHighlight: Color,
    val cardBorderColor: Color
) {
    companion object {
        fun forTheme(darkTheme: Boolean): StudioBrandTokens {
            val primary = if (darkTheme) BrandGoldDark else BrandGoldLight
            val highlight = if (darkTheme) BrandGoldHighlightDark else BrandGoldHighlightLight
            val deep = if (darkTheme) BrandGoldDeepDark else BrandGoldDeepLight
            val secondary = if (darkTheme) ArchiveIndigoSecondaryDark else ArchiveIndigoSecondaryLight
            val emerald = if (darkTheme) ArchiveAntiqueBrassTertiaryDark else ArchiveAntiqueBrassTertiaryLight
            val cardTop = if (darkTheme) Color(0xFF1A2234) else Color(0xFFFFFFFF)
            val cardBottom = if (darkTheme) Color(0xFF111724) else Color(0xFFFAF5EA)
            return StudioBrandTokens(
                isDark = darkTheme,
                brandPrimary = primary,
                brandHighlight = highlight,
                brandDeep = deep,
                brandSecondary = secondary,
                brandEmerald = emerald,
                goldGradient = Brush.linearGradient(listOf(deep, primary, highlight)),
                sheenColors = listOf(
                    primary.copy(alpha = if (darkTheme) 0.24f else 0.34f),
                    highlight.copy(alpha = if (darkTheme) 0.72f else 0.90f),
                    secondary.copy(alpha = if (darkTheme) 0.30f else 0.32f),
                    primary.copy(alpha = if (darkTheme) 0.24f else 0.34f)
                ),
                topWashColor = if (darkTheme) {
                    primary.copy(alpha = 0.14f)
                } else {
                    highlight.copy(alpha = 0.24f)
                },
                ambientGlowPrimary = if (darkTheme) {
                    primary.copy(alpha = 0.20f)
                } else {
                    highlight.copy(alpha = 0.36f)
                },
                ambientGlowSecondary = if (darkTheme) {
                    secondary.copy(alpha = 0.15f)
                } else {
                    secondary.copy(alpha = 0.16f)
                },
                dockSurfaceColor = if (darkTheme) {
                    ArchiveSurfaceContainerHighDark.copy(alpha = 0.96f)
                } else {
                    Color(0xFAFFFDF7)
                },
                elevatedCardSurface = if (darkTheme) {
                    Color(0xFF161E2E)
                } else {
                    ArchiveSurfaceLight
                },
                cardSurfaceTop = cardTop,
                cardSurfaceBottom = cardBottom,
                cardSurfaceBrush = Brush.verticalGradient(listOf(cardTop, cardBottom)),
                cardRimHighlight = if (darkTheme) {
                    Color.White.copy(alpha = 0.14f)
                } else {
                    Color.White.copy(alpha = 0.92f)
                },
                cardBorderColor = if (darkTheme) {
                    Color(0xFF2D3952).copy(alpha = 0.68f)
                } else {
                    ArchiveOutlineVariantLight.copy(alpha = 0.88f)
                }
            )
        }
    }
}

val LocalIsDarkTheme = compositionLocalOf { false }
val LocalStudioBrand = compositionLocalOf { StudioBrandTokens.forTheme(false) }

@Composable
fun ArchiveMelaTheme(
    darkTheme: Boolean = isSystemInDarkTheme(),
    // Default to false so our brand palette takes pride of place rather than system dynamic wallpaper
    dynamicColor: Boolean = false,
    content: @Composable () -> Unit
) {
    val colorScheme = when {
        dynamicColor && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S -> {
            val context = LocalContext.current
            if (darkTheme) dynamicDarkColorScheme(context) else dynamicLightColorScheme(context)
        }
        darkTheme -> ArchiveMelaDarkColorScheme
        else -> ArchiveMelaLightColorScheme
    }
    val brandTokens = StudioBrandTokens.forTheme(darkTheme)

    val view = LocalView.current
    if (!view.isInEditMode) {
        SideEffect {
            val window = (view.context as? Activity)?.window
            if (window != null) {
                @Suppress("DEPRECATION")
                window.statusBarColor = android.graphics.Color.TRANSPARENT
                @Suppress("DEPRECATION")
                window.navigationBarColor = android.graphics.Color.TRANSPARENT
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    window.isStatusBarContrastEnforced = false
                    window.isNavigationBarContrastEnforced = false
                }
                val insetsController = WindowCompat.getInsetsController(window, view)
                // Light status bars = dark icons (WiFi, battery, time, signal) on light background
                insetsController.isAppearanceLightStatusBars = !darkTheme
                insetsController.isAppearanceLightNavigationBars = !darkTheme
            }
        }
    }

    CompositionLocalProvider(
        LocalIsDarkTheme provides darkTheme,
        LocalStudioBrand provides brandTokens
    ) {
        MaterialTheme(
            colorScheme = colorScheme,
            typography = Typography,
            content = content
        )
    }
}

/**
 * Dynamically overrides system status bar icon contrast (white vs dark icons)
 * to match a screen's own custom top background (e.g. blurred cover art, dark player, sepia PDF)
 * and automatically restores the app theme's default when leaving the screen.
 */
@Composable
fun StudioStatusBarStyle(darkIcons: Boolean) {
    val view = LocalView.current
    val defaultDarkIcons = !LocalIsDarkTheme.current
    if (!view.isInEditMode) {
        DisposableEffect(view, darkIcons, defaultDarkIcons) {
            val window = (view.context as? Activity)?.window
            val controller = window?.let { WindowCompat.getInsetsController(it, view) }
            controller?.isAppearanceLightStatusBars = darkIcons
            onDispose {
                controller?.isAppearanceLightStatusBars = defaultDarkIcons
            }
        }
    }
}
