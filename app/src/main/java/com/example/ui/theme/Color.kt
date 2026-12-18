package com.example.ui.theme

import androidx.compose.ui.graphics.Color

/**
 * LibraVault Signature Studio Brand Color System
 *
 * Brand Identity: "Sovereign Vault Gold & Nocturnal Obsidian"
 * - Signature Brand Primary: Sovereign Gold / Burnished Amber (#F5B749 Dark | #B56508 Light)
 * - Luminous Gilding Accent: Champagne Gold (#FFE09E Dark | #E09124 Light)
 * - Complementary Secondary: Imperial Archival Sapphire (#68B3FF Dark | #1C4B82 Light)
 * - Vitality Tertiary: Archival Emerald Jade (#4FD1A5 Dark | #157A5E Light)
 * - Dark Canvas: Calibrated Midnight Obsidian (#0A0D14) with elevated Velvet Slate tiers
 * - Light Canvas: Warm Archival Ivory (#FAF7F1) with Crisp Gallery White cards
 */

// --- Signature Brand Metallic Gold & Studio Tokens ---
val BrandGoldDark = Color(0xFFF5B749)           // Signature luminous sovereign gold
val BrandGoldHighlightDark = Color(0xFFFFDF9B)  // Champagne metallic highlight
val BrandGoldDeepDark = Color(0xFFC78316)       // Deep burnished gold edge

val BrandGoldLight = Color(0xFFC26C08)          // Rich royal sovereign studio gold (WCAG AA on white)
val BrandGoldHighlightLight = Color(0xFFF0A22E) // Radiant sunlit champagne-gold gleam
val BrandGoldDeepLight = Color(0xFF8C4900)      // Deep antique burnished amber edge

// --- Light Theme Tokens (Sunlit Champagne Atelier & Sovereign Gold) ---
val ArchiveAmberPrimaryLight = BrandGoldLight
val ArchiveOnPrimaryLight = Color(0xFFFFFFFF)
val ArchivePrimaryContainerLight = Color(0xFFFDE6B8)    // Luminous sunlit champagne gold
val ArchiveOnPrimaryContainerLight = Color(0xFF3A1D00)

val ArchiveIndigoSecondaryLight = Color(0xFF1D4E89)     // Imperial archival sapphire
val ArchiveOnSecondaryLight = Color(0xFFFFFFFF)
val ArchiveSecondaryContainerLight = Color(0xFFD8E8FC)
val ArchiveOnSecondaryContainerLight = Color(0xFF072347)

val ArchiveAntiqueBrassTertiaryLight = Color(0xFF0F7C60) // Studio emerald jade
val ArchiveOnTertiaryLight = Color(0xFFFFFFFF)
val ArchiveTertiaryContainerLight = Color(0xFFC7F2E3)
val ArchiveOnTertiaryContainerLight = Color(0xFF00291D)

val ArchiveBackgroundLight = Color(0xFFF5EFE3)          // Rich warm sunlit parchment canvas
val ArchiveOnBackgroundLight = Color(0xFF1A1510)        // Deep espresso-obsidian ink
val ArchiveSurfaceLight = Color(0xFFFFFDF9)             // Crisp luminous gallery pearl cards
val ArchiveOnSurfaceLight = Color(0xFF1A1510)
val ArchiveSurfaceVariantLight = Color(0xFFEDE4D2)      // Warm gilded vellum
val ArchiveOnSurfaceVariantLight = Color(0xFF5D5344)    // Warm scholarly umber

val ArchiveSurfaceContainerLowestLight = Color(0xFFFFFFFF)
val ArchiveSurfaceContainerLowLight = Color(0xFFF9F4E8)
val ArchiveSurfaceContainerLight = Color(0xFFF1E8D6)
val ArchiveSurfaceContainerHighLight = Color(0xFFEBE0CB)
val ArchiveSurfaceContainerHighestLight = Color(0xFFE3D5BC)

val ArchiveOutlineLight = Color(0xFFB39B76)             // Warm gilded bronze outline
val ArchiveOutlineVariantLight = Color(0xFFDECBA8)      // Subtle champagne-gold hairline

val ArchiveErrorLight = Color(0xFFC42B2B)
val ArchiveOnErrorLight = Color(0xFFFFFFFF)
val ArchiveErrorContainerLight = Color(0xFFFFDAD6)
val ArchiveOnErrorContainerLight = Color(0xFF410002)

// --- Dark Theme Tokens (Midnight Obsidian & Velvet Slate Studio) ---
val ArchiveAmberPrimaryDark = BrandGoldDark
val ArchiveOnPrimaryDark = Color(0xFF331D00)
val ArchivePrimaryContainerDark = Color(0xFF3B280A)
val ArchiveOnPrimaryContainerDark = Color(0xFFFFE4B5)

val ArchiveIndigoSecondaryDark = Color(0xFF72B8FF)      // Luminous archival azure
val ArchiveOnSecondaryDark = Color(0xFF002C59)
val ArchiveSecondaryContainerDark = Color(0xFF112D4E)
val ArchiveOnSecondaryContainerDark = Color(0xFFD6E8FF)

val ArchiveAntiqueBrassTertiaryDark = Color(0xFF4FD1A5) // Luminous emerald jade
val ArchiveOnTertiaryDark = Color(0xFF003224)
val ArchiveTertiaryContainerDark = Color(0xFF0B3B2D)
val ArchiveOnTertiaryContainerDark = Color(0xFFBDF7E1)

val ArchiveBackgroundDark = Color(0xFF0A0D14)           // Deep midnight obsidian
val ArchiveOnBackgroundDark = Color(0xFFF3EFE6)         // Warm ivory parchment ink
val ArchiveSurfaceDark = Color(0xFF111622)              // Velvet dark slate
val ArchiveOnSurfaceDark = Color(0xFFF3EFE6)
val ArchiveSurfaceVariantDark = Color(0xFF1B2233)       // Tinted studio slate
val ArchiveOnSurfaceVariantDark = Color(0xFFB4AC9E)     // Soft warm pewter

val ArchiveSurfaceContainerLowestDark = Color(0xFF070A10)
val ArchiveSurfaceContainerLowDark = Color(0xFF121826)
val ArchiveSurfaceContainerDark = Color(0xFF171E2E)
val ArchiveSurfaceContainerHighDark = Color(0xFF1F283D)
val ArchiveSurfaceContainerHighestDark = Color(0xFF28334D)

val ArchiveOutlineDark = Color(0xFF63708A)
val ArchiveOutlineVariantDark = Color(0xFF2B354C)       // Crisp obsidian-sapphire hairline

val ArchiveErrorDark = Color(0xFFFFB4AB)
val ArchiveOnErrorDark = Color(0xFF690005)
val ArchiveErrorContainerDark = Color(0xFF93000A)
val ArchiveOnErrorContainerDark = Color(0xFFFFDAD6)

// --- Harmonized Domain & Media Hub Accents ---
val MediaTextAccent = Color(0xFFE09124)     // Sovereign Gold-Amber (Books)
val MediaAudioAccent = Color(0xFF1DA684)    // Studio Emerald (Audio)
val MediaVideoAccent = Color(0xFFE04F5F)    // Cinema Crimson (Video)
val MediaImageAccent = Color(0xFF8B6CE8)    // Gallery Amethyst (Images)
val MediaSoftwareAccent = Color(0xFF2698D6) // Retro Cyan-Sapphire (Software)

// Backward-compatible aliases
val LibraryAmberLight = ArchiveAmberPrimaryLight
val LibraryAmberDark = ArchiveAmberPrimaryDark
val LibraryNavyLight = ArchiveIndigoSecondaryLight
val LibraryNavyDark = ArchiveIndigoSecondaryDark
val LibraryParchmentLight = ArchiveBackgroundLight
val LibrarySurfaceLight = ArchiveSurfaceLight
val LibrarySurfaceVariantLight = ArchiveSurfaceVariantLight
val LibraryOnSurfaceLight = ArchiveOnSurfaceLight
val LibraryObsidianDark = ArchiveBackgroundDark
val LibrarySurfaceDark = ArchiveSurfaceDark
val LibrarySurfaceVariantDark = ArchiveSurfaceVariantDark
val LibraryOnSurfaceDark = ArchiveOnSurfaceDark
val AmberAccent = BrandGoldHighlightDark
val StatusGreen = Color(0xFF1E9B6E)
val StatusRed = Color(0xFFD93848)
val StatusBlue = Color(0xFF2B7FD9)
