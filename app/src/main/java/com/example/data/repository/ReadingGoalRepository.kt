package com.example.data.repository

import com.example.core.config.AppSettingsRepository
import com.example.data.local.dao.DailyReadingLogDao
import com.example.data.local.entity.DailyReadingLogEntity
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.combine
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Locale

data class DailyActivityPoint(
    val dateKey: String,
    val dayLabel: String,
    val minutesRead: Int,
    val pagesRead: Int,
    val isToday: Boolean
)

data class ReadingGoalSnapshot(
    val dailyGoalMinutes: Int = 20,
    val todayMinutes: Int = 0,
    val todayPages: Int = 0,
    val currentStreakDays: Int = 0,
    val weeklyTotalMinutes: Int = 0,
    val last7Days: List<DailyActivityPoint> = emptyList()
) {
    val todayProgress: Float
        get() = if (dailyGoalMinutes <= 0) 0f else (todayMinutes.toFloat() / dailyGoalMinutes.toFloat()).coerceIn(0f, 1f)

    val goalReachedToday: Boolean
        get() = todayMinutes >= dailyGoalMinutes && dailyGoalMinutes > 0
}

/**
 * Tracks daily reading minutes, pages turned, consecutive reading streaks,
 * and 7-day studio analytics backed by Room + AppSettingsRepository.
 */
class ReadingGoalRepository(
    private val dao: DailyReadingLogDao,
    private val settingsRepository: AppSettingsRepository
) {
    private val dateFormatter = SimpleDateFormat("yyyy-MM-dd", Locale.US)
    private val dayLabelFormatter = SimpleDateFormat("EEE", Locale.US)

    fun observeGoalSnapshot(): Flow<ReadingGoalSnapshot> {
        return combine(
            dao.observeRecentLogs(),
            settingsRepository.settings
        ) { logs, settings ->
            val goalMinutes = settings.dailyReadingGoalMinutes.coerceAtLeast(5)
            val byDate = logs.associateBy { it.dateKey }

            val todayCal = Calendar.getInstance()
            val todayKey = formatDateKey(todayCal)
            val todayLog = byDate[todayKey]

            // Build last 7 days ordered oldest -> today
            val last7 = (6 downTo 0).map { offset ->
                val cal = Calendar.getInstance().apply { add(Calendar.DAY_OF_YEAR, -offset) }
                val key = formatDateKey(cal)
                val log = byDate[key]
                DailyActivityPoint(
                    dateKey = key,
                    dayLabel = if (offset == 0) "Today" else dayLabelFormatter.format(cal.time).take(3),
                    minutesRead = log?.minutesRead ?: 0,
                    pagesRead = log?.pagesRead ?: 0,
                    isToday = offset == 0
                )
            }

            // Calculate consecutive active days streak (counting from today or yesterday)
            var streak = 0
            val cursor = Calendar.getInstance()
            val todayActive = (todayLog?.minutesRead ?: 0) > 0 || (todayLog?.pagesRead ?: 0) > 0
            if (!todayActive) {
                cursor.add(Calendar.DAY_OF_YEAR, -1)
            }
            while (streak < 60) {
                val key = formatDateKey(cursor)
                val entry = byDate[key]
                if (entry != null && (entry.minutesRead > 0 || entry.pagesRead > 0)) {
                    streak++
                    cursor.add(Calendar.DAY_OF_YEAR, -1)
                } else {
                    break
                }
            }

            ReadingGoalSnapshot(
                dailyGoalMinutes = goalMinutes,
                todayMinutes = todayLog?.minutesRead ?: 0,
                todayPages = todayLog?.pagesRead ?: 0,
                currentStreakDays = streak,
                weeklyTotalMinutes = last7.sumOf { it.minutesRead },
                last7Days = last7
            )
        }
    }

    suspend fun logReadingActivity(minutesDelta: Int = 0, pagesDelta: Int = 0) {
        if (minutesDelta <= 0 && pagesDelta <= 0) return
        val todayKey = formatDateKey(Calendar.getInstance())
        val existing = dao.getLogForDate(todayKey)
        val updated = DailyReadingLogEntity(
            dateKey = todayKey,
            minutesRead = ((existing?.minutesRead ?: 0) + minutesDelta.coerceAtLeast(0)),
            pagesRead = ((existing?.pagesRead ?: 0) + pagesDelta.coerceAtLeast(0)),
            updatedAt = System.currentTimeMillis()
        )
        dao.upsertLog(updated)
    }

    fun setDailyGoalMinutes(minutes: Int) {
        settingsRepository.setDailyReadingGoalMinutes(minutes.coerceIn(5, 180))
    }

    private fun formatDateKey(cal: Calendar): String {
        return synchronized(dateFormatter) {
            dateFormatter.format(cal.time)
        }
    }
}
