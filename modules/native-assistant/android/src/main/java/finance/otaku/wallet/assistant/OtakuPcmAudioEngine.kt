package finance.otaku.wallet.assistant

import android.annotation.SuppressLint
import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.AudioTrack
import android.media.MediaRecorder
import android.media.audiofx.AcousticEchoCanceler
import android.media.audiofx.NoiseSuppressor
import android.os.Build
import android.os.Process
import android.util.Base64
import android.util.Log
import java.util.concurrent.LinkedBlockingQueue
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicBoolean
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.sqrt

/**
 * 3-band acoustic voice pattern profile computed from 16 kHz mono PCM16 frames:
 * - [energy]: normalized overall loudness (0..1)
 * - [bass]: vocal fundamental & vowel swell (~85-380 Hz)
 * - [mid]: vocal formants & syllable rhythm (~380-3200 Hz)
 * - [treble]: consonants, sibilance & crisp transients (~3200-7500 Hz)
 */
data class VoiceBandMetrics(
  val energy: Double,
  val bass: Double,
  val mid: Double,
  val treble: Double,
)

/**
 * Zero-allocation time-domain 3-band voice pattern analyzer for 16 kHz mono PCM16.
 * Uses cascaded 1-pole IIR filters + adaptive ambient noise-floor tracking + perceptual
 * power-law compression + asymmetric attack/release envelope following so fluid shaders
 * react instantaneously to normal phone speech volume, every syllable, vowel swell, and
 * consonant transient while staying calm in ambient room noise.
 */
class VoiceBandAnalyzer {
  companion object {
    // At fs = 16 kHz: alpha = 0.13 -> fc ~ 380 Hz (bass / fundamental pitch)
    private const val ALPHA_LOW = 0.13
    // At fs = 16 kHz: alpha = 0.56 -> fc ~ 3,200 Hz (mid formant upper bound)
    private const val ALPHA_MID = 0.56
    private const val ATTACK = 0.68
    private const val RELEASE = 0.22
    private const val COMPRESSION_GAMMA = 0.58
    private const val MIN_NOISE_FLOOR = 0.0015
    private const val MAX_NOISE_FLOOR = 0.025
    private const val INITIAL_NOISE_FLOOR = 0.004
  }

  private var lowState = 0.0
  private var midState = 0.0
  private var noiseFloor = INITIAL_NOISE_FLOOR
  private var envEnergy = 0.0
  private var envBass = 0.0
  private var envMid = 0.0
  private var envTreble = 0.0

  fun reset() {
    lowState = 0.0
    midState = 0.0
    noiseFloor = INITIAL_NOISE_FLOOR
    envEnergy = 0.0
    envBass = 0.0
    envMid = 0.0
    envTreble = 0.0
  }

  fun analyze(pcmBytes: ByteArray, length: Int): VoiceBandMetrics {
    val sampleCount = length / 2
    if (sampleCount <= 0) {
      return VoiceBandMetrics(0.0, 0.0, 0.0, 0.0)
    }

    var sumTotal = 0.0
    var sumLow = 0.0
    var sumMid = 0.0
    var sumHigh = 0.0
    var zeroCrossings = 0
    var prevSample = 0.0

    var i = 0
    while (i + 1 < length) {
      val lowByte = pcmBytes[i].toInt() and 0xFF
      val highByte = pcmBytes[i + 1].toInt()
      val sample = ((highByte shl 8) or lowByte).toShort().toDouble() / 32768.0

      lowState += ALPHA_LOW * (sample - lowState)
      midState += ALPHA_MID * (sample - midState)

      val bassSample = lowState
      val midSample = midState - lowState
      val highSample = sample - midState

      sumTotal += sample * sample
      sumLow += bassSample * bassSample
      sumMid += midSample * midSample
      sumHigh += highSample * highSample

      if ((sample >= 0.0 && prevSample < 0.0) || (sample < 0.0 && prevSample >= 0.0)) {
        if (abs(sample - prevSample) > 0.006) {
          zeroCrossings += 1
        }
      }
      prevSample = sample
      i += 2
    }

    val invN = 1.0 / sampleCount.toDouble()
    val rmsTotal = sqrt(sumTotal * invN)
    val rmsLow = sqrt(sumLow * invN)
    val rmsMid = sqrt(sumMid * invN)
    val rmsHigh = sqrt(sumHigh * invN)

    // Track ambient room noise slowly when quiet so fans/AC never jitter the fluid,
    // while never chasing actual speech upward.
    if (rmsTotal < noiseFloor) {
      noiseFloor = (noiseFloor * 0.88 + rmsTotal * 0.12).coerceIn(MIN_NOISE_FLOOR, MAX_NOISE_FLOOR)
    } else if (rmsTotal < noiseFloor * 1.8) {
      noiseFloor = (noiseFloor * 0.992 + rmsTotal * 0.008).coerceIn(MIN_NOISE_FLOOR, MAX_NOISE_FLOOR)
    }

    val zcrBoost = min(1.0, (zeroCrossings.toDouble() * invN) * 3.4)

    val rawEnergy = compressBand(rmsTotal, noiseFloor, 0.115)
    val rawBass = compressBand(rmsLow, noiseFloor * 0.65, 0.095)
    val rawMid = compressBand(rmsMid, noiseFloor * 0.55, 0.082)
    val rawTreble = min(
      1.0,
      compressBand(rmsHigh, noiseFloor * 0.40, 0.058) + zcrBoost * rawEnergy * 0.35
    )

    envEnergy = smooth(envEnergy, rawEnergy)
    envBass = smooth(envBass, rawBass)
    envMid = smooth(envMid, rawMid)
    envTreble = smooth(envTreble, rawTreble)

    return VoiceBandMetrics(
      energy = envEnergy,
      bass = envBass,
      mid = envMid,
      treble = envTreble,
    )
  }

  private fun compressBand(rms: Double, floor: Double, referenceFullScale: Double): Double {
    val net = max(0.0, rms - floor)
    if (net <= 0.0) return 0.0
    val normalized = min(1.0, net / referenceFullScale)
    return min(1.0, normalized.pow(COMPRESSION_GAMMA))
  }

  private fun smooth(current: Double, target: Double): Double {
    val coeff = if (target > current) ATTACK else RELEASE
    return current + (target - current) * coeff
  }
}

/**
 * Low-latency 16 kHz mono PCM16 full-duplex audio engine for on-device Silero VAD
 * and cascaded STT + DeepSeek + TTS streaming.
 * Uses hardware AcousticEchoCanceler + NoiseSuppressor so users can interrupt (barge-in)
 * naturally while Otaku is speaking, and emits continuous 3-band voice pattern metrics
 * for both user speech and AI TTS playback.
 */
class OtakuPcmAudioEngine(
  private val context: Context?,
  private val onAudioChunk: (audioBase64: String, metrics: VoiceBandMetrics) -> Unit,
  private val onVadEvent: (eventType: String) -> Unit = {},
  private val onMeterUpdate: (metrics: VoiceBandMetrics, isPlayback: Boolean) -> Unit = { _, _ -> },
) {
  companion object {
    private const val TAG = "OtakuPcmAudioEngine"
    const val SAMPLE_RATE_HZ = 16_000
    // 32 ms frames at 16 kHz mono 16-bit PCM = 512 samples = 1,024 bytes (exact Silero v6.3 window)
    private const val CAPTURE_CHUNK_BYTES = 1_024
    // Pre-roll 10 frames (~320 ms) so opening syllables are preserved when Silero triggers
    private const val PRE_ROLL_FRAME_COUNT = 10
  }

  private val capturing = AtomicBoolean(false)
  private val playing = AtomicBoolean(false)
  private val activelyOutputtingAudio = AtomicBoolean(false)
  private val muted = AtomicBoolean(false)

  private var audioRecord: AudioRecord? = null
  private var echoCanceler: AcousticEchoCanceler? = null
  private var noiseSuppressor: NoiseSuppressor? = null
  private var captureThread: Thread? = null
  private var sileroVad: SileroVadEngine? = null

  private var audioTrack: AudioTrack? = null
  private var playbackThread: Thread? = null
  // Bounded queue (~8s max audio) prevents unbounded memory growth if playback stalls
  private val playbackQueue = LinkedBlockingQueue<ByteArray>(200)

  private val captureAnalyzer = VoiceBandAnalyzer()
  private val playbackAnalyzer = VoiceBandAnalyzer()

  @Volatile
  private var playbackBytesWritten: Long = 0L

  @SuppressLint("MissingPermission")
  fun startCapture(): Boolean {
    if (capturing.getAndSet(true)) {
      return true
    }

    val minBuf = AudioRecord.getMinBufferSize(
      SAMPLE_RATE_HZ,
      AudioFormat.CHANNEL_IN_MONO,
      AudioFormat.ENCODING_PCM_16BIT
    )
    if (minBuf <= 0) {
      capturing.set(false)
      Log.e(TAG, "Unsupported AudioRecord configuration (minBuf=$minBuf)")
      return false
    }

    val bufferSize = maxOf(minBuf * 2, CAPTURE_CHUNK_BYTES * 4)
    val record = try {
      AudioRecord.Builder()
        .setAudioSource(MediaRecorder.AudioSource.VOICE_COMMUNICATION)
        .setAudioFormat(
          AudioFormat.Builder()
            .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
            .setSampleRate(SAMPLE_RATE_HZ)
            .setChannelMask(AudioFormat.CHANNEL_IN_MONO)
            .build()
        )
        .setBufferSizeInBytes(bufferSize)
        .build()
    } catch (e: Throwable) {
      capturing.set(false)
      Log.e(TAG, "Failed to initialize AudioRecord", e)
      return false
    }

    if (record.state != AudioRecord.STATE_INITIALIZED) {
      try {
        record.release()
      } catch (_: Throwable) {
      }
      capturing.set(false)
      Log.e(TAG, "AudioRecord failed to initialize")
      return false
    }

    val sessionId = record.audioSessionId
    try {
      if (AcousticEchoCanceler.isAvailable()) {
        echoCanceler = AcousticEchoCanceler.create(sessionId)?.apply { enabled = true }
      }
      if (NoiseSuppressor.isAvailable()) {
        noiseSuppressor = NoiseSuppressor.create(sessionId)?.apply { enabled = true }
      }
    } catch (e: Throwable) {
      Log.w(TAG, "Optional audio effects unavailable", e)
    }

    try {
      audioRecord = record
      record.startRecording()
    } catch (e: Throwable) {
      Log.e(TAG, "AudioRecord.startRecording() rejected by OS", e)
      try {
        record.release()
      } catch (_: Throwable) {
      }
      audioRecord = null
      capturing.set(false)
      return false
    }

    captureAnalyzer.reset()

    val vad = context?.let { ctx ->
      try {
        SileroVadEngine(ctx)
      } catch (e: Throwable) {
        Log.w(TAG, "Silero VAD unavailable; falling back to continuous PCM stream", e)
        null
      }
    }
    sileroVad = vad

    captureThread = Thread({
      try {
        Process.setThreadPriority(Process.THREAD_PRIORITY_AUDIO)
      } catch (_: Throwable) {
      }
      val chunk = ByteArray(CAPTURE_CHUNK_BYTES)
      val preRoll = ArrayDeque<ByteArray>(PRE_ROLL_FRAME_COUNT + 1)

      while (capturing.get()) {
        val read = try {
          record.read(chunk, 0, chunk.size)
        } catch (e: Throwable) {
          Log.w(TAG, "AudioRecord.read threw; exiting capture loop cleanly", e)
          break
        }

        if (read > 0) {
          val metrics = captureAnalyzer.analyze(chunk, read)
          // Always stream lightweight voice pattern metrics for responsive fluid rendering,
          // even during silence so the orb smoothly decays instead of freezing, and immediately
          // resumes reacting to the user's voice as soon as AI TTS playback finishes.
          if (!activelyOutputtingAudio.get()) {
            onMeterUpdate(metrics, false)
          }

          if (vad == null) {
            val base64 = Base64.encodeToString(chunk, 0, read, Base64.NO_WRAP)
            onAudioChunk(base64, metrics)
            continue
          }

          val decision = try {
            vad.processPcm16Frame(chunk, read)
          } catch (e: Throwable) {
            Log.w(TAG, "Silero frame inference error; passing frame through", e)
            SileroVadEngine.VadDecision.SPEECH_CONTINUE
          }

          when (decision) {
            SileroVadEngine.VadDecision.SILENCE -> {
              if (preRoll.size >= PRE_ROLL_FRAME_COUNT) {
                preRoll.removeFirst()
              }
              preRoll.addLast(chunk.copyOf(read))
            }

            SileroVadEngine.VadDecision.SPEECH_START -> {
              onVadEvent("speech_start")
              while (preRoll.isNotEmpty()) {
                val buffered = preRoll.removeFirst()
                val preB64 = Base64.encodeToString(buffered, 0, buffered.size, Base64.NO_WRAP)
                onAudioChunk(preB64, metrics)
              }
              val base64 = Base64.encodeToString(chunk, 0, read, Base64.NO_WRAP)
              onAudioChunk(base64, metrics)
            }

            SileroVadEngine.VadDecision.SPEECH_CONTINUE -> {
              val base64 = Base64.encodeToString(chunk, 0, read, Base64.NO_WRAP)
              onAudioChunk(base64, metrics)
            }

            SileroVadEngine.VadDecision.SPEECH_END -> {
              val base64 = Base64.encodeToString(chunk, 0, read, Base64.NO_WRAP)
              onAudioChunk(base64, metrics)
              onVadEvent("speech_end")
              preRoll.clear()
            }
          }
        } else if (read < 0) {
          Log.w(TAG, "AudioRecord.read returned error code $read")
          break
        }
      }
    }, "otaku-pcm-capture").apply { start() }

    return true
  }

  fun stopCapture() {
    if (!capturing.getAndSet(false)) {
      return
    }
    try {
      audioRecord?.stop()
    } catch (e: Throwable) {
      Log.w(TAG, "AudioRecord.stop() threw while stopping capture", e)
    }
    try {
      captureThread?.join(250)
    } catch (e: InterruptedException) {
      Log.w(TAG, "Interrupted while joining capture thread", e)
      Thread.currentThread().interrupt()
    }
    captureThread = null
    try {
      sileroVad?.close()
    } catch (_: Throwable) {
    }
    sileroVad = null
    try {
      echoCanceler?.release()
    } catch (_: Throwable) {
    }
    echoCanceler = null
    try {
      noiseSuppressor?.release()
    } catch (_: Throwable) {
    }
    noiseSuppressor = null
    try {
      audioRecord?.release()
    } catch (_: Throwable) {
    }
    audioRecord = null
    captureAnalyzer.reset()
  }

  fun enqueuePlayback(audioBase64: String) {
    val pcmBytes = try {
      Base64.decode(audioBase64, Base64.DEFAULT)
    } catch (e: IllegalArgumentException) {
      Log.w(TAG, "Malformed base64 audio chunk dropped", e)
      return
    }
    if (pcmBytes.isEmpty()) return

    if (!ensurePlaybackStarted()) {
      return
    }
    if (!playbackQueue.offer(pcmBytes)) {
      Log.w(TAG, "Playback queue full (200 chunks); dropping oldest chunk to keep low latency")
      playbackQueue.poll()
      playbackQueue.offer(pcmBytes)
    }
  }

  fun setMuted(isMuted: Boolean) {
    muted.set(isMuted)
    try {
      audioTrack?.setVolume(if (isMuted) 0f else 1f)
    } catch (_: Throwable) {
    }
  }

  /** Stops playback immediately and returns approximate played milliseconds for barge-in truncation. */
  fun stopPlaybackAndGetPlayedMs(): Int {
    val bytesPerMs = (SAMPLE_RATE_HZ * 2) / 1000 // 32 bytes per ms
    val playedMs = (playbackBytesWritten / bytesPerMs).toInt()

    playbackQueue.clear()
    playbackBytesWritten = 0L
    activelyOutputtingAudio.set(false)

    if (playing.getAndSet(false)) {
      playbackThread?.interrupt()
      try {
        audioTrack?.pause()
        audioTrack?.flush()
        audioTrack?.stop()
      } catch (e: Throwable) {
        Log.w(TAG, "AudioTrack stop/flush threw while interrupting playback", e)
      }
      try {
        playbackThread?.join(200)
      } catch (e: InterruptedException) {
        Log.w(TAG, "Interrupted while joining playback thread", e)
        Thread.currentThread().interrupt()
      }
      playbackThread = null
      try {
        audioTrack?.release()
      } catch (_: Throwable) {
      }
      audioTrack = null
      playbackAnalyzer.reset()
    }

    return playedMs
  }

  fun dispose() {
    stopCapture()
    stopPlaybackAndGetPlayedMs()
  }

  private fun ensurePlaybackStarted(): Boolean {
    if (playing.getAndSet(true)) {
      return true
    }

    val minBuf = AudioTrack.getMinBufferSize(
      SAMPLE_RATE_HZ,
      AudioFormat.CHANNEL_OUT_MONO,
      AudioFormat.ENCODING_PCM_16BIT
    )
    if (minBuf <= 0) {
      playing.set(false)
      return false
    }
    val bufferSize = maxOf(minBuf * 2, CAPTURE_CHUNK_BYTES * 4)

    val track = try {
      AudioTrack.Builder()
        .setAudioAttributes(
          AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_VOICE_COMMUNICATION)
            .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
            .build()
        )
        .setAudioFormat(
          AudioFormat.Builder()
            .setSampleRate(SAMPLE_RATE_HZ)
            .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
            .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
            .build()
        )
        .setBufferSizeInBytes(bufferSize)
        .setTransferMode(AudioTrack.MODE_STREAM)
        .apply {
          if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            setPerformanceMode(AudioTrack.PERFORMANCE_MODE_LOW_LATENCY)
          }
        }
        .build()
    } catch (e: Throwable) {
      Log.e(TAG, "Failed to initialize AudioTrack", e)
      playing.set(false)
      return false
    }

    try {
      track.setVolume(if (muted.get()) 0f else 1f)
      track.play()
    } catch (e: Throwable) {
      Log.e(TAG, "AudioTrack.play() failed", e)
      try {
        track.release()
      } catch (_: Throwable) {
      }
      playing.set(false)
      return false
    }

    audioTrack = track
    playbackBytesWritten = 0L
    playbackAnalyzer.reset()

    playbackThread = Thread({
      try {
        Process.setThreadPriority(Process.THREAD_PRIORITY_AUDIO)
      } catch (_: Throwable) {
      }
      while (playing.get()) {
        val next = try {
          playbackQueue.poll(120, TimeUnit.MILLISECONDS)
        } catch (_: InterruptedException) {
          break
        }
        if (!playing.get()) break

        if (next == null) {
          // TTS stream naturally drained — hand real-time fluid control immediately back
          // to the user's microphone and decay the playback envelope smoothly to calm.
          if (activelyOutputtingAudio.getAndSet(false)) {
            playbackAnalyzer.reset()
            onMeterUpdate(VoiceBandMetrics(0.0, 0.0, 0.0, 0.0), true)
          }
          continue
        }

        activelyOutputtingAudio.set(true)

        // Slice playback metering in 1,024-byte (~32ms) windows so the fluid orb pulses
        // smoothly with Otaku's speech cadence during multi-sentence TTS chunks.
        var offset = 0
        while (offset < next.size && playing.get()) {
          val sliceLen = minOf(CAPTURE_CHUNK_BYTES, next.size - offset)
          val slice = if (offset == 0 && sliceLen == next.size) {
            next
          } else {
            next.copyOfRange(offset, offset + sliceLen)
          }
          val metrics = playbackAnalyzer.analyze(slice, slice.size)
          onMeterUpdate(metrics, true)

          val written = try {
            track.write(slice, 0, slice.size)
          } catch (e: Throwable) {
            Log.w(TAG, "AudioTrack.write threw; exiting playback loop", e)
            -1
          }
          if (written > 0) {
            playbackBytesWritten += written.toLong()
          } else if (written < 0) {
            Log.e(TAG, "AudioTrack.write returned error code $written")
            break
          }
          offset += sliceLen
        }
      }
    }, "otaku-pcm-playback").apply { start() }

    return true
  }
}
