package com.example.presentation.settings

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.widget.Toast
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowRight
import androidx.compose.material.icons.filled.BrightnessAuto
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.CleaningServices
import androidx.compose.material.icons.filled.DarkMode
import androidx.compose.material.icons.filled.Fullscreen
import androidx.compose.material.icons.filled.Gavel
import androidx.compose.material.icons.filled.History
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.LightMode
import androidx.compose.material.icons.filled.OpenInBrowser
import androidx.compose.material.icons.filled.Palette
import androidx.compose.material.icons.filled.PlayCircleOutline
import androidx.compose.material.icons.filled.PrivacyTip
import androidx.compose.material.icons.filled.Storage
import androidx.compose.material.icons.filled.Translate
import androidx.compose.material.icons.filled.Wifi
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.input.nestedscroll.nestedScroll
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.example.R
import com.example.core.ads.AdConsentManager
import com.example.core.config.AppLanguage
import com.example.core.config.AppThemeMode
import com.example.core.config.appString
import com.example.presentation.components.StudioAmbientAuroraBackdrop
import com.example.presentation.components.StudioCollapsingTopBar
import com.example.presentation.components.rememberStudioScrollChromeState
import com.example.presentation.components.studioGlassBevel
import com.example.presentation.components.studioPressScale
import com.example.presentation.components.studioTopBarTotalHeight
import com.example.ui.theme.BrandWordmarkFamily
import com.example.ui.theme.LocalStudioBrand
import com.example.ui.theme.MediaAudioAccent
import com.example.ui.theme.MediaImageAccent
import com.example.ui.theme.MediaSoftwareAccent
import com.example.ui.theme.MediaTextAccent
import com.example.ui.theme.MediaVideoAccent
import com.example.ui.theme.StudioTextStyles
import kotlinx.coroutines.launch

private enum class PendingClearAction {
    NONE, CACHE, HISTORY
}

@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
fun SettingsScreen(
    onNavigateBack: () -> Unit,
    viewModel: SettingsViewModel = viewModel()
) {
    val uiState by viewModel.uiState.collectAsStateWithLifecycle()
    val isPrivacyOptionsRequired by AdConsentManager.isPrivacyOptionsRequired.collectAsStateWithLifecycle()
    val context = LocalContext.current
    val brand = LocalStudioBrand.current
    var pendingClearAction by remember { mutableStateOf(PendingClearAction.NONE) }
    var showPrivacyDialog by remember { mutableStateOf(false) }

    LaunchedEffect(Unit) {
        viewModel.refreshCacheStats()
    }

    LaunchedEffect(uiState.message) {
        uiState.message?.let {
            Toast.makeText(context, it, Toast.LENGTH_SHORT).show()
            viewModel.clearMessage()
        }
    }

    if (showPrivacyDialog) {
        AlertDialog(
            onDismissRequest = { showPrivacyDialog = false },
            title = { Text("Privacy & Ads Notice") },
            text = {
                Text(
                    "LibraVault stores your bookmarks, reading progress, and search history locally on your device. " +
                        "To keep the app free, LibraVault uses Google AdMob to display non-intrusive ads on browse screens. " +
                        "Ads are never shown inside the PDF Reader or Media Player. " +
                        "Google AdMob may use device identifiers according to your consent choices."
                )
            },
            confirmButton = {
                TextButton(onClick = { showPrivacyDialog = false }) {
                    Text("Got it")
                }
            }
        )
    }

    if (pendingClearAction != PendingClearAction.NONE) {
        val isCache = pendingClearAction == PendingClearAction.CACHE
        AlertDialog(
            onDismissRequest = { pendingClearAction = PendingClearAction.NONE },
            title = { Text(if (isCache) "Clear Offline Cache?" else "Clear History?") },
            text = {
                Text(
                    if (isCache) {
                        "This removes cached item metadata and ${uiState.cachedPdfCount} temporary PDF file(s) (${formatCacheSize(uiState.cachedPdfBytes)}). Your Downloads and Bookmarks stay untouched."
                    } else {
                        "This clears all recently viewed items and recent search queries."
                    }
                )
            },
            confirmButton = {
                TextButton(
                    onClick = {
                        if (isCache) viewModel.clearCache() else viewModel.clearHistory()
                        pendingClearAction = PendingClearAction.NONE
                    },
                    colors = ButtonDefaults.textButtonColors(contentColor = MaterialTheme.colorScheme.error),
                    modifier = Modifier.testTag("settings_confirm_clear")
                ) {
                    Text("Clear")
                }
            },
            dismissButton = {
                TextButton(onClick = { pendingClearAction = PendingClearAction.NONE }) {
                    Text("Cancel")
                }
            }
        )
    }

    val listState = rememberLazyListState()
    val coroutineScope = rememberCoroutineScope()
    val isAtTop by remember {
        derivedStateOf { listState.firstVisibleItemIndex == 0 && listState.firstVisibleItemScrollOffset < 20 }
    }
    val chromeState = rememberStudioScrollChromeState(isAtTop = isAtTop, syncBottomBar = false)
    val topBarTotalHeight = studioTopBarTotalHeight()

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background)
            .nestedScroll(chromeState.nestedScrollConnection)
    ) {
        StudioAmbientAuroraBackdrop(
            modifier = Modifier
                .fillMaxWidth()
                .height(topBarTotalHeight + 180.dp)
        )

        LazyColumn(
            state = listState,
            horizontalAlignment = Alignment.CenterHorizontally,
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(
                start = 16.dp,
                end = 16.dp,
                top = topBarTotalHeight + 8.dp,
                bottom = 44.dp
            ),
            verticalArrangement = Arrangement.spacedBy(18.dp)
        ) {
            // 1. PERSONALIZATION (Theme Mode Cards + App Language)
            item(key = "settings_personalization_section") {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .widthIn(max = 600.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    SettingsGroupEyebrow(
                        title = appString(R.string.settings_appearance),
                        icon = Icons.Default.Palette,
                        accent = brand.brandPrimary
                    )

                    StudioSettingsCard {
                        // Visual 3-Column Theme Selector
                        Text(
                            text = appString(R.string.settings_theme),
                            style = MaterialTheme.typography.titleSmall,
                            fontWeight = FontWeight.Bold,
                            color = MaterialTheme.colorScheme.onSurface
                        )
                        Spacer(modifier = Modifier.height(10.dp))
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            AppThemeMode.entries.forEach { mode ->
                                val selected = uiState.themeMode == mode
                                val modeIcon = when (mode) {
                                    AppThemeMode.SYSTEM -> Icons.Default.BrightnessAuto
                                    AppThemeMode.LIGHT -> Icons.Default.LightMode
                                    AppThemeMode.DARK -> Icons.Default.DarkMode
                                }
                                val modeLabel = when (mode) {
                                    AppThemeMode.SYSTEM -> appString(R.string.settings_theme_system)
                                    AppThemeMode.LIGHT -> appString(R.string.settings_theme_light)
                                    AppThemeMode.DARK -> appString(R.string.settings_theme_dark)
                                }
                                Surface(
                                    onClick = { viewModel.setThemeMode(mode) },
                                    shape = RoundedCornerShape(14.dp),
                                    color = if (selected) {
                                        brand.brandPrimary.copy(alpha = if (brand.isDark) 0.22f else 0.14f)
                                    } else {
                                        MaterialTheme.colorScheme.surfaceVariant.copy(alpha = if (brand.isDark) 0.36f else 0.50f)
                                    },
                                    border = BorderStroke(
                                        width = if (selected) 1.25.dp else 0.8.dp,
                                        color = if (selected) {
                                            brand.brandPrimary.copy(alpha = 0.72f)
                                        } else {
                                            brand.cardBorderColor
                                        }
                                    ),
                                    modifier = Modifier
                                        .weight(1f)
                                        .height(66.dp)
                                        .studioPressScale(0.96f)
                                        .testTag("settings_theme_${mode.name.lowercase()}")
                                ) {
                                    Column(
                                        modifier = Modifier
                                            .fillMaxSize()
                                            .padding(horizontal = 6.dp, vertical = 8.dp),
                                        horizontalAlignment = Alignment.CenterHorizontally,
                                        verticalArrangement = Arrangement.Center
                                    ) {
                                        Icon(
                                            imageVector = modeIcon,
                                            contentDescription = modeLabel,
                                            tint = if (selected) brand.brandPrimary else MaterialTheme.colorScheme.onSurfaceVariant,
                                            modifier = Modifier.size(20.dp)
                                        )
                                        Spacer(modifier = Modifier.height(5.dp))
                                        Text(
                                            text = modeLabel,
                                            style = MaterialTheme.typography.labelSmall,
                                            fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
                                            color = if (selected) brand.brandPrimary else MaterialTheme.colorScheme.onSurface,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                    }
                                }
                            }
                        }

                        HorizontalDivider(
                            modifier = Modifier.padding(vertical = 14.dp),
                            color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.35f)
                        )

                        // App Language Picker
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            SettingsLeadingIconBadge(
                                icon = Icons.Default.Translate,
                                accent = MediaImageAccent
                            )
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = appString(R.string.settings_language),
                                    style = MaterialTheme.typography.titleSmall,
                                    fontWeight = FontWeight.Bold,
                                    color = MaterialTheme.colorScheme.onSurface
                                )
                                Text(
                                    text = appString(R.string.settings_language_desc),
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                        }

                        Spacer(modifier = Modifier.height(10.dp))

                        FlowRow(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            AppLanguage.entries.forEach { lang ->
                                val selected = uiState.appLanguage == lang
                                Surface(
                                    onClick = { viewModel.setAppLanguage(lang) },
                                    shape = RoundedCornerShape(12.dp),
                                    color = if (selected) {
                                        brand.brandPrimary.copy(alpha = if (brand.isDark) 0.22f else 0.14f)
                                    } else {
                                        MaterialTheme.colorScheme.surfaceVariant.copy(alpha = if (brand.isDark) 0.32f else 0.45f)
                                    },
                                    border = BorderStroke(
                                        width = if (selected) 1.15.dp else 0.8.dp,
                                        color = if (selected) {
                                            brand.brandPrimary.copy(alpha = 0.68f)
                                        } else {
                                            brand.cardBorderColor
                                        }
                                    ),
                                    modifier = Modifier
                                        .heightIn(min = 38.dp)
                                        .testTag("settings_language_${lang.name.lowercase()}")
                                ) {
                                    Row(
                                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(5.dp)
                                    ) {
                                        if (selected) {
                                            Icon(
                                                imageVector = Icons.Default.Check,
                                                contentDescription = null,
                                                tint = brand.brandPrimary,
                                                modifier = Modifier.size(14.dp)
                                            )
                                        }
                                        Text(
                                            text = if (lang == AppLanguage.SYSTEM) {
                                                appString(R.string.settings_language_system)
                                            } else {
                                                lang.nativeName
                                            },
                                            style = MaterialTheme.typography.labelMedium,
                                            fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
                                            color = if (selected) brand.brandPrimary else MaterialTheme.colorScheme.onSurface
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }

            // 2. DISPLAY & PLAYBACK PREFERENCES
            item(key = "settings_display_section") {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .widthIn(max = 600.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    SettingsGroupEyebrow(
                        title = appString(R.string.settings_display_prefs),
                        icon = Icons.Default.Fullscreen,
                        accent = MediaAudioAccent
                    )

                    StudioSettingsCard {
                        SettingsSwitchRow(
                            icon = Icons.Default.Fullscreen,
                            accent = MediaTextAccent,
                            title = appString(R.string.settings_fullscreen_title),
                            subtitle = appString(R.string.settings_fullscreen_desc),
                            checked = uiState.isFullscreenEnabled,
                            onCheckedChange = { viewModel.setFullscreenEnabled(it) }
                        )

                        HorizontalDivider(
                            modifier = Modifier.padding(vertical = 10.dp),
                            color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.35f)
                        )

                        SettingsSwitchRow(
                            icon = Icons.Default.Wifi,
                            accent = MediaAudioAccent,
                            title = appString(R.string.settings_wifi_only_title),
                            subtitle = appString(R.string.settings_wifi_only_desc),
                            checked = uiState.isWifiOnlyDownload,
                            onCheckedChange = { viewModel.setWifiOnlyDownload(it) }
                        )

                        HorizontalDivider(
                            modifier = Modifier.padding(vertical = 10.dp),
                            color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.35f)
                        )

                        SettingsSwitchRow(
                            icon = Icons.Default.PlayCircleOutline,
                            accent = MediaVideoAccent,
                            title = appString(R.string.settings_autoplay_title),
                            subtitle = appString(R.string.settings_autoplay_desc),
                            checked = uiState.isAutoPlayMedia,
                            onCheckedChange = { viewModel.setAutoPlayMedia(it) }
                        )
                    }
                }
            }

            // 3. DATA & STORAGE
            item(key = "settings_storage_section") {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .widthIn(max = 600.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        SettingsGroupEyebrow(
                            title = appString(R.string.settings_storage_cache),
                            icon = Icons.Default.Storage,
                            accent = MediaSoftwareAccent
                        )
                        // Compact Live Cache Size Pill
                        Surface(
                            shape = RoundedCornerShape(8.dp),
                            color = MediaSoftwareAccent.copy(alpha = if (brand.isDark) 0.18f else 0.12f),
                            border = BorderStroke(0.75.dp, MediaSoftwareAccent.copy(alpha = 0.42f))
                        ) {
                            Text(
                                text = if (uiState.cachedPdfBytes > 0L) {
                                    "${formatCacheSize(uiState.cachedPdfBytes)} • ${uiState.cachedPdfCount} PDF"
                                } else {
                                    "0 B cached"
                                },
                                style = StudioTextStyles.monoPill,
                                fontSize = 9.sp,
                                color = MediaSoftwareAccent,
                                modifier = Modifier.padding(horizontal = 7.dp, vertical = 3.dp)
                            )
                        }
                    }

                    StudioSettingsCard {
                        val cacheDetail = if (uiState.cachedPdfBytes > 0L) {
                            "Cached PDFs: ${formatCacheSize(uiState.cachedPdfBytes)} (${uiState.cachedPdfCount} ${if (uiState.cachedPdfCount == 1) "file" else "files"})"
                        } else {
                            "Removes cached metadata and temporary PDF files"
                        }

                        SettingsActionRow(
                            icon = Icons.Default.CleaningServices,
                            accent = MediaSoftwareAccent,
                            title = appString(R.string.settings_clear_cache_title),
                            subtitle = cacheDetail,
                            actionLabel = appString(R.string.settings_clear_btn),
                            testTag = "clear_cache_button",
                            onClick = { pendingClearAction = PendingClearAction.CACHE }
                        )

                        HorizontalDivider(
                            modifier = Modifier.padding(vertical = 10.dp),
                            color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.35f)
                        )

                        SettingsActionRow(
                            icon = Icons.Default.History,
                            accent = MaterialTheme.colorScheme.error,
                            title = appString(R.string.settings_clear_history_title),
                            subtitle = "Removes recently viewed items and recent search queries",
                            actionLabel = appString(R.string.settings_clear_btn),
                            testTag = "clear_history_button",
                            onClick = { pendingClearAction = PendingClearAction.HISTORY }
                        )
                    }
                }
            }

            // 4. PRIVACY & LEGAL
            item(key = "settings_privacy_section") {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .widthIn(max = 600.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    SettingsGroupEyebrow(
                        title = appString(R.string.settings_privacy_legal),
                        icon = Icons.Default.PrivacyTip,
                        accent = MediaImageAccent
                    )

                    StudioSettingsCard(contentPadding = PaddingValues(horizontal = 14.dp, vertical = 6.dp)) {
                        if (isPrivacyOptionsRequired) {
                            SettingsNavRow(
                                icon = Icons.Default.PrivacyTip,
                                accent = MediaImageAccent,
                                title = "Manage Ad Privacy Choices",
                                subtitle = "Update your GDPR / AdMob consent settings",
                                testTag = "settings_ad_privacy_options",
                                onClick = {
                                    val activity = context as? Activity
                                    if (activity != null) {
                                        AdConsentManager.showPrivacyOptionsForm(activity) { err ->
                                            if (err != null) {
                                                Toast.makeText(context, err, Toast.LENGTH_SHORT).show()
                                            }
                                        }
                                    }
                                }
                            )
                            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.35f))
                        }

                        SettingsNavRow(
                            icon = Icons.Default.Info,
                            accent = brand.brandPrimary,
                            title = "Privacy & Ads Notice",
                            subtitle = "How LibraVault handles data & Google AdMob",
                            testTag = "settings_privacy_policy",
                            onClick = { showPrivacyDialog = true }
                        )

                        HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.35f))

                        SettingsNavRow(
                            icon = Icons.Default.Gavel,
                            accent = MediaTextAccent,
                            title = "Copyright & DMCA Policy",
                            subtitle = "Public domain source & content takedown info",
                            testTag = "settings_dmca_policy",
                            onClick = {
                                val intent = Intent(Intent.ACTION_VIEW, Uri.parse("https://archive.org/about/dmca.php"))
                                context.startActivity(intent)
                            }
                        )
                    }
                }
            }

            // 5. ABOUT LIBRAVAULT (Branded Studio Card)
            item(key = "settings_about_section") {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .widthIn(max = 600.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    SettingsGroupEyebrow(
                        title = appString(R.string.settings_about_title),
                        icon = Icons.Default.Info,
                        accent = brand.brandPrimary
                    )

                    StudioSettingsCard(accentBorder = brand.brandPrimary.copy(alpha = if (brand.isDark) 0.40f else 0.32f)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(12.dp)
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(48.dp)
                                    .clip(RoundedCornerShape(14.dp))
                                    .background(
                                        Brush.radialGradient(
                                            colors = listOf(
                                                brand.brandPrimary.copy(alpha = if (brand.isDark) 0.24f else 0.16f),
                                                Color.Transparent
                                            )
                                        )
                                    ),
                                contentAlignment = Alignment.Center
                            ) {
                                Image(
                                    painter = painterResource(id = R.drawable.libravault_icon),
                                    contentDescription = "LibraVault",
                                    contentScale = ContentScale.Fit,
                                    modifier = Modifier.size(42.dp)
                                )
                            }

                            Column(
                                modifier = Modifier.weight(1f),
                                verticalArrangement = Arrangement.spacedBy(2.dp)
                            ) {
                                Text(
                                    text = "LibraVault",
                                    style = TextStyle(
                                        fontFamily = BrandWordmarkFamily,
                                        fontWeight = FontWeight.Bold,
                                        fontSize = 20.sp,
                                        letterSpacing = 0.85.sp,
                                        brush = Brush.linearGradient(
                                            colors = if (brand.isDark) {
                                                listOf(Color(0xFFFFECB3), brand.brandPrimary, Color(0xFFD99A3B))
                                            } else {
                                                listOf(Color(0xFF7A4B0E), brand.brandPrimary, Color(0xFF4F2F06))
                                            }
                                        )
                                    ),
                                    maxLines = 1
                                )
                                Text(
                                    text = "Books, Audio & Open Archives",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }

                            Surface(
                                shape = RoundedCornerShape(8.dp),
                                color = brand.brandPrimary.copy(alpha = if (brand.isDark) 0.18f else 0.12f),
                                border = BorderStroke(0.8.dp, brand.brandPrimary.copy(alpha = 0.45f))
                            ) {
                                Text(
                                    text = "v1.0.0",
                                    style = StudioTextStyles.monoPill,
                                    fontSize = 9.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = brand.brandPrimary,
                                    modifier = Modifier.padding(horizontal = 7.dp, vertical = 3.dp)
                                )
                            }
                        }

                        Spacer(modifier = Modifier.height(12.dp))

                        Text(
                            text = "This application uses publicly available services and content from Internet Archive. Internet Archive is an independent 501(c)(3) nonprofit digital library dedicated to Universal Access to All Knowledge.",
                            style = MaterialTheme.typography.bodySmall,
                            lineHeight = 18.sp,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )

                        Spacer(modifier = Modifier.height(14.dp))

                        Surface(
                            onClick = {
                                val intent = Intent(Intent.ACTION_VIEW, Uri.parse("https://archive.org"))
                                context.startActivity(intent)
                            },
                            shape = RoundedCornerShape(12.dp),
                            color = brand.brandPrimary.copy(alpha = if (brand.isDark) 0.16f else 0.12f),
                            border = BorderStroke(0.9.dp, brand.brandPrimary.copy(alpha = 0.42f)),
                            modifier = Modifier
                                .fillMaxWidth()
                                .heightIn(min = 48.dp)
                                .studioPressScale(0.98f)
                                .testTag("settings_visit_archive_org")
                        ) {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(horizontal = 14.dp, vertical = 12.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.Center
                            ) {
                                Icon(
                                    imageVector = Icons.Default.OpenInBrowser,
                                    contentDescription = null,
                                    tint = brand.brandPrimary,
                                    modifier = Modifier.size(18.dp)
                                )
                                Spacer(modifier = Modifier.size(8.dp))
                                Text(
                                    text = "Visit archive.org",
                                    style = MaterialTheme.typography.labelLarge,
                                    color = brand.brandPrimary,
                                    fontWeight = FontWeight.Bold
                                )
                            }
                        }
                    }
                }
            }
        }

        StudioCollapsingTopBar(
            isCollapsed = chromeState.isCollapsed,
            navigationIcon = Icons.AutoMirrored.Filled.ArrowBack,
            navigationContentDescription = "Back",
            onNavigationClick = onNavigateBack,
            navigationTestTag = "settings_back_button",
            transparentBackground = isAtTop,
            title = {
                Text(
                    text = appString(R.string.settings_title),
                    style = MaterialTheme.typography.titleLarge,
                    fontWeight = FontWeight.Bold,
                    color = MaterialTheme.colorScheme.onSurface
                )
            },
            onScrollToTop = {
                coroutineScope.launch { listState.animateScrollToItem(0) }
            },
            modifier = Modifier.align(Alignment.TopCenter)
        )
    }
}

private fun formatCacheSize(bytes: Long): String {
    if (bytes <= 0L) return "0 B"
    val kb = bytes / 1024.0
    val mb = kb / 1024.0
    return when {
        mb >= 1.0 -> String.format("%.1f MB", mb)
        kb >= 1.0 -> String.format("%.0f KB", kb)
        else -> "$bytes B"
    }
}

@Composable
private fun SettingsGroupEyebrow(
    title: String,
    icon: ImageVector,
    accent: Color
) {
    Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(6.dp),
        modifier = Modifier.padding(horizontal = 4.dp)
    ) {
        Icon(
            imageVector = icon,
            contentDescription = null,
            tint = accent,
            modifier = Modifier.size(14.dp)
        )
        Text(
            text = title.uppercase(),
            style = StudioTextStyles.eyebrow,
            fontSize = 10.sp,
            color = accent
        )
    }
}

@Composable
private fun StudioSettingsCard(
    accentBorder: Color? = null,
    contentPadding: PaddingValues = PaddingValues(15.dp),
    content: @Composable ColumnScope.() -> Unit
) {
    val brand = LocalStudioBrand.current
    val cardShape = RoundedCornerShape(18.dp)

    Surface(
        shape = cardShape,
        color = brand.cardSurfaceBottom,
        border = BorderStroke(
            width = if (accentBorder != null) 1.05.dp else 0.85.dp,
            color = accentBorder ?: brand.cardBorderColor
        ),
        shadowElevation = if (brand.isDark) 0.dp else 2.dp,
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(brand.cardSurfaceBrush)
                .studioGlassBevel(cornerRadius = 18.dp, accentColor = accentBorder)
                .padding(contentPadding),
            content = content
        )
    }
}

@Composable
private fun SettingsLeadingIconBadge(
    icon: ImageVector,
    accent: Color
) {
    val brand = LocalStudioBrand.current
    Box(
        modifier = Modifier
            .size(36.dp)
            .clip(RoundedCornerShape(11.dp))
            .background(accent.copy(alpha = if (brand.isDark) 0.18f else 0.13f)),
        contentAlignment = Alignment.Center
    ) {
        Icon(
            imageVector = icon,
            contentDescription = null,
            tint = accent,
            modifier = Modifier.size(19.dp)
        )
    }
}

@Composable
private fun SettingsSwitchRow(
    icon: ImageVector,
    accent: Color,
    title: String,
    subtitle: String,
    checked: Boolean,
    onCheckedChange: (Boolean) -> Unit
) {
    val brand = LocalStudioBrand.current
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .heightIn(min = 48.dp),
        horizontalArrangement = Arrangement.spacedBy(12.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        SettingsLeadingIconBadge(icon = icon, accent = accent)
        Column(
            modifier = Modifier.weight(1f),
            verticalArrangement = Arrangement.spacedBy(2.dp)
        ) {
            Text(
                text = title,
                style = MaterialTheme.typography.titleSmall,
                fontWeight = FontWeight.SemiBold,
                color = MaterialTheme.colorScheme.onSurface
            )
            Text(
                text = subtitle,
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
        Switch(
            checked = checked,
            onCheckedChange = onCheckedChange,
            colors = SwitchDefaults.colors(
                checkedThumbColor = Color.White,
                checkedTrackColor = brand.brandPrimary
            )
        )
    }
}

@Composable
private fun SettingsActionRow(
    icon: ImageVector,
    accent: Color,
    title: String,
    subtitle: String,
    actionLabel: String,
    testTag: String,
    onClick: () -> Unit
) {
    val brand = LocalStudioBrand.current
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .heightIn(min = 48.dp),
        horizontalArrangement = Arrangement.spacedBy(12.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        SettingsLeadingIconBadge(icon = icon, accent = accent)
        Column(
            modifier = Modifier.weight(1f),
            verticalArrangement = Arrangement.spacedBy(2.dp)
        ) {
            Text(
                text = title,
                style = MaterialTheme.typography.titleSmall,
                fontWeight = FontWeight.SemiBold,
                color = MaterialTheme.colorScheme.onSurface
            )
            Text(
                text = subtitle,
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
        Surface(
            onClick = onClick,
            shape = RoundedCornerShape(10.dp),
            color = accent.copy(alpha = if (brand.isDark) 0.16f else 0.10f),
            border = BorderStroke(0.85.dp, accent.copy(alpha = 0.42f)),
            modifier = Modifier
                .heightIn(min = 40.dp)
                .testTag(testTag)
        ) {
            Box(
                contentAlignment = Alignment.Center,
                modifier = Modifier.padding(horizontal = 14.dp, vertical = 9.dp)
            ) {
                Text(
                    text = actionLabel,
                    style = MaterialTheme.typography.labelMedium,
                    fontWeight = FontWeight.Bold,
                    color = accent
                )
            }
        }
    }
}

@Composable
private fun SettingsNavRow(
    icon: ImageVector,
    accent: Color,
    title: String,
    subtitle: String,
    testTag: String,
    onClick: () -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .heightIn(min = 58.dp)
            .clickable(onClick = onClick)
            .padding(vertical = 10.dp)
            .testTag(testTag),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        SettingsLeadingIconBadge(icon = icon, accent = accent)
        Column(
            modifier = Modifier.weight(1f),
            verticalArrangement = Arrangement.spacedBy(2.dp)
        ) {
            Text(
                text = title,
                style = MaterialTheme.typography.titleSmall,
                fontWeight = FontWeight.SemiBold,
                color = MaterialTheme.colorScheme.onSurface
            )
            Text(
                text = subtitle,
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
        Icon(
            imageVector = Icons.AutoMirrored.Filled.KeyboardArrowRight,
            contentDescription = null,
            tint = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.7f),
            modifier = Modifier.size(20.dp)
        )
    }
}
