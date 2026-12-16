package finance.otaku.wallet.assistant

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Outline
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RadialGradient
import android.graphics.Shader
import android.view.Choreographer
import android.view.View
import android.view.ViewOutlineProvider
import kotlin.math.cos
import kotlin.math.sin

/**
 * Lightweight 60fps native Android glossy crimson-black fluid orb matching Otaku's
 * signature `#121215` / `#FF4245` aesthetic, driven by live speech-to-speech energy
 * inside `OtakuVoiceInteractionSession`.
 */
class NativeFluidOrbView(context: Context) : View(context) {
  private var targetEnergy: Float = 0.22f
  private var smoothedEnergy: Float = 0.22f
  private var startTimeNanos: Long = System.nanoTime()
  private var running: Boolean = false

  private val clipPath = Path()
  private val basePaint = Paint(Paint.ANTI_ALIAS_FLAG)
  private val blobPaintA = Paint(Paint.ANTI_ALIAS_FLAG)
  private val blobPaintB = Paint(Paint.ANTI_ALIAS_FLAG)
  private val highlightPaint = Paint(Paint.ANTI_ALIAS_FLAG)
  private val rimPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    style = Paint.Style.STROKE
  }

  init {
    outlineProvider = object : ViewOutlineProvider() {
      override fun getOutline(view: View, outline: Outline) {
        if (view.width > 0 && view.height > 0) {
          outline.setRoundRect(0, 0, view.width, view.height, view.height / 2f)
        }
      }
    }
    clipToOutline = true
  }

  private val frameCallback = object : Choreographer.FrameCallback {
    override fun doFrame(frameTimeNanos: Long) {
      if (!running) return
      smoothedEnergy += (targetEnergy - smoothedEnergy) * 0.16f
      invalidate()
      Choreographer.getInstance().postFrameCallback(this)
    }
  }

  fun setEnergy(level: Float) {
    targetEnergy = level.coerceIn(0.15f, 1.0f)
  }

  fun startAnimating() {
    if (running) return
    running = true
    startTimeNanos = System.nanoTime()
    Choreographer.getInstance().postFrameCallback(frameCallback)
  }

  fun stopAnimating() {
    running = false
    Choreographer.getInstance().removeFrameCallback(frameCallback)
  }

  override fun onDetachedFromWindow() {
    stopAnimating()
    super.onDetachedFromWindow()
  }

  override fun onDraw(canvas: Canvas) {
    super.onDraw(canvas)
    val w = width.toFloat()
    val h = height.toFloat()
    if (w <= 0f || h <= 0f) return

    val radius = h / 2f
    clipPath.reset()
    clipPath.addRoundRect(0f, 0f, w, h, radius, radius, Path.Direction.CW)

    val save = canvas.save()
    canvas.clipPath(clipPath)

    val t = ((System.nanoTime() - startTimeNanos) / 1_000_000_000.0).toFloat()
    val speed = 1.0f + smoothedEnergy * 1.45f
    val driftX = (sin(t * 0.9f * speed) + 0.5f * sin(t * 1.6f * speed + 1.2f)) * (w * 0.18f)
    val driftY = (cos(t * 0.75f * speed) + 0.5f * cos(t * 1.3f * speed + 2.0f)) * (h * 0.18f)

    // Deep obsidian -> ember crimson -> vibrant Otaku red base
    basePaint.shader = RadialGradient(
      w * 0.5f + driftX * 0.3f,
      h * 0.22f,
      maxOf(w, h) * 0.92f,
      intArrayOf(
        Color.parseColor("#FF6B6E"),
        Color.parseColor("#FF4245"),
        Color.parseColor("#7F1D1D"),
        Color.parseColor("#14090B")
      ),
      floatArrayOf(0f, 0.38f, 0.72f, 1f),
      Shader.TileMode.CLAMP
    )
    canvas.drawRect(0f, 0f, w, h, basePaint)

    // Drifting bright Otaku crimson plasma lobe
    blobPaintA.shader = RadialGradient(
      w * 0.30f + driftX,
      h * 0.72f + driftY * 0.5f,
      w * (0.52f + smoothedEnergy * 0.16f),
      intArrayOf(
        Color.argb(225, 255, 66, 69),
        Color.argb(135, 225, 29, 72),
        Color.TRANSPARENT
      ),
      floatArrayOf(0f, 0.52f, 1f),
      Shader.TileMode.CLAMP
    )
    canvas.drawRect(0f, 0f, w, h, blobPaintA)

    // Counter-drifting dark ruby/obsidian depth lobe
    blobPaintB.shader = RadialGradient(
      w * 0.72f - driftX * 0.8f,
      h * 0.62f - driftY * 0.6f,
      w * (0.48f + smoothedEnergy * 0.14f),
      intArrayOf(
        Color.argb(200, 18, 12, 16),
        Color.argb(120, 153, 27, 27),
        Color.TRANSPARENT
      ),
      floatArrayOf(0f, 0.55f, 1f),
      Shader.TileMode.CLAMP
    )
    canvas.drawRect(0f, 0f, w, h, blobPaintB)

    // Glossy top glass reflection
    highlightPaint.shader = LinearGradient(
      0f,
      0f,
      0f,
      h * 0.52f,
      intArrayOf(
        Color.argb(145, 255, 255, 255),
        Color.argb(38, 255, 190, 192),
        Color.TRANSPARENT
      ),
      floatArrayOf(0f, 0.45f, 1f),
      Shader.TileMode.CLAMP
    )
    canvas.drawRect(0f, 0f, w, h * 0.52f, highlightPaint)

    canvas.restoreToCount(save)

    // Glossy subtle glass rim
    val strokeW = resources.displayMetrics.density * 1.1f
    rimPaint.strokeWidth = strokeW
    rimPaint.shader = LinearGradient(
      0f,
      0f,
      0f,
      h,
      intArrayOf(
        Color.argb(140, 255, 255, 255),
        Color.argb(120, 255, 66, 69)
      ),
      null,
      Shader.TileMode.CLAMP
    )
    val inset = strokeW / 2f
    canvas.drawRoundRect(inset, inset, w - inset, h - inset, radius, radius, rimPaint)
  }
}
