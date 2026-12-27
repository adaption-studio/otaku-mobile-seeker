package finance.otaku.wallet.assistant

import android.animation.Animator
import android.animation.AnimatorListenerAdapter
import android.animation.ValueAnimator
import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RadialGradient
import android.graphics.Shader
import android.view.View
import android.view.animation.DecelerateInterpolator
import kotlin.math.hypot
import kotlin.math.max

/**
 * Full-screen GPU-composited iridescent rainbow ripple played once when the
 * Otaku Assistant overlay is triggered (matches the soft dreamy wave sweep
 * before settling into the ambient red screen-edge glow).
 */
class NativeRainbowRippleView(context: Context) : View(context) {
  private val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    style = Paint.Style.FILL
  }
  private var animator: ValueAnimator? = null
  private var progress: Float = 0f

  init {
    visibility = GONE
    isClickable = false
    isFocusable = false
    importantForAccessibility = IMPORTANT_FOR_ACCESSIBILITY_NO
  }

  fun playRipple(durationMs: Long = 1150L) {
    animator?.cancel()
    progress = 0f
    visibility = VISIBLE
    invalidate()

    animator = ValueAnimator.ofFloat(0f, 1f).apply {
      duration = durationMs
      interpolator = DecelerateInterpolator(1.6f)
      addUpdateListener { anim ->
        progress = anim.animatedValue as Float
        invalidate()
      }
      addListener(object : AnimatorListenerAdapter() {
        override fun onAnimationEnd(animation: Animator) {
          visibility = GONE
          progress = 0f
        }

        override fun onAnimationCancel(animation: Animator) {
          visibility = GONE
          progress = 0f
        }
      })
      start()
    }
  }

  fun cancelRipple() {
    animator?.cancel()
    animator = null
    visibility = GONE
    progress = 0f
  }

  override fun onDetachedFromWindow() {
    cancelRipple()
    super.onDetachedFromWindow()
  }

  private fun smoothstep(edge0: Float, edge1: Float, x: Float): Float {
    val t = ((x - edge0) / (edge1 - edge0)).coerceIn(0f, 1f)
    return t * t * (3f - 2f * t)
  }

  private fun argbWithAlpha(alpha01: Float, r: Int, g: Int, b: Int): Int {
    val a = (alpha01.coerceIn(0f, 1f) * 255f).toInt()
    return Color.argb(a, r, g, b)
  }

  override fun onDraw(canvas: Canvas) {
    super.onDraw(canvas)
    val w = width.toFloat()
    val h = height.toFloat()
    if (w <= 0f || h <= 0f || visibility != VISIBLE) return

    val cx = w * 0.5f
    val cy = h * 1.04f
    val maxDist = hypot(w * 0.55f, h * 1.08f)

    // Wavefront travels smoothly from bottom-center past the top corners
    val centerNorm = -0.18f + 1.56f * progress
    val bandHalf = 0.34f
    val outerNorm = (centerNorm + bandHalf).coerceAtLeast(0.02f)
    val outerRadius = outerNorm * maxDist

    val fadeIn = smoothstep(0f, 0.16f, progress)
    val fadeOut = 1f - smoothstep(0.62f, 1f, progress)
    val masterAlpha = fadeIn * fadeOut * 0.54f
    if (masterAlpha <= 0.004f) return

    // Map 7 stops smoothly across [innerNorm..outerNorm]
    val innerNorm = (centerNorm - bandHalf).coerceAtLeast(0f)
    val span = max(outerNorm - innerNorm, 0.001f)
    val s0 = (innerNorm / outerNorm).coerceIn(0f, 0.92f)
    val s1 = ((innerNorm + span * 0.16f) / outerNorm).coerceIn(s0 + 0.01f, 0.94f)
    val s2 = ((innerNorm + span * 0.34f) / outerNorm).coerceIn(s1 + 0.01f, 0.96f)
    val s3 = ((innerNorm + span * 0.52f) / outerNorm).coerceIn(s2 + 0.01f, 0.97f)
    val s4 = ((innerNorm + span * 0.70f) / outerNorm).coerceIn(s3 + 0.01f, 0.985f)
    val s5 = ((innerNorm + span * 0.86f) / outerNorm).coerceIn(s4 + 0.008f, 0.995f)
    val s6 = 1f

    val colors = intArrayOf(
      Color.TRANSPARENT,
      argbWithAlpha(masterAlpha * 0.72f, 255, 115, 148), // Soft coral blush
      argbWithAlpha(masterAlpha * 0.92f, 184, 143, 255), // Lavender
      argbWithAlpha(masterAlpha * 1.00f, 100, 171, 255), // Sky blue
      argbWithAlpha(masterAlpha * 0.96f, 94, 235, 250),  // Aqua / cyan
      argbWithAlpha(masterAlpha * 0.84f, 134, 255, 184), // Luminous mint / lime
      Color.TRANSPARENT
    )
    val stops = floatArrayOf(s0, s1, s2, s3, s4, s5, s6)

    paint.shader = RadialGradient(
      cx,
      cy,
      outerRadius,
      colors,
      stops,
      Shader.TileMode.CLAMP
    )
    canvas.drawRect(0f, 0f, w, h, paint)
  }
}
