package finance.otaku.wallet.assistant

import android.content.Context
import android.content.Intent
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.ColorFilter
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
        setMargins(dpToPx(16f), 0, dpToPx(16f), dpToPx(24f))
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
        style = Paint.Style.STROKE
        strokeWidth = dpToPx(2.4f).toFloat()
        strokeCap = Paint.Cap.ROUND
        strokeJoin = Paint.Join.ROUND
      }
      private val path = Path()

      override fun draw(canvas: Canvas) {
        val b = bounds
        val cx = b.exactCenterX()
        val cy = b.exactCenterY()
        val s = dpToPx(6f).toFloat()

        path.reset()
        // Upward arrow head
        path.moveTo(cx - s, cy - s * 0.1f)
        path.lineTo(cx, cy - s * 1.1f)
        path.lineTo(cx + s, cy - s * 0.1f)
        // Arrow stem
        path.moveTo(cx, cy - s * 1.1f)
        path.lineTo(cx, cy + s * 1.1f)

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
