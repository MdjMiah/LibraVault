package com.example.core.ads

import android.app.Activity
import android.content.Context
import android.util.Log
import com.google.android.gms.ads.MobileAds
import com.google.android.ump.ConsentInformation
import com.google.android.ump.ConsentRequestParameters
import com.google.android.ump.UserMessagingPlatform
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import java.util.concurrent.atomic.AtomicBoolean

/**
 * Manages Google UMP (User Messaging Platform) GDPR/EEA/UK consent and safe initialization
 * of the Google Mobile Ads SDK.
 *
 * Ads will NEVER be requested before consent status permits it.
 */
object AdConsentManager {
    private const val TAG = "AdConsentManager"

    private val isMobileAdsInitializeCalled = AtomicBoolean(false)
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    private val _canRequestAds = MutableStateFlow(false)
    val canRequestAds: StateFlow<Boolean> = _canRequestAds.asStateFlow()

    private val _isPrivacyOptionsRequired = MutableStateFlow(false)
    val isPrivacyOptionsRequired: StateFlow<Boolean> = _isPrivacyOptionsRequired.asStateFlow()

    private val _isAdsSdkReady = MutableStateFlow(false)
    val isAdsSdkReady: StateFlow<Boolean> = _isAdsSdkReady.asStateFlow()

    fun gatherConsent(activity: Activity) {
        try {
            val consentInformation = UserMessagingPlatform.getConsentInformation(activity)
            val params = ConsentRequestParameters.Builder()
                .setTagForUnderAgeOfConsent(false)
                .build()

            consentInformation.requestConsentInfoUpdate(
                activity,
                params,
                {
                    UserMessagingPlatform.loadAndShowConsentFormIfRequired(activity) { formError ->
                        if (formError != null) {
                            Log.w(TAG, "Consent form error (${formError.errorCode}): ${formError.message}")
                        }
                        syncConsentState(activity.applicationContext, consentInformation)
                    }
                },
                { requestError ->
                    Log.w(TAG, "Consent info update failed (${requestError.errorCode}): ${requestError.message}")
                    syncConsentState(activity.applicationContext, consentInformation)
                }
            )

            // If consent was already gathered in a previous session, initialize immediately.
            if (consentInformation.canRequestAds()) {
                syncConsentState(activity.applicationContext, consentInformation)
            }
        } catch (e: Throwable) {
            Log.w(TAG, "UMP consent check unavailable in this environment: ${e.message}")
        }
    }

    fun showPrivacyOptionsForm(
        activity: Activity,
        onDismissed: (String?) -> Unit
    ) {
        try {
            UserMessagingPlatform.showPrivacyOptionsForm(activity) { formError ->
                val consentInformation = UserMessagingPlatform.getConsentInformation(activity)
                syncConsentState(activity.applicationContext, consentInformation)
                onDismissed(formError?.message)
            }
        } catch (e: Throwable) {
            onDismissed(e.localizedMessage ?: "Privacy options unavailable right now")
        }
    }

    private fun syncConsentState(
        appContext: Context,
        consentInformation: ConsentInformation
    ) {
        val privacyRequired =
            consentInformation.privacyOptionsRequirementStatus ==
                ConsentInformation.PrivacyOptionsRequirementStatus.REQUIRED
        _isPrivacyOptionsRequired.value = privacyRequired

        val allowed = consentInformation.canRequestAds()
        _canRequestAds.value = allowed
        if (allowed) {
            initializeMobileAdsOnce(appContext)
        }
    }

    private fun initializeMobileAdsOnce(appContext: Context) {
        if (isMobileAdsInitializeCalled.getAndSet(true)) return
        scope.launch {
            try {
                MobileAds.initialize(appContext) {
                    _isAdsSdkReady.value = true
                    InterstitialAdManager.preload(appContext)
                }
            } catch (e: Throwable) {
                Log.w(TAG, "MobileAds initialization skipped: ${e.message}")
            }
        }
    }
}
