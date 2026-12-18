package com.example.presentation.account

import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update

enum class SubscriptionTier(val badgeLabel: String, val planTitle: String) {
    FREE("FREE", "LibraVault Free"),
    PRO_MONTHLY("PRO PLAN", "LibraVault Pro Monthly"),
    PRO_ANNUAL("PRO PLAN", "LibraVault Pro Annual")
}

data class UserAccountProfile(
    val id: String = "usr_mock_001",
    val fullName: String = "Aryan Khan",
    val email: String = "aryan.khan@libravault.app",
    val roleLabel: String = "Curator",
    val bio: String = "Classic literature, public-domain cinema & audio collector.",
    val memberSince: String = "Jan 2025",
    val tier: SubscriptionTier = SubscriptionTier.PRO_ANNUAL,
    val renewalLabel: String = "Renews Jan 16, 2027",
    val readingStreakDays: Int = 14,
    val hoursLogged: Int = 128,
    val isEmailVerified: Boolean = true
) {
    val initials: String
        get() {
            val parts = fullName.trim().split(Regex("\\s+")).filter { it.isNotBlank() }
            return when {
                parts.size >= 2 -> "${parts[0].first().uppercaseChar()}${parts[1].first().uppercaseChar()}"
                parts.size == 1 -> parts[0].take(2).uppercase()
                else -> "LV"
            }
        }

    val isPro: Boolean
        get() = tier != SubscriptionTier.FREE
}

data class AccountAuthState(
    val isSignedIn: Boolean = true,
    val user: UserAccountProfile = UserAccountProfile(),
    val cloudSyncEnabled: Boolean = true,
    val releaseAlertsEnabled: Boolean = true,
    val lastSyncedLabel: String = "Synced just now"
)

/**
 * Commercial Auth & Profile Session Mockup.
 *
 * All Login, Sign Up, Profile, and Side Drawer UIs observe this single source of truth.
 * When connecting a real backend (Firebase Auth / custom REST API), replace the mock
 * mutations below with real repository calls while keeping the UI layer untouched.
 */
object AccountSessionManager {

    private val _state = MutableStateFlow(AccountAuthState())
    val state: StateFlow<AccountAuthState> = _state.asStateFlow()

    fun signInWithEmail(email: String): Result<UserAccountProfile> {
        val cleanEmail = email.trim().lowercase()
        val derivedName = cleanEmail
            .substringBefore('@')
            .replace('.', ' ')
            .replace('_', ' ')
            .split(' ')
            .filter { it.isNotBlank() }
            .joinToString(" ") { part -> part.replaceFirstChar { it.uppercaseChar() } }
            .ifBlank { "Aryan Khan" }

        val existing = _state.value.user
        val nextUser = existing.copy(
            fullName = if (cleanEmail == existing.email.lowercase()) existing.fullName else derivedName,
            email = cleanEmail.ifBlank { existing.email }
        )
        _state.update {
            it.copy(
                isSignedIn = true,
                user = nextUser,
                lastSyncedLabel = "Synced just now"
            )
        }
        return Result.success(nextUser)
    }

    fun signUpWithEmail(fullName: String, email: String): Result<UserAccountProfile> {
        val nextUser = UserAccountProfile(
            id = "usr_${System.currentTimeMillis()}",
            fullName = fullName.trim().ifBlank { "New Reader" },
            email = email.trim().lowercase(),
            roleLabel = "Member",
            bio = "Exploring open books, audiobooks & archives on LibraVault.",
            memberSince = "Dec 2026",
            tier = SubscriptionTier.FREE,
            renewalLabel = "Upgrade anytime",
            readingStreakDays = 1,
            hoursLogged = 0,
            isEmailVerified = true
        )
        _state.update {
            it.copy(
                isSignedIn = true,
                user = nextUser,
                cloudSyncEnabled = true,
                lastSyncedLabel = "Account created"
            )
        }
        return Result.success(nextUser)
    }

    fun signInWithGoogleMock(): UserAccountProfile {
        val proUser = UserAccountProfile()
        _state.update {
            it.copy(
                isSignedIn = true,
                user = proUser,
                lastSyncedLabel = "Google synced just now"
            )
        }
        return proUser
    }

    fun signOut() {
        _state.update { it.copy(isSignedIn = false) }
    }

    fun updateProfile(fullName: String, bio: String) {
        _state.update { current ->
            current.copy(
                user = current.user.copy(
                    fullName = fullName.trim().ifBlank { current.user.fullName },
                    bio = bio.trim()
                )
            )
        }
    }

    fun setSubscriptionTier(tier: SubscriptionTier) {
        _state.update { current ->
            val renewal = when (tier) {
                SubscriptionTier.FREE -> "Upgrade anytime"
                SubscriptionTier.PRO_MONTHLY -> "Renews Jan 16, 2027 • $3.99/mo"
                SubscriptionTier.PRO_ANNUAL -> "Renews Dec 16, 2027 • $29.99/yr"
            }
            val role = if (tier == SubscriptionTier.FREE) "Reader" else "Curator"
            current.copy(
                user = current.user.copy(
                    tier = tier,
                    roleLabel = role,
                    renewalLabel = renewal
                )
            )
        }
    }

    fun setCloudSyncEnabled(enabled: Boolean) {
        _state.update {
            it.copy(
                cloudSyncEnabled = enabled,
                lastSyncedLabel = if (enabled) "Synced just now" else "Paused"
            )
        }
    }

    fun setReleaseAlertsEnabled(enabled: Boolean) {
        _state.update { it.copy(releaseAlertsEnabled = enabled) }
    }
}
