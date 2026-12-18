package com.example.core.player

import android.os.SystemClock
import androidx.media3.common.C
import androidx.media3.common.audio.AudioProcessor
import androidx.media3.common.audio.BaseAudioProcessor
import androidx.media3.common.util.UnstableApi
import java.nio.ByteBuffer
import kotlin.math.abs
import kotlin.math.sqrt

/**
 * Snapshot of real-time voice-reactive audio energy extracted directly from ExoPlayer's
 * decoded PCM audio stream (requires zero microphone permissions).
 *
 * All values are normalized into [0f, 1f].
 */
data class VoiceWaveSnapshot(
    val level: Float = 0f,
    val band0: Float = 0f,
    val band1: Float = 0f,
    val band2: Float = 0f,
    val band3: Float = 0f
) {
    val bands: List<Float>
        get() = listOf(band0, band1, band2, band3)

    companion object {
        val SILENT = VoiceWaveSnapshot()
    }
}

/**
 * Pass-through Media3 [BaseAudioProcessor] that inspects live 16-bit PCM audio frames
 * without altering playback audio, emitting smoothed speech amplitude & 4 spectral/envelope
 * bands at ~30 fps for voice-reactive audiobook visualizers.
 */
@UnstableApi
class VoiceReactiveAudioProcessor(
    private val isEnabledProvider: () -> Boolean,
    private val onSnapshot: (VoiceWaveSnapshot) -> Unit
) : BaseAudioProcessor() {

    @Volatile
    private var smoothedLevel = 0f
    @Volatile
    private var smoothedB0 = 0f
    @Volatile
    private var smoothedB1 = 0f
    @Volatile
    private var smoothedB2 = 0f
    @Volatile
    private var smoothedB3 = 0f
    @Volatile
    private var lastEmitMs = 0L

    private var lowPassState = 0f
    private var prevSample = 0f

    override fun onConfigure(inputAudioFormat: AudioProcessor.AudioFormat): AudioProcessor.AudioFormat {
        // Only tap standard 16-bit PCM; bypass all other encodings safely so playback never fails.
        return if (inputAudioFormat.encoding == C.ENCODING_PCM_16BIT) {
            inputAudioFormat
        } else {
            AudioProcessor.AudioFormat.NOT_SET
        }
    }

    override fun queueInput(inputBuffer: ByteBuffer) {
        val startPos = inputBuffer.position()
        val limit = inputBuffer.limit()
        val byteCount = limit - startPos
        if (byteCount <= 0) return

        val nowMs = SystemClock.elapsedRealtime()
        if (isEnabledProvider() && (nowMs - lastEmitMs) >= 32L) {
            lastEmitMs = nowMs
            analyzePcm16(inputBuffer, startPos, limit)
        }

        // Pure pass-through: copy untouched PCM bytes to output buffer
        val outputBuffer = replaceOutputBuffer(byteCount)
        inputBuffer.position(startPos)
        outputBuffer.put(inputBuffer)
        outputBuffer.flip()
    }

    private fun analyzePcm16(buffer: ByteBuffer, startPos: Int, limit: Int) {
        val totalSamples = (limit - startPos) / 2
        if (totalSamples <= 0) return

        // Stride lightly over samples to keep CPU usage negligible
        val step = (totalSamples / 160).coerceAtLeast(1)
        var sumSq = 0.0
        var lowEnergy = 0.0
        var midLowEnergy = 0.0
        var midHighEnergy = 0.0
        var highEnergy = 0.0
        var count = 0

        var lp = lowPassState
        var prev = prevSample

        var sampleIdx = 0
        while (sampleIdx < totalSamples) {
            val byteOffset = startPos + sampleIdx * 2
            if (byteOffset + 1 >= limit) break

            val lo = buffer.get(byteOffset).toInt() and 0xFF
            val hi = buffer.get(byteOffset + 1).toInt()
            val pcm = ((hi shl 8) or lo).toShort().toFloat() / 32768f

            // Split speech energy into 4 complementary bands:
            // band0 = warm low voice body, band1 = vocal fundamental,
            // band2 = mid articulation, band3 = crisp consonant/sibilance transients
            lp += 0.16f * (pcm - lp)
            val diff = pcm - prev
            prev = pcm

            val mid = pcm - lp
            sumSq += (pcm * pcm).toDouble()
            lowEnergy += (lp * lp).toDouble()
            midLowEnergy += (abs(pcm) * abs(lp)).toDouble()
            midHighEnergy += (mid * mid).toDouble()
            highEnergy += (diff * diff).toDouble()

            count++
            sampleIdx += step
        }

        lowPassState = lp
        prevSample = prev

        if (count <= 0) return

        fun shapeVoice(rawRms: Float, gain: Float): Float {
            // Subtle noise gate so background room hiss settles cleanly to 0
            val gated = (rawRms - 0.012f).coerceAtLeast(0f)
            return sqrt((gated * gain).coerceIn(0f, 1f))
        }

        val rawLevel = shapeVoice(sqrt((sumSq / count).toFloat()), 4.2f)
        val rawB0 = shapeVoice(sqrt((lowEnergy / count).toFloat()), 5.0f)
        val rawB1 = shapeVoice(sqrt((midLowEnergy / count).toFloat()), 5.6f)
        val rawB2 = shapeVoice(sqrt((midHighEnergy / count).toFloat()), 5.8f)
        val rawB3 = shapeVoice(sqrt((highEnergy / count).toFloat()), 4.8f)

        smoothedLevel = smooth(smoothedLevel, rawLevel)
        smoothedB0 = smooth(smoothedB0, rawB0)
        smoothedB1 = smooth(smoothedB1, rawB1)
        smoothedB2 = smooth(smoothedB2, rawB2)
        smoothedB3 = smooth(smoothedB3, rawB3)

        onSnapshot(
            VoiceWaveSnapshot(
                level = smoothedLevel,
                band0 = smoothedB0,
                band1 = smoothedB1,
                band2 = smoothedB2,
                band3 = smoothedB3
            )
        )
    }

    private fun smooth(current: Float, target: Float): Float {
        val alpha = if (target > current) 0.58f else 0.26f
        return (current + (target - current) * alpha).coerceIn(0f, 1f)
    }

    override fun onFlush() {
        resetMeters()
    }

    override fun onReset() {
        resetMeters()
    }

    fun resetMeters() {
        smoothedLevel = 0f
        smoothedB0 = 0f
        smoothedB1 = 0f
        smoothedB2 = 0f
        smoothedB3 = 0f
        lowPassState = 0f
        prevSample = 0f
        onSnapshot(VoiceWaveSnapshot.SILENT)
    }
}
