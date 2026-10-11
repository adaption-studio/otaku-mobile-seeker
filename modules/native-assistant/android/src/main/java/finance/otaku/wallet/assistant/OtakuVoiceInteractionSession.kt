package finance.otaku.wallet.assistant

import android.content.Context
import android.content.Intent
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
import android.util.Log
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.inputmethod.EditorInfo
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView

class OtakuVoiceInteractionSession(context: Context) : VoiceInteractionSession(context) {
  companion object {
    private const val TAG = "OtakuVoiceSession"
  }

  private fun dpToPx(dp: Float): Int {
    return TypedValue.applyDimension(
      TypedValue.COMPLEX_UNIT_DIP,
      dp,
      context.resources.displayMetrics
    ).toInt()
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

    // Top Card Body Text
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
    topCard.addView(bodyText)

    // Top Card Security Notice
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
    topCard.addView(noticeText)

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

    // Bottom Action Row (+ button, mic, send)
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
    }

    val spacer = View(context).apply {
      layoutParams = LinearLayout.LayoutParams(0, 1, 1f)
    }

    val sendIconDrawable = object : Drawable() {
      private val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.WHITE
        style = Paint.Style.FILL
      }
      private val rawPath: Path? = try {
        androidx.core.graphics.PathParser.createPathFromPathData(
          "M0.378302 7.45938C0.378302 7.0749 0.593401 6.77567 0.743551 6.60171C0.914852 6.40323 1.14015 6.21185 1.38585 6.03086C1.88145 5.66597 2.565 5.26781 3.3579 4.86186C4.9506 4.0464 7.07879 3.15173 9.26285 2.37944C11.4449 1.60787 13.7134 0.947524 15.5847 0.612533C16.5174 0.445567 17.3822 0.353693 18.1018 0.379916C18.775 0.404449 19.5149 0.536434 19.9907 1.01186C20.4675 1.48836 20.5967 2.23001 20.6186 2.90246C20.642 3.6219 20.5463 4.48649 20.3751 5.41901C20.0317 7.29003 19.3607 9.55865 18.5791 11.7409C17.7967 13.9253 16.8924 16.0539 16.0706 17.6466C15.6615 18.4395 15.2611 19.1229 14.8953 19.618C14.7138 19.8637 14.5224 20.0886 14.3244 20.2596C14.1517 20.4087 13.8525 20.6248 13.4677 20.6248C12.9685 20.6248 12.5621 20.3841 12.2586 20.0988C11.9575 19.8159 11.7056 19.4427 11.4916 19.048C11.0625 18.2568 10.7035 17.2219 10.4049 16.1941C10.1037 15.1576 9.85158 14.0834 9.64809 13.1969L9.58335 12.9145C9.46649 12.4042 9.37182 11.9909 9.29571 11.6964C9.00465 11.6192 8.59763 11.5231 8.09544 11.4044L7.79703 11.3339C6.91137 11.1242 5.838 10.8642 4.80195 10.5552C3.7749 10.2487 2.7408 9.88155 1.95015 9.44588C1.55595 9.22854 1.18365 8.9736 0.901651 8.67047C0.617702 8.36511 0.378302 7.95791 0.378302 7.45938Z"
        )
      } catch (e: Exception) {
        null
      }
      private val matrix = Matrix()
      private val transformedPath = Path()

      override fun draw(canvas: Canvas) {
        if (rawPath == null) return
        val b = bounds
        val targetSize = dpToPx(18f).toFloat()
        val scale = targetSize / 21f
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

      try {
        val pm = context.packageManager
        val launchIntent = pm.getLaunchIntentForPackage(context.packageName)?.apply {
          addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_REORDER_TO_FRONT or Intent.FLAG_ACTIVITY_SINGLE_TOP)
          putExtra("initialPrompt", trimmed)
          putExtra("triggerSource", "system_assist")
        }
        if (launchIntent != null) {
          context.startActivity(launchIntent)
        }
      } catch (e: Exception) {
        Log.e(TAG, "Error opening app from assistant session", e)
      }
      finish()
    }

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
  }

  override fun onHide() {
    super.onHide()
    Log.i(TAG, "OtakuVoiceInteractionSession hidden.")
    NativeAssistantModule.notifyDismissed()
  }
}
