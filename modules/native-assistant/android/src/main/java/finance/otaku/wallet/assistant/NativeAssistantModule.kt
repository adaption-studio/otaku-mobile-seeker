package finance.otaku.wallet.assistant

import android.app.role.RoleManager
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Canvas
import android.media.MediaMetadataRetriever
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.util.Base64
import android.util.Log
import android.view.PixelCopy
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.ByteArrayOutputStream

class NativeAssistantModule : Module() {
  companion object {
    private const val TAG = "NativeAssistantModule"
    private const val EVENT_TRIGGERED = "onAssistantTriggered"
    private const val EVENT_DISMISSED = "onAssistantDismissed"
    private const val EVENT_QUERY = "onAssistantQuery"
    private const val EVENT_CANCELLED = "onAssistantCancelled"
    private const val EVENT_ATTACHMENT = "onAssistantAttachment"
    private const val EVENT_VOICE_AUDIO_CHUNK = "onVoiceAudioChunk"
    private const val EVENT_VOICE_VAD = "onVoiceVadEvent"
    private const val EVENT_VOICE_METER = "onVoiceMeter"

    @Volatile
    private var instance: NativeAssistantModule? = null

    @Volatile
    private var activeSession: OtakuVoiceInteractionSession? = null

    @Volatile
    private var pendingPickPromise: Promise? = null

    fun notifyTriggered(triggerSource: String, initialPrompt: String = ""): Boolean {
      val module = instance ?: return false
      module.sendEvent(EVENT_TRIGGERED, mapOf(
        "triggerSource" to triggerSource,
        "initialPrompt" to initialPrompt
      ))
      return true
    }

    fun notifyDismissed() {
      instance?.sendEvent(EVENT_DISMISSED, emptyMap<String, Any>())
    }

    fun notifyCancelled() {
      instance?.sendEvent(EVENT_CANCELLED, emptyMap<String, Any>())
    }

    /**
     * Emits a query submitted inside the native overlay so JS can stream an AI
     * reply and push it back with `updateAssistantResponse`.
     * Returns `true` when the JS bridge is attached, or `false` so the native
     * session can fall back locally when launched cold from the system assistant.
     */
    fun notifyQuery(query: String, attachments: List<Map<String, Any>>): Boolean {
      val module = instance ?: return false
      module.sendEvent(EVENT_QUERY, mapOf(
        "query" to query,
        "attachments" to attachments
      ))
      return true
    }

    fun setActiveSession(session: OtakuVoiceInteractionSession) {
      activeSession = session
    }

    fun clearActiveSession(session: OtakuVoiceInteractionSession) {
      if (activeSession === session) {
        activeSession = null
      }
    }

    /** Called by the picker Activity or screenshot capture once an attachment is read (base64 data URL). */
    fun notifyAttachment(attachment: Map<String, Any>) {
      activeSession?.addAttachment(attachment)
      instance?.sendEvent(EVENT_ATTACHMENT, attachment)
      pendingPickPromise?.resolve(attachment)
      pendingPickPromise = null
    }

    /** Called when AssistantPickerActivity exits so the native overlay can resume touchability. */
    fun notifyPickerFinished() {
      activeSession?.resumeOverlayFromPicker()
      pendingPickPromise?.resolve(null)
      pendingPickPromise = null
    }

    /**
     * Captures a screenshot using the best available mechanism:
     * 1. Android VoiceInteractionSession's `onHandleScreenshot` bitmap if present.
     * 2. `OtakuScreenshotService` (AccessibilityService `takeScreenshot`) if enabled.
     * 3. Current foreground Activity window (`PixelCopy` / `decorView.draw`) fallback.
     */
    fun captureScreenBestEffort(onResult: ((Map<String, Any>?) -> Unit)? = null): Boolean {
      val sessionShot = activeSession?.consumeAssistScreenshotAttachment()
      if (sessionShot != null) {
        notifyAttachment(sessionShot)
        onResult?.invoke(sessionShot)
        return true
      }

      if (OtakuScreenshotService.capture(onResult)) {
        return true
      }

      val mod = instance
      if (mod != null && mod.captureCurrentActivityWindow(onResult)) {
        return true
      }

      onResult?.invoke(null)
      return false
    }
  }

  private var pcmAudioEngine: OtakuPcmAudioEngine? = null

  private fun getOrCreatePcmAudioEngine(): OtakuPcmAudioEngine {
    val existing = pcmAudioEngine
    if (existing != null) return existing
    val created = OtakuPcmAudioEngine(
      context = appContext.reactContext,
      onAudioChunk = { audioBase64, metrics ->
        sendEvent(
          EVENT_VOICE_AUDIO_CHUNK,
          mapOf(
            "audioBase64" to audioBase64,
            "level" to metrics.energy,
            "bass" to metrics.bass,
            "mid" to metrics.mid,
            "treble" to metrics.treble,
          )
        )
      },
      onVadEvent = { eventType ->
        sendEvent(
          EVENT_VOICE_VAD,
          mapOf("type" to eventType)
        )
      },
      onMeterUpdate = { metrics, isPlayback ->
        sendEvent(
          EVENT_VOICE_METER,
          mapOf(
            "level" to metrics.energy,
            "bass" to metrics.bass,
            "mid" to metrics.mid,
            "treble" to metrics.treble,
            "isPlayback" to isPlayback,
          )
        )
      }
    )
    pcmAudioEngine = created
    return created
  }

  private fun captureCurrentActivityWindow(onResult: ((Map<String, Any>?) -> Unit)?): Boolean {
    val activity = appContext.currentActivity ?: return false
    val window = activity.window ?: return false
    val isSecureWindow =
      (window.attributes.flags and android.view.WindowManager.LayoutParams.FLAG_SECURE) != 0
    if (isSecureWindow) {
      Log.w(TAG, "Refusing to capture screenshot of a FLAG_SECURE protected window.")
      onResult?.invoke(null)
      return false
    }
    val decorView = window.decorView
    if (decorView.width <= 0 || decorView.height <= 0) return false

    Handler(Looper.getMainLooper()).post {
      try {
        val rawBitmap = Bitmap.createBitmap(decorView.width, decorView.height, Bitmap.Config.ARGB_8888)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
          PixelCopy.request(
            window,
            rawBitmap,
            { copyResult ->
              if (copyResult == PixelCopy.SUCCESS) {
                val attachment = encodeScreenshotBitmap(rawBitmap)
                notifyAttachment(attachment)
                onResult?.invoke(attachment)
              } else {
                decorView.draw(Canvas(rawBitmap))
                val attachment = encodeScreenshotBitmap(rawBitmap)
                notifyAttachment(attachment)
                onResult?.invoke(attachment)
              }
            },
            Handler(Looper.getMainLooper())
          )
        } else {
          decorView.draw(Canvas(rawBitmap))
          val attachment = encodeScreenshotBitmap(rawBitmap)
          notifyAttachment(attachment)
          onResult?.invoke(attachment)
        }
      } catch (e: Exception) {
        Log.e(TAG, "Failed to capture current activity window", e)
        onResult?.invoke(null)
      }
    }
    return true
  }

  private fun encodeScreenshotBitmap(source: Bitmap): Map<String, Any> {
    val maxEdge = 1280
    val longest = maxOf(source.width, source.height)
    val scaled = if (longest > maxEdge && longest > 0) {
      val ratio = maxEdge.toFloat() / longest.toFloat()
      Bitmap.createScaledBitmap(
        source,
        maxOf(1, (source.width * ratio).toInt()),
        maxOf(1, (source.height * ratio).toInt()),
        true
      )
    } else {
      source
    }
    if (scaled !== source) {
      source.recycle()
    }
    val out = ByteArrayOutputStream()
    scaled.compress(Bitmap.CompressFormat.PNG, 100, out)
    scaled.recycle()
    val dataUrl = "data:image/png;base64,${Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)}"
    return mapOf(
      "kind" to "screen",
      "mediaType" to "image/png",
      "dataUrl" to dataUrl,
      "name" to "screenshot.png"
    )
  }

  private fun isSystemDefaultAssistant(context: Context): Boolean {
    return try {
      val currentService = Settings.Secure.getString(
        context.contentResolver,
        "voice_interaction_service"
      )
      currentService != null && currentService.contains(context.packageName)
    } catch (e: Exception) {
      Log.w(TAG, "Error checking voice_interaction_service", e)
      false
    }
  }

  override fun definition() = ModuleDefinition {
    Name("NativeAssistant")

    Events(
      EVENT_TRIGGERED,
      EVENT_DISMISSED,
      EVENT_QUERY,
      EVENT_CANCELLED,
      EVENT_ATTACHMENT,
      EVENT_VOICE_AUDIO_CHUNK,
      EVENT_VOICE_VAD,
      EVENT_VOICE_METER
    )

    OnCreate {
      instance = this@NativeAssistantModule
    }

    OnDestroy {
      pcmAudioEngine?.dispose()
      pcmAudioEngine = null
      if (instance === this@NativeAssistantModule) {
        instance = null
      }
    }

    AsyncFunction("isDefaultAssistant") { promise: Promise ->
      val context = appContext.reactContext ?: run {
        promise.resolve(false)
        return@AsyncFunction
      }

      promise.resolve(isSystemDefaultAssistant(context))
    }

    AsyncFunction("openDefaultAssistantSettings") { promise: Promise ->
      val activity = appContext.currentActivity ?: run {
        promise.reject("E_NO_ACTIVITY", "No foreground activity to launch settings.", null)
        return@AsyncFunction
      }

      try {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
          val roleManager = activity.getSystemService(Context.ROLE_SERVICE) as? RoleManager
          if (roleManager != null && roleManager.isRoleAvailable(RoleManager.ROLE_ASSISTANT)) {
            val intent = roleManager.createRequestRoleIntent(RoleManager.ROLE_ASSISTANT)
            activity.startActivity(intent)
            promise.resolve(null)
            return@AsyncFunction
          }
        }

        val intent = Intent(Settings.ACTION_VOICE_INPUT_SETTINGS).apply {
          flags = Intent.FLAG_ACTIVITY_NEW_TASK
        }
        activity.startActivity(intent)
        promise.resolve(null)
      } catch (e: Exception) {
        Log.e(TAG, "Error opening voice input settings", e)
        try {
          val fallback = Intent(Settings.ACTION_SETTINGS).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK
          }
          activity.startActivity(fallback)
          promise.resolve(null)
        } catch (err: Exception) {
          promise.reject("E_INTENT_FAILED", err.message ?: "Failed to open settings", err)
        }
      }
    }

    AsyncFunction("showAssistantOverlay") { initialPrompt: String?, promise: Promise ->
      Log.i(TAG, "Show assistant overlay requested with prompt: $initialPrompt")
      val service = OtakuVoiceInteractionService.activeInstance
      if (service != null) {
        service.triggerAssistantSession()
      } else {
        val context = appContext.reactContext
        if (context != null) {
          try {
            val launchIntent = context.packageManager.getLaunchIntentForPackage(context.packageName)?.apply {
              flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_REORDER_TO_FRONT
              putExtra("initialPrompt", initialPrompt ?: "")
              putExtra("triggerSource", "in_app")
            }
            if (launchIntent != null) {
              context.startActivity(launchIntent)
            }
          } catch (e: Exception) {
            Log.e(TAG, "Failed to bring activity to front", e)
          }
        }
        notifyTriggered("in_app", initialPrompt ?: "")
      }
      promise.resolve(null)
    }

    AsyncFunction("hideAssistantOverlay") { promise: Promise ->
      Log.i(TAG, "Hide assistant overlay requested.")
      notifyDismissed()
      promise.resolve(null)
    }

    /** Streamed assistant text + optional structured card JSON pushed from JS into the native overlay. */
    AsyncFunction("updateAssistantResponse") { text: String, isFinal: Boolean, cardJson: String?, promise: Promise ->
      activeSession?.updateResponse(text, isFinal, cardJson)
      promise.resolve(null)
    }

    /** Updates the in-overlay native Live Voice UI without launching MainActivity. */
    AsyncFunction("updateNativeVoiceState") {
      status: String,
      energy: Double,
      transcript: String,
      toolLabel: String?,
      error: String?,
      cardJson: String?,
      promise: Promise ->
      activeSession?.updateNativeVoiceState(status, energy.toFloat(), transcript, toolLabel, error, cardJson)
      promise.resolve(null)
    }

    /** Displays a native Review & Approve CTA when a prepared unsigned Solana transaction is ready. */
    AsyncFunction("showNativeTxProposal") { title: String?, promise: Promise ->
      activeSession?.showTxProposal(title)
      promise.resolve(null)
    }

    /** Toggles the native overlay thinking indicator. */
    AsyncFunction("setAssistantThinking") { thinking: Boolean, promise: Promise ->
      activeSession?.setThinking(thinking)
      promise.resolve(null)
    }

    /** Captures one screenshot and resolves with the attachment map (or null if unavailable). */
    AsyncFunction("captureScreenshot") { promise: Promise ->
      var settled = false
      val started = captureScreenBestEffort { attachment ->
        if (!settled) {
          settled = true
          promise.resolve(attachment)
        }
      }
      if (!started && !settled) {
        settled = true
        promise.resolve(null)
      }
    }

    /** Launches AssistantPickerActivity for "files", "photos", "video", "camera", or "screen" and resolves with the attachment. */
    AsyncFunction("pickAttachment") { kind: String, promise: Promise ->
      val context = appContext.reactContext ?: run {
        promise.resolve(null)
        return@AsyncFunction
      }

      try {
        pendingPickPromise?.resolve(null)
        pendingPickPromise = promise
        val pickerIntent = Intent(context, AssistantPickerActivity::class.java).apply {
          putExtra(AssistantPickerActivity.EXTRA_KIND, kind)
          addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(pickerIntent)
      } catch (e: Exception) {
        Log.e(TAG, "Failed to launch AssistantPickerActivity for $kind", e)
        pendingPickPromise = null
        promise.resolve(null)
      }
    }

    /** Extracts evenly spaced JPEG keyframes from a local video URI for multimodal AI vision analysis. */
    AsyncFunction("extractVideoFrames") { uriString: String, maxFrames: Int, promise: Promise ->
      val context = appContext.reactContext ?: run {
        promise.resolve(null)
        return@AsyncFunction
      }

      Thread {
        val retriever = MediaMetadataRetriever()
        try {
          val parsedUri = Uri.parse(uriString)
          if (parsedUri.scheme == "file" && parsedUri.path != null) {
            retriever.setDataSource(parsedUri.path)
          } else {
            retriever.setDataSource(context, parsedUri)
          }

          val durationMs =
            retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)?.toLongOrNull() ?: 0L
          val clampedCount = maxFrames.coerceIn(1, 4)
          val ratios = when (clampedCount) {
            1 -> listOf(0.15)
            2 -> listOf(0.15, 0.70)
            3 -> listOf(0.10, 0.50, 0.85)
            else -> listOf(0.08, 0.36, 0.64, 0.90)
          }

          val frames = mutableListOf<Map<String, Any>>()
          for (ratio in ratios) {
            val timestampMs = if (durationMs > 0L) (durationMs * ratio).toLong() else 0L
            val rawFrame = retriever.getFrameAtTime(
              timestampMs * 1000L,
              MediaMetadataRetriever.OPTION_CLOSEST_SYNC
            ) ?: continue

            val maxEdge = 960
            val longest = maxOf(rawFrame.width, rawFrame.height)
            val scaled = if (longest > maxEdge && longest > 0) {
              val scale = maxEdge.toFloat() / longest.toFloat()
              Bitmap.createScaledBitmap(
                rawFrame,
                maxOf(1, (rawFrame.width * scale).toInt()),
                maxOf(1, (rawFrame.height * scale).toInt()),
                true
              )
            } else {
              rawFrame
            }
            if (scaled !== rawFrame) {
              rawFrame.recycle()
            }

            val out = ByteArrayOutputStream()
            scaled.compress(Bitmap.CompressFormat.JPEG, 78, out)
            scaled.recycle()

            val dataUrl = "data:image/jpeg;base64,${Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)}"
            frames.add(
              mapOf(
                "dataUrl" to dataUrl,
                "mediaType" to "image/jpeg",
                "timestampMs" to timestampMs
              )
            )
          }

          promise.resolve(
            mapOf(
              "durationMs" to durationMs,
              "frames" to frames
            )
          )
        } catch (e: Exception) {
          Log.w(TAG, "Failed to extract video keyframes", e)
          promise.resolve(null)
        } finally {
          try {
            retriever.release()
          } catch (_: Exception) {
          }
        }
      }.start()
    }

    /** True when the screenshot accessibility service is enabled by the user. */
    AsyncFunction("isScreenshotEnabled") { promise: Promise ->
      val context = appContext.reactContext ?: run {
        promise.resolve(false)
        return@AsyncFunction
      }

      promise.resolve(OtakuScreenshotService.isEnabled(context))
    }

    /** Opens system Accessibility settings so the user can enable the service. */
    AsyncFunction("openScreenshotSettings") { promise: Promise ->
      val context = appContext.reactContext ?: run {
        promise.resolve(null)
        return@AsyncFunction
      }

      try {
        context.startActivity(
          Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        )
      } catch (e: Exception) {
        Log.e(TAG, "Failed to open accessibility settings", e)
      }
      promise.resolve(null)
    }

    /** Starts 16 kHz mono PCM16 microphone capture with hardware AEC + NS. */
    AsyncFunction("startVoiceCapture") { promise: Promise ->
      val started = getOrCreatePcmAudioEngine().startCapture()
      promise.resolve(started)
    }

    /** Stops live PCM16 microphone capture. */
    AsyncFunction("stopVoiceCapture") { promise: Promise ->
      pcmAudioEngine?.stopCapture()
      promise.resolve(null)
    }

    /** Enqueues a base64-encoded 16 kHz PCM16 audio chunk for gapless playback. */
    AsyncFunction("enqueueVoiceAudio") { audioBase64: String, promise: Promise ->
      getOrCreatePcmAudioEngine().enqueuePlayback(audioBase64)
      promise.resolve(null)
    }

    /** Stops playback immediately for barge-in and returns played milliseconds. */
    AsyncFunction("stopVoicePlayback") { promise: Promise ->
      val playedMs = pcmAudioEngine?.stopPlaybackAndGetPlayedMs() ?: 0
      promise.resolve(playedMs)
    }

    /** Mutes or unmutes the voice speaker output. */
    AsyncFunction("setVoiceMuted") { muted: Boolean, promise: Promise ->
      getOrCreatePcmAudioEngine().setMuted(muted)
      promise.resolve(null)
    }

    /** Seals the scoped device Voice API key inside AndroidKeyStore for standalone overlay use. */
    AsyncFunction("setOverlayVoiceCredential") { apiBaseUrl: String, apiKey: String, promise: Promise ->
      val context = appContext.reactContext
      if (context == null) {
        promise.resolve(false)
        return@AsyncFunction
      }
      promise.resolve(OtakuOverlayCredentialStore.saveCredential(context, apiBaseUrl, apiKey))
    }

    /** Clears the hardware-sealed overlay Voice API key (called on wallet logout/switch). */
    AsyncFunction("clearOverlayVoiceCredential") { promise: Promise ->
      val context = appContext.reactContext
      if (context != null) {
        OtakuOverlayCredentialStore.clearCredential(context)
      }
      promise.resolve(null)
    }

    /** Consumes a pending tx.proposal saved by standalone overlay voice when launching Otaku. */
    AsyncFunction("consumePendingNativeTxProposal") { promise: Promise ->
      val context = appContext.reactContext
      if (context == null) {
        promise.resolve(null)
        return@AsyncFunction
      }
      promise.resolve(OtakuOverlayCredentialStore.consumePendingTxProposal(context))
    }
  }
}
