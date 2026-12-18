package com.example.presentation.components

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.animateDpAsState
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.asPaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBars
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Bookmark
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Download
import androidx.compose.material.icons.filled.KeyboardArrowUp
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.compositionLocalOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.input.nestedscroll.NestedScrollConnection
import androidx.compose.ui.input.nestedscroll.NestedScrollSource
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.example.ui.theme.LocalStudioBrand

val StudioTopBarHeight = 62.dp

@Composable
fun studioTopBarTotalHeight(): Dp {
    return StudioTopBarHeight + WindowInsets.statusBars.asPaddingValues().calculateTopPadding()
}

/**
 * Shared controller coordinating visibility of the floating StudioBottomNavigationBar.
 */
@Stable
class BottomBarScrollVisibility {
    var isVisible by mutableStateOf(true)
        private set

    fun show() {
        if (!isVisible) isVisible = true
    }

    fun hide() {
        if (isVisible) isVisible = false
    }
}

val LocalBottomBarVisibility = compositionLocalOf { BottomBarScrollVisibility() }

/**
 * Coordinates scroll-to-hide behavior for a screen's top header and the shared bottom toolbar.
 * - Scrolling down smoothly hides the large header background/title, reveals the compact
 *   floating Top Toolbar pill (Menu/Back + quick actions + Scroll-to-Top), and keeps the
 *   Bottom Toolbar visibly shown for effortless 1-tap navigation.
 * - Scrolling up (or reaching the top) smoothly restores the full edge-to-edge Top Header.
 */
@Stable
class StudioScrollChromeState(
    private val bottomBarVisibility: BottomBarScrollVisibility,
    private val syncBottomBar: Boolean = true
) {
    var isCollapsed by mutableStateOf(false)
        private set

    private var accumulatedDelta = 0f

    fun expand() {
        isCollapsed = false
        accumulatedDelta = 0f
        if (syncBottomBar) bottomBarVisibility.show()
    }

    val nestedScrollConnection = object : NestedScrollConnection {
        override fun onPreScroll(available: Offset, source: NestedScrollSource): Offset {
            val dy = available.y
            if (kotlin.math.abs(dy) < 1.5f) return Offset.Zero

            if (dy < 0f) {
                // Scrolling down: hide top header for reading space while keeping bottom toolbar shown
                accumulatedDelta = if (accumulatedDelta < 0f) accumulatedDelta + dy else dy
                if (accumulatedDelta < -18f) {
                    if (!isCollapsed) isCollapsed = true
                    if (syncBottomBar) bottomBarVisibility.show()
                }
            } else {
                // Scrolling up: restore full top header while keeping bottom toolbar shown
                accumulatedDelta = if (accumulatedDelta > 0f) accumulatedDelta + dy else dy
                if (accumulatedDelta > 14f) {
                    if (isCollapsed) isCollapsed = false
                    if (syncBottomBar) bottomBarVisibility.show()
                }
            }
            return Offset.Zero
        }
    }
}

@Composable
fun rememberStudioScrollChromeState(
    isAtTop: Boolean = true,
    syncBottomBar: Boolean = true
): StudioScrollChromeState {
    val bottomBarVisibility = LocalBottomBarVisibility.current
    val state = remember(bottomBarVisibility, syncBottomBar) {
        StudioScrollChromeState(bottomBarVisibility, syncBottomBar)
    }
    LaunchedEffect(isAtTop) {
        if (isAtTop) {
            state.expand()
        }
    }
    return state
}

/**
 * Edge-to-edge Studio Collapsing Top Header + Floating Compact Top Toolbar.
 *
 * - Expanded state: Seamless screen-background header showing leading icon, title, and actions.
 * - Collapsed state (on scroll down): Header background & title slide up cleanly while a sleek
 *   frosted floating Top Toolbar stays pinned right below the Status Bar (Menu/Back pill on left,
 *   plus compact quick-action & Scroll-to-Top toolbar pill on right) while the Bottom Toolbar stays shown.
 */
@Composable
fun StudioCollapsingTopBar(
    isCollapsed: Boolean,
    navigationIcon: ImageVector? = null,
    navigationContentDescription: String? = null,
    onNavigationClick: (() -> Unit)? = null,
    navigationTestTag: String? = null,
    title: @Composable () -> Unit,
    actions: @Composable RowScope.() -> Unit = {},
    collapsedActions: (@Composable RowScope.() -> Unit)? = null,
    onScrollToTop: (() -> Unit)? = null,
    pinnedTrailingAction: (@Composable (isCollapsed: Boolean) -> Unit)? = null,
    backgroundColor: Color = MaterialTheme.colorScheme.background,
    accentTint: Color = LocalStudioBrand.current.brandHighlight,
    transparentBackground: Boolean = false,
    navigationIconTint: Color = MaterialTheme.colorScheme.onSurface,
    modifier: Modifier = Modifier
) {
    val hasNav = navigationIcon != null && onNavigationClick != null
    val statusBarHeight = WindowInsets.statusBars.asPaddingValues().calculateTopPadding()
    val totalHeight = StudioTopBarHeight + statusBarHeight
    val brand = LocalStudioBrand.current
    // Harmonized tinted backdrop matching StudioAmbientAuroraBackdrop so the floating top bar
    // never turns into a harsh plain white band or blends flatly into the search/action pills.
    val floatingTintColor = lerp(
        start = backgroundColor,
        stop = accentTint,
        fraction = if (brand.isDark) 0.14f else 0.16f
    )

    Box(
        modifier = modifier
            .fillMaxWidth()
            .height(totalHeight)
    ) {
        // Soft status-bar-only backdrop when header is collapsed so Status Bar icons
        // stay crisp & matched to the screen's ambient color while content scrolls beneath
        AnimatedVisibility(
            visible = isCollapsed && statusBarHeight > 0.dp,
            enter = fadeIn(animationSpec = tween(180)),
            exit = fadeOut(animationSpec = tween(150)),
            modifier = Modifier
                .fillMaxWidth()
                .height(statusBarHeight + 12.dp)
                .align(Alignment.TopCenter)
        ) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(
                        Brush.verticalGradient(
                            colors = listOf(
                                floatingTintColor.copy(alpha = 0.94f),
                                floatingTintColor.copy(alpha = 0.72f),
                                Color.Transparent
                            )
                        )
                    )
            )
        }

        // Collapsing seamless header layer (covers BOTH mobile status bar area + top bar)
        AnimatedVisibility(
            visible = !isCollapsed,
            enter = slideInVertically(
                initialOffsetY = { -it / 2 },
                animationSpec = tween(220)
            ) + fadeIn(animationSpec = tween(200)),
            exit = slideOutVertically(
                targetOffsetY = { -it / 2 },
                animationSpec = tween(180)
            ) + fadeOut(animationSpec = tween(160)),
            modifier = Modifier.fillMaxSize()
        ) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .then(
                        if (transparentBackground) {
                            Modifier
                        } else {
                            Modifier.background(
                                Brush.verticalGradient(
                                    colors = listOf(
                                        floatingTintColor.copy(alpha = if (brand.isDark) 0.96f else 0.95f),
                                        floatingTintColor.copy(alpha = if (brand.isDark) 0.90f else 0.88f),
                                        backgroundColor.copy(alpha = if (brand.isDark) 0.68f else 0.62f),
                                        Color.Transparent
                                    )
                                )
                            )
                        }
                    )
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .statusBarsPadding()
                        .height(StudioTopBarHeight)
                        .padding(
                            start = if (hasNav) 52.dp else 14.dp,
                            end = if (pinnedTrailingAction != null) 56.dp else 8.dp
                        ),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Box(modifier = Modifier.weight(1f)) {
                        title()
                    }
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(2.dp),
                        content = actions
                    )
                }
            }
        }

        // Header Navigation & Optional Scroll-to-Top Row (cleanly below mobile Status Bar icons)
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .statusBarsPadding()
                .height(StudioTopBarHeight)
        ) {
            if (hasNav && navigationIcon != null && onNavigationClick != null) {
                AnimatedVisibility(
                    visible = !isCollapsed,
                    enter = slideInVertically(
                        initialOffsetY = { -it / 2 },
                        animationSpec = tween(220)
                    ) + fadeIn(animationSpec = tween(200)),
                    exit = slideOutVertically(
                        targetOffsetY = { -it / 2 },
                        animationSpec = tween(180)
                    ) + fadeOut(animationSpec = tween(160)),
                    modifier = Modifier
                        .align(Alignment.CenterStart)
                        .padding(start = 6.dp)
                ) {
                    StudioFloatingNavButton(
                        icon = navigationIcon,
                        contentDescription = navigationContentDescription,
                        isFloating = false,
                        iconTint = navigationIconTint,
                        onClick = onNavigationClick,
                        modifier = Modifier.then(
                            if (navigationTestTag != null) Modifier.testTag(navigationTestTag) else Modifier
                        )
                    )
                }
            }

            if (pinnedTrailingAction != null) {
                AnimatedVisibility(
                    visible = !isCollapsed,
                    enter = slideInVertically(
                        initialOffsetY = { -it / 2 },
                        animationSpec = tween(220)
                    ) + fadeIn(animationSpec = tween(200)),
                    exit = slideOutVertically(
                        targetOffsetY = { -it / 2 },
                        animationSpec = tween(180)
                    ) + fadeOut(animationSpec = tween(160)),
                    modifier = Modifier
                        .align(Alignment.CenterEnd)
                        .padding(end = 10.dp)
                ) {
                    pinnedTrailingAction(false)
                }
            }
        }
    }
}

@Composable
fun StudioFloatingNavButton(
    icon: ImageVector,
    contentDescription: String?,
    isFloating: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    iconTint: Color = MaterialTheme.colorScheme.onSurface
) {
    val brand = LocalStudioBrand.current
    val containerColor by animateColorAsState(
        targetValue = if (isFloating) {
            brand.dockSurfaceColor
        } else {
            Color.Transparent
        },
        animationSpec = tween(220),
        label = "floating_nav_bg"
    )
    val borderColor by animateColorAsState(
        targetValue = if (isFloating) {
            brand.brandPrimary.copy(alpha = if (brand.isDark) 0.42f else 0.45f)
        } else {
            Color.Transparent
        },
        animationSpec = tween(220),
        label = "floating_nav_border"
    )
    val elevation by animateDpAsState(
        targetValue = if (isFloating) 8.dp else 0.dp,
        animationSpec = tween(220),
        label = "floating_nav_elevation"
    )
    val resolvedTint by animateColorAsState(
        targetValue = if (isFloating) MaterialTheme.colorScheme.onSurface else iconTint,
        animationSpec = tween(220),
        label = "floating_nav_tint"
    )

    Surface(
        onClick = onClick,
        shape = CircleShape,
        color = containerColor,
        border = if (isFloating) BorderStroke(1.dp, borderColor) else null,
        shadowElevation = elevation,
        modifier = modifier
            .size(44.dp)
            .studioPressScale(0.91f)
    ) {
        Box(contentAlignment = Alignment.Center) {
            Icon(
                imageVector = icon,
                contentDescription = contentDescription,
                tint = resolvedTint,
                modifier = Modifier.size(22.dp)
            )
        }
    }
}

/**
 * Universal editable inline search pill for top toolbars across Explore, Media Hubs, and ItemDetails.
 * Supports an optional format-specific colored icon badge before the search input (e.g., Books, Audio,
 * Video, Images, Software, Explore) and both uncontrolled (Home/Details) and controlled (Media Hubs) modes.
 */
@Composable
fun StudioInlineTopSearchField(
    placeholder: String,
    onSubmitQuery: (String) -> Unit,
    modifier: Modifier = Modifier,
    value: String? = null,
    onValueChange: ((String) -> Unit)? = null,
    onClear: (() -> Unit)? = null,
    leadingIcon: ImageVector = Icons.Default.Search,
    leadingIconTint: Color = MaterialTheme.colorScheme.primary,
    showLeadingBadge: Boolean = false,
    borderAccentColor: Color = LocalStudioBrand.current.brandPrimary,
    containerColor: Color = LocalStudioBrand.current.dockSurfaceColor,
    shadowElevation: Dp = if (LocalStudioBrand.current.isDark) 0.dp else 3.dp,
    searchContentDescription: String = "Search",
    testTagName: String = "top_search_bar"
) {
    var internalQuery by remember { mutableStateOf("") }
    val isControlled = value != null && onValueChange != null
    val activeQuery = if (isControlled) value.orEmpty() else internalQuery
    val keyboardController = LocalSoftwareKeyboardController.current
    val focusManager = LocalFocusManager.current

    val submit: () -> Unit = {
        val trimmed = activeQuery.trim()
        if (isControlled) {
            keyboardController?.hide()
            focusManager.clearFocus()
            onSubmitQuery(trimmed)
        } else if (trimmed.isNotEmpty()) {
            keyboardController?.hide()
            focusManager.clearFocus()
            onSubmitQuery(trimmed)
            internalQuery = ""
        }
    }

    Surface(
        shape = RoundedCornerShape(22.dp),
        color = containerColor,
        shadowElevation = shadowElevation,
        modifier = modifier
            .fillMaxWidth()
            .height(42.dp)
            .clip(RoundedCornerShape(21.dp))
            .studioLuminousBorder(
                cornerRadius = 21.dp,
                borderWidth = 1.15.dp,
                accentColor = borderAccentColor,
                durationMillis = 5600
            )
            .testTag(testTagName)
    ) {
        Row(
            modifier = Modifier
                .fillMaxSize()
                .padding(start = if (showLeadingBadge) 6.dp else 11.dp, end = 6.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            if (showLeadingBadge) {
                Surface(
                    shape = RoundedCornerShape(11.dp),
                    color = leadingIconTint.copy(alpha = 0.16f),
                    border = BorderStroke(1.dp, leadingIconTint.copy(alpha = 0.34f)),
                    modifier = Modifier.size(28.dp)
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Icon(
                            imageVector = leadingIcon,
                            contentDescription = searchContentDescription,
                            tint = leadingIconTint,
                            modifier = Modifier.size(15.dp)
                        )
                    }
                }
            } else {
                Icon(
                    imageVector = leadingIcon,
                    contentDescription = searchContentDescription,
                    tint = leadingIconTint,
                    modifier = Modifier.size(18.dp)
                )
            }

            Box(
                modifier = Modifier.weight(1f),
                contentAlignment = Alignment.CenterStart
            ) {
                if (activeQuery.isEmpty()) {
                    Text(
                        text = placeholder,
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
                BasicTextField(
                    value = activeQuery,
                    onValueChange = { updated ->
                        if (isControlled) {
                            onValueChange?.invoke(updated)
                        } else {
                            internalQuery = updated
                        }
                    },
                    singleLine = true,
                    textStyle = MaterialTheme.typography.bodyMedium.copy(
                        color = MaterialTheme.colorScheme.onSurface
                    ),
                    cursorBrush = SolidColor(leadingIconTint),
                    keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search),
                    keyboardActions = KeyboardActions(onSearch = { submit() }),
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("${testTagName}_input")
                )
            }

            if (activeQuery.isNotEmpty()) {
                Box(
                    modifier = Modifier
                        .minimumInteractiveComponentSize()
                        .size(28.dp)
                        .clip(CircleShape)
                        .clickable {
                            if (isControlled) {
                                onClear?.invoke() ?: onValueChange?.invoke("")
                            } else {
                                internalQuery = ""
                            }
                        }
                        .testTag("${testTagName}_clear"),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = Icons.Default.Close,
                        contentDescription = "Clear search",
                        tint = MaterialTheme.colorScheme.onSurfaceVariant,
                        modifier = Modifier.size(16.dp)
                    )
                }
            }
        }
    }
}

/**
 * Compact, high-utility 2-icon studio pill for the universal main-screen top header:
 * 1-tap access to Saved Library (Bookmarks) and Offline Downloads, with live micro-badges.
 */
@Composable
fun UniversalTopQuickActions(
    bookmarksCount: Int,
    downloadsCount: Int,
    onNavigateToSaved: () -> Unit,
    onNavigateToDownloads: () -> Unit,
    modifier: Modifier = Modifier,
    accentColor: Color = MaterialTheme.colorScheme.primary,
    savedContentDescription: String = "Saved",
    downloadsContentDescription: String = "Downloads"
) {
    val brand = LocalStudioBrand.current
    Surface(
        shape = RoundedCornerShape(21.dp),
        color = brand.dockSurfaceColor,
        border = BorderStroke(
            width = 1.dp,
            color = MaterialTheme.colorScheme.outlineVariant.copy(
                alpha = if (brand.isDark) 0.45f else 0.55f
            )
        ),
        shadowElevation = if (brand.isDark) 0.dp else 3.dp,
        modifier = modifier.height(42.dp)
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(0.dp),
            modifier = Modifier.padding(horizontal = 3.dp)
        ) {
            QuickActionIconWithBadge(
                icon = Icons.Default.Bookmark,
                contentDescription = savedContentDescription,
                count = bookmarksCount,
                badgeColor = accentColor,
                onClick = onNavigateToSaved,
                testTagName = "universal_top_saved_button"
            )
            QuickActionIconWithBadge(
                icon = Icons.Default.Download,
                contentDescription = downloadsContentDescription,
                count = downloadsCount,
                badgeColor = accentColor,
                onClick = onNavigateToDownloads,
                testTagName = "universal_top_downloads_button"
            )
        }
    }
}

@Composable
private fun QuickActionIconWithBadge(
    icon: ImageVector,
    contentDescription: String,
    count: Int,
    badgeColor: Color,
    onClick: () -> Unit,
    testTagName: String
) {
    Box(
        modifier = Modifier
            .size(width = 34.dp, height = 38.dp)
            .clip(CircleShape)
            .clickable(onClick = onClick)
            .testTag(testTagName),
        contentAlignment = Alignment.Center
    ) {
        Icon(
            imageVector = icon,
            contentDescription = contentDescription,
            tint = MaterialTheme.colorScheme.onSurface,
            modifier = Modifier.size(19.dp)
        )
        if (count > 0) {
            val label = if (count > 99) "99" else count.toString()
            Box(
                modifier = Modifier
                    .align(Alignment.TopEnd)
                    .offset(x = (-1).dp, y = 3.dp)
                    .clip(CircleShape)
                    .background(badgeColor)
                    .padding(horizontal = 3.5.dp, vertical = 0.5.dp),
                contentAlignment = Alignment.Center
            ) {
                Text(
                    text = label,
                    style = MaterialTheme.typography.labelSmall,
                    fontSize = 8.sp,
                    lineHeight = 9.sp,
                    fontWeight = FontWeight.ExtraBold,
                    color = MaterialTheme.colorScheme.onPrimary
                )
            }
        }
    }
}

