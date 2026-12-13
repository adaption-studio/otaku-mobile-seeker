package finance.otaku.wallet.mwa

import android.os.Handler
import android.os.Looper
import android.util.Log
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Expo Modules Core JSI bridge for Otaku's Solana Mobile Wallet Adapter 2.0 responder.
 */
class NativeMobileWalletAdapterModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("NativeMobileWalletAdapter")

    Events(
      EVENT_MWA_REQUEST,
      EVENT_MWA_SESSION_TERMINATED,
      EVENT_MWA_ERROR,
      EVENT_MWA_SESSIONS_CHANGED,
    )

    OnCreate {
      instance = this@NativeMobileWalletAdapterModule
    }

    OnDestroy {
      if (instance === this@NativeMobileWalletAdapterModule) {
        instance = null
      }
    }

    AsyncFunction("consumePendingRequest") {
      OtakuMwaSessionManager.consumePendingRequest()
    }

    AsyncFunction("resolveAuthorize") {
        requestId: String,
        publicKeyBase64: String,
        displayAddress: String,
        accountLabel: String,
        chains: List<String>,
        features: List<String>,
        signInResult: Map<String, String>?,
      ->
      OtakuMwaSessionManager.resolveAuthorize(
        requestId = requestId,
        publicKeyBase64 = publicKeyBase64,
        displayAddress = displayAddress,
        accountLabel = accountLabel,
        chains = chains,
        features = features,
        signInResultMap = signInResult,
      )
    }

    AsyncFunction("resolveSignPayloads") {
        requestId: String,
        signedPayloadsBase64: List<String>,
      ->
      OtakuMwaSessionManager.resolveSignPayloads(
        requestId = requestId,
        signedPayloadsBase64 = signedPayloadsBase64,
      )
    }

    AsyncFunction("resolveSignAndSendTransactions") {
        requestId: String,
        signaturesBase64: List<String>,
      ->
      OtakuMwaSessionManager.resolveSignAndSendTransactions(
        requestId = requestId,
        signaturesBase64 = signaturesBase64,
      )
    }

    AsyncFunction("rejectRequest") {
        requestId: String,
        reasonCode: String,
        validMask: List<Boolean>?,
        submittedSignaturesBase64: List<String?>?,
        errorMessage: String?,
      ->
      OtakuMwaSessionManager.rejectRequest(
        requestId = requestId,
        reasonCode = reasonCode,
        validMask = validMask,
        submittedSignaturesBase64 = submittedSignaturesBase64,
        errorMessage = errorMessage,
      )
    }

    AsyncFunction("listAuthorizedDapps") {
      val context = appContext.reactContext
        ?: throw IllegalStateException("React context unavailable for listAuthorizedDapps")
      OtakuMwaSessionManager.listAuthorizedDapps(context)
    }

    AsyncFunction("revokeAuthorizedDapp") { identityKey: String ->
      val context = appContext.reactContext
        ?: throw IllegalStateException("React context unavailable for revokeAuthorizedDapp")
      OtakuMwaSessionManager.revokeAuthorizedDapp(context, identityKey)
    }

    AsyncFunction("clearAllAuthorizations") {
      val context = appContext.reactContext
        ?: throw IllegalStateException("React context unavailable for clearAllAuthorizations")
      OtakuMwaSessionManager.clearAllAuthorizations(context)
    }

    AsyncFunction("setActiveWalletAddress") { addressBase58: String? ->
      val context = appContext.reactContext
        ?: throw IllegalStateException("React context unavailable for setActiveWalletAddress")
      OtakuMwaSessionManager.setActiveWalletAddress(context, addressBase58)
    }
  }

  private fun minimizeMainTaskIfActive() {
    mainHandler.post {
      val activity = appContext.currentActivity
      if (activity != null && activity !is OtakuMwaActivity && !activity.isFinishing) {
        try {
          activity.moveTaskToBack(true)
        } catch (err: RuntimeException) {
          Log.w(TAG, "Failed moving wallet task to back after MWA session: ${err.message}")
        }
      }
    }
  }

  companion object {
    private const val TAG = "NativeMwaModule"
    const val EVENT_MWA_REQUEST = "onMwaRequest"
    const val EVENT_MWA_SESSION_TERMINATED = "onMwaSessionTerminated"
    const val EVENT_MWA_ERROR = "onMwaError"
    const val EVENT_MWA_SESSIONS_CHANGED = "onMwaSessionsChanged"

    private val mainHandler = Handler(Looper.getMainLooper())

    @Volatile
    private var instance: NativeMobileWalletAdapterModule? = null

    fun emitRequest(payload: Map<String, Any?>): Boolean {
      val mod = instance ?: return false
      return try {
        mod.sendEvent(EVENT_MWA_REQUEST, payload)
        true
      } catch (err: RuntimeException) {
        Log.w(TAG, "JS runtime not ready for live MWA event; queueing for cold-start drain: ${err.message}")
        false
      }
    }

    fun emitSessionTerminated(sessionToken: String, shouldMinimizeHost: Boolean) {
      val mod = instance
      if (mod != null) {
        try {
          mod.sendEvent(
            EVENT_MWA_SESSION_TERMINATED,
            mapOf("sessionToken" to sessionToken),
          )
        } catch (err: RuntimeException) {
          Log.w(TAG, "Failed emitting MWA session termination event: ${err.message}")
        }
        if (shouldMinimizeHost) {
          mod.minimizeMainTaskIfActive()
        }
      }
    }

    fun emitError(title: String, message: String) {
      val mod = instance ?: return
      try {
        mod.sendEvent(
          EVENT_MWA_ERROR,
          mapOf("title" to title, "message" to message),
        )
      } catch (err: RuntimeException) {
        Log.w(TAG, "Failed emitting MWA error event: ${err.message}")
      }
    }

    fun emitSessionsChanged() {
      val mod = instance ?: return
      try {
        mod.sendEvent(EVENT_MWA_SESSIONS_CHANGED, emptyMap<String, Any>())
      } catch (err: RuntimeException) {
        Log.w(TAG, "Failed emitting MWA sessions-changed event: ${err.message}")
      }
    }
  }
}
