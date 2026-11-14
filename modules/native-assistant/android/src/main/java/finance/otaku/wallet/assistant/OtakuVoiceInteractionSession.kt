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
import android.text.TextUtils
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

    private const val THUMBS_UP_PATH =
      "M1 21h4V9H1v12zm22-11c0-1.1-.9-2-2-2h-6.31l.95-4.57.03-.32c0-.41-.17-.79-.44-1.06L14.17 1 7.59 7.59C7.22 7.95 7 8.45 7 9v10c0 1.1.9 2 2 2h9c.83 0 1.54-.5 1.84-1.22l3.02-7.05c.09-.23.14-.47.14-.73v-2z"

    private const val THUMBS_DOWN_PATH =
      "M15 3H6c-.83 0-1.54.5-1.84 1.22l-3.02 7.05c-.09.23-.14.47-.14.73v2c0 1.1.9 2 2 2h6.31l-.95 4.57-.03.32c0 .41.17.79.44 1.06L9.83 23l6.59-6.59c.37-.36.58-.86.58-1.41V5c0-1.1-.9-2-2-2zm4 0v12h4V3h-4z"

    private const val COPY_PATH =
      "M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z"

    private const val SCREEN_ICON_PATH =
      "M19 12h-2v6H7V6h6V4H7c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h10c1.1 0 2-.9 2-2v-6zm-1-9l1.09 2.41L21.5 6.5l-2.41 1.09L18 10l-1.09-2.41L14.5 6.5l2.41-1.09L18 3z"

    private const val PHOTOS_ICON_PATH =
      "M18 20H4V6h9V4H4c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2v-9h-2v9zm-7.79-3.17l-1.96-2.36L5.5 18h11l-3.54-4.71zM20 4V1h-2v3h-3v2h3v2.99h2V6h3V4z"

    private const val CAMERA_ICON_PATH =
      "M14.12 4l1.83 2H20v12H4V6h4.05l1.83-2h4.24M15 2H9L7.17 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2h-3.17L15 2zm-3 7c1.65 0 3 1.35 3 3s-1.35 3-3 3-3-1.35-3-3 1.35-3 3-3m0-2c-2.76 0-5 2.24-5 5s2.24 5 5 5 5-2.24 5-5-2.24-5-5-5z"

    private const val FILES_ICON_PATH =
      "M8 16h8v2H8zm0-4h8v2H8zm6-10H6c-1.1 0-2 .9-2 2v16c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6zm4 18H6V4h7v5h5v11z"

    private const val PREDICT_ICON_PATH =
      "M16 6l2.29 2.29-4.88 4.88-4-4L2 16.59 3.41 18l6-6 4 4 6.3-6.29L22 12V6h-6z"

    private const val MEME_ICON_PATH =
      "M13.5.67s.74 2.65.74 4.8c0 2.06-1.35 3.73-3.41 3.73-2.07 0-3.63-1.67-3.63-3.73l.03-.36C5.21 7.51 4 10.62 4 14c0 4.42 3.58 8 8 8s8-3.58 8-8C20 8.61 17.41 3.8 13.5.67zM11.71 19c-1.78 0-3.22-1.4-3.22-3.14 0-1.62 1.05-2.76 2.81-3.12 1.77-.36 3.6-1.21 4.62-2.58.39 1.29.59 2.65.59 4.04 0 2.65-2.15 4.8-4.8 4.8z"

    private const val STAKING_ICON_PATH =
      "M11.99 18.54l-7.37-5.73L3 14.07l9 7 9-7-1.63-1.27zM12 16l7.36-5.73L21 9l-9-7-9 7 1.63 1.27L12 16zm0-11.47L17.74 9 12 13.47 6.26 9 12 4.53z"

    private const val OFFRAMP_ICON_PATH =
      "M19 14V6c0-1.1-.9-2-2-2H3c-1.1 0-2 .9-2 2v8c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2zm-2 0H3V6h14v8zm-7-7c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3zm13 0v11c0 1.1-.9 2-2 2H4v-2h17V7h2z"

  }

  private var currentPlainText: String = ""
  private var activeSubmitQuery: ((String, List<Map<String, Any>>) -> Unit)? = null

  private var responseTextView: TextView? = null
  private var rootView: FrameLayout? = null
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

  private fun buildNativeDummyReply(query: String, attachments: List<Map<String, Any>> = emptyList()): String {
    if (attachments.isNotEmpty()) {
      val summary = attachments.joinToString(", ") { att ->
        val kind = (att["kind"] as? String) ?: "file"
        val name = (att["name"] as? String) ?: kind
        "$name ($kind)"
      }
      return "Uploaded $summary to Otaku on Solana Seeker. I have inspected your attachment alongside \"$query\" and am ready to help with token lookups, swaps, or on-device Seed Vault actions."
    }

    return when {
      Regex("\\b(predict|prediction|market|markets|panta|odds|bet)\\b", RegexOption.IGNORE_CASE).containsMatchIn(query) ->
        "Panta prediction markets are live in the Predict tab. Pick any event to inspect real-time YES and NO probabilities and confirm your position with Seed Vault."
      Regex("\\b(meme|memes|bonk|wif|popcat|pump)\\b", RegexOption.IGNORE_CASE).containsMatchIn(query) ->
        "Trending Solana meme coins are heating up on Seeker. Open Discover to track 24h volume spikes and route instant meme swaps with hardware-backed Seed Vault signing."
      Regex("\\b(stake|staking|yield|apy|validator|validators)\\b", RegexOption.IGNORE_CASE).containsMatchIn(query) ->
        "Native SOL and liquid staking let you earn ~7.2% APY while keeping custody locked in your Seeker Seed Vault. Tell me how much SOL you want to stake to preview validator returns."
      Regex("\\b(offramp|cash out|bank|fiat|withdraw)\\b", RegexOption.IGNORE_CASE).containsMatchIn(query) ->
        "You can offramp USDC or SOL directly to your local bank account. Specify the amount you want to cash out and I will prepare the quote and payout details."
      Regex("\\b(swap|trade|jupiter|buy|sell|usdc)\\b", RegexOption.IGNORE_CASE).containsMatchIn(query) ->
        "I can route swaps across Solana liquidity pools with on-device Seed Vault signing. Tell me the pair and amount, such as 1 SOL to USDC, and I will preview the quote for you."
      Regex("\\b(balance|sol|wallet|portfolio|seed vault)\\b", RegexOption.IGNORE_CASE).containsMatchIn(query) ->
        "Your Solana Seeker wallet is synced and hardware-locked via Seed Vault. Open the Portfolio tab for token balances, or ask me to prepare a transfer whenever you are ready."
      else ->
        "Dummy reply from Otaku on Solana Seeker for \"$query\". Your consulting spinner and response card are wired up and ready for live chat whenever you reconnect the backend stream."
    }
  }

  private fun startNativeDummyReply(query: String, attachments: List<Map<String, Any>> = emptyList()) {
    cancelNativeDummyReply()
    val token = dummyReplyToken
    val words = buildNativeDummyReply(query, attachments).split(" ")
    val wordsPerChunk = 3
    var index = 0
    val accumulated = StringBuilder()

    val streamStep = object : Runnable {
      override fun run() {
        if (token != dummyReplyToken) return
        val end = minOf(index + wordsPerChunk, words.size)
        for (i in index until end) {
          if (accumulated.isNotEmpty()) accumulated.append(' ')
          accumulated.append(words[i])
        }
        index = end
        val isFinal = index >= words.size
        updateResponse(accumulated.toString(), isFinal)
        if (!isFinal) {
          dummyHandler.postDelayed(this, 45L)
        }
      }
    }

    dummyHandler.postDelayed(streamStep, 1400L)
  }

  /** Streamed assistant text pushed from JS (always applied on the UI thread). */
  fun updateResponse(text: String, isFinal: Boolean) {
    Handler(Looper.getMainLooper()).post {
      currentPlainText = text
      if (text.isNotBlank()) {
        exitLoadingState()
        topCardView?.visibility = View.VISIBLE
        headerRowView?.visibility = View.GONE
        idleLayout?.visibility = View.GONE
        responseLayout?.visibility = View.VISIBLE
        responseTextView?.text = text
      }
      if (isFinal) {
        exitLoadingState()
        if (text.isBlank()) {
          restoreIdleState()
        }
      }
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
      val maxEdge = 1280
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
      scaled.compress(Bitmap.CompressFormat.PNG, 100, out)
      if (scaled !== bmp) {
        scaled.recycle()
      }
      val dataUrl = "data:image/png;base64,${Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)}"
      mapOf(
        "kind" to "screen",
        "mediaType" to "image/png",
        "dataUrl" to dataUrl,
        "name" to "screenshot.png"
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
      isClickable = true
      isFocusable = true
      setOnClickListener {
        finish()
      }
    }
    rootView = root

    // 2. Bottom Sheet Container (pinned to bottom with system bar + IME inset clearance)
    val sheetContainer = LinearLayout(context).apply {
      orientation = LinearLayout.VERTICAL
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

    androidx.core.view.ViewCompat.setOnApplyWindowInsetsListener(root) { _, insets ->
      val barsAndIme = insets.getInsets(
        androidx.core.view.WindowInsetsCompat.Type.systemBars() or
          androidx.core.view.WindowInsetsCompat.Type.ime()
      )
      val lp = sheetContainer.layoutParams as FrameLayout.LayoutParams
      val targetBottom = barsAndIme.bottom + dpToPx(12f)
      if (lp.bottomMargin != targetBottom) {
        lp.bottomMargin = targetBottom
        sheetContainer.layoutParams = lp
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
        val maxH = dpToPx(280f)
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

    // Top Upload Row (Screen, Photos, Camera, Files — matching Google Gemini)
    val uploadScrollView = HorizontalScrollView(context).apply {
      isHorizontalScrollBarEnabled = false
      layoutParams = LinearLayout.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.WRAP_CONTENT
      ).apply {
        bottomMargin = dpToPx(18f)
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

    fun makeUploadTile(label: String, iconPath: String, kind: String, isLast: Boolean = false): LinearLayout {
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
          setActionMenuOpen(false)
          if (kind == "screen") {
            val assistShot = consumeAssistScreenshotAttachment()
            if (assistShot != null) {
              NativeAssistantModule.notifyAttachment(assistShot)
              return@setOnClickListener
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

    fun makeActionMenuItem(title: String, subtitle: String, iconPath: String, prompt: String): LinearLayout {
      val item = LinearLayout(context).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
        setPadding(dpToPx(4f), dpToPx(8f), dpToPx(4f), dpToPx(8f))
        layoutParams = LinearLayout.LayoutParams(
          ViewGroup.LayoutParams.MATCH_PARENT,
          ViewGroup.LayoutParams.WRAP_CONTENT
        ).apply {
          bottomMargin = dpToPx(6f)
        }
        isClickable = true
        setOnClickListener {
          setActionMenuOpen(false)
          activeSubmitQuery?.invoke(prompt, emptyList())
        }
      }

      val icon = ImageView(context).apply {
        setImageDrawable(createVectorDrawable(iconPath, 24f, Color.WHITE, 24f))
        scaleType = ImageView.ScaleType.CENTER
        layoutParams = LinearLayout.LayoutParams(dpToPx(36f), dpToPx(36f)).apply {
          rightMargin = dpToPx(16f)
        }
      }

      val copy = LinearLayout(context).apply {
        orientation = LinearLayout.VERTICAL
        gravity = Gravity.CENTER_VERTICAL
        layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
      }

      val titleView = TextView(context).apply {
        text = title
        setTextColor(Color.WHITE)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 17f)
        setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL))
      }

      val subtitleView = TextView(context).apply {
        text = subtitle
        setTextColor(Color.parseColor("#9E9E9E"))
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f)
        layoutParams = LinearLayout.LayoutParams(
          ViewGroup.LayoutParams.MATCH_PARENT,
          ViewGroup.LayoutParams.WRAP_CONTENT
        ).apply {
          topMargin = dpToPx(2f)
        }
      }

      copy.addView(titleView)
      copy.addView(subtitleView)
      item.addView(icon)
      item.addView(copy)

      return item
    }

    actionMenu.addView(
      makeActionMenuItem(
        "Prediction market",
        "Trade live event odds on Panta",
        PREDICT_ICON_PATH,
        "Show me trending prediction markets on Panta"
      )
    )
    actionMenu.addView(
      makeActionMenuItem(
        "Meme",
        "Discover and trade hot Solana meme coins",
        MEME_ICON_PATH,
        "Show trending Solana meme coins"
      )
    )
    actionMenu.addView(
      makeActionMenuItem(
        "Staking",
        "Stake SOL and earn validator yield",
        STAKING_ICON_PATH,
        "How can I stake my SOL for yield?"
      )
    )
    actionMenu.addView(
      makeActionMenuItem(
        "Offramp",
        "Cash out crypto to your local bank",
        OFFRAMP_ICON_PATH,
        "Help me offramp USDC or SOL to my bank account"
      )
    )

    val menuDivider = View(context).apply {
      setBackgroundColor(Color.parseColor("#2A2A2E"))
      layoutParams = LinearLayout.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        dpToPx(1f)
      ).apply {
        topMargin = dpToPx(8f)
      }
    }
    actionMenu.addView(menuDivider)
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

    val sendBtnBg = GradientDrawable().apply {
      shape = GradientDrawable.OVAL
      setColor(Color.parseColor("#FF4245"))
    }

    val sendBtn = ImageView(context).apply {
      setImageDrawable(sendIconDrawable)
      background = sendBtnBg
      layoutParams = LinearLayout.LayoutParams(dpToPx(38f), dpToPx(38f)).apply {
        leftMargin = dpToPx(8f)
      }
      scaleType = ImageView.ScaleType.CENTER
      isClickable = true
      contentDescription = "Send"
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

      // Hand the query (and any attachments) to JS, or run a native dummy reply
      // if the JS bridge is not currently mounted (e.g. cold launch from launcher).
      if (!NativeAssistantModule.notifyQuery(effectiveQuery, attachments)) {
        startNativeDummyReply(effectiveQuery, attachments)
      }
    }

    activeSubmitQuery = { q, _ -> submitQuery(q) }

    sendBtn.setOnClickListener {
      submitQuery(inputField.text.toString())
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
    restoreIdleState()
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
    Log.i(TAG, "OtakuVoiceInteractionSession hidden.")
    NativeAssistantModule.clearActiveSession(this)
    NativeAssistantModule.notifyDismissed()
  }
}
