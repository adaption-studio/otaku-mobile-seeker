package finance.otaku.wallet.assistant

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.ColorFilter
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.Path
import android.graphics.PixelFormat
import android.graphics.Typeface
import android.graphics.drawable.Drawable
import android.graphics.drawable.GradientDrawable
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.service.voice.VoiceInteractionSession
import android.text.Editable
import android.text.TextUtils
import android.text.TextWatcher
import android.util.Base64
import android.util.Log
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.InputMethodManager
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.HorizontalScrollView
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import androidx.core.graphics.PathParser
import java.io.ByteArrayOutputStream

class OtakuVoiceInteractionSession(context: Context) : VoiceInteractionSession(context) {
  companion object {
    private const val TAG = "OtakuVoiceSession"
    private const val PREFS_NAME = "otaku_assistant_prefs"
    private const val KEY_HAS_CHATTED = "has_chatted_with_assistant"

    private const val SEND_ICON_PATH =
      "M0.378302 7.45938C0.378302 7.0749 0.593401 6.77567 0.743551 6.60171C0.914852 6.40323 1.14015 6.21185 1.38585 6.03086C1.88145 5.66597 2.565 5.26781 3.3579 4.86186C4.9506 4.0464 7.07879 3.15173 9.26285 2.37944C11.4449 1.60787 13.7134 0.947524 15.5847 0.612533C16.5174 0.445567 17.3822 0.353693 18.1018 0.379916C18.775 0.404449 19.5149 0.536434 19.9907 1.01186C20.4675 1.48836 20.5967 2.23001 20.6186 2.90246C20.642 3.6219 20.5463 4.48649 20.3751 5.41901C20.0317 7.29003 19.3607 9.55865 18.5791 11.7409C17.7967 13.9253 16.8924 16.0539 16.0706 17.6466C15.6615 18.4395 15.2611 19.1229 14.8953 19.618C14.7138 19.8637 14.5224 20.0886 14.3244 20.2596C14.1517 20.4087 13.8525 20.6248 13.4677 20.6248C12.9685 20.6248 12.5621 20.3841 12.2586 20.0988C11.9575 19.8159 11.7056 19.4427 11.4916 19.048C11.0625 18.2568 10.7035 17.2219 10.4049 16.1941C10.1037 15.1576 9.85158 14.0834 9.64809 13.1969L9.58335 12.9145C9.46649 12.4042 9.37182 11.9909 9.29571 11.6964C9.00465 11.6192 8.59763 11.5231 8.09544 11.4044L7.79703 11.3339C6.91137 11.1242 5.838 10.8642 4.80195 10.5552C3.7749 10.2487 2.7408 9.88155 1.95015 9.44588C1.55595 9.22854 1.18365 8.9736 0.901651 8.67047C0.617702 8.36511 0.378302 7.95791 0.378302 7.45938Z"

    // 4-bar voice speech waveform icon (24x24 viewport)
    private const val VOICE_WAVE_ICON_PATH =
      "M4 9C4 8.4477 4.4477 8 5 8C5.5523 8 6 8.4477 6 9V15C6 15.5523 5.5523 16 5 16C4.4477 16 4 15.5523 4 15V9ZM9 5C9 4.4477 9.4477 4 10 4C10.5523 4 11 4.4477 11 5V19C11 19.5523 10.5523 20 10 20C9.4477 20 9 19.5523 9 19V5ZM14 7C14 6.4477 14.4477 6 15 6C15.5523 6 16 6.4477 16 7V17C16 17.5523 15.5523 18 15 18C14.4477 18 14 17.5523 14 17V7ZM19 10C19 9.4477 19.4477 9 20 9C20.5523 9 21 9.4477 21 10V14C21 14.5523 20.5523 15 20 15C19.4477 15 19 14.5523 19 14V10Z"

    private const val THUMBS_UP_PATH =
      "M1 21h4V9H1v12zm22-11c0-1.1-.9-2-2-2h-6.31l.95-4.57.03-.32c0-.41-.17-.79-.44-1.06L14.17 1 7.59 7.59C7.22 7.95 7 8.45 7 9v10c0 1.1.9 2 2 2h9c.83 0 1.54-.5 1.84-1.22l3.02-7.05c.09-.23.14-.47.14-.73v-2z"

    private const val THUMBS_DOWN_PATH =
      "M15 3H6c-.83 0-1.54.5-1.84 1.22l-3.02 7.05c-.09.23-.14.47-.14.73v2c0 1.1.9 2 2 2h6.31l-.95 4.57-.03.32c0 .41.17.79.44 1.06L9.83 23l6.59-6.59c.37-.36.58-.86.58-1.41V5c0-1.1-.9-2-2-2zm4 0v12h4V3h-4z"

    private const val COPY_PATH =
      "M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z"

    private const val SCREEN_ICON_PATH =
      "M19 12h-2v6H7V6h6V4H7c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h10c1.1 0 2-.9 2-2v-6zm-1-9l1.09 2.41L21.5 6.5l-2.41 1.09L18 10l-1.09-2.41L14.5 6.5l2.41-1.09L18 3z"

    private const val KEYBOARD_ICON_PATH =
      "M20 5H4c-1.1 0-1.99.9-1.99 2L2 17c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm-9 3h2v2h-2V8zm0 3h2v2h-2v-2zM8 8h2v2H8V8zm0 3h2v2H8v-2zm-1 2H5v-2h2v2zm0-3H5V8h2v2zm9 7H8v-2h8v2zm0-4h-2v-2h2v2zm0-3h-2V8h2v2zm3 3h-2v-2h2v2zm0-3h-2V8h2v2z"

    private const val PHOTOS_ICON_PATH =
      "M18 20H4V6h9V4H4c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2v-9h-2v9zm-7.79-3.17l-1.96-2.36L5.5 18h11l-3.54-4.71zM20 4V1h-2v3h-3v2h3v2.99h2V6h3V4z"

    private const val CAMERA_ICON_PATH =
      "M14.12 4l1.83 2H20v12H4V6h4.05l1.83-2h4.24M15 2H9L7.17 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2h-3.17L15 2zm-3 7c1.65 0 3 1.35 3 3s-1.35 3-3 3-3-1.35-3-3 1.35-3 3-3m0-2c-2.76 0-5 2.24-5 5s2.24 5 5 5 5-2.24 5-5-2.24-5-5-5z"

    private const val FILES_ICON_PATH =
      "M8 16h8v2H8zm0-4h8v2H8zm6-10H6c-1.1 0-2 .9-2 2v16c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6zm4 18H6V4h7v5h5v11z"

    private const val SPEAKER_ON_PATH =
      "M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"

    private const val SPEAKER_OFF_PATH =
      "M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z"

  }

  private var currentPlainText: String = ""
  private var activeSubmitQuery: ((String, List<Map<String, Any>>) -> Unit)? = null

  private var responseTextView: TextView? = null
  private var inputFieldView: EditText? = null
  private var structuredCardContainer: LinearLayout? = null
  private var lastRenderedCardJson: String? = null
  private var txProposalBanner: LinearLayout? = null
  private var txProposalTitleView: TextView? = null
  private var nativeVoiceTxBanner: LinearLayout? = null
  private var nativeVoiceTxTitleView: TextView? = null
  private var rootView: FrameLayout? = null
  private var ambientEdgeGlowView: FrameLayout? = null
  private var rainbowRippleView: NativeRainbowRippleView? = null
  private var sheetContainerView: LinearLayout? = null
  private var nativeVoiceBottomColumn: LinearLayout? = null
  private var nativeVoiceCardContainer: LinearLayout? = null
  private var lastVoiceCardJson: String? = null
  private var nativeVoiceOverlayView: FrameLayout? = null
  private var nativeFluidOrbView: NativeFluidOrbView? = null
  private var nativeVoiceStatusView: TextView? = null
  private var nativeVoiceTranscriptView: TextView? = null
  private var nativeVoiceAddSheet: FrameLayout? = null
  private var nativeVoiceAttachmentPill: FrameLayout? = null
  private var nativeVoiceAttachmentImage: ImageView? = null
  private var nativeSpeakerBtn: ImageView? = null
  private var isNativeVoiceActive: Boolean = false
  private var isStandaloneVoiceRunning: Boolean = false
  private var isNativeSpeakerMuted: Boolean = false
  private var standaloneVoiceClient: OtakuStandaloneVoiceClient? = null
  private var topCardView: LinearLayout? = null
  private var headerRowView: LinearLayout? = null
  private var idleLayout: LinearLayout? = null
  private var responseLayout: LinearLayout? = null
  private var titleView: TextView? = null
  private var inputContentView: LinearLayout? = null
  private var loadingContentView: LinearLayout? = null
  private var loadingGlowBar: View? = null
  private var glowAnimator: android.animation.ValueAnimator? = null
  private val dummyHandler = Handler(Looper.getMainLooper())
  private var dummyReplyToken = 0
  private val pendingAttachments = mutableListOf<Map<String, Any>>()
  private var latestAssistScreenshot: Bitmap? = null
  private var renderPendingAttachmentsUi: (() -> Unit)? = null
  private var renderSentAttachmentsUi: ((List<Map<String, Any>>) -> Unit)? = null

  override fun onCreate() {
    // Apply custom edge-to-edge transparent theme BEFORE super.onCreate() so
    // VoiceInteractionSession does not fall back to Theme_DeviceDefault_VoiceInteractionSession
    // (whose TranslucentDecor parent sets FLAG_TRANSLUCENT_NAVIGATION and forces a dark scrim).
    setTheme(R.style.Theme_OtakuVoiceInteractionSession)
    super.onCreate()
  }

  private fun startGlowAnimation() {
    val bar = loadingGlowBar ?: return
    bar.visibility = View.VISIBLE
    if (glowAnimator?.isRunning == true) return
    glowAnimator = android.animation.ValueAnimator.ofFloat(0.35f, 1.0f).apply {
      duration = 900L
      repeatCount = android.animation.ValueAnimator.INFINITE
      repeatMode = android.animation.ValueAnimator.REVERSE
      addUpdateListener { anim ->
        bar.alpha = anim.animatedValue as Float
      }
      start()
    }
  }

  private fun stopGlowAnimation() {
    glowAnimator?.cancel()
    glowAnimator = null
    loadingGlowBar?.alpha = 1f
    loadingGlowBar?.visibility = View.GONE
  }

  private fun enterLoadingState() {
    topCardView?.visibility = View.GONE
    inputContentView?.visibility = View.GONE
    loadingContentView?.visibility = View.VISIBLE
    startGlowAnimation()
  }

  private fun exitLoadingState() {
    stopGlowAnimation()
    loadingContentView?.visibility = View.GONE
    inputContentView?.visibility = View.VISIBLE
  }

  private fun hasCompletedFirstAssistantChat(): Boolean {
    return context
      .getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
      .getBoolean(KEY_HAS_CHATTED, false)
  }

  private fun markFirstAssistantChatCompleted() {
    context
      .getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
      .edit()
      .putBoolean(KEY_HAS_CHATTED, true)
      .apply()
  }

  private fun restoreIdleState() {
    exitLoadingState()
    responseLayout?.visibility = View.GONE
    if (!hasCompletedFirstAssistantChat()) {
      headerRowView?.visibility = View.VISIBLE
      idleLayout?.visibility = View.VISIBLE
      topCardView?.visibility = View.VISIBLE
    } else {
      headerRowView?.visibility = View.GONE
      idleLayout?.visibility = View.GONE
      topCardView?.visibility = View.GONE
    }
  }

  private fun cancelNativeDummyReply() {
    dummyReplyToken += 1
    dummyHandler.removeCallbacksAndMessages(null)
  }

  private fun showDisconnectedBridgeError() {
    updateResponse(
      "Otaku Wallet is not connected yet. Open Otaku Wallet once to unlock your session, then ask again.",
      true
    )
  }

  /** Streamed assistant text + optional structured card JSON pushed from JS (always UI thread). */
  fun updateResponse(text: String, isFinal: Boolean, cardJson: String? = null) {
    Handler(Looper.getMainLooper()).post {
      currentPlainText = text
      val hasCard = !cardJson.isNullOrBlank()
      if (hasCard && cardJson != lastRenderedCardJson) {
        lastRenderedCardJson = cardJson
        val cardView = NativeStructuredCardRenderer.render(context, cardJson) { routeSpec ->
          openAppRoute(routeSpec)
        }
        structuredCardContainer?.let { container ->
          container.removeAllViews()
          if (cardView != null) {
            container.addView(cardView)
            container.visibility = View.VISIBLE
          } else {
            container.visibility = View.GONE
          }
        }
      } else if (!hasCard && lastRenderedCardJson != null && text.isBlank()) {
        lastRenderedCardJson = null
        structuredCardContainer?.removeAllViews()
        structuredCardContainer?.visibility = View.GONE
      }

      if (text.isNotBlank() || hasCard) {
        exitLoadingState()
        topCardView?.visibility = View.VISIBLE
        headerRowView?.visibility = View.GONE
        idleLayout?.visibility = View.GONE
        responseLayout?.visibility = View.VISIBLE
        responseTextView?.text = text
        responseTextView?.visibility = if (text.isNotBlank()) View.VISIBLE else View.GONE
      }
      if (isFinal) {
        exitLoadingState()
        if (text.isBlank() && !hasCard) {
          restoreIdleState()
        }
      }
    }
  }

  /** Shows a native Review & Approve CTA when a prepared unsigned Solana transaction is ready. */
  fun showTxProposal(title: String?) {
    Handler(Looper.getMainLooper()).post {
      val label = if (!title.isNullOrBlank()) title else "Transaction Ready for Biometric Approval"
      txProposalTitleView?.text = label
      txProposalBanner?.visibility = View.VISIBLE
      nativeVoiceTxTitleView?.text = label
      nativeVoiceTxBanner?.visibility = View.VISIBLE
      if (!isNativeVoiceActive) {
        topCardView?.visibility = View.VISIBLE
        headerRowView?.visibility = View.GONE
        idleLayout?.visibility = View.GONE
        responseLayout?.visibility = View.VISIBLE
      }
    }
  }

  private fun openAppRoute(routeSpec: String) {
    NativeAssistantModule.notifyTriggered("native_open_route", routeSpec)
    try {
      val launchIntent = context.packageManager.getLaunchIntentForPackage(context.packageName)?.apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
      }
      if (launchIntent != null) {
        context.startActivity(launchIntent)
      }
    } catch (e: Exception) {
      Log.e(TAG, "Failed to open Otaku route $routeSpec", e)
    }
    hide()
  }

  private fun openAppTxApproval() {
    NativeAssistantModule.notifyTriggered("native_review_tx", "")
    try {
      val launchIntent = context.packageManager.getLaunchIntentForPackage(context.packageName)?.apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
      }
      if (launchIntent != null) {
        context.startActivity(launchIntent)
      }
    } catch (e: Exception) {
      Log.e(TAG, "Failed to open Otaku for transaction approval", e)
    }
    hide()
  }

  /** Updates the in-overlay live speech-to-speech UI without launching MainActivity. */
  fun updateNativeVoiceState(
    status: String,
    energy: Float,
    transcript: String,
    toolLabel: String?,
    error: String?,
    cardJson: String? = null,
    updateOrbEnergy: Boolean = true,
  ) {
    Handler(Looper.getMainLooper()).post {
      if (!isNativeVoiceActive && status != "idle") {
        enterNativeVoiceUi()
      }
      if (updateOrbEnergy) {
        nativeFluidOrbView?.setEnergy(energy)
      }

      if (!cardJson.isNullOrBlank() && cardJson != lastVoiceCardJson) {
        lastVoiceCardJson = cardJson
        val cardView = NativeStructuredCardRenderer.render(context, cardJson) { routeSpec ->
          openAppRoute(routeSpec)
        }
        nativeVoiceCardContainer?.let { container ->
          container.removeAllViews()
          if (cardView != null) {
            container.addView(cardView)
            container.visibility = View.VISIBLE
          } else {
            container.visibility = View.GONE
          }
        }
      } else if (cardJson.isNullOrBlank() && status == "idle") {
        lastVoiceCardJson = null
        nativeVoiceCardContainer?.removeAllViews()
        nativeVoiceCardContainer?.visibility = View.GONE
      }

      val statusLabel = when {
        !error.isNullOrBlank() -> error
        !toolLabel.isNullOrBlank() -> toolLabel
        status == "thinking" -> "Thinking…"
        else -> ""
      }
      nativeVoiceStatusView?.text = statusLabel
      nativeVoiceStatusView?.setTextColor(
        if (!error.isNullOrBlank()) Color.parseColor("#FF6B6B") else Color.parseColor("#F4F4F6")
      )
      nativeVoiceStatusView?.visibility = if (statusLabel.isNotBlank()) View.VISIBLE else View.GONE

      val hasVisibleVoiceCard = nativeVoiceCardContainer?.visibility == View.VISIBLE

      if (transcript.isNotBlank() && !hasVisibleVoiceCard) {
        nativeVoiceTranscriptView?.text = formatInlineBold(transcript)
        nativeVoiceTranscriptView?.visibility = View.VISIBLE
      } else {
        nativeVoiceTranscriptView?.visibility = View.GONE
      }

      if (status == "idle" && isNativeVoiceActive) {
        exitNativeVoiceUi(notifyJs = false)
      }
    }
  }

  private fun formatInlineBold(raw: String): CharSequence {
    val sb = android.text.SpannableStringBuilder()
    var i = 0
    while (i < raw.length) {
      if (i + 1 < raw.length && raw[i] == '*' && raw[i + 1] == '*') {
        val end = raw.indexOf("**", i + 2)
        if (end != -1) {
          val startIdx = sb.length
          sb.append(raw.substring(i + 2, end))
          sb.setSpan(
            android.text.style.StyleSpan(Typeface.BOLD),
            startIdx,
            sb.length,
            android.text.Spanned.SPAN_EXCLUSIVE_EXCLUSIVE
          )
          i = end + 2
          continue
        }
      }
      sb.append(raw[i])
      i += 1
    }
    return sb
  }

  private fun getOrCreateStandaloneVoiceClient(): OtakuStandaloneVoiceClient {
    val existing = standaloneVoiceClient
    if (existing != null) return existing
    val created = OtakuStandaloneVoiceClient(
      context = context,
      callbacks = object : OtakuStandaloneVoiceClient.Callbacks {
        override fun onVoiceUiUpdate(
          status: String,
          energy: Float,
          bass: Float,
          mid: Float,
          treble: Float,
          transcript: String,
          toolLabel: String?,
          error: String?,
          cardJson: String?,
        ) {
          Handler(Looper.getMainLooper()).post {
            nativeFluidOrbView?.setVoiceBands(energy, bass, mid, treble)
          }
          updateNativeVoiceState(
            status = status,
            energy = energy,
            transcript = transcript,
            toolLabel = toolLabel,
            error = error,
            cardJson = cardJson,
            updateOrbEnergy = false,
          )
        }

        override fun onVoiceBands(energy: Float, bass: Float, mid: Float, treble: Float) {
          Handler(Looper.getMainLooper()).post {
            nativeFluidOrbView?.setVoiceBands(energy, bass, mid, treble)
          }
        }

        override fun onTextReplyUpdate(text: String, isFinal: Boolean, cardJson: String?) {
          updateResponse(text, isFinal, cardJson)
        }

        override fun onTxProposal(title: String?, proposalJson: String) {
          showTxProposal(title)
        }

        override fun onFatalDisconnected(message: String) {
          isStandaloneVoiceRunning = false
          updateNativeVoiceState("listening", 0.16f, "", null, message, null)
        }
      }
    )
    standaloneVoiceClient = created
    return created
  }

  private fun enterNativeVoiceUi() {
    isNativeVoiceActive = true
    sheetContainerView?.visibility = View.GONE
    nativeVoiceOverlayView?.visibility = View.VISIBLE
    nativeFluidOrbView?.startAnimating()
  }

  private fun exitNativeVoiceUi(
    notifyJs: Boolean,
    restoreSheet: Boolean = true,
    focusInput: Boolean = false
  ) {
    val wasStandalone = isStandaloneVoiceRunning
    isStandaloneVoiceRunning = false
    standaloneVoiceClient?.stop()
    isNativeVoiceActive = false
    lastVoiceCardJson = null
    nativeVoiceCardContainer?.removeAllViews()
    nativeVoiceCardContainer?.visibility = View.GONE
    nativeVoiceTxBanner?.visibility = View.GONE
    nativeVoiceAddSheet?.visibility = View.GONE
    nativeVoiceAttachmentPill?.visibility = View.GONE
    nativeVoiceAttachmentImage?.setImageDrawable(null)
    nativeFluidOrbView?.stopAnimating()
    nativeVoiceOverlayView?.visibility = View.GONE
    if (restoreSheet) {
      sheetContainerView?.visibility = View.VISIBLE
      if (focusInput) {
        inputFieldView?.let { field ->
          field.post {
            field.requestFocus()
            val imm = context.getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager
            imm?.showSoftInput(field, InputMethodManager.SHOW_IMPLICIT)
          }
        }
      }
    }
    if (notifyJs && !wasStandalone) {
      NativeAssistantModule.notifyTriggered("native_voice_stop", "")
    }
  }

  /** Toggles the native overlay loading capsule before response tokens arrive. */
  fun setThinking(thinking: Boolean) {
    Handler(Looper.getMainLooper()).post {
      if (thinking) {
        if (currentPlainText.isBlank()) {
          enterLoadingState()
        }
      } else {
        exitLoadingState()
        if (currentPlainText.isBlank()) {
          restoreIdleState()
        }
      }
    }
  }

  override fun onHandleScreenshot(screenshot: Bitmap?) {
    super.onHandleScreenshot(screenshot)
    if (screenshot != null) {
      try {
        latestAssistScreenshot?.recycle()
        latestAssistScreenshot = screenshot.copy(Bitmap.Config.ARGB_8888, false)
        Log.i(TAG, "Captured system assist screenshot (${screenshot.width}x${screenshot.height}).")
      } catch (e: Exception) {
        Log.w(TAG, "Failed to copy system assist screenshot", e)
      }
    }
  }

  fun consumeAssistScreenshotAttachment(): Map<String, Any>? {
    val bmp = latestAssistScreenshot ?: return null
    return try {
      val maxEdge = 960
      val longest = maxOf(bmp.width, bmp.height)
      val scaled = if (longest > maxEdge && longest > 0) {
        val ratio = maxEdge.toFloat() / longest.toFloat()
        Bitmap.createScaledBitmap(
          bmp,
          maxOf(1, (bmp.width * ratio).toInt()),
          maxOf(1, (bmp.height * ratio).toInt()),
          true
        )
      } else {
        bmp
      }
      val out = ByteArrayOutputStream()
      scaled.compress(Bitmap.CompressFormat.JPEG, 75, out)
      if (scaled !== bmp) {
        scaled.recycle()
      }
      val dataUrl = "data:image/jpeg;base64,${Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)}"
      mapOf(
        "kind" to "screen",
        "mediaType" to "image/jpeg",
        "dataUrl" to dataUrl,
        "name" to "screenshot.jpg"
      )
    } catch (e: Exception) {
      Log.e(TAG, "Failed to encode assist screenshot", e)
      null
    }
  }

  fun suspendOverlayForPicker() {
    Handler(Looper.getMainLooper()).post {
      rootView?.visibility = View.INVISIBLE
      window?.window?.addFlags(
        WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE or
          WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
      )
    }
  }

  fun resumeOverlayFromPicker() {
    Handler(Looper.getMainLooper()).post {
      window?.window?.clearFlags(
        WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE or
          WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
      )
      rootView?.visibility = View.VISIBLE
    }
  }

  fun addAttachment(attachment: Map<String, Any>) {
    Handler(Looper.getMainLooper()).post {
      val dataUrl = attachment["dataUrl"] as? String
      if (isNativeVoiceActive) {
        resumeOverlayFromPicker()
        val decoded = decodeDataUrlBitmap(dataUrl)
        if (decoded != null) {
          nativeVoiceAttachmentImage?.setImageBitmap(decoded)
          nativeVoiceAttachmentPill?.visibility = View.VISIBLE
        }
        if (isStandaloneVoiceRunning) {
          standaloneVoiceClient?.sendAttachmentInVoice(attachment)
        }
        val label = (attachment["name"] as? String) ?: (attachment["kind"] as? String) ?: "attachment"
        Toast.makeText(context, "Shared $label with Otaku Voice", Toast.LENGTH_SHORT).show()
        return@post
      }

      if (dataUrl == null || pendingAttachments.none { (it["dataUrl"] as? String) == dataUrl }) {
        pendingAttachments.add(attachment)
      }
      resumeOverlayFromPicker()
      renderPendingAttachmentsUi?.invoke()
      val label = (attachment["name"] as? String) ?: (attachment["kind"] as? String) ?: "file"
      Toast.makeText(context, "Uploaded $label to chat", Toast.LENGTH_SHORT).show()
    }
  }

  private fun decodeDataUrlBitmap(dataUrl: String?): Bitmap? {
    if (dataUrl.isNullOrBlank() || !dataUrl.startsWith("data:image/")) return null
    val commaIndex = dataUrl.indexOf(',')
    if (commaIndex < 0 || commaIndex + 1 >= dataUrl.length) return null
    return try {
      val bytes = Base64.decode(dataUrl.substring(commaIndex + 1), Base64.DEFAULT)
      BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
    } catch (e: Exception) {
      null
    }
  }

  private fun dpToPx(dp: Float): Int {
    return TypedValue.applyDimension(
      TypedValue.COMPLEX_UNIT_DIP,
      dp,
      context.resources.displayMetrics
    ).toInt()
  }

  private fun createVectorDrawable(pathData: String, sizeDp: Float = 18f, color: Int = Color.WHITE, viewBoxSize: Float = 24f): Drawable {
    val rawPath = try {
      PathParser.createPathFromPathData(pathData)
    } catch (e: Exception) {
      null
    }

    return object : Drawable() {
      private val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        this.color = color
        style = Paint.Style.FILL
      }
      private val matrix = Matrix()
      private val transformedPath = Path()

      override fun draw(canvas: Canvas) {
        if (rawPath == null) return
        val b = bounds
        val targetSize = dpToPx(sizeDp).toFloat()
        val scale = targetSize / viewBoxSize
        val left = b.exactCenterX() - targetSize / 2f
        val top = b.exactCenterY() - targetSize / 2f

        matrix.reset()
        matrix.postScale(scale, scale)
        matrix.postTranslate(left, top)
        rawPath.transform(matrix, transformedPath)
        canvas.drawPath(transformedPath, paint)
      }

      override fun setAlpha(alpha: Int) {
        paint.alpha = alpha
      }

      override fun setColorFilter(colorFilter: ColorFilter?) {
        paint.colorFilter = colorFilter
      }

      @Deprecated("Deprecated in Java")
      override fun getOpacity(): Int = PixelFormat.TRANSLUCENT
    }
  }

  override fun onCreateContentView(): View {
    val density = context.resources.displayMetrics.density

    // 1. Root container (transparent edge-to-edge overlay; tapping outside cards dismisses)
    val root = FrameLayout(context).apply {
      layoutParams = ViewGroup.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.MATCH_PARENT
      )
      setBackgroundColor(Color.TRANSPARENT)
      clipChildren = false
      clipToPadding = false
      isClickable = true
      isFocusable = true
      setOnClickListener {
        finish()
      }
    }
    rootView = root

    // 1b. Ambient red screen-edge glow (shared across BOTH Type-to-Chat and Voice overlays)
    val edgeGlowContainer = FrameLayout(context).apply {
      alpha = 0f
      isClickable = false
      isFocusable = false
      layoutParams = FrameLayout.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.MATCH_PARENT
      )
    }
    edgeGlowContainer.addView(View(context).apply {
      background = GradientDrawable(
        GradientDrawable.Orientation.TOP_BOTTOM,
        intArrayOf(Color.parseColor("#57FF4245"), Color.TRANSPARENT)
      )
      layoutParams = FrameLayout.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        dpToPx(116f),
        Gravity.TOP
      )
    })
    edgeGlowContainer.addView(View(context).apply {
      background = GradientDrawable(
        GradientDrawable.Orientation.BOTTOM_TOP,
        intArrayOf(Color.parseColor("#6BFF4245"), Color.TRANSPARENT)
      )
      layoutParams = FrameLayout.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        dpToPx(188f),
        Gravity.BOTTOM
      )
    })
    edgeGlowContainer.addView(View(context).apply {
      background = GradientDrawable(
        GradientDrawable.Orientation.LEFT_RIGHT,
        intArrayOf(Color.parseColor("#42FF4245"), Color.TRANSPARENT)
      )
      layoutParams = FrameLayout.LayoutParams(
        dpToPx(28f),
        ViewGroup.LayoutParams.MATCH_PARENT,
        Gravity.START
      )
    })
    edgeGlowContainer.addView(View(context).apply {
      background = GradientDrawable(
        GradientDrawable.Orientation.RIGHT_LEFT,
        intArrayOf(Color.parseColor("#42FF4245"), Color.TRANSPARENT)
      )
      layoutParams = FrameLayout.LayoutParams(
        dpToPx(28f),
        ViewGroup.LayoutParams.MATCH_PARENT,
        Gravity.END
      )
    })
    root.addView(edgeGlowContainer)
    ambientEdgeGlowView = edgeGlowContainer

    // 1c. Iridescent rainbow trigger ripple (plays once on assistant trigger)
    val rippleView = NativeRainbowRippleView(context).apply {
      layoutParams = FrameLayout.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.MATCH_PARENT
      )
    }
    root.addView(rippleView)
    rainbowRippleView = rippleView

    // 2. Bottom Sheet Container (pinned to bottom with system bar + IME inset clearance)
    val sheetContainer = LinearLayout(context).apply {
      orientation = LinearLayout.VERTICAL
      clipChildren = false
      clipToPadding = false
      layoutParams = FrameLayout.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.WRAP_CONTENT
      ).apply {
        gravity = Gravity.BOTTOM
        setMargins(dpToPx(16f), 0, dpToPx(16f), dpToPx(24f))
      }
      isClickable = true
      setOnClickListener { /* prevent dismiss when clicking cards */ }
    }
    sheetContainerView = sheetContainer

    androidx.core.view.ViewCompat.setOnApplyWindowInsetsListener(root) { _, insets ->
      val barsAndIme = insets.getInsets(
        androidx.core.view.WindowInsetsCompat.Type.systemBars() or
          androidx.core.view.WindowInsetsCompat.Type.ime()
      )
      val lp = sheetContainer.layoutParams as FrameLayout.LayoutParams
      val targetBottom = barsAndIme.bottom + dpToPx(24f)
      if (lp.bottomMargin != targetBottom) {
        lp.bottomMargin = targetBottom
        sheetContainer.layoutParams = lp
      }
      nativeVoiceBottomColumn?.let { voiceCol ->
        val vlp = voiceCol.layoutParams as FrameLayout.LayoutParams
        val voiceBottom = barsAndIme.bottom + dpToPx(28f)
        if (vlp.bottomMargin != voiceBottom) {
          vlp.bottomMargin = voiceBottom
          voiceCol.layoutParams = vlp
        }
      }
      insets
    }

    // --- CARD 1: Top Information / Assistant Card ---
    val cardBackground = GradientDrawable().apply {
      shape = GradientDrawable.RECTANGLE
      cornerRadius = 28f * density
      setColor(Color.parseColor("#1E1E1E"))
      setStroke(dpToPx(1f), Color.parseColor("#333333"))
    }

    val showWelcomeCardInitially = !hasCompletedFirstAssistantChat()

    val topCard = LinearLayout(context).apply {
      orientation = LinearLayout.VERTICAL
      background = cardBackground
      visibility = if (showWelcomeCardInitially) View.VISIBLE else View.GONE
      setPadding(dpToPx(20f), dpToPx(18f), dpToPx(20f), dpToPx(20f))
      layoutParams = LinearLayout.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.WRAP_CONTENT
      ).apply {
        bottomMargin = dpToPx(10f)
      }
      elevation = 12f * density
    }

    // Top Card Header Row (Title)
    val headerRow = LinearLayout(context).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER_VERTICAL
      visibility = if (showWelcomeCardInitially) View.VISIBLE else View.GONE
      layoutParams = LinearLayout.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.WRAP_CONTENT
      )
    }

    val titleText = TextView(context).apply {
      text = "Otaku is your new AI assistant"
      setTextColor(Color.WHITE)
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
      setTypeface(Typeface.DEFAULT, Typeface.BOLD)
      layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
    }

    headerRow.addView(titleText)
    topCard.addView(headerRow)
    headerRowView = headerRow
    titleView = titleText

    // Idle View Layout
    val idleLayout = LinearLayout(context).apply {
      orientation = LinearLayout.VERTICAL
      visibility = if (showWelcomeCardInitially) View.VISIBLE else View.GONE
      layoutParams = LinearLayout.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.WRAP_CONTENT
      )
    }

    val bodyText = TextView(context).apply {
      text = "Otaku is your agentic AI assistant on Solana Seeker. Get instant help with wallet balances, token swaps, or automated trading."
      setTextColor(Color.parseColor("#CCCCCC"))
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f)
      setLineSpacing(0f, 1.25f)
      layoutParams = LinearLayout.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.WRAP_CONTENT
      ).apply {
        topMargin = dpToPx(12f)
      }
    }
    idleLayout.addView(bodyText)
    topCard.addView(idleLayout)
    this.idleLayout = idleLayout

    // Response View Layout (Shown when user asks a question)
    val responseLayout = LinearLayout(context).apply {
      orientation = LinearLayout.VERTICAL
      visibility = View.GONE
      layoutParams = LinearLayout.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.WRAP_CONTENT
      )
    }

    val responseScrollView = object : ScrollView(context) {
      override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
        val maxH = dpToPx(380f)
        val customHeightSpec = MeasureSpec.makeMeasureSpec(maxH, MeasureSpec.AT_MOST)
        val newSpec = if (MeasureSpec.getSize(heightMeasureSpec) > maxH) customHeightSpec else heightMeasureSpec
        super.onMeasure(widthMeasureSpec, newSpec)
      }
    }.apply {
      layoutParams = LinearLayout.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.WRAP_CONTENT
      )
      isVerticalScrollBarEnabled = false
    }

    val innerResponseLayout = LinearLayout(context).apply {
      orientation = LinearLayout.VERTICAL
      layoutParams = LinearLayout.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.WRAP_CONTENT
      )
    }

    val sentAttachmentsScrollView = HorizontalScrollView(context).apply {
      isHorizontalScrollBarEnabled = false
      visibility = View.GONE
      layoutParams = LinearLayout.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.WRAP_CONTENT
      ).apply {
        bottomMargin = dpToPx(12f)
      }
    }

    val sentAttachmentsRow = LinearLayout(context).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER_VERTICAL
      layoutParams = FrameLayout.LayoutParams(
        ViewGroup.LayoutParams.WRAP_CONTENT,
        ViewGroup.LayoutParams.WRAP_CONTENT
      )
    }
    sentAttachmentsScrollView.addView(sentAttachmentsRow)
    innerResponseLayout.addView(sentAttachmentsScrollView)

    val cardContainer = LinearLayout(context).apply {
      orientation = LinearLayout.VERTICAL
      visibility = View.GONE
      layoutParams = LinearLayout.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.WRAP_CONTENT
      )
    }
    innerResponseLayout.addView(cardContainer)
    structuredCardContainer = cardContainer

    val responseTextView = TextView(context).apply {
      setTextColor(Color.parseColor("#E0E0E0"))
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
      setLineSpacing(0f, 1.3f)
      layoutParams = LinearLayout.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.WRAP_CONTENT
      )
    }
    innerResponseLayout.addView(responseTextView)
    this.responseTextView = responseTextView

    val txBannerBg = GradientDrawable().apply {
      shape = GradientDrawable.RECTANGLE
      cornerRadius = dpToPx(14f).toFloat()
      setColor(Color.parseColor("#2A1A1B"))
      setStroke(dpToPx(1f), Color.parseColor("#FF4245"))
    }
    val txBanner = LinearLayout(context).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER_VERTICAL
      background = txBannerBg
      visibility = View.GONE
      setPadding(dpToPx(14f), dpToPx(10f), dpToPx(12f), dpToPx(10f))
      layoutParams = LinearLayout.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.WRAP_CONTENT
      ).apply { topMargin = dpToPx(10f) }
    }
    val txTitle = TextView(context).apply {
      text = "Transaction Ready for Biometric Approval"
      setTextColor(Color.WHITE)
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
      setTypeface(Typeface.DEFAULT, Typeface.BOLD)
      maxLines = 1
      ellipsize = TextUtils.TruncateAt.END
      layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
    }
    val txReviewBg = GradientDrawable().apply {
      shape = GradientDrawable.RECTANGLE
      cornerRadius = dpToPx(10f).toFloat()
      setColor(Color.parseColor("#FF4245"))
    }
    val txReviewBtn = TextView(context).apply {
      text = "Review & Approve"
      setTextColor(Color.WHITE)
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
      setTypeface(Typeface.DEFAULT, Typeface.BOLD)
      background = txReviewBg
      setPadding(dpToPx(10f), dpToPx(6f), dpToPx(10f), dpToPx(6f))
      isClickable = true
      setOnClickListener {
        openAppTxApproval()
      }
    }
    txBanner.addView(txTitle)
    txBanner.addView(txReviewBtn)
    innerResponseLayout.addView(txBanner)
    txProposalBanner = txBanner
    txProposalTitleView = txTitle

    // Action Row (Thumbs up, Thumbs down, Copy)
    val responseActionsRow = LinearLayout(context).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER_VERTICAL
      layoutParams = LinearLayout.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.WRAP_CONTENT
      ).apply {
        topMargin = dpToPx(14f)
      }
    }

    val thumbsUpBtn = ImageView(context).apply {
      setImageDrawable(createVectorDrawable(THUMBS_UP_PATH, 16f, Color.parseColor("#B0B0B0"), 24f))
      layoutParams = LinearLayout.LayoutParams(dpToPx(32f), dpToPx(32f))
      scaleType = ImageView.ScaleType.CENTER
      isClickable = true
      setOnClickListener {
        Toast.makeText(context, "Thanks for the feedback!", Toast.LENGTH_SHORT).show()
      }
    }

    val thumbsDownBtn = ImageView(context).apply {
      setImageDrawable(createVectorDrawable(THUMBS_DOWN_PATH, 16f, Color.parseColor("#B0B0B0"), 24f))
      layoutParams = LinearLayout.LayoutParams(dpToPx(32f), dpToPx(32f)).apply {
        leftMargin = dpToPx(6f)
      }
      scaleType = ImageView.ScaleType.CENTER
      isClickable = true
      setOnClickListener {
        Toast.makeText(context, "Feedback recorded", Toast.LENGTH_SHORT).show()
      }
    }

    val copyBtn = ImageView(context).apply {
      setImageDrawable(createVectorDrawable(COPY_PATH, 16f, Color.parseColor("#B0B0B0"), 24f))
      layoutParams = LinearLayout.LayoutParams(dpToPx(32f), dpToPx(32f)).apply {
        leftMargin = dpToPx(6f)
      }
      scaleType = ImageView.ScaleType.CENTER
      isClickable = true
      setOnClickListener {
        val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
        val clip = ClipData.newPlainText("Otaku Assistant", currentPlainText)
        clipboard?.setPrimaryClip(clip)
        Toast.makeText(context, "Copied to clipboard", Toast.LENGTH_SHORT).show()
      }
    }

    responseActionsRow.addView(thumbsUpBtn)
    responseActionsRow.addView(thumbsDownBtn)
    responseActionsRow.addView(copyBtn)

    innerResponseLayout.addView(responseActionsRow)
    responseScrollView.addView(innerResponseLayout)
    responseLayout.addView(responseScrollView)
    topCard.addView(responseLayout)
    this.responseLayout = responseLayout

    sheetContainer.addView(topCard)
    topCardView = topCard

    // --- CARD 2: Bottom Input Capsule Card ---
    val capsuleBackground = GradientDrawable().apply {
      shape = GradientDrawable.RECTANGLE
      cornerRadius = 28f * density
      setColor(Color.parseColor("#1E1E1E"))
      setStroke(dpToPx(1f), Color.parseColor("#333333"))
    }

    val bottomCard = LinearLayout(context).apply {
      orientation = LinearLayout.VERTICAL
      background = capsuleBackground
      clipToOutline = true
      layoutParams = LinearLayout.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.WRAP_CONTENT
      )
      elevation = 12f * density
    }

    val inputContentLayout = LinearLayout(context).apply {
      orientation = LinearLayout.VERTICAL
      setPadding(dpToPx(16f), dpToPx(8f), dpToPx(16f), dpToPx(12f))
      layoutParams = LinearLayout.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.WRAP_CONTENT
      )
    }
    inputContentView = inputContentLayout

    // Drag Handle Pill
    val handlePill = View(context).apply {
      val handleBg = GradientDrawable().apply {
        shape = GradientDrawable.RECTANGLE
        cornerRadius = 2f * density
        setColor(Color.parseColor("#555555"))
      }
      background = handleBg
      layoutParams = LinearLayout.LayoutParams(dpToPx(36f), dpToPx(4f)).apply {
        gravity = Gravity.CENTER_HORIZONTAL
        bottomMargin = dpToPx(10f)
      }
    }
    inputContentLayout.addView(handlePill)

    val actionMenu = LinearLayout(context).apply {
      orientation = LinearLayout.VERTICAL
      visibility = View.GONE
      setPadding(0, dpToPx(6f), 0, dpToPx(14f))
      layoutParams = LinearLayout.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.WRAP_CONTENT
      ).apply {
        bottomMargin = dpToPx(8f)
      }
    }

    var syncPlusButtonState: ((Boolean) -> Unit)? = null

    fun setActionMenuOpen(open: Boolean) {
      actionMenu.visibility = if (open) View.VISIBLE else View.GONE
      topCardView?.visibility = if (open) {
        View.GONE
      } else if (currentPlainText.isNotBlank() || !hasCompletedFirstAssistantChat()) {
        View.VISIBLE
      } else {
        View.GONE
      }
      syncPlusButtonState?.invoke(open)
    }

    // Top Upload Row (Screen, Photos, Camera, Files — clean attachment sheet only)
    val uploadScrollView = HorizontalScrollView(context).apply {
      isHorizontalScrollBarEnabled = false
      layoutParams = LinearLayout.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.WRAP_CONTENT
      ).apply {
        bottomMargin = dpToPx(8f)
      }
    }

    val uploadRow = LinearLayout(context).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER_VERTICAL
      layoutParams = FrameLayout.LayoutParams(
        ViewGroup.LayoutParams.WRAP_CONTENT,
        ViewGroup.LayoutParams.WRAP_CONTENT
      )
    }

    fun triggerAttachmentPicker(kind: String) {
      if (kind == "screen") {
        val assistShot = consumeAssistScreenshotAttachment()
        if (assistShot != null) {
          NativeAssistantModule.notifyAttachment(assistShot)
          return
        }

        suspendOverlayForPicker()
        dummyHandler.postDelayed({
          val started = NativeAssistantModule.captureScreenBestEffort { attachment ->
            resumeOverlayFromPicker()
            if (attachment == null) {
              suspendOverlayForPicker()
              val pickerIntent = Intent(context, AssistantPickerActivity::class.java).apply {
                putExtra(AssistantPickerActivity.EXTRA_KIND, "screen")
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
              }
              context.startActivity(pickerIntent)
            }
          }
          if (!started) {
            resumeOverlayFromPicker()
            suspendOverlayForPicker()
            val pickerIntent = Intent(context, AssistantPickerActivity::class.java).apply {
              putExtra(AssistantPickerActivity.EXTRA_KIND, "screen")
              addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(pickerIntent)
          }
        }, 90L)
      } else {
        suspendOverlayForPicker()
        val pickerIntent = Intent(context, AssistantPickerActivity::class.java).apply {
          putExtra(AssistantPickerActivity.EXTRA_KIND, kind)
          addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(pickerIntent)
      }
    }

    fun makeUploadTile(
      label: String,
      iconPath: String,
      kind: String,
      isLast: Boolean = false,
      onBeforeLaunch: () -> Unit = { setActionMenuOpen(false) }
    ): LinearLayout {
      val tileBg = GradientDrawable().apply {
        shape = GradientDrawable.RECTANGLE
        cornerRadius = 22f * density
        setColor(Color.parseColor("#2A2A2E"))
        setStroke(dpToPx(1f), Color.parseColor("#3A3A3E"))
      }

      val tile = LinearLayout(context).apply {
        orientation = LinearLayout.VERTICAL
        gravity = Gravity.CENTER
        background = tileBg
        layoutParams = LinearLayout.LayoutParams(dpToPx(92f), dpToPx(82f)).apply {
          if (!isLast) {
            rightMargin = dpToPx(10f)
          }
        }
        isClickable = true
        setOnClickListener {
          onBeforeLaunch()
          triggerAttachmentPicker(kind)
        }
      }

      val iconView = ImageView(context).apply {
        setImageDrawable(createVectorDrawable(iconPath, 24f, Color.WHITE, 24f))
        layoutParams = LinearLayout.LayoutParams(dpToPx(24f), dpToPx(24f)).apply {
          bottomMargin = dpToPx(8f)
        }
        scaleType = ImageView.ScaleType.CENTER
      }

      val labelView = TextView(context).apply {
        text = label
        setTextColor(Color.WHITE)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f)
        setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL))
        gravity = Gravity.CENTER
      }

      tile.addView(iconView)
      tile.addView(labelView)
      return tile
    }

    uploadRow.addView(makeUploadTile("Screen", SCREEN_ICON_PATH, "screen"))
    uploadRow.addView(makeUploadTile("Photos", PHOTOS_ICON_PATH, "photos"))
    uploadRow.addView(makeUploadTile("Camera", CAMERA_ICON_PATH, "camera"))
    uploadRow.addView(makeUploadTile("Files", FILES_ICON_PATH, "files", isLast = true))
    uploadScrollView.addView(uploadRow)
    actionMenu.addView(uploadScrollView)
    inputContentLayout.addView(actionMenu)

    // Pending Attachments Strip (shown above input field when user uploads Screen / Photo / Camera / File)
    val pendingAttachmentsScroll = HorizontalScrollView(context).apply {
      isHorizontalScrollBarEnabled = false
      visibility = View.GONE
      layoutParams = LinearLayout.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.WRAP_CONTENT
      ).apply {
        bottomMargin = dpToPx(10f)
      }
    }

    val pendingAttachmentsContainer = LinearLayout(context).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER_VERTICAL
      layoutParams = FrameLayout.LayoutParams(
        ViewGroup.LayoutParams.WRAP_CONTENT,
        ViewGroup.LayoutParams.WRAP_CONTENT
      )
    }
    pendingAttachmentsScroll.addView(pendingAttachmentsContainer)
    inputContentLayout.addView(pendingAttachmentsScroll)

    fun makeAttachmentChipView(
      attachment: Map<String, Any>,
      onRemove: (() -> Unit)?
    ): LinearLayout {
      val kind = (attachment["kind"] as? String) ?: "files"
      val name = (attachment["name"] as? String) ?: when (kind) {
        "screen" -> "screenshot.png"
        "camera" -> "camera.jpg"
        "photos" -> "photo.jpg"
        else -> "document"
      }
      val kindLabel = when (kind) {
        "screen" -> "Screenshot"
        "camera" -> "Camera"
        "photos" -> "Photo"
        else -> "File"
      }
      val dataUrl = attachment["dataUrl"] as? String

      val chipBg = GradientDrawable().apply {
        shape = GradientDrawable.RECTANGLE
        cornerRadius = 16f * density
        setColor(Color.parseColor("#2A2A2E"))
        setStroke(dpToPx(1f), Color.parseColor("#3A3A3E"))
      }

      val chip = LinearLayout(context).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
        background = chipBg
        setPadding(dpToPx(8f), dpToPx(6f), dpToPx(10f), dpToPx(6f))
        layoutParams = LinearLayout.LayoutParams(
          ViewGroup.LayoutParams.WRAP_CONTENT,
          ViewGroup.LayoutParams.WRAP_CONTENT
        ).apply {
          rightMargin = dpToPx(8f)
        }
      }

      val thumbBg = GradientDrawable().apply {
        shape = GradientDrawable.RECTANGLE
        cornerRadius = 10f * density
        setColor(Color.parseColor("#1E1E1E"))
      }

      val thumbView = ImageView(context).apply {
        background = thumbBg
        clipToOutline = true
        layoutParams = LinearLayout.LayoutParams(dpToPx(40f), dpToPx(40f)).apply {
          rightMargin = dpToPx(10f)
        }
        val decoded = decodeDataUrlBitmap(dataUrl)
        if (decoded != null) {
          setImageBitmap(decoded)
          scaleType = ImageView.ScaleType.CENTER_CROP
        } else {
          val fallbackIcon = when (kind) {
            "screen" -> SCREEN_ICON_PATH
            "camera" -> CAMERA_ICON_PATH
            "photos" -> PHOTOS_ICON_PATH
            else -> FILES_ICON_PATH
          }
          setImageDrawable(createVectorDrawable(fallbackIcon, 20f, Color.WHITE, 24f))
          scaleType = ImageView.ScaleType.CENTER
        }
      }

      val textCol = LinearLayout(context).apply {
        orientation = LinearLayout.VERTICAL
        layoutParams = LinearLayout.LayoutParams(
          ViewGroup.LayoutParams.WRAP_CONTENT,
          ViewGroup.LayoutParams.WRAP_CONTENT
        )
      }

      val nameView = TextView(context).apply {
        text = name
        setTextColor(Color.WHITE)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
        setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL))
        maxWidth = dpToPx(130f)
        maxLines = 1
        ellipsize = TextUtils.TruncateAt.END
      }

      val subtitleView = TextView(context).apply {
        text = kindLabel
        setTextColor(Color.parseColor("#9E9E9E"))
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
      }

      textCol.addView(nameView)
      textCol.addView(subtitleView)
      chip.addView(thumbView)
      chip.addView(textCol)

      if (onRemove != null) {
        val removeCircle = GradientDrawable().apply {
          shape = GradientDrawable.OVAL
          setColor(Color.parseColor("#3A3A3E"))
        }
        val removeBtn = TextView(context).apply {
          text = "×"
          setTextColor(Color.WHITE)
          setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
          gravity = Gravity.CENTER
          background = removeCircle
          layoutParams = LinearLayout.LayoutParams(dpToPx(22f), dpToPx(22f)).apply {
            leftMargin = dpToPx(10f)
          }
          isClickable = true
          setOnClickListener { onRemove() }
        }
        chip.addView(removeBtn)
      }

      return chip
    }

    renderPendingAttachmentsUi = {
      pendingAttachmentsContainer.removeAllViews()
      if (pendingAttachments.isEmpty()) {
        pendingAttachmentsScroll.visibility = View.GONE
      } else {
        pendingAttachmentsScroll.visibility = View.VISIBLE
        pendingAttachments.forEachIndexed { idx, att ->
          val chip = makeAttachmentChipView(att) {
            if (idx in pendingAttachments.indices) {
              pendingAttachments.removeAt(idx)
              renderPendingAttachmentsUi?.invoke()
            }
          }
          pendingAttachmentsContainer.addView(chip)
        }
      }
    }

    renderSentAttachmentsUi = { sentList ->
      sentAttachmentsRow.removeAllViews()
      if (sentList.isEmpty()) {
        sentAttachmentsScrollView.visibility = View.GONE
      } else {
        sentAttachmentsScrollView.visibility = View.VISIBLE
        sentList.forEach { att ->
          sentAttachmentsRow.addView(makeAttachmentChipView(att, null))
        }
      }
    }

    // Input Field
    val inputField = EditText(context).apply {
      hint = "Ask anything..."
      setHintTextColor(Color.parseColor("#757575"))
      setTextColor(Color.WHITE)
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
      background = null
      imeOptions = EditorInfo.IME_ACTION_SEND
      inputType = android.text.InputType.TYPE_CLASS_TEXT
      layoutParams = LinearLayout.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.WRAP_CONTENT
      ).apply {
        bottomMargin = dpToPx(8f)
      }
    }
    inputFieldView = inputField
    inputContentLayout.addView(inputField)

    // Bottom Action Row (+ button, send button)
    val actionRow = LinearLayout(context).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER_VERTICAL
      layoutParams = LinearLayout.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.WRAP_CONTENT
      )
    }

    val plusBg = GradientDrawable().apply {
      shape = GradientDrawable.OVAL
      setColor(Color.parseColor("#2C2C2E"))
    }

    val plusIconDrawable = object : Drawable() {
      private val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.WHITE
        style = Paint.Style.STROKE
        strokeWidth = dpToPx(2.2f).toFloat()
        strokeCap = Paint.Cap.ROUND
      }
      private val path = Path()

      override fun draw(canvas: Canvas) {
        val b = bounds
        val cx = b.exactCenterX()
        val cy = b.exactCenterY()
        val s = dpToPx(6f).toFloat()

        path.reset()
        path.moveTo(cx - s, cy)
        path.lineTo(cx + s, cy)
        path.moveTo(cx, cy - s)
        path.lineTo(cx, cy + s)

        canvas.drawPath(path, paint)
      }

      override fun setAlpha(alpha: Int) {
        paint.alpha = alpha
      }

      override fun setColorFilter(colorFilter: ColorFilter?) {
        paint.colorFilter = colorFilter
      }

      @Deprecated("Deprecated in Java")
      override fun getOpacity(): Int = PixelFormat.TRANSLUCENT
    }

    val closeIconDrawable = object : Drawable() {
      private val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.WHITE
        style = Paint.Style.STROKE
        strokeWidth = dpToPx(2.2f).toFloat()
        strokeCap = Paint.Cap.ROUND
      }
      private val path = Path()

      override fun draw(canvas: Canvas) {
        val b = bounds
        val cx = b.exactCenterX()
        val cy = b.exactCenterY()
        val s = dpToPx(5f).toFloat()

        path.reset()
        path.moveTo(cx - s, cy - s)
        path.lineTo(cx + s, cy + s)
        path.moveTo(cx + s, cy - s)
        path.lineTo(cx - s, cy + s)

        canvas.drawPath(path, paint)
      }

      override fun setAlpha(alpha: Int) {
        paint.alpha = alpha
      }

      override fun setColorFilter(colorFilter: ColorFilter?) {
        paint.colorFilter = colorFilter
      }

      @Deprecated("Deprecated in Java")
      override fun getOpacity(): Int = PixelFormat.TRANSLUCENT
    }

    val plusBtn = ImageView(context).apply {
      setImageDrawable(plusIconDrawable)
      background = plusBg
      layoutParams = LinearLayout.LayoutParams(dpToPx(36f), dpToPx(36f))
      scaleType = ImageView.ScaleType.CENTER
      isClickable = true
      contentDescription = "Add"
      setOnClickListener {
        setActionMenuOpen(actionMenu.visibility != View.VISIBLE)
      }
    }

    syncPlusButtonState = { open ->
      plusBtn.setImageDrawable(if (open) closeIconDrawable else plusIconDrawable)
      plusBtn.contentDescription = if (open) "Close menu" else "Add"
    }

    val spacer = View(context).apply {
      layoutParams = LinearLayout.LayoutParams(0, 1, 1f)
    }

    val sendIconDrawable = createVectorDrawable(SEND_ICON_PATH, 18f, Color.WHITE, 21f)
    val voiceIconDrawable = createVectorDrawable(VOICE_WAVE_ICON_PATH, 20f, Color.WHITE, 24f)

    val sendBtnBg = GradientDrawable().apply {
      shape = GradientDrawable.OVAL
      setColor(Color.parseColor("#28292E"))
    }

    val sendBtn = ImageView(context).apply {
      setImageDrawable(voiceIconDrawable)
      background = sendBtnBg
      layoutParams = LinearLayout.LayoutParams(dpToPx(38f), dpToPx(38f)).apply {
        leftMargin = dpToPx(8f)
      }
      scaleType = ImageView.ScaleType.CENTER
      isClickable = true
      contentDescription = "Start live voice"
    }

    fun updateRightActionButton() {
      val hasInput = inputField.text.toString().trim().isNotEmpty() || pendingAttachments.isNotEmpty()
      if (hasInput) {
        sendBtn.setImageDrawable(sendIconDrawable)
        sendBtnBg.setColor(Color.parseColor("#FF4245"))
        sendBtn.contentDescription = "Send"
      } else {
        sendBtn.setImageDrawable(voiceIconDrawable)
        sendBtnBg.setColor(Color.parseColor("#28292E"))
        sendBtn.contentDescription = "Start live voice"
      }
    }

    inputField.addTextChangedListener(object : TextWatcher {
      override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) = Unit
      override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) = Unit
      override fun afterTextChanged(s: Editable?) {
        updateRightActionButton()
      }
    })

    fun launchLiveVoiceMode() {
      setActionMenuOpen(false)
      val imm = context.getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager
      imm?.hideSoftInputFromWindow(inputField.windowToken, 0)
      enterNativeVoiceUi()
      updateNativeVoiceState("listening", 0.20f, "", null, null)

      // Prefer 100% standalone native WebSocket + AndroidKeyStore voice key so overlay voice
      // runs reliably over any app even when Otaku Wallet / React Native is closed.
      val startedStandalone = getOrCreateStandaloneVoiceClient().startLiveVoice()
      if (startedStandalone) {
        isStandaloneVoiceRunning = true
        return
      }

      if (!NativeAssistantModule.notifyTriggered("native_voice_mode", "")) {
        updateNativeVoiceState(
          "listening",
          0.18f,
          "",
          null,
          "Open Otaku Wallet once to sign in and activate live voice."
        )
      }
    }

    fun submitQuery(query: String) {
      val trimmed = query.trim()
      if (trimmed.isEmpty() && pendingAttachments.isEmpty()) return

      markFirstAssistantChatCompleted()
      setActionMenuOpen(false)
      val attachments = pendingAttachments.toList()
      pendingAttachments.clear()
      renderPendingAttachmentsUi?.invoke()

      val effectiveQuery = if (trimmed.isNotEmpty()) {
        trimmed
      } else {
        val firstKind = (attachments.firstOrNull()?.get("kind") as? String) ?: "files"
        val firstName = (attachments.firstOrNull()?.get("name") as? String) ?: "attachment"
        when (firstKind) {
          "screen" -> "Analyze this screenshot"
          "camera" -> "Analyze this camera photo"
          "photos" -> "Analyze this photo"
          else -> "Analyze this file: $firstName"
        }
      }

      cancelNativeDummyReply()
      currentPlainText = ""
      lastRenderedCardJson = null
      structuredCardContainer?.removeAllViews()
      structuredCardContainer?.visibility = View.GONE
      txProposalBanner?.visibility = View.GONE
      titleView = titleText
      headerRow.visibility = View.GONE
      idleLayout.visibility = View.GONE
      responseLayout.visibility = View.VISIBLE
      renderSentAttachmentsUi?.invoke(attachments)
      responseTextView.text = ""
      enterLoadingState()

      inputField.setText("")

      // Dismiss software keyboard so the response is visible
      val imm = context.getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager
      imm?.hideSoftInputFromWindow(inputField.windowToken, 0)

      // Hand the query to the in-process JS bridge when Otaku Wallet is alive; otherwise
      // run standalone natively over the hardware-sealed device Voice API key.
      if (!NativeAssistantModule.notifyQuery(effectiveQuery, attachments)) {
        val sentStandalone = getOrCreateStandaloneVoiceClient().sendStandaloneTextQuery(
          effectiveQuery,
          attachments
        )
        if (!sentStandalone) {
          Log.w(TAG, "No JS bridge or sealed overlay voice key available.")
          showDisconnectedBridgeError()
        }
      }
    }

    activeSubmitQuery = { q, _ -> submitQuery(q) }

    sendBtn.setOnClickListener {
      val text = inputField.text.toString()
      if (text.trim().isNotEmpty() || pendingAttachments.isNotEmpty()) {
        submitQuery(text)
      } else {
        launchLiveVoiceMode()
      }
    }

    inputField.setOnEditorActionListener { _, actionId, _ ->
      if (actionId == EditorInfo.IME_ACTION_SEND) {
        submitQuery(inputField.text.toString())
        true
      } else {
        false
      }
    }

    actionRow.addView(plusBtn)
    actionRow.addView(spacer)
    actionRow.addView(sendBtn)
    inputContentLayout.addView(actionRow)
    bottomCard.addView(inputContentLayout)

    // Loading pill row ("Consulting with toly..." + circular Stop button)
    val loadingContentLayout = LinearLayout(context).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER_VERTICAL
      visibility = View.GONE
      setPadding(dpToPx(20f), dpToPx(14f), dpToPx(14f), dpToPx(14f))
      layoutParams = LinearLayout.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.WRAP_CONTENT
      )
    }

    val loadingTextView = TextView(context).apply {
      text = "Consulting with toly..."
      setTextColor(Color.WHITE)
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
      layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
    }

    val stopCircleBg = GradientDrawable().apply {
      shape = GradientDrawable.OVAL
      setColor(Color.parseColor("#2C2C2E"))
    }
    val stopSquareDrawable = GradientDrawable().apply {
      shape = GradientDrawable.RECTANGLE
      cornerRadius = 3f * density
      setColor(Color.WHITE)
    }
    val stopBtnContainer = FrameLayout(context).apply {
      background = stopCircleBg
      layoutParams = LinearLayout.LayoutParams(dpToPx(38f), dpToPx(38f)).apply {
        leftMargin = dpToPx(12f)
      }
      isClickable = true
      contentDescription = "Stop"
      setOnClickListener {
        cancelNativeDummyReply()
        standaloneVoiceClient?.stop()
        NativeAssistantModule.notifyCancelled()
        restoreIdleState()
      }
    }
    val stopSquareView = View(context).apply {
      background = stopSquareDrawable
      layoutParams = FrameLayout.LayoutParams(dpToPx(13f), dpToPx(13f), Gravity.CENTER)
    }
    stopBtnContainer.addView(stopSquareView)

    loadingContentLayout.addView(loadingTextView)
    loadingContentLayout.addView(stopBtnContainer)
    bottomCard.addView(loadingContentLayout)
    loadingContentView = loadingContentLayout

    val glowBar = View(context).apply {
      visibility = View.GONE
      background = GradientDrawable(
        GradientDrawable.Orientation.LEFT_RIGHT,
        intArrayOf(
          Color.TRANSPARENT,
          Color.parseColor("#99FF4245"),
          Color.parseColor("#FFFF7A7C"),
          Color.parseColor("#99FF4245"),
          Color.TRANSPARENT
        )
      )
      layoutParams = LinearLayout.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        dpToPx(3f)
      )
    }
    bottomCard.addView(glowBar)
    loadingGlowBar = glowBar

    sheetContainer.addView(bottomCard)
    root.addView(sheetContainer)

    // 3. In-Overlay Live Voice Mode UI (stays floating over any app — never opens MainActivity)
    val voiceOverlay = FrameLayout(context).apply {
      visibility = View.GONE
      clipChildren = false
      clipToPadding = false
      layoutParams = FrameLayout.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.MATCH_PARENT
      )
    }

    val speakerOnDrawable = createVectorDrawable(SPEAKER_ON_PATH, 20f, Color.WHITE, 24f)
    val speakerOffDrawable = createVectorDrawable(SPEAKER_OFF_PATH, 20f, Color.parseColor("#FF6B6E"), 24f)
    val glossyDarkCircleBg = { isAccent: Boolean ->
      GradientDrawable(
        GradientDrawable.Orientation.TOP_BOTTOM,
        if (isAccent) {
          intArrayOf(Color.parseColor("#242429"), Color.parseColor("#141417"))
        } else {
          intArrayOf(Color.parseColor("#222226"), Color.parseColor("#131316"))
        }
      ).apply {
        shape = GradientDrawable.OVAL
      }
    }

    val speakerBtn = ImageView(context).apply {
      setImageDrawable(speakerOnDrawable)
      background = glossyDarkCircleBg(false)
      scaleType = ImageView.ScaleType.CENTER
      elevation = 10f * density
      isClickable = true
      contentDescription = "Toggle speaker"
      layoutParams = FrameLayout.LayoutParams(dpToPx(44f), dpToPx(44f), Gravity.TOP or Gravity.END).apply {
        topMargin = dpToPx(48f)
        rightMargin = dpToPx(18f)
      }
      setOnClickListener {
        isNativeSpeakerMuted = !isNativeSpeakerMuted
        setImageDrawable(if (isNativeSpeakerMuted) speakerOffDrawable else speakerOnDrawable)
        background = glossyDarkCircleBg(isNativeSpeakerMuted)
        if (isStandaloneVoiceRunning) {
          standaloneVoiceClient?.setMuted(isNativeSpeakerMuted)
        } else {
          NativeAssistantModule.notifyTriggered(
            if (isNativeSpeakerMuted) "native_voice_mute" else "native_voice_unmute",
            ""
          )
        }
      }
    }
    voiceOverlay.addView(speakerBtn)
    nativeSpeakerBtn = speakerBtn

    val voiceBottomColumn = LinearLayout(context).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.CENTER_HORIZONTAL
      clipChildren = false
      clipToPadding = false
      layoutParams = FrameLayout.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.WRAP_CONTENT,
        Gravity.BOTTOM
      ).apply {
        setMargins(dpToPx(16f), 0, dpToPx(16f), dpToPx(56f))
      }
      isClickable = true
      setOnClickListener { /* prevent dismiss */ }
    }
    nativeVoiceBottomColumn = voiceBottomColumn

    val transcriptBg = GradientDrawable(
      GradientDrawable.Orientation.TOP_BOTTOM,
      intArrayOf(Color.parseColor("#212125"), Color.parseColor("#141417"))
    ).apply {
      shape = GradientDrawable.RECTANGLE
      cornerRadius = dpToPx(20f).toFloat()
      setStroke(dpToPx(1f), Color.parseColor("#2AFFFFFF"))
    }
    val voiceCardContainer = LinearLayout(context).apply {
      orientation = LinearLayout.VERTICAL
      visibility = View.GONE
      layoutParams = LinearLayout.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.WRAP_CONTENT
      ).apply { bottomMargin = dpToPx(8f) }
    }
    nativeVoiceCardContainer = voiceCardContainer
    val voiceTranscriptTv = TextView(context).apply {
      visibility = View.GONE
      background = transcriptBg
      setTextColor(Color.WHITE)
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
      setLineSpacing(0f, 1.25f)
      maxLines = 4
      ellipsize = TextUtils.TruncateAt.END
      elevation = 8f * density
      setPadding(dpToPx(16f), dpToPx(12f), dpToPx(16f), dpToPx(12f))
      layoutParams = LinearLayout.LayoutParams(
        ViewGroup.LayoutParams.WRAP_CONTENT,
        ViewGroup.LayoutParams.WRAP_CONTENT
      ).apply { bottomMargin = dpToPx(12f) }
    }
    val voiceStatusTv = TextView(context).apply {
      visibility = View.GONE
      setTextColor(Color.parseColor("#F4F4F6"))
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
      setTypeface(Typeface.DEFAULT, Typeface.BOLD)
      layoutParams = LinearLayout.LayoutParams(
        ViewGroup.LayoutParams.WRAP_CONTENT,
        ViewGroup.LayoutParams.WRAP_CONTENT
      ).apply { bottomMargin = dpToPx(14f) }
    }
    val voiceTxBannerBg = GradientDrawable().apply {
      shape = GradientDrawable.RECTANGLE
      cornerRadius = dpToPx(16f).toFloat()
      setColor(Color.parseColor("#2A1A1B"))
      setStroke(dpToPx(1f), Color.parseColor("#FF4245"))
    }
    val voiceTxBanner = LinearLayout(context).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER_VERTICAL
      background = voiceTxBannerBg
      visibility = View.GONE
      elevation = 10f * density
      setPadding(dpToPx(14f), dpToPx(10f), dpToPx(12f), dpToPx(10f))
      layoutParams = LinearLayout.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.WRAP_CONTENT
      ).apply { bottomMargin = dpToPx(10f) }
    }
    val voiceTxTitle = TextView(context).apply {
      text = "Transaction Ready for Biometric Approval"
      setTextColor(Color.WHITE)
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
      setTypeface(Typeface.DEFAULT, Typeface.BOLD)
      maxLines = 1
      ellipsize = TextUtils.TruncateAt.END
      layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
    }
    val voiceTxBtnBg = GradientDrawable().apply {
      shape = GradientDrawable.RECTANGLE
      cornerRadius = dpToPx(10f).toFloat()
      setColor(Color.parseColor("#FF4245"))
    }
    val voiceTxBtn = TextView(context).apply {
      text = "Review & Approve"
      setTextColor(Color.WHITE)
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
      setTypeface(Typeface.DEFAULT, Typeface.BOLD)
      background = voiceTxBtnBg
      setPadding(dpToPx(10f), dpToPx(6f), dpToPx(10f), dpToPx(6f))
      isClickable = true
      setOnClickListener {
        openAppTxApproval()
      }
    }
    voiceTxBanner.addView(voiceTxTitle)
    voiceTxBanner.addView(voiceTxBtn)
    nativeVoiceTxBanner = voiceTxBanner
    nativeVoiceTxTitleView = voiceTxTitle

    // Compact pill preview above the FluidOrb when a screenshot or photo is shared in Voice Mode
    val voiceAttachmentPillBg = GradientDrawable().apply {
      shape = GradientDrawable.RECTANGLE
      cornerRadius = dpToPx(28f).toFloat()
      setColor(Color.parseColor("#18181B"))
      setStroke(dpToPx(1f), Color.parseColor("#33FFFFFF"))
    }
    val voiceAttachmentPill = FrameLayout(context).apply {
      visibility = View.GONE
      background = voiceAttachmentPillBg
      clipToOutline = true
      elevation = 10f * density
      layoutParams = LinearLayout.LayoutParams(dpToPx(148f), dpToPx(56f)).apply {
        bottomMargin = dpToPx(12f)
      }
    }
    val voiceAttachmentImg = ImageView(context).apply {
      scaleType = ImageView.ScaleType.CENTER_CROP
      layoutParams = FrameLayout.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.MATCH_PARENT
      )
    }
    val voiceAttachmentDismissBg = GradientDrawable().apply {
      shape = GradientDrawable.OVAL
      setColor(Color.parseColor("#CC141417"))
    }
    val voiceAttachmentDismissBtn = TextView(context).apply {
      text = "×"
      setTextColor(Color.WHITE)
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
      gravity = Gravity.CENTER
      background = voiceAttachmentDismissBg
      isClickable = true
      contentDescription = "Clear attachment preview"
      layoutParams = FrameLayout.LayoutParams(dpToPx(28f), dpToPx(28f), Gravity.END or Gravity.CENTER_VERTICAL).apply {
        rightMargin = dpToPx(10f)
      }
      setOnClickListener {
        voiceAttachmentPill.visibility = View.GONE
        voiceAttachmentImg.setImageDrawable(null)
      }
    }
    voiceAttachmentPill.addView(voiceAttachmentImg)
    voiceAttachmentPill.addView(voiceAttachmentDismissBtn)
    nativeVoiceAttachmentPill = voiceAttachmentPill
    nativeVoiceAttachmentImage = voiceAttachmentImg

    voiceBottomColumn.addView(voiceTxBanner)
    voiceBottomColumn.addView(voiceCardContainer)
    voiceBottomColumn.addView(voiceTranscriptTv)
    voiceBottomColumn.addView(voiceAttachmentPill)
    voiceBottomColumn.addView(voiceStatusTv)
    nativeVoiceTranscriptView = voiceTranscriptTv
    nativeVoiceStatusView = voiceStatusTv

    // Clean dark attachment sheet for Live Voice "+" button (Screen, Photos, Camera, Files)
    val voiceAddSheetOverlay = FrameLayout(context).apply {
      visibility = View.GONE
      isClickable = true
      layoutParams = FrameLayout.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.MATCH_PARENT
      )
      setOnClickListener {
        visibility = View.GONE
      }
    }
    val voiceAddSheetCardBg = GradientDrawable().apply {
      shape = GradientDrawable.RECTANGLE
      cornerRadii = floatArrayOf(
        dpToPx(28f).toFloat(), dpToPx(28f).toFloat(),
        dpToPx(28f).toFloat(), dpToPx(28f).toFloat(),
        0f, 0f, 0f, 0f
      )
      setColor(Color.parseColor("#1C1C1F"))
      setStroke(dpToPx(1f), Color.parseColor("#2A2A2E"))
    }
    val voiceAddSheetCard = LinearLayout(context).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.CENTER_HORIZONTAL
      background = voiceAddSheetCardBg
      elevation = 16f * density
      isClickable = true
      setPadding(dpToPx(18f), dpToPx(12f), dpToPx(18f), dpToPx(44f))
      layoutParams = FrameLayout.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.WRAP_CONTENT,
        Gravity.BOTTOM
      )
    }
    val voiceAddHandle = View(context).apply {
      background = GradientDrawable().apply {
        shape = GradientDrawable.RECTANGLE
        cornerRadius = dpToPx(2f).toFloat()
        setColor(Color.parseColor("#55555A"))
      }
      layoutParams = LinearLayout.LayoutParams(dpToPx(40f), dpToPx(4f)).apply {
        bottomMargin = dpToPx(18f)
      }
    }
    val voiceAddScroll = HorizontalScrollView(context).apply {
      isHorizontalScrollBarEnabled = false
      layoutParams = LinearLayout.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.WRAP_CONTENT
      )
    }
    val voiceAddRow = LinearLayout(context).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER_VERTICAL
      layoutParams = FrameLayout.LayoutParams(
        ViewGroup.LayoutParams.WRAP_CONTENT,
        ViewGroup.LayoutParams.WRAP_CONTENT
      )
    }
    val closeVoiceAddSheet = { voiceAddSheetOverlay.visibility = View.GONE }
    voiceAddRow.addView(makeUploadTile("Screen", SCREEN_ICON_PATH, "screen", onBeforeLaunch = closeVoiceAddSheet))
    voiceAddRow.addView(makeUploadTile("Photos", PHOTOS_ICON_PATH, "photos", onBeforeLaunch = closeVoiceAddSheet))
    voiceAddRow.addView(makeUploadTile("Camera", CAMERA_ICON_PATH, "camera", onBeforeLaunch = closeVoiceAddSheet))
    voiceAddRow.addView(makeUploadTile("Files", FILES_ICON_PATH, "files", isLast = true, onBeforeLaunch = closeVoiceAddSheet))
    voiceAddScroll.addView(voiceAddRow)
    voiceAddSheetCard.addView(voiceAddHandle)
    voiceAddSheetCard.addView(voiceAddScroll)
    voiceAddSheetOverlay.addView(voiceAddSheetCard)
    nativeVoiceAddSheet = voiceAddSheetOverlay

    val voiceDock = LinearLayout(context).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER
      clipChildren = false
      clipToPadding = false
      layoutParams = LinearLayout.LayoutParams(
        ViewGroup.LayoutParams.WRAP_CONTENT,
        ViewGroup.LayoutParams.WRAP_CONTENT
      )
    }

    val lightPlusIcon = object : Drawable() {
      private val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.WHITE
        style = Paint.Style.STROKE
        strokeWidth = dpToPx(2.2f).toFloat()
        strokeCap = Paint.Cap.ROUND
      }
      override fun draw(canvas: Canvas) {
        val cx = bounds.exactCenterX()
        val cy = bounds.exactCenterY()
        val s = dpToPx(6.5f).toFloat()
        canvas.drawLine(cx - s, cy, cx + s, cy, paint)
        canvas.drawLine(cx, cy - s, cx, cy + s, paint)
      }
      override fun setAlpha(alpha: Int) { paint.alpha = alpha }
      override fun setColorFilter(cf: ColorFilter?) { paint.colorFilter = cf }
      @Deprecated("Deprecated in Java")
      override fun getOpacity(): Int = PixelFormat.TRANSLUCENT
    }
    val lightCloseIcon = object : Drawable() {
      private val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.WHITE
        style = Paint.Style.STROKE
        strokeWidth = dpToPx(2.2f).toFloat()
        strokeCap = Paint.Cap.ROUND
      }
      override fun draw(canvas: Canvas) {
        val cx = bounds.exactCenterX()
        val cy = bounds.exactCenterY()
        val s = dpToPx(5.5f).toFloat()
        canvas.drawLine(cx - s, cy - s, cx + s, cy + s, paint)
        canvas.drawLine(cx + s, cy - s, cx - s, cy + s, paint)
      }
      override fun setAlpha(alpha: Int) { paint.alpha = alpha }
      override fun setColorFilter(cf: ColorFilter?) { paint.colorFilter = cf }
      @Deprecated("Deprecated in Java")
      override fun getOpacity(): Int = PixelFormat.TRANSLUCENT
    }

    val voicePlusBtn = ImageView(context).apply {
      setImageDrawable(lightPlusIcon)
      background = glossyDarkCircleBg(false)
      scaleType = ImageView.ScaleType.CENTER
      elevation = 4f * density
      isClickable = true
      contentDescription = "Add screen, photo, camera, or file"
      layoutParams = LinearLayout.LayoutParams(dpToPx(42f), dpToPx(42f)).apply {
        rightMargin = dpToPx(8f)
      }
      setOnClickListener {
        voiceAddSheetOverlay.visibility =
          if (voiceAddSheetOverlay.visibility == View.VISIBLE) View.GONE else View.VISIBLE
      }
    }

    val voiceScreenBtn = ImageView(context).apply {
      setImageDrawable(createVectorDrawable(SCREEN_ICON_PATH, 20f, Color.WHITE, 24f))
      background = glossyDarkCircleBg(false)
      scaleType = ImageView.ScaleType.CENTER
      elevation = 4f * density
      isClickable = true
      contentDescription = "Share screenshot"
      layoutParams = LinearLayout.LayoutParams(dpToPx(42f), dpToPx(42f)).apply {
        rightMargin = dpToPx(10f)
      }
      setOnClickListener {
        voiceAddSheetOverlay.visibility = View.GONE
        triggerAttachmentPicker("screen")
      }
    }

    val orbView = NativeFluidOrbView(context).apply {
      elevation = 6f * density
      layoutParams = LinearLayout.LayoutParams(dpToPx(132f), dpToPx(50f))
    }
    nativeFluidOrbView = orbView

    val voiceKeyboardBtn = ImageView(context).apply {
      setImageDrawable(createVectorDrawable(KEYBOARD_ICON_PATH, 21f, Color.WHITE, 24f))
      background = glossyDarkCircleBg(false)
      scaleType = ImageView.ScaleType.CENTER
      elevation = 4f * density
      isClickable = true
      contentDescription = "Switch to typing"
      layoutParams = LinearLayout.LayoutParams(dpToPx(42f), dpToPx(42f)).apply {
        leftMargin = dpToPx(10f)
        rightMargin = dpToPx(8f)
      }
      setOnClickListener {
        exitNativeVoiceUi(notifyJs = true, restoreSheet = true, focusInput = true)
      }
    }

    val voiceCloseBtn = ImageView(context).apply {
      setImageDrawable(lightCloseIcon)
      background = glossyDarkCircleBg(true)
      scaleType = ImageView.ScaleType.CENTER
      elevation = 4f * density
      isClickable = true
      contentDescription = "Close assistant"
      layoutParams = LinearLayout.LayoutParams(dpToPx(42f), dpToPx(42f))
      setOnClickListener {
        exitNativeVoiceUi(notifyJs = true, restoreSheet = false)
        finish()
      }
    }

    voiceDock.addView(voicePlusBtn)
    voiceDock.addView(voiceScreenBtn)
    voiceDock.addView(orbView)
    voiceDock.addView(voiceKeyboardBtn)
    voiceDock.addView(voiceCloseBtn)
    voiceBottomColumn.addView(voiceDock)
    voiceOverlay.addView(voiceBottomColumn)
    voiceOverlay.addView(voiceAddSheetOverlay)
    root.addView(voiceOverlay)
    nativeVoiceOverlayView = voiceOverlay

    configureOverlayWindow()

    return root
  }

  private fun configureOverlayWindow() {
    val win = window?.window ?: return
    win.setBackgroundDrawable(android.graphics.drawable.ColorDrawable(Color.TRANSPARENT))
    win.clearFlags(android.view.WindowManager.LayoutParams.FLAG_DIM_BEHIND)
    win.addFlags(
      android.view.WindowManager.LayoutParams.FLAG_DRAWS_SYSTEM_BAR_BACKGROUNDS or
        android.view.WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN
    )
    win.setDimAmount(0f)
    if (android.os.Build.VERSION.SDK_INT < 35) {
      applyLegacyTransparentSystemBars(win)
    }
    if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.Q) {
      win.isNavigationBarContrastEnforced = false
    }
    androidx.core.view.WindowCompat.setDecorFitsSystemWindows(win, false)
    win.decorView?.let { androidx.core.view.ViewCompat.requestApplyInsets(it) }
  }

  @Suppress("DEPRECATION")
  private fun applyLegacyTransparentSystemBars(win: android.view.Window) {
    win.clearFlags(
      android.view.WindowManager.LayoutParams.FLAG_TRANSLUCENT_STATUS or
        android.view.WindowManager.LayoutParams.FLAG_TRANSLUCENT_NAVIGATION
    )
    win.statusBarColor = Color.TRANSPARENT
    win.navigationBarColor = Color.TRANSPARENT
    if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.P) {
      win.navigationBarDividerColor = Color.TRANSPARENT
    }
    if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.Q) {
      win.isStatusBarContrastEnforced = false
    }
  }

  override fun onShow(args: Bundle?, showFlags: Int) {
    super.onShow(args, showFlags)
    configureOverlayWindow()
    currentPlainText = ""
    lastRenderedCardJson = null
    structuredCardContainer?.removeAllViews()
    structuredCardContainer?.visibility = View.GONE
    txProposalBanner?.visibility = View.GONE
    exitNativeVoiceUi(notifyJs = false)
    restoreIdleState()
    rainbowRippleView?.playRipple()
    ambientEdgeGlowView?.let { glow ->
      glow.animate().cancel()
      glow.alpha = 0f
      glow.animate()
        .alpha(1f)
        .setStartDelay(220L)
        .setDuration(420L)
        .start()
    }
    Log.i(TAG, "OtakuVoiceInteractionSession shown.")
    NativeAssistantModule.setActiveSession(this)
    val triggerSource = args?.getString("trigger_source") ?: "system_assist"
    NativeAssistantModule.notifyTriggered(triggerSource, "")

    val initialPrompt = args?.getString("initialPrompt") ?: ""
    if (initialPrompt.isNotBlank()) {
      activeSubmitQuery?.invoke(initialPrompt, emptyList())
    }
  }

  override fun onHide() {
    super.onHide()
    cancelNativeDummyReply()
    stopGlowAnimation()
    rainbowRippleView?.cancelRipple()
    ambientEdgeGlowView?.let { glow ->
      glow.animate().cancel()
      glow.alpha = 0f
    }
    if (isNativeVoiceActive) {
      exitNativeVoiceUi(notifyJs = true, restoreSheet = false)
    } else {
      standaloneVoiceClient?.stop()
      isStandaloneVoiceRunning = false
    }
    Log.i(TAG, "OtakuVoiceInteractionSession hidden.")
    NativeAssistantModule.clearActiveSession(this)
    NativeAssistantModule.notifyDismissed()
  }

  override fun onDestroy() {
    rainbowRippleView?.cancelRipple()
    ambientEdgeGlowView?.animate()?.cancel()
    standaloneVoiceClient?.destroy()
    standaloneVoiceClient = null
    super.onDestroy()
  }
}
