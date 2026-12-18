package com.example.core.player

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat
import com.example.MainActivity
import com.example.R
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.flow.collectLatest
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.launch

/**
 * Unified foreground media playback service (`mediaPlayback`) keeping audiobooks, audio streams,
 * and background video playback transparent and controllable from the notification bar and lock
 * screen in full compliance with Google Play background media policies.
 */
class AudioPlaybackService : Service() {

    private val serviceScope = CoroutineScope(Dispatchers.Main + SupervisorJob())
    private var stateObserverJob: Job? = null
    private var isForegroundStarted = false

    override fun onCreate() {
        super.onCreate()
        ensureNotificationChannel()
        observePlaybackState()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val videoState = VideoPlaybackNotificationBridge.state.value
        val audioState = GlobalAudioPlayerManager.state.value
        val videoHasPriority = videoState.isActive

        when (intent?.action) {
            ACTION_PLAY_PAUSE -> {
                if (videoHasPriority) {
                    VideoPlaybackNotificationBridge.togglePlayPause()
                } else {
                    GlobalAudioPlayerManager.togglePlayPause()
                }
            }
            ACTION_PREVIOUS -> {
                if (videoHasPriority) {
                    VideoPlaybackNotificationBridge.rewind10()
                } else {
                    GlobalAudioPlayerManager.playPrevious()
                }
            }
            ACTION_NEXT -> {
                if (videoHasPriority) {
                    VideoPlaybackNotificationBridge.forward10()
                } else {
                    GlobalAudioPlayerManager.playNext()
                }
            }
            ACTION_STOP -> {
                if (videoHasPriority) {
                    VideoPlaybackNotificationBridge.stopAndClose()
                } else {
                    GlobalAudioPlayerManager.closeMiniPlayer()
                }
                val stillHasAudio = GlobalAudioPlayerManager.state.value.let { it.hasTrack && it.isVisible }
                val stillHasVideo = VideoPlaybackNotificationBridge.state.value.isActive
                if (!stillHasAudio && !stillHasVideo) {
                    stopForegroundAndSelf()
                    return START_NOT_STICKY
                }
            }
            else -> {
                when {
                    videoState.isActive -> updateOrStartForeground(buildVideoNotification(videoState))
                    audioState.hasTrack && audioState.isVisible -> updateOrStartForeground(buildAudioNotification(audioState))
                    else -> {
                        stopForegroundAndSelf()
                        return START_NOT_STICKY
                    }
                }
            }
        }
        return START_STICKY
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onDestroy() {
        stateObserverJob?.cancel()
        serviceScope.cancel()
        super.onDestroy()
    }

    private fun observePlaybackState() {
        stateObserverJob?.cancel()
        stateObserverJob = serviceScope.launch {
            combine(
                GlobalAudioPlayerManager.state,
                VideoPlaybackNotificationBridge.state
            ) { audioState, videoState -> audioState to videoState }
                .collectLatest { (audioState, videoState) ->
                    when {
                        videoState.isActive -> updateOrStartForeground(buildVideoNotification(videoState))
                        audioState.hasTrack && audioState.isVisible -> updateOrStartForeground(buildAudioNotification(audioState))
                        else -> stopForegroundAndSelf()
                    }
                }
        }
    }

    private fun updateOrStartForeground(notification: Notification) {
        if (!isForegroundStarted) {
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    ServiceCompat.startForeground(
                        this,
                        NOTIFICATION_ID,
                        notification,
                        ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK
                    )
                } else {
                    startForeground(NOTIFICATION_ID, notification)
                }
                isForegroundStarted = true
            } catch (_: Exception) {
                // Gracefully avoid crash if system restricts FGS launch from background
                val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
                nm.notify(NOTIFICATION_ID, notification)
            }
        } else {
            val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            nm.notify(NOTIFICATION_ID, notification)
        }
    }

    private fun stopForegroundAndSelf() {
        if (isForegroundStarted) {
            ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE)
            isForegroundStarted = false
        }
        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        nm.cancel(NOTIFICATION_ID)
        stopSelf()
    }

    private fun openAppPendingIntent(): PendingIntent {
        val openAppIntent = Intent(this, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        return PendingIntent.getActivity(
            this,
            REQ_OPEN_APP,
            openAppIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
    }

    private fun buildVideoNotification(state: VideoNotificationState): Notification {
        val contentPendingIntent = openAppPendingIntent()
        val rewindPendingIntent = actionPendingIntent(ACTION_PREVIOUS, REQ_PREV)
        val playPausePendingIntent = actionPendingIntent(ACTION_PLAY_PAUSE, REQ_PLAY_PAUSE)
        val forwardPendingIntent = actionPendingIntent(ACTION_NEXT, REQ_NEXT)
        val stopPendingIntent = actionPendingIntent(ACTION_STOP, REQ_STOP)

        val statusSubtitle = buildString {
            when {
                state.isBuffering -> append("Buffering video")
                state.isPlaying -> append("Playing video")
                else -> append("Video paused")
            }
            if (state.creator.isNotBlank()) {
                append(" • ${state.creator}")
            }
            if (state.totalDurationMs > 0L) {
                append(" • ${formatTime(state.currentPositionMs)} / ${formatTime(state.totalDurationMs)}")
            }
        }

        val playPauseIcon = if (state.isPlaying) {
            android.R.drawable.ic_media_pause
        } else {
            android.R.drawable.ic_media_play
        }
        val playPauseLabel = if (state.isPlaying) "Pause" else "Play"

        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_launcher_foreground)
            .setContentTitle(state.title.ifBlank { "LibraVault Video" })
            .setContentText(statusSubtitle)
            .setSubText("Video Playback")
            .setContentIntent(contentPendingIntent)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setCategory(NotificationCompat.CATEGORY_TRANSPORT)
            .setOnlyAlertOnce(true)
            .setOngoing(state.isPlaying)
            .setShowWhen(false)
            .addAction(android.R.drawable.ic_media_rew, "-10s", rewindPendingIntent)
            .addAction(playPauseIcon, playPauseLabel, playPausePendingIntent)
            .addAction(android.R.drawable.ic_media_ff, "+10s", forwardPendingIntent)
            .addAction(android.R.drawable.ic_menu_close_clear_cancel, "Stop", stopPendingIntent)
            .build()
    }

    private fun buildAudioNotification(state: AudioPlaybackState): Notification {
        val contentPendingIntent = openAppPendingIntent()
        val prevPendingIntent = actionPendingIntent(ACTION_PREVIOUS, REQ_PREV)
        val playPausePendingIntent = actionPendingIntent(ACTION_PLAY_PAUSE, REQ_PLAY_PAUSE)
        val nextPendingIntent = actionPendingIntent(ACTION_NEXT, REQ_NEXT)
        val stopPendingIntent = actionPendingIntent(ACTION_STOP, REQ_STOP)

        val statusSubtitle = buildString {
            if (state.playlist.size > 1) {
                append("Track ${state.currentTrackIndex + 1} of ${state.playlist.size} • ")
            }
            append(
                when {
                    state.isLoading -> "Buffering…"
                    state.isPlaying -> "Playing • ${formatTime(state.currentPosition)} / ${formatTime(state.totalDuration)}"
                    else -> "Paused • ${formatTime(state.currentPosition)}"
                }
            )
        }

        val playPauseIcon = if (state.isPlaying) {
            android.R.drawable.ic_media_pause
        } else {
            android.R.drawable.ic_media_play
        }
        val playPauseLabel = if (state.isPlaying) "Pause" else "Play"

        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_launcher_foreground)
            .setContentTitle(state.title.ifBlank { "LibraVault Audio" })
            .setContentText(statusSubtitle)
            .setSubText("LibraVault")
            .setContentIntent(contentPendingIntent)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setCategory(NotificationCompat.CATEGORY_TRANSPORT)
            .setOnlyAlertOnce(true)
            .setOngoing(state.isPlaying)
            .setShowWhen(false)
            .addAction(android.R.drawable.ic_media_previous, "Previous", prevPendingIntent)
            .addAction(playPauseIcon, playPauseLabel, playPausePendingIntent)
            .addAction(android.R.drawable.ic_media_next, "Next", nextPendingIntent)
            .addAction(android.R.drawable.ic_menu_close_clear_cancel, "Close", stopPendingIntent)
            .build()
    }

    private fun actionPendingIntent(action: String, requestCode: Int): PendingIntent {
        val intent = Intent(this, AudioPlaybackService::class.java).apply {
            this.action = action
        }
        return PendingIntent.getService(
            this,
            requestCode,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
    }

    private fun ensureNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            val existing = nm.getNotificationChannel(CHANNEL_ID)
            if (existing == null) {
                val channel = NotificationChannel(
                    CHANNEL_ID,
                    "Media & Video Playback",
                    NotificationManager.IMPORTANCE_LOW
                ).apply {
                    description = "Shows playback controls while audio or video is playing in the background"
                    lockscreenVisibility = Notification.VISIBILITY_PUBLIC
                    setShowBadge(false)
                }
                nm.createNotificationChannel(channel)
            }
        }
    }

    private fun formatTime(ms: Long): String {
        if (ms <= 0L) return "0:00"
        val totalSeconds = ms / 1000L
        val hours = totalSeconds / 3600L
        val minutes = (totalSeconds % 3600L) / 60L
        val seconds = totalSeconds % 60L
        return if (hours > 0L) {
            String.format("%d:%02d:%02d", hours, minutes, seconds)
        } else {
            String.format("%d:%02d", minutes, seconds)
        }
    }

    companion object {
        private const val CHANNEL_ID = "libravault_audio_playback"
        private const val NOTIFICATION_ID = 4207

        private const val REQ_OPEN_APP = 100
        private const val REQ_PREV = 101
        private const val REQ_PLAY_PAUSE = 102
        private const val REQ_NEXT = 103
        private const val REQ_STOP = 104

        const val ACTION_START = "com.example.action.AUDIO_START"
        const val ACTION_PLAY_PAUSE = "com.example.action.AUDIO_PLAY_PAUSE"
        const val ACTION_PREVIOUS = "com.example.action.AUDIO_PREVIOUS"
        const val ACTION_NEXT = "com.example.action.AUDIO_NEXT"
        const val ACTION_STOP = "com.example.action.AUDIO_STOP"

        fun start(context: Context) {
            val intent = Intent(context.applicationContext, AudioPlaybackService::class.java).apply {
                action = ACTION_START
            }
            try {
                ContextCompat.startForegroundService(context.applicationContext, intent)
            } catch (_: Exception) {
                try {
                    context.applicationContext.startService(intent)
                } catch (_: Exception) {
                    // Ignore if OS blocks background start
                }
            }
        }

        fun stop(context: Context) {
            try {
                context.applicationContext.stopService(
                    Intent(context.applicationContext, AudioPlaybackService::class.java)
                )
            } catch (_: Exception) {
                // Already stopped
            }
        }
    }
}
