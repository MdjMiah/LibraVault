package com.example.core.ads

import android.app.Activity
import android.content.Context
import android.os.SystemClock
import android.util.Log
import com.google.android.gms.ads.AdError
import com.google.android.gms.ads.AdRequest
import com.google.android.gms.ads.FullScreenContentCallback
import com.google.android.gms.ads.LoadAdError
import com.google.android.gms.ads.interstitial.InterstitialAd
import com.google.android.gms.ads.interstitial.InterstitialAdLoadCallback
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch

/**
 * Policy-safe Interstitial Ad manager.
 *
 * Strictly adheres to Google Play Better Ads Standards & AdMob policies:
 * - Only triggered at natural session boundaries (e.g., exiting PDF reader or media player).
 * - Never interrupts active reading, audio/video playback, or app launch.
 * - Enforces a strict cooldown ([AdMobConfig.INTERSTITIAL_COOLDOWN_MS]) and minimum break count.
 * - Never delays or blocks navigation when no ad is ready.
 */
object InterstitialAdManager {
    private const val TAG = "InterstitialAdManager"
    private val mainScope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)

    private var interstitialAd: InterstitialAd? = null
    private var isLoading: Boolean = false
    private var lastShownElapsedMs: Long = 0L
    private var naturalBreakCount: Int = 0

    fun preload(context: Context) {
        if (!AdConsentManager.canRequestAds.value) return
        if (interstitialAd != null || isLoading) return

        val appContext = context.applicationContext
        mainScope.launch {
            if (interstitialAd != null || isLoading) return@launch
            isLoading = true
            try {
                val request = AdRequest.Builder().build()
                InterstitialAd.load(
                    appContext,
                    AdMobConfig.interstitialAdUnitId,
                    request,
                    object : InterstitialAdLoadCallback() {
                        override fun onAdLoaded(ad: InterstitialAd) {
                            interstitialAd = ad
                            isLoading = false
                        }

                        override fun onAdFailedToLoad(loadAdError: LoadAdError) {
                            Log.d(TAG, "Interstitial failed to load: ${loadAdError.message}")
                            interstitialAd = null
                            isLoading = false
                        }
                    }
                )
            } catch (e: Throwable) {
                Log.w(TAG, "Interstitial preload error: ${e.message}")
                isLoading = false
            }
        }
    }

    /**
     * Records a natural break (such as closing a finished reading/listening screen)
     * and shows a preloaded interstitial ONLY if cooldown and minimum count rules pass.
     * [onContinue] is ALWAYS invoked smoothly.
     */
    fun maybeShowAtNaturalBreak(
        activity: Activity?,
        onContinue: () -> Unit
    ) {
        naturalBreakCount++

        if (activity == null || activity.isFinishing || activity.isDestroyed) {
            onContinue()
            return
        }
        if (!AdConsentManager.canRequestAds.value) {
            onContinue()
            return
        }
        if (naturalBreakCount < AdMobConfig.MIN_NATURAL_BREAKS_BEFORE_FIRST_AD) {
            preload(activity)
            onContinue()
            return
        }

        val now = SystemClock.elapsedRealtime()
        val elapsedSinceLast = now - lastShownElapsedMs
        if (lastShownElapsedMs > 0L && elapsedSinceLast < AdMobConfig.INTERSTITIAL_COOLDOWN_MS) {
            onContinue()
            return
        }

        val ad = interstitialAd
        if (ad == null) {
            preload(activity)
            onContinue()
            return
        }

        interstitialAd = null
        ad.fullScreenContentCallback = object : FullScreenContentCallback() {
            override fun onAdShowedFullScreenContent() {
                lastShownElapsedMs = SystemClock.elapsedRealtime()
            }

            override fun onAdDismissedFullScreenContent() {
                preload(activity)
                onContinue()
            }

            override fun onAdFailedToShowFullScreenContent(adError: AdError) {
                preload(activity)
                onContinue()
            }
        }

        try {
            ad.show(activity)
        } catch (e: Throwable) {
            Log.w(TAG, "Failed to display interstitial: ${e.message}")
            onContinue()
        }
    }
}
