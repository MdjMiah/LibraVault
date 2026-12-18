package com.example.presentation.navigation

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateDpAsState
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.ripple
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.core.config.appString
import com.example.domain.model.MediaTypeFilter
import com.example.presentation.components.studioLuminousBorder
import com.example.presentation.components.studioPressScale
import com.example.ui.theme.LocalStudioBrand

/**
 * Studio-grade floating architectural bottom navigation dock.
 * Features a luminous pill container, smooth spring-animated active tab capsules,
 * subtle top-edge accent indicator, and live count micro-badges for Saved & Downloads.
 */
@Composable
fun StudioBottomNavigationBar(
    items: List<NavItem>,
    currentRoute: String?,
    currentMediaHubType: MediaTypeFilter? = null,
    bookmarksCount: Int = 0,
    downloadsCount: Int = 0,
    onSelectItem: (NavItem) -> Unit,
    modifier: Modifier = Modifier,
    forceDarkCinemaBackdrop: Boolean = false
) {
    val brand = LocalStudioBrand.current
    val backdropColor = if (forceDarkCinemaBackdrop) {
        Color(0xFF0A0D13)
    } else {
        MaterialTheme.colorScheme.background
    }
    val dockColor = if (forceDarkCinemaBackdrop) {
        Color(0xF2141A26)
    } else {
        brand.dockSurfaceColor
    }

    Box(
        modifier = modifier
            .fillMaxWidth()
            .background(
                Brush.verticalGradient(
                    colors = listOf(
                        backdropColor.copy(alpha = 0f),
                        backdropColor.copy(alpha = 0.92f),
                        backdropColor
                    )
                )
            )
            .navigationBarsPadding()
            .padding(start = 12.dp, end = 12.dp, top = 6.dp, bottom = 10.dp),
        contentAlignment = Alignment.Center
    ) {
        Surface(
            shape = RoundedCornerShape(28.dp),
            color = dockColor,
            tonalElevation = if (brand.isDark || forceDarkCinemaBackdrop) 8.dp else 4.dp,
            shadowElevation = if (brand.isDark || forceDarkCinemaBackdrop) 14.dp else 12.dp,
            modifier = Modifier
                .fillMaxWidth()
                .widthIn(max = 540.dp)
                .clip(RoundedCornerShape(28.dp))
                .studioLuminousBorder(cornerRadius = 28.dp, borderWidth = 1.25.dp, durationMillis = 6400)
                .testTag("studio_bottom_nav_bar")
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 5.dp, vertical = 6.dp),
                horizontalArrangement = Arrangement.spacedBy(2.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                items.forEach { item ->
                    val isSelected = when {
                        item.mediaType != null -> {
                            currentRoute == Screen.MediaHub.route && currentMediaHubType == item.mediaType
                        }
                        item.route == Screen.Home.route -> currentRoute == Screen.Home.route
                        else -> currentRoute == item.route
                    }
                    val badgeCount = when (item.route) {
                        Screen.Bookmarks.route -> bookmarksCount
                        Screen.Downloads.route -> downloadsCount
                        else -> 0
                    }

                    StudioNavTabItem(
                        item = item,
                        isSelected = isSelected,
                        badgeCount = badgeCount,
                        forceDark = forceDarkCinemaBackdrop,
                        onClick = { onSelectItem(item) },
                        modifier = Modifier.weight(1f)
                    )
                }
            }
        }
    }
}

@Composable
private fun StudioNavTabItem(
    item: NavItem,
    isSelected: Boolean,
    badgeCount: Int,
    forceDark: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val brand = LocalStudioBrand.current
    val cinemaGold = Color(0xFFF5B749)
    val tabAccent = item.accentColor ?: MaterialTheme.colorScheme.primary
    val primaryColor = if (forceDark) cinemaGold else tabAccent
    val iconPillColor by animateColorAsState(
        targetValue = if (isSelected) {
            if (forceDark) {
                cinemaGold.copy(alpha = 0.18f)
            } else {
                tabAccent.copy(alpha = if (brand.isDark) 0.19f else 0.15f)
            }
        } else {
            Color.Transparent
        },
        animationSpec = tween(durationMillis = 220),
        label = "nav_icon_pill_bg"
    )
    val iconCircleSize by animateDpAsState(
        targetValue = if (isSelected) 32.dp else 0.dp,
        animationSpec = spring(
            dampingRatio = Spring.DampingRatioMediumBouncy,
            stiffness = Spring.StiffnessMediumLow
        ),
        label = "nav_icon_circle_size"
    )
    val contentTint by animateColorAsState(
        targetValue = if (isSelected) {
            if (forceDark) {
                cinemaGold
            } else if (item.accentColor != null) {
                item.accentColor
            } else if (brand.isDark) {
                primaryColor
            } else {
                brand.brandDeep
            }
        } else {
            if (forceDark) Color.White.copy(alpha = 0.72f) else MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.80f)
        },
        animationSpec = tween(durationMillis = 200),
        label = "nav_content_tint"
    )
    val iconScale by animateFloatAsState(
        targetValue = if (isSelected) 1.06f else 0.96f,
        animationSpec = spring(
            dampingRatio = Spring.DampingRatioMediumBouncy,
            stiffness = Spring.StiffnessMedium
        ),
        label = "nav_icon_scale"
    )

    val interactionSource = remember { MutableInteractionSource() }
    val localizedLabel = appString(item.titleRes)

    Box(
        modifier = modifier
            .height(54.dp)
            .studioPressScale(pressedScale = 0.93f)
            .clip(RoundedCornerShape(20.dp))
            .semantics {
                role = Role.Tab
                selected = isSelected
            }
            .testTag(item.testTag)
            .clickable(
                interactionSource = interactionSource,
                indication = ripple(bounded = true, color = primaryColor),
                onClick = onClick
            ),
        contentAlignment = Alignment.Center
    ) {
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(2.dp),
            modifier = Modifier.padding(vertical = 3.dp, horizontal = 4.dp)
        ) {
            Box(
                modifier = Modifier.size(32.dp),
                contentAlignment = Alignment.Center
            ) {
                // Crisp perfect circle active indicator behind the icon
                if (iconCircleSize > 0.dp) {
                    Box(
                        modifier = Modifier
                            .size(iconCircleSize)
                            .clip(CircleShape)
                            .background(iconPillColor)
                    )
                }

                Icon(
                    imageVector = if (isSelected) item.selectedIcon else item.unselectedIcon,
                    contentDescription = localizedLabel,
                    tint = contentTint,
                    modifier = Modifier
                        .size(20.dp)
                        .graphicsLayer {
                            scaleX = iconScale
                            scaleY = iconScale
                        }
                )

                if (badgeCount > 0) {
                    val badgeLabel = if (badgeCount > 99) "99+" else badgeCount.toString()
                    Box(
                        modifier = Modifier
                            .align(Alignment.TopEnd)
                            .offset(x = 6.dp, y = (-2).dp)
                            .clip(CircleShape)
                            .background(
                                if (isSelected) primaryColor else MaterialTheme.colorScheme.secondary
                            )
                            .padding(horizontal = 4.5.dp, vertical = 1.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = badgeLabel,
                            style = MaterialTheme.typography.labelSmall,
                            fontSize = 9.sp,
                            lineHeight = 10.sp,
                            fontWeight = FontWeight.Bold,
                            color = if (isSelected) {
                                MaterialTheme.colorScheme.onPrimary
                            } else {
                                MaterialTheme.colorScheme.onSecondary
                            }
                        )
                    }
                }
            }

            Text(
                text = localizedLabel,
                style = MaterialTheme.typography.labelSmall,
                fontSize = 10.sp,
                fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                letterSpacing = if (isSelected) 0.15.sp else 0.sp,
                color = contentTint,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
    }
}
