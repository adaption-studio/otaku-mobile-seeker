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
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin

/**
 * 60/120fps native Android multi-band voice-reactive crimson-obsidian fluid orb for
 * `OtakuVoiceInteractionSession`. Reacts directly to 3 acoustic bands:
 * - Bass (~85-380 Hz): fluid swell, vertical lift & deep magma core expansion
 * - Mid (~380-3200 Hz): dual counter-propagating harmonic liquid waves on syllables
 * - Treble (~3200-7500 Hz): crisp white-hot consonant shimmer & specular crest glow
 */
class NativeFluidOrbView(context: Context) : View(context) {
  private var targetEnergy: Float = 0.16f
  private var targetBass: Float = 0.08f
  private var targetMid: Float = 0.08f
  private var targetTreble: Float = 0.05f

  private var smoothEnergy: Float = 0.16f
  private var smoothBass: Float = 0.08f
  private var smoothMid: Float = 0.08f
  private var smoothTreble: Float = 0.05f

  private var phase: Float = 0f
  private var lastFrameNanos: Long = 0L
  private var running: Boolean = false

  private val clipPath = Path()
  private val wavePathA = Path()
  private val wavePathB = Path()
  private val basePaint = Paint(Paint.ANTI_ALIAS_FLAG)
  private val blobPaintA = Paint(Paint.ANTI_ALIAS_FLAG)
  private val blobPaintB = Paint(Paint.ANTI_ALIAS_FLAG)
  private val wavePaintA = Paint(Paint.ANTI_ALIAS_FLAG)
  private val wavePaintB = Paint(Paint.ANTI_ALIAS_FLAG)
  private val shimmerPaint = Paint(Paint.ANTI_ALIAS_FLAG)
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

  private fun stepEnvelope(current: Float, target: Float): Float {
    // Snappy syllable attack (0.62) for instant vocal reactivity, smooth breath decay (0.18)
    val k = if (target > current) 0.62f else 0.18f
    return current + (target - current) * k
  }

  private val frameCallback = object : Choreographer.FrameCallback {
    override fun doFrame(frameTimeNanos: Long) {
      if (!running) return
      val dt = if (lastFrameNanos == 0L) {
        0.016f
      } else {
        ((frameTimeNanos - lastFrameNanos) / 1_000_000_000.0).toFloat().coerceIn(0f, 0.05f)
      }
      lastFrameNanos = frameTimeNanos

      smoothEnergy = stepEnvelope(smoothEnergy, targetEnergy)
      smoothBass = stepEnvelope(smoothBass, targetBass)
      smoothMid = stepEnvelope(smoothMid, targetMid)
      smoothTreble = stepEnvelope(smoothTreble, targetTreble)

      val velocity = 1.15f + smoothMid * 4.2f + smoothEnergy * 1.9f
      phase += dt * velocity

      // Organic breathing scale pulse on vocal peaks (1.0 -> 1.075)
      val scalePulse = 1.0f + (smoothBass * 0.052f + smoothEnergy * 0.024f).coerceIn(0f, 0.078f)
      scaleX = scalePulse
      scaleY = scalePulse

      invalidate()
      Choreographer.getInstance().postFrameCallback(this)
    }
  }

  fun setEnergy(level: Float) {
    val clamped = level.coerceIn(0.06f, 1.0f)
    targetEnergy = clamped
    targetBass = (clamped * 0.85f).coerceIn(0.04f, 1.0f)
    targetMid = (clamped * 0.90f).coerceIn(0.04f, 1.0f)
    targetTreble = (clamped * 0.60f).coerceIn(0.02f, 1.0f)
  }

  fun setVoiceBands(energy: Float, bass: Float, mid: Float, treble: Float) {
    targetEnergy = energy.coerceIn(0.06f, 1.0f)
    targetBass = bass.coerceIn(0.02f, 1.0f)
    targetMid = mid.coerceIn(0.02f, 1.0f)
    targetTreble = treble.coerceIn(0.02f, 1.0f)
  }

  fun startAnimating() {
    if (running) return
    running = true
    lastFrameNanos = 0L
    Choreographer.getInstance().postFrameCallback(frameCallback)
  }

  fun stopAnimating() {
    running = false
    Choreographer.getInstance().removeFrameCallback(frameCallback)
    scaleX = 1f
    scaleY = 1f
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

    val t = phase
    val driftX = (sin(t * 0.85f) + 0.55f * sin(t * 1.65f + 1.1f)) * (w * (0.14f + smoothMid * 0.14f))
    val driftY = (cos(t * 0.72f) + 0.50f * cos(t * 1.4f + 1.9f)) * (h * (0.12f + smoothBass * 0.18f))

    // 1. Deep obsidian -> ember crimson -> vibrant Otaku red base (bass expands glow)
    basePaint.shader = RadialGradient(
      w * 0.5f + driftX * 0.35f,
      h * (0.28f - smoothBass * 0.14f),
      maxOf(w, h) * (0.86f + smoothBass * 0.28f),
      intArrayOf(
        Color.parseColor("#FF7A7D"),
        Color.parseColor("#FF4245"),
        Color.parseColor("#881337"),
        Color.parseColor("#12080B")
      ),
      floatArrayOf(0f, 0.34f + smoothBass * 0.08f, 0.72f, 1f),
      Shader.TileMode.CLAMP
    )
    canvas.drawRect(0f, 0f, w, h, basePaint)

    // 2. Bass-driven magma lobe (left-center swell)
    blobPaintA.shader = RadialGradient(
      w * 0.30f + driftX,
      h * 0.72f + driftY * 0.6f,
      w * (0.44f + smoothBass * 0.28f),
      intArrayOf(
        Color.argb((190 + (smoothBass * 65f).toInt()).coerceIn(0, 255), 255, 78, 82),
        Color.argb(140, 225, 29, 72),
        Color.TRANSPARENT
      ),
      floatArrayOf(0f, 0.50f, 1f),
      Shader.TileMode.CLAMP
    )
    canvas.drawRect(0f, 0f, w, h, blobPaintA)

    // 3. Counter-drifting dark ruby depth lobe
    blobPaintB.shader = RadialGradient(
      w * 0.72f - driftX * 0.85f,
      h * 0.60f - driftY * 0.55f,
      w * (0.42f + smoothMid * 0.20f),
      intArrayOf(
        Color.argb(210, 16, 10, 14),
        Color.argb(125, 159, 18, 57),
        Color.TRANSPARENT
      ),
      floatArrayOf(0f, 0.52f, 1f),
      Shader.TileMode.CLAMP
    )
    canvas.drawRect(0f, 0f, w, h, blobPaintB)

    // 4. Mid-band traveling harmonic liquid speech waves (react directly to syllables & pitch)
    val steps = 28
    val stepX = w / steps.toFloat()
    val midAmp = h * (0.05f + smoothMid * 0.30f + smoothBass * 0.12f)
    val baselineA = h * (0.58f - smoothBass * 0.16f)
    val baselineB = h * (0.64f - smoothMid * 0.14f)

    wavePathA.reset()
    wavePathA.moveTo(0f, h)
    for (i in 0..steps) {
      val x = i * stepX
      val nx = i.toFloat() / steps.toFloat()
      val envelope = sin(nx * PI.toFloat())
      val y = baselineA -
        (sin(nx * 6.4f - t * 2.4f) * midAmp +
          sin(nx * 11.2f + t * 3.2f) * midAmp * (0.35f + smoothTreble * 0.45f)) * envelope
      wavePathA.lineTo(x, y)
    }
    wavePathA.lineTo(w, h)
    wavePathA.close()

    wavePaintA.shader = LinearGradient(
      0f,
      baselineA - midAmp,
      0f,
      h,
      intArrayOf(
        Color.argb((115 + (smoothMid * 115f).toInt()).coerceIn(0, 240), 255, 195, 198),
        Color.argb((145 + (smoothBass * 85f).toInt()).coerceIn(0, 235), 255, 66, 69),
        Color.argb(40, 127, 29, 29),
      ),
      floatArrayOf(0f, 0.45f, 1f),
      Shader.TileMode.CLAMP
    )
    canvas.drawPath(wavePathA, wavePaintA)

    wavePathB.reset()
    wavePathB.moveTo(0f, h)
    for (i in 0..steps) {
      val x = i * stepX
      val nx = i.toFloat() / steps.toFloat()
      val envelope = sin(nx * PI.toFloat())
      val y = baselineB -
        (cos(nx * 8.0f + t * 2.8f) * midAmp * 0.78f +
          sin(nx * 15.0f - t * 4.1f) * h * smoothTreble * 0.12f) * envelope
      wavePathB.lineTo(x, y)
    }
    wavePathB.lineTo(w, h)
    wavePathB.close()

    wavePaintB.shader = LinearGradient(
      0f,
      baselineB - midAmp,
      0f,
      h,
      intArrayOf(
        Color.argb((80 + (smoothTreble * 140f).toInt()).coerceIn(0, 230), 255, 255, 255),
        Color.argb(95, 255, 92, 96),
        Color.TRANSPARENT,
      ),
      floatArrayOf(0f, 0.42f, 1f),
      Shader.TileMode.CLAMP
    )
    canvas.drawPath(wavePathB, wavePaintB)

    // 5. Treble-driven consonant spark shimmer across upper fluid crest
    if (smoothTreble > 0.08f) {
      val sparkAlpha = (smoothTreble * 165f).toInt().coerceIn(0, 185)
      shimmerPaint.shader = RadialGradient(
        w * (0.5f + 0.28f * sin(t * 3.7f)),
        h * 0.34f,
        w * (0.26f + smoothTreble * 0.22f),
        intArrayOf(
          Color.argb(sparkAlpha, 255, 250, 250),
          Color.argb(sparkAlpha / 2, 255, 128, 132),
          Color.TRANSPARENT,
        ),
        floatArrayOf(0f, 0.48f, 1f),
        Shader.TileMode.CLAMP
      )
      canvas.drawRect(0f, 0f, w, h, shimmerPaint)
    }

    // 6. Glossy top glass reflection
    highlightPaint.shader = LinearGradient(
      0f,
      0f,
      0f,
      h * 0.50f,
      intArrayOf(
        Color.argb(145, 255, 255, 255),
        Color.argb(38, 255, 190, 192),
        Color.TRANSPARENT
      ),
      floatArrayOf(0f, 0.45f, 1f),
      Shader.TileMode.CLAMP
    )
    canvas.drawRect(0f, 0f, w, h * 0.50f, highlightPaint)

    canvas.restoreToCount(save)

    // 7. Dynamic reactive glass rim (brightens softly with voice energy)
    val strokeW = resources.displayMetrics.density * 1.15f
    rimPaint.strokeWidth = strokeW
    val topRimAlpha = (130 + (smoothEnergy * 95f).toInt()).coerceIn(130, 235)
    rimPaint.shader = LinearGradient(
      0f,
      0f,
      0f,
      h,
      intArrayOf(
        Color.argb(topRimAlpha, 255, 255, 255),
        Color.argb(145, 255, 66, 69)
      ),
      null,
      Shader.TileMode.CLAMP
    )
    val inset = strokeW / 2f
    canvas.drawRoundRect(inset, inset, w - inset, h - inset, radius, radius, rimPaint)
  }
}
