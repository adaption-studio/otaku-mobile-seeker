package finance.otaku.wallet.assistant

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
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
import android.service.voice.VoiceInteractionSession
import android.text.Html
import android.util.Log
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.InputMethodManager
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import androidx.core.graphics.PathParser

data class AssistantAnswer(val html: String, val plainText: String)

class OtakuVoiceInteractionSession(context: Context) : VoiceInteractionSession(context) {
  companion object {
    private const val TAG = "OtakuVoiceSession"

    private const val SEND_ICON_PATH =
      "M0.378302 7.45938C0.378302 7.0749 0.593401 6.77567 0.743551 6.60171C0.914852 6.40323 1.14015 6.21185 1.38585 6.03086C1.88145 5.66597 2.565 5.26781 3.3579 4.86186C4.9506 4.0464 7.07879 3.15173 9.26285 2.37944C11.4449 1.60787 13.7134 0.947524 15.5847 0.612533C16.5174 0.445567 17.3822 0.353693 18.1018 0.379916C18.775 0.404449 19.5149 0.536434 19.9907 1.01186C20.4675 1.48836 20.5967 2.23001 20.6186 2.90246C20.642 3.6219 20.5463 4.48649 20.3751 5.41901C20.0317 7.29003 19.3607 9.55865 18.5791 11.7409C17.7967 13.9253 16.8924 16.0539 16.0706 17.6466C15.6615 18.4395 15.2611 19.1229 14.8953 19.618C14.7138 19.8637 14.5224 20.0886 14.3244 20.2596C14.1517 20.4087 13.8525 20.6248 13.4677 20.6248C12.9685 20.6248 12.5621 20.3841 12.2586 20.0988C11.9575 19.8159 11.7056 19.4427 11.4916 19.048C11.0625 18.2568 10.7035 17.2219 10.4049 16.1941C10.1037 15.1576 9.85158 14.0834 9.64809 13.1969L9.58335 12.9145C9.46649 12.4042 9.37182 11.9909 9.29571 11.6964C9.00465 11.6192 8.59763 11.5231 8.09544 11.4044L7.79703 11.3339C6.91137 11.1242 5.838 10.8642 4.80195 10.5552C3.7749 10.2487 2.7408 9.88155 1.95015 9.44588C1.55595 9.22854 1.18365 8.9736 0.901651 8.67047C0.617702 8.36511 0.378302 7.95791 0.378302 7.45938Z"

    private const val THUMBS_UP_PATH =
      "M1 21h4V9H1v12zm22-11c0-1.1-.9-2-2-2h-6.31l.95-4.57.03-.32c0-.41-.17-.79-.44-1.06L14.17 1 7.59 7.59C7.22 7.95 7 8.45 7 9v10c0 1.1.9 2 2 2h9c.83 0 1.54-.5 1.84-1.22l3.02-7.05c.09-.23.14-.47.14-.73v-2z"

    private const val THUMBS_DOWN_PATH =
      "M15 3H6c-.83 0-1.54.5-1.84 1.22l-3.02 7.05c-.09.23-.14.47-.14.73v2c0 1.1.9 2 2 2h6.31l-.95 4.57-.03.32c0 .41.17.79.44 1.06L9.83 23l6.59-6.59c.37-.36.58-.86.58-1.41V5c0-1.1-.9-2-2-2zm4 0v12h4V3h-4z"

    private const val COPY_PATH =
      "M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z"

    private const val SPEAKER_PATH =
      "M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"
  }

  private var currentPlainText: String = ""
  private var activeSubmitQuery: ((String) -> Unit)? = null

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

  private fun getDummyResponse(query: String): AssistantAnswer {
    val q = query.lowercase().trim()

    return when {
      q.contains("noun") -> AssistantAnswer(
        html = "<b>A noun</b> is a word that names a person, place, thing, or idea.<br><br>" +
          "Here are the main types:<br><br>" +
          "• <b>Common Nouns</b>: General names for items (e.g., <i>city</i>, <i>developer</i>, <i>token</i>).<br><br>" +
          "• <b>Proper Nouns</b>: Specific names that are capitalized (e.g., <i>Otaku</i>, <i>Solana</i>, <i>Seeker</i>).<br><br>" +
          "• <b>Concrete Nouns</b>: Physical things you can interact with through the senses (e.g., <i>laptop</i>, <i>coffee</i>, <i>ocean</i>).<br><br>" +
          "• <b>Abstract Nouns</b>: Concepts, qualities, or ideas (e.g., <i>freedom</i>, <i>code</i>, <i>speed</i>).<br><br>" +
          "• <b>Collective Nouns</b>: Groups of individuals or items (e.g., <i>team</i>, <i>cluster</i>, <i>crowd</i>).",
        plainText = "A noun is a word that names a person, place, thing, or idea.\n\n" +
          "Here are the main types:\n\n" +
          "• Common Nouns: General names for items (e.g., city, developer, token).\n" +
          "• Proper Nouns: Specific names that are capitalized (e.g., Otaku, Solana, Seeker).\n" +
          "• Concrete Nouns: Physical things you can interact with through the senses (e.g., laptop, coffee, ocean).\n" +
          "• Abstract Nouns: Concepts, qualities, or ideas (e.g., freedom, code, speed).\n" +
          "• Collective Nouns: Groups of individuals or items (e.g., team, cluster, crowd)."
      )

      q.contains("swap") || q.contains("trade") -> AssistantAnswer(
        html = "<b>Token Swap Route</b><br><br>" +
          "• <b>Route</b>: 0.5 SOL → ~75.25 USDC<br>" +
          "• <b>Best Execution</b>: Raydium / Whirlpools via Jupiter<br>" +
          "• <b>Network Fee</b>: &lt;0.00001 SOL<br>" +
          "• <b>Slippage</b>: 0.5% (Protected)<br><br>" +
          "Hardware Seed Vault biometrics required before on-chain execution.",
        plainText = "Token Swap Route:\n\n" +
          "• Route: 0.5 SOL -> ~75.25 USDC\n" +
          "• Best Execution: Raydium / Whirlpools via Jupiter\n" +
          "• Network Fee: <0.00001 SOL\n" +
          "• Slippage: 0.5% (Protected)\n\n" +
          "Hardware Seed Vault biometrics required before on-chain execution."
      )

      q.contains("balance") || q.contains("sol") || q.contains("portfolio") -> AssistantAnswer(
        html = "<b>Portfolio Overview</b><br><br>" +
          "• <b>SOL Balance</b>: 4.85 SOL (~$727.50 USD)<br>" +
          "• <b>USDC Balance</b>: 250.00 USDC<br>" +
          "• <b>Seed Vault</b>: Custody locked & secure on dedicated Seeker hardware.<br>" +
          "• <b>24h Change</b>: +5.2% (+$48.10 USD)",
        plainText = "Portfolio Overview:\n\n" +
          "• SOL Balance: 4.85 SOL (~$727.50 USD)\n" +
          "• USDC Balance: 250.00 USDC\n" +
          "• Seed Vault: Custody locked & secure on dedicated Seeker hardware.\n" +
          "• 24h Change: +5.2% (+$48.10 USD)"
      )

      q.contains("agent") || q.contains("bot") || q.contains("strategy") -> AssistantAnswer(
        html = "<b>Otaku AI Agent</b><br><br>" +
          "• <b>Status</b>: Active (Auto-rebalance)<br>" +
          "• <b>Strategy</b>: Momentum & Yield Aggregation<br>" +
          "• <b>Allocations</b>: 60% SOL / 30% USDC / 10% Jup<br>" +
          "• <b>Uptime</b>: 99.98% across 14 trading cycles",
        plainText = "Otaku AI Agent:\n\n" +
          "• Status: Active (Auto-rebalance)\n" +
          "• Strategy: Momentum & Yield Aggregation\n" +
          "• Allocations: 60% SOL / 30% USDC / 10% Jup\n" +
          "• Uptime: 99.98% across 14 trading cycles"
      )

      q.contains("hey") || q.contains("hi") || q.contains("hello") -> AssistantAnswer(
        html = "Hey! How can I help you out today?<br><br>" +
          "I'm Otaku, your agentic AI assistant on Solana Seeker.<br><br>" +
          "You can ask me to:<br>" +
          "• Check token balances and portfolio stats<br>" +
          "• Simulate token swaps and transfers<br>" +
          "• Track automated AI trading agents<br>" +
          "• Answer general knowledge and crypto questions",
        plainText = "Hey! How can I help you out today?\n\n" +
          "I'm Otaku, your agentic AI assistant on Solana Seeker.\n\n" +
          "You can ask me to:\n" +
          "• Check token balances and portfolio stats\n" +
          "• Simulate token swaps and transfers\n" +
          "• Track automated AI trading agents\n" +
          "• Answer general knowledge and crypto questions"
      )

      else -> AssistantAnswer(
        html = "<b>Otaku Assistant</b><br><br>" +
          "I processed your query: <b>\"$query\"</b>.<br><br>" +
          "• <b>Intent</b>: Understood on-device with zero cloud latency.<br>" +
          "• <b>Ecosystem</b>: Connected to Solana Seeker hardware layer.<br>" +
          "• <b>Seed Vault</b>: Custody remains 100% locked and safe on your device.<br><br>" +
          "Feel free to ask follow-up questions!",
        plainText = "Otaku Assistant:\n\n" +
          "I processed your query: \"$query\".\n\n" +
          "• Intent: Understood on-device with zero cloud latency.\n" +
          "• Ecosystem: Connected to Solana Seeker hardware layer.\n" +
          "• Seed Vault: Custody remains 100% locked and safe on your device.\n\n" +
          "Feel free to ask follow-up questions!"
      )
    }
  }

  override fun onCreateContentView(): View {
    val density = context.resources.displayMetrics.density

    // 1. Root container (fills screen with dim scrim)
    val root = FrameLayout(context).apply {
      layoutParams = ViewGroup.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.MATCH_PARENT
      )
      setBackgroundColor(Color.parseColor("#66000000"))
      isClickable = true
      isFocusable = true
      setOnClickListener {
        finish()
      }
    }

    // 2. Bottom Sheet Container (pinned to bottom with margins)
    val sheetContainer = LinearLayout(context).apply {
      orientation = LinearLayout.VERTICAL
      layoutParams = FrameLayout.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.WRAP_CONTENT
      ).apply {
        gravity = Gravity.BOTTOM
        setMargins(dpToPx(16f), 0, dpToPx(16f), dpToPx(60f))
      }
      isClickable = true
      setOnClickListener { /* prevent dismiss when clicking cards */ }
    }

    // --- CARD 1: Top Information / Assistant Card ---
    val cardBackground = GradientDrawable().apply {
      shape = GradientDrawable.RECTANGLE
      cornerRadius = 28f * density
      setColor(Color.parseColor("#1E1E1E"))
      setStroke(dpToPx(1f), Color.parseColor("#333333"))
    }

    val topCard = LinearLayout(context).apply {
      orientation = LinearLayout.VERTICAL
      background = cardBackground
      setPadding(dpToPx(20f), dpToPx(18f), dpToPx(20f), dpToPx(20f))
      layoutParams = LinearLayout.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.WRAP_CONTENT
      ).apply {
        bottomMargin = dpToPx(10f)
      }
      elevation = 12f * density
    }

    // Top Card Header Row (Title + Close Button)
    val headerRow = LinearLayout(context).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER_VERTICAL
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

    val closeBtn = TextView(context).apply {
      text = "✕"
      setTextColor(Color.parseColor("#B0B0B0"))
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 18f)
      setPadding(dpToPx(6f), dpToPx(4f), dpToPx(6f), dpToPx(4f))
      isClickable = true
      setOnClickListener {
        finish()
      }
    }

    headerRow.addView(titleText)
    headerRow.addView(closeBtn)
    topCard.addView(headerRow)

    // Idle View Layout
    val idleLayout = LinearLayout(context).apply {
      orientation = LinearLayout.VERTICAL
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

    val noticeText = TextView(context).apply {
      text = "Seed Vault custody stays locked on your hardware. Chats and prompts remain private on your device."
      setTextColor(Color.parseColor("#888888"))
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
      setLineSpacing(0f, 1.2f)
      layoutParams = LinearLayout.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.WRAP_CONTENT
      ).apply {
        topMargin = dpToPx(10f)
      }
    }
    idleLayout.addView(noticeText)
    topCard.addView(idleLayout)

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
      ).apply {
        topMargin = dpToPx(10f)
      }
      isVerticalScrollBarEnabled = false
    }

    val innerResponseLayout = LinearLayout(context).apply {
      orientation = LinearLayout.VERTICAL
      layoutParams = LinearLayout.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.WRAP_CONTENT
      )
    }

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

    // Action Row (Thumbs up, Thumbs down, Copy, Speaker)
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

    val actionSpacer = View(context).apply {
      layoutParams = LinearLayout.LayoutParams(0, 1, 1f)
    }

    val speakerBg = GradientDrawable().apply {
      shape = GradientDrawable.OVAL
      setColor(Color.parseColor("#2C2C2E"))
    }

    val speakerBtn = ImageView(context).apply {
      setImageDrawable(createVectorDrawable(SPEAKER_PATH, 16f, Color.WHITE, 24f))
      background = speakerBg
      layoutParams = LinearLayout.LayoutParams(dpToPx(34f), dpToPx(34f))
      scaleType = ImageView.ScaleType.CENTER
      isClickable = true
      setOnClickListener {
        Toast.makeText(context, "Reading response aloud...", Toast.LENGTH_SHORT).show()
      }
    }

    responseActionsRow.addView(thumbsUpBtn)
    responseActionsRow.addView(thumbsDownBtn)
    responseActionsRow.addView(copyBtn)
    responseActionsRow.addView(actionSpacer)
    responseActionsRow.addView(speakerBtn)

    innerResponseLayout.addView(responseActionsRow)
    responseScrollView.addView(innerResponseLayout)
    responseLayout.addView(responseScrollView)
    topCard.addView(responseLayout)

    sheetContainer.addView(topCard)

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
      setPadding(dpToPx(16f), dpToPx(8f), dpToPx(16f), dpToPx(12f))
      layoutParams = LinearLayout.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.WRAP_CONTENT
      )
      elevation = 12f * density
    }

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
    bottomCard.addView(handlePill)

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
    bottomCard.addView(inputField)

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

    val plusBtn = ImageView(context).apply {
      setImageDrawable(plusIconDrawable)
      background = plusBg
      layoutParams = LinearLayout.LayoutParams(dpToPx(36f), dpToPx(36f))
      scaleType = ImageView.ScaleType.CENTER
      isClickable = true
      contentDescription = "Add"
      setOnClickListener {
        inputField.setText("What is my SOL balance?")
        inputField.setSelection(inputField.text.length)
      }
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
      if (trimmed.isEmpty()) return

      val answer = getDummyResponse(trimmed)
      currentPlainText = answer.plainText

      // Update UI in-place with instant response without opening the application
      titleText.text = "Otaku Assistant"
      idleLayout.visibility = View.GONE
      responseLayout.visibility = View.VISIBLE
      responseTextView.text = Html.fromHtml(answer.html, Html.FROM_HTML_MODE_COMPACT)

      inputField.setText("")

      // Dismiss software keyboard so answer is visible
      val imm = context.getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager
      imm?.hideSoftInputFromWindow(inputField.windowToken, 0)
    }

    activeSubmitQuery = ::submitQuery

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
    bottomCard.addView(actionRow)

    sheetContainer.addView(bottomCard)
    root.addView(sheetContainer)

    return root
  }

  override fun onShow(args: Bundle?, showFlags: Int) {
    super.onShow(args, showFlags)
    Log.i(TAG, "OtakuVoiceInteractionSession shown.")
    val triggerSource = args?.getString("trigger_source") ?: "system_assist"
    NativeAssistantModule.notifyTriggered(triggerSource, "")

    val initialPrompt = args?.getString("initialPrompt") ?: ""
    if (initialPrompt.isNotBlank()) {
      activeSubmitQuery?.invoke(initialPrompt)
    }
  }

  override fun onHide() {
    super.onHide()
    Log.i(TAG, "OtakuVoiceInteractionSession hidden.")
    NativeAssistantModule.notifyDismissed()
  }
}
