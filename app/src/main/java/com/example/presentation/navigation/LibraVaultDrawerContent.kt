package com.example.presentation.navigation

import android.widget.Toast
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Login
import androidx.compose.material.icons.automirrored.filled.Logout
import androidx.compose.material.icons.filled.AccountBalance
import androidx.compose.material.icons.filled.Android
import androidx.compose.material.icons.filled.Audiotrack
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.AutoStories
import androidx.compose.material.icons.filled.Bookmark
import androidx.compose.material.icons.filled.BrightnessAuto
import androidx.compose.material.icons.filled.DarkMode
import androidx.compose.material.icons.filled.Download
import androidx.compose.material.icons.filled.Headphones
import androidx.compose.material.icons.filled.Image
import androidx.compose.material.icons.filled.LightMode
import androidx.compose.material.icons.filled.LocalMovies
import androidx.compose.material.icons.filled.MenuBook
import androidx.compose.material.icons.filled.Movie
import androidx.compose.material.icons.filled.PictureAsPdf
import androidx.compose.material.icons.filled.Radio
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.Translate
import androidx.compose.material.icons.filled.Widgets
import androidx.compose.material.icons.filled.WorkspacePremium
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalDrawerSheet
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.R
import com.example.core.config.AppLanguage
import com.example.core.config.AppThemeMode
import com.example.core.config.appString
import com.example.domain.model.MediaTypeFilter
import com.example.presentation.account.AccountSessionManager
import com.example.presentation.account.UserAccountProfile
import com.example.presentation.components.StudioAmbientAuroraBackdrop
import com.example.presentation.components.studioGlassBevel
import com.example.presentation.components.studioPressScale
import com.example.ui.theme.BrandWordmarkFamily
import com.example.ui.theme.LocalStudioBrand
import com.example.ui.theme.MediaAudioAccent
import com.example.ui.theme.MediaImageAccent
import com.example.ui.theme.MediaSoftwareAccent
import com.example.ui.theme.MediaTextAccent
import com.example.ui.theme.MediaVideoAccent
import com.example.ui.theme.StudioTextStyles

private data class DrawerGridEntry(
    val label: String,
    val icon: ImageVector,
    val accent: Color,
    val query: String,
    val mediaType: MediaTypeFilter,
    val testTagKey: String
)

// 8 entries = 2 exact symmetrical rows of 4
private val drawerMediaGridEntries = listOf(
    DrawerGridEntry("Books", Icons.Default.MenuBook, MediaTextAccent, "", MediaTypeFilter.BOOKS, "books"),
    DrawerGridEntry("Audio", Icons.Default.Audiotrack, MediaAudioAccent, "", MediaTypeFilter.AUDIO, "audio"),
    DrawerGridEntry("Videos", Icons.Default.Movie, MediaVideoAccent, "", MediaTypeFilter.VIDEO, "videos"),
    DrawerGridEntry("Photos", Icons.Default.Image, MediaImageAccent, "", MediaTypeFilter.IMAGES, "photos"),
    DrawerGridEntry("Apps", Icons.Default.Android, MediaSoftwareAccent, "", MediaTypeFilter.SOFTWARE, "software"),
    DrawerGridEntry("Bangla", Icons.Default.Translate, Color(0xFFD99A3B), "language:(ben OR bengali)", MediaTypeFilter.BOOKS, "bangla"),
    DrawerGridEntry("Comics", Icons.Default.AutoAwesome, MediaImageAccent, "collection:(comics)", MediaTypeFilter.BOOKS, "comics"),
    DrawerGridEntry("Cinema", Icons.Default.LocalMovies, MediaVideoAccent, "collection:(feature_films)", MediaTypeFilter.VIDEO, "cinema")
)

// 4 entries = 1 clean symmetrical row of 4
private val drawerCuratedGridEntries = listOf(
    DrawerGridEntry("Classics", Icons.Default.AutoStories, MediaTextAccent, "collection:(gutenberg)", MediaTypeFilter.BOOKS, "classics"),
    DrawerGridEntry("LibriVox", Icons.Default.Headphones, MediaAudioAccent, "collection:(librivoxaudio)", MediaTypeFilter.AUDIO, "librivox"),
    DrawerGridEntry("Radio", Icons.Default.Radio, MediaVideoAccent, "collection:(oldtimeradio)", MediaTypeFilter.AUDIO, "radio"),
    DrawerGridEntry("History", Icons.Default.AccountBalance, Color(0xFFD99A3B), "subject:(history)", MediaTypeFilter.BOOKS, "history")
)

@Composable
fun LibraVaultDrawerContent(
    currentRoute: String?,
    bookmarksCount: Int,
    downloadsCount: Int,
    themeMode: AppThemeMode,
    appLanguage: AppLanguage = AppLanguage.SYSTEM,
    onSelectThemeMode: (AppThemeMode) -> Unit,
    onSelectLanguage: (AppLanguage) -> Unit = {},
    onNavigateToSearch: (query: String, mediaType: String) -> Unit,
    onOpenMediaHub: (mediaType: MediaTypeFilter, topicQuery: String) -> Unit = { mediaType, query ->
        onNavigateToSearch(query, mediaType.name)
    },
    onOpenLocalPdf: () -> Unit,
    onNavigateToSaved: () -> Unit,
    onNavigateToDownloads: () -> Unit,
    onNavigateToTools: () -> Unit = {},
    onNavigateToSettings: () -> Unit,
    onNavigateToProfile: () -> Unit = {},
    onNavigateToLogin: () -> Unit = {}
) {
    val brand = LocalStudioBrand.current
    val context = LocalContext.current
    val authState by AccountSessionManager.state.collectAsStateWithLifecycle()

    fun nextThemeMode(current: AppThemeMode): AppThemeMode = when (current) {
        AppThemeMode.SYSTEM -> AppThemeMode.LIGHT
        AppThemeMode.LIGHT -> AppThemeMode.DARK
        AppThemeMode.DARK -> AppThemeMode.SYSTEM
    }

    ModalDrawerSheet(
        drawerContainerColor = MaterialTheme.colorScheme.surface,
        drawerShape = RoundedCornerShape(topEnd = 26.dp, bottomEnd = 26.dp),
        windowInsets = WindowInsets(0, 0, 0, 0),
        modifier = Modifier
            .widthIn(max = 318.dp)
            .fillMaxHeight()
            .testTag("libravault_side_drawer")
    ) {
        Column(modifier = Modifier.fillMaxHeight()) {
            // Scrollable Brand Header + 4-Column Compact Menu Grids
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .weight(1f)
                    .verticalScroll(rememberScrollState())
                    .padding(bottom = 12.dp)
            ) {
                // 1. Bordered Brand Identity Section (distinct from Quick Actions & Menus)
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(
                            Brush.verticalGradient(
                                colors = listOf(
                                    brand.topWashColor,
                                    MaterialTheme.colorScheme.surface
                                )
                            )
                        )
                ) {
                    StudioAmbientAuroraBackdrop(
                        modifier = Modifier.matchParentSize()
                    )
                    Column(
                        verticalArrangement = Arrangement.spacedBy(12.dp),
                        modifier = Modifier
                            .fillMaxWidth()
                            .statusBarsPadding()
                            .padding(start = 12.dp, end = 12.dp, top = 12.dp, bottom = 12.dp)
                    ) {
                        // Distinctly Framed Brand Header Card with Right-Aligned Version Pill
                        Surface(
                            shape = RoundedCornerShape(18.dp),
                            color = brand.cardSurfaceBottom,
                            border = BorderStroke(
                                width = 1.15.dp,
                                color = brand.brandPrimary.copy(alpha = if (brand.isDark) 0.42f else 0.34f)
                            ),
                            shadowElevation = if (brand.isDark) 0.dp else 2.5.dp,
                            modifier = Modifier
                                .fillMaxWidth()
                                .testTag("drawer_brand_header_card")
                        ) {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .background(brand.cardSurfaceBrush)
                                    .padding(horizontal = 11.dp, vertical = 10.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(10.dp)
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(42.dp)
                                        .clip(RoundedCornerShape(12.dp))
                                        .background(
                                            Brush.radialGradient(
                                                colors = listOf(
                                                    brand.brandPrimary.copy(alpha = if (brand.isDark) 0.25f else 0.16f),
                                                    Color.Transparent
                                                )
                                            )
                                        ),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Image(
                                        painter = painterResource(id = R.drawable.libravault_icon),
                                        contentDescription = "LibraVault Logo",
                                        contentScale = ContentScale.Fit,
                                        modifier = Modifier.size(38.dp)
                                    )
                                }

                                Column(
                                    modifier = Modifier.weight(1f),
                                    verticalArrangement = Arrangement.spacedBy(1.dp)
                                ) {
                                    Text(
                                        text = "LibraVault",
                                        style = TextStyle(
                                            fontFamily = BrandWordmarkFamily,
                                            fontWeight = FontWeight.Bold,
                                            fontSize = 19.sp,
                                            letterSpacing = 0.85.sp,
                                            brush = Brush.linearGradient(
                                                colors = if (brand.isDark) {
                                                    listOf(
                                                        Color(0xFFFFECB3),
                                                        brand.brandPrimary,
                                                        Color(0xFFD99A3B)
                                                    )
                                                } else {
                                                    listOf(
                                                        Color(0xFF7A4B0E),
                                                        brand.brandPrimary,
                                                        Color(0xFF4F2F06)
                                                    )
                                                }
                                            )
                                        ),
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    Text(
                                        text = "Open Digital Vault",
                                        style = MaterialTheme.typography.labelSmall,
                                        fontSize = 10.sp,
                                        letterSpacing = 0.35.sp,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                }

                                // Version Badge pinned cleanly to the far right
                                Surface(
                                    shape = RoundedCornerShape(8.dp),
                                    color = brand.brandPrimary.copy(alpha = if (brand.isDark) 0.18f else 0.12f),
                                    border = BorderStroke(0.8.dp, brand.brandPrimary.copy(alpha = 0.46f)),
                                    modifier = Modifier.testTag("drawer_version_badge")
                                ) {
                                    Text(
                                        text = "v1.0.0",
                                        style = StudioTextStyles.monoPill,
                                        fontSize = 8.5.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = brand.brandPrimary,
                                        modifier = Modifier.padding(horizontal = 6.dp, vertical = 3.dp)
                                    )
                                }
                            }
                        }

                        // Subtle divider separating Brand Identity card from Quick Tools
                        HorizontalDivider(
                            color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.35f)
                        )

                        // 4-Tile Quick Tools Bar
                        val themeIcon = when (themeMode) {
                            AppThemeMode.SYSTEM -> Icons.Default.BrightnessAuto
                            AppThemeMode.LIGHT -> Icons.Default.LightMode
                            AppThemeMode.DARK -> Icons.Default.DarkMode
                        }
                        val themeLabel = when (themeMode) {
                            AppThemeMode.SYSTEM -> appString(R.string.settings_theme_system)
                            AppThemeMode.LIGHT -> appString(R.string.settings_theme_light)
                            AppThemeMode.DARK -> appString(R.string.settings_theme_dark)
                        }

                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            DrawerQuickToolTile(
                                label = "Saved",
                                icon = Icons.Default.Bookmark,
                                accent = brand.brandPrimary,
                                badge = bookmarksCount.takeIf { it > 0 }?.toString(),
                                onClick = onNavigateToSaved,
                                modifier = Modifier
                                    .weight(1f)
                                    .testTag("drawer_stat_saved")
                            )
                            DrawerQuickToolTile(
                                label = "Offline",
                                icon = Icons.Default.Download,
                                accent = MediaAudioAccent,
                                badge = downloadsCount.takeIf { it > 0 }?.toString(),
                                onClick = onNavigateToDownloads,
                                modifier = Modifier
                                    .weight(1f)
                                    .testTag("drawer_stat_downloads")
                            )
                            DrawerQuickToolTile(
                                label = themeLabel,
                                icon = themeIcon,
                                accent = MediaImageAccent,
                                badge = null,
                                onClick = { onSelectThemeMode(nextThemeMode(themeMode)) },
                                modifier = Modifier
                                    .weight(1f)
                                    .testTag("drawer_theme_cycle")
                            )
                            DrawerQuickToolTile(
                                label = "PDF",
                                icon = Icons.Default.PictureAsPdf,
                                accent = MediaVideoAccent,
                                badge = null,
                                onClick = onOpenLocalPdf,
                                modifier = Modifier
                                    .weight(1f)
                                    .testTag("drawer_open_phone_pdf")
                            )
                        }
                    }
                }

                HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.35f))

                Spacer(modifier = Modifier.height(8.dp))

                // 2. Browse Media — Sleek 4-Column Grid (2 balanced rows of 4)
                DrawerSectionLabel(appString(R.string.drawer_browse_by_media))
                DrawerFourColumnGrid(
                    entries = drawerMediaGridEntries,
                    onEntryClick = { entry -> onOpenMediaHub(entry.mediaType, entry.query) }
                )

                Spacer(modifier = Modifier.height(10.dp))

                // 3. Curated Vaults — Sleek 4-Column Row (4 items)
                DrawerSectionLabel(appString(R.string.drawer_curated_vaults))
                DrawerFourColumnGrid(
                    entries = drawerCuratedGridEntries,
                    onEntryClick = { entry -> onOpenMediaHub(entry.mediaType, entry.query) }
                )

                Spacer(modifier = Modifier.height(10.dp))

                // 4. Studio — Sleek 4-Column Row (4 items)
                DrawerSectionLabel("Studio")
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 12.dp),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    DrawerCompactGridTile(
                        label = "Tools",
                        icon = Icons.Default.Widgets,
                        accent = brand.brandPrimary,
                        selected = currentRoute == Screen.Tools.route,
                        onClick = onNavigateToTools,
                        modifier = Modifier
                            .weight(1f)
                            .testTag("drawer_tools")
                    )
                    DrawerCompactGridTile(
                        label = "Saved",
                        icon = Icons.Default.Bookmark,
                        accent = MediaAudioAccent,
                        selected = currentRoute == Screen.Bookmarks.route,
                        onClick = onNavigateToSaved,
                        modifier = Modifier
                            .weight(1f)
                            .testTag("drawer_saved_tile")
                    )
                    DrawerCompactGridTile(
                        label = "Offline",
                        icon = Icons.Default.Download,
                        accent = MediaImageAccent,
                        selected = currentRoute == Screen.Downloads.route,
                        onClick = onNavigateToDownloads,
                        modifier = Modifier
                            .weight(1f)
                            .testTag("drawer_offline_tile")
                    )
                    DrawerCompactGridTile(
                        label = "Settings",
                        icon = Icons.Default.Settings,
                        accent = MediaSoftwareAccent,
                        selected = currentRoute == Screen.Settings.route,
                        onClick = onNavigateToSettings,
                        modifier = Modifier
                            .weight(1f)
                            .testTag("drawer_settings")
                    )
                }

                Spacer(modifier = Modifier.height(12.dp))
                HorizontalDivider(
                    modifier = Modifier.padding(horizontal = 14.dp),
                    color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.32f)
                )
                Spacer(modifier = Modifier.height(8.dp))

                // 5. Compact 1-Tap Language Row
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 12.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Text(
                        text = appString(R.string.drawer_language),
                        style = StudioTextStyles.eyebrow,
                        fontSize = 9.sp,
                        color = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.80f),
                        modifier = Modifier.padding(horizontal = 2.dp)
                    )
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        AppLanguage.entries.forEach { lang ->
                            val isSelected = appLanguage == lang
                            Surface(
                                onClick = { onSelectLanguage(lang) },
                                shape = RoundedCornerShape(10.dp),
                                color = if (isSelected) {
                                    brand.brandPrimary.copy(alpha = if (brand.isDark) 0.22f else 0.14f)
                                } else {
                                    brand.cardSurfaceBottom
                                },
                                border = BorderStroke(
                                    0.85.dp,
                                    if (isSelected) {
                                        brand.brandPrimary.copy(alpha = 0.62f)
                                    } else {
                                        brand.cardBorderColor
                                    }
                                ),
                                modifier = Modifier.testTag("drawer_lang_${lang.name.lowercase()}")
                            ) {
                                Text(
                                    text = if (lang == AppLanguage.SYSTEM) lang.shortCode else lang.nativeName,
                                    style = MaterialTheme.typography.labelSmall,
                                    fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                                    color = if (isSelected) {
                                        brand.brandPrimary
                                    } else {
                                        MaterialTheme.colorScheme.onSurfaceVariant
                                    },
                                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp)
                                )
                            }
                        }
                    }
                }
            }

            // 6. Anchored User Profile Simulation Mockup Footer Card
            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.38f))
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(MaterialTheme.colorScheme.surface)
                    .navigationBarsPadding()
                    .padding(horizontal = 12.dp, vertical = 10.dp)
            ) {
                DrawerUserMockupFooterCard(
                    isSignedIn = authState.isSignedIn,
                    user = authState.user,
                    onCardClick = {
                        if (authState.isSignedIn) onNavigateToProfile() else onNavigateToLogin()
                    },
                    onToggleAuthMock = {
                        if (authState.isSignedIn) {
                            AccountSessionManager.signOut()
                            Toast.makeText(context, "Signed out (Preview Mode)", Toast.LENGTH_SHORT).show()
                            onNavigateToLogin()
                        } else {
                            onNavigateToLogin()
                        }
                    }
                )
            }
        }
    }
}

@Composable
private fun DrawerUserMockupFooterCard(
    isSignedIn: Boolean,
    user: UserAccountProfile,
    onCardClick: () -> Unit,
    onToggleAuthMock: () -> Unit
) {
    val brand = LocalStudioBrand.current
    val goldAccent = brand.brandPrimary
    val onlineGreen = Color(0xFF10B981)

    Surface(
        onClick = onCardClick,
        shape = RoundedCornerShape(18.dp),
        color = brand.cardSurfaceBottom,
        shadowElevation = if (brand.isDark) 0.dp else 2.5.dp,
        modifier = Modifier
            .fillMaxWidth()
            .testTag("drawer_user_mockup_footer")
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .background(brand.cardSurfaceBrush)
                .studioGlassBevel(
                    cornerRadius = 18.dp,
                    accentColor = if (isSignedIn) goldAccent.copy(alpha = 0.45f) else null
                )
                .padding(start = 10.dp, end = 4.dp, top = 8.dp, bottom = 8.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            // Stylized Mockup User Avatar with Online Indicator
            Box(modifier = Modifier.size(42.dp)) {
                Box(
                    modifier = Modifier
                        .size(42.dp)
                        .clip(CircleShape)
                        .background(
                            Brush.linearGradient(
                                colors = if (isSignedIn) {
                                    listOf(Color(0xFFD99A3B), Color(0xFF8C5A14))
                                } else {
                                    listOf(Color(0xFF64748B), Color(0xFF334155))
                                }
                            )
                        )
                        .border(1.2.dp, goldAccent.copy(alpha = 0.55f), CircleShape),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = if (isSignedIn) user.initials else "GR",
                        style = MaterialTheme.typography.titleSmall,
                        fontSize = 14.sp,
                        fontWeight = FontWeight.ExtraBold,
                        color = Color.White
                    )
                }
                if (isSignedIn) {
                    Box(
                        modifier = Modifier
                            .align(Alignment.BottomEnd)
                            .size(11.dp)
                            .clip(CircleShape)
                            .background(onlineGreen)
                            .border(1.5.dp, brand.cardSurfaceBottom, CircleShape)
                    )
                }
            }

            // User Name + Role / Membership Plan Badge
            Column(
                modifier = Modifier.weight(1f),
                verticalArrangement = Arrangement.spacedBy(3.dp)
            ) {
                Text(
                    text = if (isSignedIn) user.fullName else "Sign In / Join",
                    style = MaterialTheme.typography.titleSmall,
                    fontSize = 13.5.sp,
                    fontWeight = FontWeight.Bold,
                    color = MaterialTheme.colorScheme.onSurface,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(5.dp)
                ) {
                    Surface(
                        shape = RoundedCornerShape(6.dp),
                        color = if (isSignedIn && user.isPro) {
                            goldAccent.copy(alpha = if (brand.isDark) 0.22f else 0.14f)
                        } else {
                            MaterialTheme.colorScheme.surfaceVariant
                        },
                        border = BorderStroke(
                            0.7.dp,
                            if (isSignedIn && user.isPro) goldAccent.copy(alpha = 0.45f) else brand.cardBorderColor
                        )
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 5.dp, vertical = 1.5.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(3.dp)
                        ) {
                            if (isSignedIn && user.isPro) {
                                Icon(
                                    imageVector = Icons.Default.WorkspacePremium,
                                    contentDescription = null,
                                    tint = goldAccent,
                                    modifier = Modifier.size(10.dp)
                                )
                            }
                            Text(
                                text = if (isSignedIn) user.tier.badgeLabel else "GUEST",
                                style = StudioTextStyles.monoPill,
                                fontSize = 8.sp,
                                fontWeight = FontWeight.ExtraBold,
                                color = if (isSignedIn && user.isPro) goldAccent else MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }
                    Text(
                        text = if (isSignedIn) "View Profile" else "Tap to Login",
                        style = MaterialTheme.typography.labelSmall,
                        fontSize = 10.sp,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }

            // Logout / Sign-In Mockup Icon Button (48.dp touch target)
            IconButton(
                onClick = onToggleAuthMock,
                modifier = Modifier
                    .studioPressScale(0.90f)
                    .testTag("drawer_user_logout_button")
            ) {
                Box(
                    modifier = Modifier
                        .size(34.dp)
                        .clip(RoundedCornerShape(11.dp))
                        .background(
                            if (isSignedIn) {
                                MaterialTheme.colorScheme.error.copy(alpha = if (brand.isDark) 0.16f else 0.10f)
                            } else {
                                goldAccent.copy(alpha = if (brand.isDark) 0.20f else 0.14f)
                            }
                        ),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = if (isSignedIn) Icons.AutoMirrored.Filled.Logout else Icons.AutoMirrored.Filled.Login,
                        contentDescription = if (isSignedIn) "Sign out preview" else "Sign in preview",
                        tint = if (isSignedIn) MaterialTheme.colorScheme.error else goldAccent,
                        modifier = Modifier.size(18.dp)
                    )
                }
            }
        }
    }
}

@Composable
private fun DrawerSectionLabel(title: String) {
    Text(
        text = title.uppercase(),
        style = StudioTextStyles.eyebrow,
        fontSize = 9.sp,
        color = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.78f),
        modifier = Modifier.padding(horizontal = 14.dp, vertical = 5.dp)
    )
}

@Composable
private fun DrawerFourColumnGrid(
    entries: List<DrawerGridEntry>,
    onEntryClick: (DrawerGridEntry) -> Unit
) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 12.dp),
        verticalArrangement = Arrangement.spacedBy(6.dp)
    ) {
        entries.chunked(4).forEach { rowEntries ->
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                rowEntries.forEach { entry ->
                    DrawerCompactGridTile(
                        label = entry.label,
                        icon = entry.icon,
                        accent = entry.accent,
                        selected = false,
                        onClick = { onEntryClick(entry) },
                        modifier = Modifier
                            .weight(1f)
                            .testTag("drawer_tile_${entry.testTagKey}")
                    )
                }
                repeat(4 - rowEntries.size) {
                    Spacer(modifier = Modifier.weight(1f))
                }
            }
        }
    }
}

@Composable
private fun DrawerCompactGridTile(
    label: String,
    icon: ImageVector,
    accent: Color,
    selected: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val brand = LocalStudioBrand.current
    val tileShape = RoundedCornerShape(13.dp)

    Surface(
        onClick = onClick,
        shape = tileShape,
        color = if (selected) {
            accent.copy(alpha = if (brand.isDark) 0.22f else 0.14f)
        } else {
            brand.cardSurfaceBottom
        },
        border = BorderStroke(
            width = if (selected) 1.1.dp else 0.8.dp,
            color = if (selected) {
                accent.copy(alpha = 0.65f)
            } else {
                brand.cardBorderColor
            }
        ),
        shadowElevation = if (brand.isDark) 0.dp else 1.5.dp,
        modifier = modifier
            .height(64.dp)
            .studioPressScale(0.95f)
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(
                    if (selected) {
                        Brush.linearGradient(listOf(Color.Transparent, Color.Transparent))
                    } else {
                        brand.cardSurfaceBrush
                    }
                )
                .padding(horizontal = 4.dp, vertical = 7.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center
        ) {
            Box(
                modifier = Modifier
                    .size(28.dp)
                    .clip(RoundedCornerShape(9.dp))
                    .background(accent.copy(alpha = if (brand.isDark) 0.20f else 0.14f)),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = icon,
                    contentDescription = null,
                    tint = accent,
                    modifier = Modifier.size(16.dp)
                )
            }
            Spacer(modifier = Modifier.height(5.dp))
            Text(
                text = label,
                style = MaterialTheme.typography.labelSmall,
                fontSize = 10.sp,
                fontWeight = if (selected) FontWeight.Bold else FontWeight.SemiBold,
                color = if (selected) accent else MaterialTheme.colorScheme.onSurface,
                textAlign = TextAlign.Center,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
    }
}

@Composable
private fun DrawerQuickToolTile(
    label: String,
    icon: ImageVector,
    accent: Color,
    badge: String?,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val brand = LocalStudioBrand.current
    val shape = RoundedCornerShape(13.dp)

    Surface(
        onClick = onClick,
        shape = shape,
        color = brand.cardSurfaceBottom,
        shadowElevation = if (brand.isDark) 0.dp else 2.dp,
        modifier = modifier
            .height(54.dp)
            .studioPressScale(0.95f)
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .background(brand.cardSurfaceBrush)
                .studioGlassBevel(cornerRadius = 13.dp)
        ) {
            Column(
                modifier = Modifier
                    .align(Alignment.Center)
                    .padding(horizontal = 4.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(3.dp)
            ) {
                Icon(
                    imageVector = icon,
                    contentDescription = label,
                    tint = accent,
                    modifier = Modifier.size(17.dp)
                )
                Text(
                    text = label,
                    style = MaterialTheme.typography.labelSmall,
                    fontSize = 9.5.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = MaterialTheme.colorScheme.onSurface,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }

            if (!badge.isNullOrBlank()) {
                Surface(
                    shape = CircleShape,
                    color = accent,
                    modifier = Modifier
                        .align(Alignment.TopEnd)
                        .padding(top = 4.dp, end = 4.dp)
                ) {
                    Text(
                        text = badge,
                        style = StudioTextStyles.monoPill,
                        fontSize = 8.sp,
                        color = Color.White,
                        modifier = Modifier.padding(horizontal = 4.5.dp, vertical = 1.dp)
                    )
                }
            }
        }
    }
}
