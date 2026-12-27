package finance.otaku.wallet.assistant

import ai.onnxruntime.OnnxTensor
import ai.onnxruntime.OrtEnvironment
import ai.onnxruntime.OrtSession
import android.content.Context
import android.util.Log
import java.io.Closeable
import java.nio.LongBuffer
import kotlin.math.min
import kotlin.math.sqrt

/**
 * On-device Silero VAD v6.3 (MIT, official `snakers4/silero-vad` ONNX model).
 *
 * Processes 512-sample (32 ms) 16 kHz mono PCM16 frames with a 64-sample rolling context
 * and [2, 1, 128] recurrent state, emitting debounced speech-start / speech-end transitions.
 */
class SileroVadEngine(
  context: Context,
  private val startThreshold: Float = 0.28f,
  private val endThreshold: Float = 0.18f,
  private val minSpeechFrames: Int = 2,
  private val minSilenceFrames: Int = 11,
) : Closeable {
  enum class VadDecision {
    SILENCE,
    SPEECH_START,
    SPEECH_CONTINUE,
    SPEECH_END,
  }

  companion object {
    private const val TAG = "SileroVadEngine"
    private const val MODEL_ASSET_NAME = "silero_vad.onnx"
    const val SAMPLE_RATE_HZ = 16_000L
    const val WINDOW_SAMPLES = 512
    const val CONTEXT_SAMPLES = 64
    // Pre-VAD adaptive gain normalization so quiet arm's-length phone microphones still
    // present healthy speech amplitude to Silero v6.3 without amplifying dead room silence.
    private const val PRE_VAD_NOISE_GATE_RMS = 0.0025f
    private const val PRE_VAD_TARGET_SPEECH_RMS = 0.085f
    private const val PRE_VAD_MAX_GAIN = 4.2f
  }

  private val env: OrtEnvironment = OrtEnvironment.getEnvironment()
  private val session: OrtSession

  private var state: Array<Array<FloatArray>> = Array(2) { Array(1) { FloatArray(128) } }
  private val contextBuffer = FloatArray(CONTEXT_SAMPLES)
  private val inputFrame = Array(1) { FloatArray(CONTEXT_SAMPLES + WINDOW_SAMPLES) }
  private val srScalarBuffer: LongBuffer = LongBuffer.wrap(longArrayOf(SAMPLE_RATE_HZ))
  private val scalarShape = longArrayOf()
  private var smoothedGain = 1.0f

  private var triggered = false
  private var consecutiveSpeechFrames = 0
  private var consecutiveSilenceFrames = 0

  init {
    val modelBytes = context.assets.open(MODEL_ASSET_NAME).use { it.readBytes() }
    val options = OrtSession.SessionOptions().apply {
      setInterOpNumThreads(1)
      setIntraOpNumThreads(1)
    }
    session = env.createSession(modelBytes, options)
    options.close()
    Log.i(TAG, "Loaded Silero VAD v6.3 ONNX (${modelBytes.size} bytes)")
  }

  fun reset() {
    state = Array(2) { Array(1) { FloatArray(128) } }
    contextBuffer.fill(0f)
    smoothedGain = 1.0f
    triggered = false
    consecutiveSpeechFrames = 0
    consecutiveSilenceFrames = 0
  }

  /**
   * Evaluates one 512-sample (1,024-byte) signed little-endian 16 kHz PCM16 frame.
   */
  fun processPcm16Frame(pcmBytes: ByteArray, length: Int): VadDecision {
    if (length < WINDOW_SAMPLES * 2) {
      return if (triggered) VadDecision.SPEECH_CONTINUE else VadDecision.SILENCE
    }

    val row = inputFrame[0]
    System.arraycopy(contextBuffer, 0, row, 0, CONTEXT_SAMPLES)

    var sumSquares = 0.0f
    var sampleIdx = 0
    var byteIdx = 0
    while (sampleIdx < WINDOW_SAMPLES) {
      val low = pcmBytes[byteIdx].toInt() and 0xFF
      val high = pcmBytes[byteIdx + 1].toInt()
      val sample = ((high shl 8) or low).toShort().toFloat() / 32768.0f
      row[CONTEXT_SAMPLES + sampleIdx] = sample
      sumSquares += sample * sample
      sampleIdx += 1
      byteIdx += 2
    }

    val rms = sqrt(sumSquares / WINDOW_SAMPLES.toFloat())
    val desiredGain = if (rms > PRE_VAD_NOISE_GATE_RMS && rms < PRE_VAD_TARGET_SPEECH_RMS) {
      min(PRE_VAD_MAX_GAIN, PRE_VAD_TARGET_SPEECH_RMS / rms)
    } else {
      1.0f
    }
    smoothedGain += (desiredGain - smoothedGain) * (if (desiredGain > smoothedGain) 0.45f else 0.18f)

    if (smoothedGain > 1.02f) {
      var idx = CONTEXT_SAMPLES
      val end = CONTEXT_SAMPLES + WINDOW_SAMPLES
      while (idx < end) {
        row[idx] = (row[idx] * smoothedGain).coerceIn(-1.0f, 1.0f)
        idx += 1
      }
    }

    val prob = runInference()

    System.arraycopy(row, WINDOW_SAMPLES, contextBuffer, 0, CONTEXT_SAMPLES)

    if (!triggered) {
      if (prob >= startThreshold) {
        consecutiveSpeechFrames += 1
        if (consecutiveSpeechFrames >= minSpeechFrames) {
          triggered = true
          consecutiveSilenceFrames = 0
          return VadDecision.SPEECH_START
        }
      } else {
        consecutiveSpeechFrames = 0
      }
      return VadDecision.SILENCE
    }

    if (prob >= endThreshold) {
      consecutiveSilenceFrames = 0
      return VadDecision.SPEECH_CONTINUE
    }

    consecutiveSilenceFrames += 1
    if (consecutiveSilenceFrames >= minSilenceFrames) {
      triggered = false
      consecutiveSpeechFrames = 0
      consecutiveSilenceFrames = 0
      return VadDecision.SPEECH_END
    }

    return VadDecision.SPEECH_CONTINUE
  }

  @Suppress("UNCHECKED_CAST")
  private fun runInference(): Float {
    var inputTensor: OnnxTensor? = null
    var stateTensor: OnnxTensor? = null
    var srTensor: OnnxTensor? = null
    var outputs: OrtSession.Result? = null

    try {
      inputTensor = OnnxTensor.createTensor(env, inputFrame)
      stateTensor = OnnxTensor.createTensor(env, state)
      srScalarBuffer.rewind()
      srTensor = OnnxTensor.createTensor(env, srScalarBuffer, scalarShape)

      val inputs = mapOf(
        "input" to inputTensor,
        "state" to stateTensor,
        "sr" to srTensor,
      )

      outputs = session.run(inputs)
      val probMatrix = outputs[0].value as Array<FloatArray>
      val nextState = outputs[1].value as Array<Array<FloatArray>>
      state = nextState

      return probMatrix[0][0]
    } finally {
      inputTensor?.close()
      stateTensor?.close()
      srTensor?.close()
      outputs?.close()
    }
  }

  override fun close() {
    try {
      session.close()
    } catch (e: Exception) {
      Log.w(TAG, "Error closing Silero VAD session", e)
    }
  }
}
