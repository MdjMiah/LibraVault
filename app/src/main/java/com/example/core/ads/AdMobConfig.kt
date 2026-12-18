package com.example.core.ads

import com.example.BuildConfig

/**
 * Centralized Google AdMob configuration for LibraVault.
 *
 * Policy safety guarantees:
 * - Debug builds ALWAYS use Google's official Test Ad Unit IDs so developers never risk
 *   invalid-traffic suspensions while testing.
 * - Replace [PROD_BANNER_AD_UNIT_ID] and [PROD_INTERSTITIAL_AD_UNIT_ID] (and the
 *   APPLICATION_ID meta-data in AndroidManifest.xml) with your own AdMob IDs right before
 *   publishing your signed release build to Google Play.
 */
object AdMobConfig {
    // Official Google AdMob Sample / Test Ad Unit IDs
    private const val TEST_BANNER_AD_UNIT_ID = "ca-app-pub-3940256099942544/9214589741"
    private const val TEST_INTERSTITIAL_AD_UNIT_ID = "ca-app-pub-3940256099942544/1033173712"

    // Replace these two constants with your real AdMob Ad Unit IDs for release builds:
    private const val PROD_BANNER_AD_UNIT_ID = TEST_BANNER_AD_UNIT_ID
    private const val PROD_INTERSTITIAL_AD_UNIT_ID = TEST_INTERSTITIAL_AD_UNIT_ID

    val bannerAdUnitId: String
        get() = if (BuildConfig.DEBUG) TEST_BANNER_AD_UNIT_ID else PROD_BANNER_AD_UNIT_ID

    val interstitialAdUnitId: String
        get() = if (BuildConfig.DEBUG) TEST_INTERSTITIAL_AD_UNIT_ID else PROD_INTERSTITIAL_AD_UNIT_ID

    /**
     * Policy-safe frequency capping for Interstitial ads:
     * - Minimum 3 minutes between any two interstitial impressions.
     * - Never show on the very first natural break (wait until at least 2 completed sessions).
     */
    const val INTERSTITIAL_COOLDOWN_MS: Long = 3L * 60L * 1000L
    const val MIN_NATURAL_BREAKS_BEFORE_FIRST_AD: Int = 2
}
