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
import java.util.concurrent.atomic.AtomicBoolean
import kotlin.math.min
import kotlin.math.sqrt

/**
 * Low-latency 16 kHz mono PCM16 full-duplex audio engine for on-device Silero VAD
 * and cascaded STT + DeepSeek + TTS streaming.
 * Uses hardware AcousticEchoCanceler + NoiseSuppressor so users can interrupt (barge-in)
 * naturally while Otaku is speaking.
 */
class OtakuPcmAudioEngine(
  private val context: Context?,
  private val onAudioChunk: (audioBase64: String, level: Double) -> Unit,
  private val onVadEvent: (eventType: String) -> Unit = {},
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
    } catch (e: Exception) {
      capturing.set(false)
      Log.e(TAG, "Failed to initialize AudioRecord", e)
      return false
    }

    if (record.state != AudioRecord.STATE_INITIALIZED) {
      record.release()
      capturing.set(false)
      Log.e(TAG, "AudioRecord failed to initialize")
      return false
    }

    val sessionId = record.audioSessionId
    if (AcousticEchoCanceler.isAvailable()) {
      echoCanceler = AcousticEchoCanceler.create(sessionId)?.apply { enabled = true }
    }
    if (NoiseSuppressor.isAvailable()) {
      noiseSuppressor = NoiseSuppressor.create(sessionId)?.apply { enabled = true }
    }

    audioRecord = record
    record.startRecording()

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
      Process.setThreadPriority(Process.THREAD_PRIORITY_AUDIO)
      val chunk = ByteArray(CAPTURE_CHUNK_BYTES)
      val preRoll = ArrayDeque<ByteArray>(PRE_ROLL_FRAME_COUNT + 1)

      while (capturing.get()) {
        val read = record.read(chunk, 0, chunk.size)
        if (read > 0) {
          val rmsLevel = computeRmsLevel(chunk, read)

          if (vad == null) {
            val base64 = Base64.encodeToString(chunk, 0, read, Base64.NO_WRAP)
            onAudioChunk(base64, rmsLevel)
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
                onAudioChunk(preB64, rmsLevel)
              }
              val base64 = Base64.encodeToString(chunk, 0, read, Base64.NO_WRAP)
              onAudioChunk(base64, rmsLevel)
            }

            SileroVadEngine.VadDecision.SPEECH_CONTINUE -> {
              val base64 = Base64.encodeToString(chunk, 0, read, Base64.NO_WRAP)
              onAudioChunk(base64, rmsLevel)
            }

            SileroVadEngine.VadDecision.SPEECH_END -> {
              val base64 = Base64.encodeToString(chunk, 0, read, Base64.NO_WRAP)
              onAudioChunk(base64, rmsLevel)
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
    } catch (e: Exception) {
      Log.w(TAG, "AudioRecord.stop() threw while stopping capture", e)
    }
    try {
      captureThread?.join(250)
    } catch (e: InterruptedException) {
      Log.w(TAG, "Interrupted while joining capture thread", e)
      Thread.currentThread().interrupt()
    }
    captureThread = null
    sileroVad?.close()
    sileroVad = null
    echoCanceler?.release()
    echoCanceler = null
    noiseSuppressor?.release()
    noiseSuppressor = null
    audioRecord?.release()
    audioRecord = null
  }

  fun enqueuePlayback(audioBase64: String) {
    val pcmBytes = try {
      Base64.decode(audioBase64, Base64.DEFAULT)
    } catch (e: IllegalArgumentException) {
      Log.w(TAG, "Malformed base64 audio chunk dropped", e)
      return
    }
    if (pcmBytes.isEmpty()) return

    ensurePlaybackStarted()
    if (!playbackQueue.offer(pcmBytes)) {
      Log.w(TAG, "Playback queue full (200 chunks); dropping oldest chunk to keep low latency")
      playbackQueue.poll()
      playbackQueue.offer(pcmBytes)
    }
  }

  fun setMuted(isMuted: Boolean) {
    muted.set(isMuted)
    audioTrack?.setVolume(if (isMuted) 0f else 1f)
  }

  /** Stops playback immediately and returns approximate played milliseconds for barge-in truncation. */
  fun stopPlaybackAndGetPlayedMs(): Int {
    val bytesPerMs = (SAMPLE_RATE_HZ * 2) / 1000 // 32 bytes per ms
    val playedMs = (playbackBytesWritten / bytesPerMs).toInt()

    playbackQueue.clear()
    playbackBytesWritten = 0L

    if (playing.getAndSet(false)) {
      playbackThread?.interrupt()
      try {
        audioTrack?.pause()
        audioTrack?.flush()
        audioTrack?.stop()
      } catch (e: Exception) {
        Log.w(TAG, "AudioTrack stop/flush threw while interrupting playback", e)
      }
      try {
        playbackThread?.join(200)
      } catch (e: InterruptedException) {
        Log.w(TAG, "Interrupted while joining playback thread", e)
        Thread.currentThread().interrupt()
      }
      playbackThread = null
      audioTrack?.release()
      audioTrack = null
    }

    return playedMs
  }

  fun dispose() {
    stopCapture()
    stopPlaybackAndGetPlayedMs()
  }

  private fun ensurePlaybackStarted() {
    if (playing.getAndSet(true)) {
      return
    }

    val minBuf = AudioTrack.getMinBufferSize(
      SAMPLE_RATE_HZ,
      AudioFormat.CHANNEL_OUT_MONO,
      AudioFormat.ENCODING_PCM_16BIT
    )
    val bufferSize = maxOf(minBuf * 2, CAPTURE_CHUNK_BYTES * 4)

    val track = AudioTrack.Builder()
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

    track.setVolume(if (muted.get()) 0f else 1f)
    track.play()
    audioTrack = track
    playbackBytesWritten = 0L

    playbackThread = Thread({
      Process.setThreadPriority(Process.THREAD_PRIORITY_AUDIO)
      while (playing.get()) {
        val next = try {
          playbackQueue.take()
        } catch (_: InterruptedException) {
          break
        }
        if (!playing.get()) break
        val written = track.write(next, 0, next.size)
        if (written > 0) {
          playbackBytesWritten += written.toLong()
        } else if (written < 0) {
          Log.e(TAG, "AudioTrack.write returned error code $written")
        }
      }
    }, "otaku-pcm-playback").apply { start() }
  }

  private fun computeRmsLevel(pcmBytes: ByteArray, length: Int): Double {
    val sampleCount = length / 2
    if (sampleCount == 0) return 0.0
    var sumSquares = 0.0
    var i = 0
    while (i + 1 < length) {
      val low = pcmBytes[i].toInt() and 0xFF
      val high = pcmBytes[i + 1].toInt()
      val sample = ((high shl 8) or low).toShort().toDouble() / 32768.0
      sumSquares += sample * sample
      i += 2
    }
    val rms = sqrt(sumSquares / sampleCount)
    return min(1.0, rms * 3.5)
  }
}
