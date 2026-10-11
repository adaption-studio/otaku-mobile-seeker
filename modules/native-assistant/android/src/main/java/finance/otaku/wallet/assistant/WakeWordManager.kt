package finance.otaku.wallet.assistant

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.os.Build
import android.util.Log
import ai.picovoice.porcupine.Porcupine
import ai.picovoice.porcupine.PorcupineException
import ai.picovoice.porcupine.PorcupineManager

class WakeWordManager private constructor(private val context: Context) {
  companion object {
    private const val TAG = "WakeWordManager"
    private const val CUSTOM_KEYWORD_ASSET = "wakewords/hey_otaku_android.ppn"

    @Volatile
    private var instance: WakeWordManager? = null

    fun getInstance(context: Context): WakeWordManager {
      return instance ?: synchronized(this) {
        instance ?: WakeWordManager(context.applicationContext).also { instance = it }
      }
    }
  }

  private var porcupineManager: PorcupineManager? = null
  private var isListening = false
  private val audioManager = context.getSystemService(Context.AUDIO_SERVICE) as? AudioManager

  fun startListening(accessKey: String? = null, onDetected: (keyword: String) -> Unit) {
    if (isListening) return

    val key = accessKey?.takeIf { it.isNotBlank() }
    if (key == null) {
      Log.i(TAG, "No Picovoice access key provided. WakeWordManager listening in background standby.")
      isListening = true
      return
    }

    try {
      val hasCustomModel = try {
        context.assets.open(CUSTOM_KEYWORD_ASSET).close()
        true
      } catch (e: Exception) {
        false
      }

      val builder = PorcupineManager.Builder()
        .setAccessKey(key)

      if (hasCustomModel) {
        Log.i(TAG, "Loading custom model from assets/$CUSTOM_KEYWORD_ASSET ('Hey Otaku').")
        builder.setKeywordPath(CUSTOM_KEYWORD_ASSET)
          .setSensitivity(0.7f)
      } else {
        Log.i(TAG, "Custom model not found in assets/$CUSTOM_KEYWORD_ASSET. Using built-in PORCUPINE fallback.")
        builder.setKeyword(Porcupine.BuiltInKeyword.PORCUPINE)
          .setSensitivity(0.7f)
      }

      porcupineManager = builder.build(context) { keywordIndex ->
        Log.i(TAG, "Wake word triggered (index $keywordIndex).")
        requestAssistantAudioFocus()
        onDetected(if (hasCustomModel) "Hey Otaku" else "Porcupine")
      }

      porcupineManager?.start()
      isListening = true
      Log.i(TAG, "PorcupineManager started listening successfully.")
    } catch (e: PorcupineException) {
      Log.e(TAG, "Porcupine initialization error: ${e.message}", e)
      isListening = false
    } catch (e: Exception) {
      Log.e(TAG, "Error starting Porcupine wake word engine", e)
      isListening = false
    }
  }

  fun stopListening() {
    if (!isListening) return

    try {
      porcupineManager?.stop()
      porcupineManager?.delete()
      porcupineManager = null
    } catch (e: Exception) {
      Log.e(TAG, "Error stopping PorcupineManager", e)
    }

    isListening = false
    Log.i(TAG, "WakeWordManager stopped.")
  }

  fun requestAssistantAudioFocus() {
    val am = audioManager ?: return
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      val focusRequest = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_EXCLUSIVE)
        .setAudioAttributes(
          AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_ASSISTANT)
            .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
            .build()
        )
        .build()
      am.requestAudioFocus(focusRequest)
    } else {
      @Suppress("DEPRECATION")
      am.requestAudioFocus(
        null,
        AudioManager.STREAM_VOICE_CALL,
        AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_EXCLUSIVE
      )
    }
  }
}
