package finance.otaku.wallet.assistant

import android.app.role.RoleManager
import android.content.Context
import android.content.Intent
import android.os.Build
import android.provider.Settings
import android.util.Log
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class NativeAssistantModule : Module() {
  companion object {
    private const val TAG = "NativeAssistantModule"
    private const val EVENT_TRIGGERED = "onAssistantTriggered"
    private const val EVENT_DISMISSED = "onAssistantDismissed"
    private const val EVENT_QUERY = "onAssistantQuery"

    @Volatile
    private var instance: NativeAssistantModule? = null

    @Volatile
    private var activeSession: OtakuVoiceInteractionSession? = null

    fun notifyTriggered(triggerSource: String, initialPrompt: String = "") {
      instance?.sendEvent(EVENT_TRIGGERED, mapOf(
        "triggerSource" to triggerSource,
        "initialPrompt" to initialPrompt
      ))
    }

    fun notifyDismissed() {
      instance?.sendEvent(EVENT_DISMISSED, emptyMap<String, Any>())
    }

    /**
     * Emits a query submitted inside the native overlay so JS can stream an AI
     * reply and push it back with `updateAssistantResponse`.
     */
    fun notifyQuery(query: String, attachments: List<Map<String, Any>>) {
      instance?.sendEvent(EVENT_QUERY, mapOf(
        "query" to query,
        "attachments" to attachments
      ))
    }

    fun setActiveSession(session: OtakuVoiceInteractionSession) {
      activeSession = session
    }

    fun clearActiveSession(session: OtakuVoiceInteractionSession) {
      if (activeSession === session) {
        activeSession = null
      }
    }

    /** Called by the picker Activity once an attachment is read (base64 data URL). */
    fun notifyAttachment(attachment: Map<String, Any>) {
      activeSession?.addAttachment(attachment)
    }
  }

  override fun definition() = ModuleDefinition {
    Name("NativeAssistant")

    Events(EVENT_TRIGGERED, EVENT_DISMISSED, EVENT_QUERY)

    OnCreate {
      instance = this@NativeAssistantModule
    }

    OnDestroy {
      if (instance === this@NativeAssistantModule) {
        instance = null
      }
    }

    AsyncFunction("isDefaultAssistant") { promise: Promise ->
      val context = appContext.reactContext ?: run {
        promise.resolve(false)
        return@AsyncFunction
      }

      try {
        val currentService = Settings.Secure.getString(
          context.contentResolver,
          "voice_interaction_service"
        )
        val isDefault = currentService != null && currentService.contains(context.packageName)
        promise.resolve(isDefault)
      } catch (e: Exception) {
        Log.e(TAG, "Error checking default assistant", e)
        promise.resolve(false)
      }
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

    AsyncFunction("startWakeWordListening") { accessKey: String?, promise: Promise ->
      val context = appContext.reactContext ?: run {
        promise.reject("E_NO_CONTEXT", "React context is unavailable.", null)
        return@AsyncFunction
      }

      Log.i(TAG, "Starting wake word listening requested.")
      WakeWordManager.getInstance(context).startListening(accessKey) { keyword ->
        notifyTriggered("wake_word:$keyword", "")
      }
      promise.resolve(true)
    }

    AsyncFunction("stopWakeWordListening") { promise: Promise ->
      val context = appContext.reactContext ?: run {
        promise.resolve(null)
        return@AsyncFunction
      }

      WakeWordManager.getInstance(context).stopListening()
      Log.i(TAG, "Stopping wake word listening requested.")
      promise.resolve(null)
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
              putExtra("triggerSource", "wake_word")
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

    /** Streamed assistant text pushed from JS into the native overlay. */
    AsyncFunction("updateAssistantResponse") { text: String, isFinal: Boolean, promise: Promise ->
      activeSession?.updateResponse(text, isFinal)
      promise.resolve(null)
    }

    /** Toggles the native overlay thinking indicator. */
    AsyncFunction("setAssistantThinking") { thinking: Boolean, promise: Promise ->
      activeSession?.setThinking(thinking)
      promise.resolve(null)
    }

    /** Captures one screenshot via the accessibility service (no recording chip). */
    AsyncFunction("captureScreenshot") { promise: Promise ->
      promise.resolve(OtakuScreenshotService.capture())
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
  }
}
