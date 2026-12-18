package com.example.core.config

import android.content.Context
import android.content.res.Configuration
import android.content.res.Resources
import androidx.annotation.StringRes
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.ReadOnlyComposable
import androidx.compose.runtime.compositionLocalOf
import androidx.compose.runtime.remember
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.unit.LayoutDirection
import java.util.Locale

private val systemDefaultLocale: Locale = Locale.getDefault()

val LocalLocalizedResources = compositionLocalOf<Resources?> { null }
val LocalAppLanguage = compositionLocalOf { AppLanguage.SYSTEM }

/**
 * Resolves the target [Locale] for a selected [AppLanguage].
 */
fun resolveLocaleForLanguage(language: AppLanguage): Locale {
    return if (language == AppLanguage.SYSTEM || language.languageTag.isBlank()) {
        systemDefaultLocale
    } else {
        Locale.forLanguageTag(language.languageTag)
    }
}

/**
 * Wraps a base [Context] with a localized [Configuration] matching the saved [AppLanguage].
 */
fun Context.createLocalizedContext(language: AppLanguage): Context {
    val locale = resolveLocaleForLanguage(language)
    val config = Configuration(resources.configuration)
    config.setLocale(locale)
    config.setLayoutDirection(locale)
    return createConfigurationContext(config)
}

/**
 * Provides reactive localized Android string resources and automatic RTL/LTR [LayoutDirection]
 * across the entire Compose hierarchy — enabling instant in-app language switching
 * without breaking Activity casts or interrupting active audio playback.
 */
@Composable
fun ProvideAppLocale(
    language: AppLanguage,
    content: @Composable () -> Unit
) {
    val baseContext = LocalContext.current
    val localizedResources = remember(baseContext, language) {
        val locale = resolveLocaleForLanguage(language)
        Locale.setDefault(locale)
        baseContext.createLocalizedContext(language).resources
    }
    val layoutDirection = remember(language) {
        val resolved = resolveLocaleForLanguage(language)
        val isRtl = language.isRtl ||
            (language == AppLanguage.SYSTEM && resolved.language in setOf("ar", "he", "fa", "ur"))
        if (isRtl) LayoutDirection.Rtl else LayoutDirection.Ltr
    }

    CompositionLocalProvider(
        LocalLocalizedResources provides localizedResources,
        LocalAppLanguage provides language,
        LocalLayoutDirection provides layoutDirection,
        content = content
    )
}

/**
 * Reads a localized string resource reactively from the active in-app language.
 */
@Composable
@ReadOnlyComposable
fun appString(@StringRes id: Int): String {
    val res = LocalLocalizedResources.current ?: LocalContext.current.resources
    return res.getString(id)
}

/**
 * Reads a formatted localized string resource reactively from the active in-app language.
 */
@Composable
@ReadOnlyComposable
fun appString(@StringRes id: Int, vararg formatArgs: Any): String {
    val res = LocalLocalizedResources.current ?: LocalContext.current.resources
    return res.getString(id, *formatArgs)
}
