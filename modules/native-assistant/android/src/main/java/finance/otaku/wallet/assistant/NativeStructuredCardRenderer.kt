package finance.otaku.wallet.assistant

import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.ColorFilter
import android.graphics.LinearGradient
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.Path
import android.graphics.PixelFormat
import android.graphics.Shader
import android.graphics.Typeface
import android.graphics.drawable.Drawable
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.text.TextUtils
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import androidx.core.graphics.PathParser
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.util.Locale
import java.util.concurrent.Executors
import kotlin.math.abs

private class NativeTokenSparklineView(
  context: Context,
  private val points: List<Double>,
  private val lineColor: Int
) : View(context) {
  private val strokePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    color = lineColor
    style = Paint.Style.STROKE
    strokeWidth = context.resources.displayMetrics.density * 2.2f
    strokeCap = Paint.Cap.ROUND
    strokeJoin = Paint.Join.ROUND
  }
  private val fillPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    style = Paint.Style.FILL
  }
  private val linePath = Path()
  private val fillPath = Path()

  override fun onDraw(canvas: Canvas) {
    super.onDraw(canvas)
    if (points.size < 2) return
    val w = width.toFloat()
    val h = height.toFloat()
    if (w <= 0f || h <= 0f) return

    val padY = h * 0.12f
    val minV = points.minOrNull() ?: return
    val maxV = points.maxOrNull() ?: return
    val range = (maxV - minV).let { if (it <= 0.0) 1.0 else it }

    linePath.reset()
    fillPath.reset()

    points.forEachIndexed { idx, value ->
      val x = (idx.toFloat() / (points.size - 1).toFloat()) * w
      val norm = ((value - minV) / range).toFloat()
      val y = (h - padY) - norm * (h - padY * 2f)
      if (idx == 0) {
        linePath.moveTo(x, y)
        fillPath.moveTo(x, h)
        fillPath.lineTo(x, y)
      } else {
        linePath.lineTo(x, y)
        fillPath.lineTo(x, y)
      }
    }
    fillPath.lineTo(w, h)
    fillPath.close()

    fillPaint.shader = LinearGradient(
      0f,
      0f,
      0f,
      h,
      intArrayOf(
        Color.argb(72, Color.red(lineColor), Color.green(lineColor), Color.blue(lineColor)),
        Color.TRANSPARENT
      ),
      null,
      Shader.TileMode.CLAMP
    )
    canvas.drawPath(fillPath, fillPaint)
    canvas.drawPath(linePath, strokePaint)

    // Glowing chart tip dot matching TokenOverviewChatCard
    val lastVal = points.last()
    val lastNorm = ((lastVal - minV) / range).toFloat()
    val lastX = w - context.resources.displayMetrics.density * 4f
    val lastY = (h - padY) - lastNorm * (h - padY * 2f)
    val haloPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      color = Color.argb(80, Color.red(lineColor), Color.green(lineColor), Color.blue(lineColor))
      style = Paint.Style.FILL
    }
    val dotPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      color = lineColor
      style = Paint.Style.FILL
    }
    canvas.drawCircle(lastX, lastY, context.resources.displayMetrics.density * 7f, haloPaint)
    canvas.drawCircle(lastX, lastY, context.resources.displayMetrics.density * 3.5f, dotPaint)
  }
}

/**
 * Renders Otaku's structured AI output cards natively inside `OtakuVoiceInteractionSession`
 * matching the mobile `#1E1E1E` / `#252525` design system.
 */
object NativeStructuredCardRenderer {
  private val SURFACE_BG = Color.parseColor("#1E1E1E")
  private val INNER_PILL_BG = Color.parseColor("#252525")
  private val CARD_BORDER = Color.parseColor("#1AFFFFFF")
  private val TEXT_PRIMARY = Color.WHITE
  private val TEXT_SECONDARY = Color.parseColor("#9E9EA6")
  private val POSITIVE_GREEN = Color.parseColor("#30D158")
  private val POSITIVE_BG = Color.parseColor("#2630D158")
  private val NEGATIVE_RED = Color.parseColor("#FF453A")
  private val NEGATIVE_BG = Color.parseColor("#26FF453A")
  private val WARNING_AMBER = Color.parseColor("#FEBC2F")
  private val ACCENT_RED = Color.parseColor("#FF4245")
  private val ACCENT_BLUE = Color.parseColor("#3B82F6")
  private val SUBSCRIPT_DIGITS = charArrayOf('₀', '₁', '₂', '₃', '₄', '₅', '₆', '₇', '₈', '₉')

  // 24x24 vector icon paths matching in-app TokenOverviewChatCard (Globe, Telegram, X, Wallet)
  private const val GLOBE_ICON_PATH =
    "M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z"
  private const val TELEGRAM_ICON_PATH =
    "M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"
  private const val X_ICON_PATH =
    "M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"
  private const val WALLET_ICON_PATH =
    "M21 18v1c0 1.1-.9 2-2 2H5c-1.11 0-2-.9-2-2V5c0-1.1.89-2 2-2h14c1.1 0 2 .9 2 2v1h-9c-1.11 0-2 .9-2 2v8c0 1.1.89 2 2 2h9zm-9-2h10V8H12v8zm4-2.5c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5z"

  private fun createVectorDrawable(context: Context, pathData: String, sizeDp: Float, color: Int): Drawable {
    val sizePx = dp(context, sizeDp)
    val basePath = try {
      PathParser.createPathFromPathData(pathData)
    } catch (_: Exception) {
      Path()
    }
    val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      this.color = color
      style = Paint.Style.FILL
    }
    return object : Drawable() {
      override fun draw(canvas: Canvas) {
        val b = bounds
        if (b.width() <= 0 || b.height() <= 0) return
        val scale = minOf(b.width().toFloat() / 24f, b.height().toFloat() / 24f)
        val dx = b.left + (b.width() - 24f * scale) / 2f
        val dy = b.top + (b.height() - 24f * scale) / 2f
        val matrix = Matrix().apply {
          setScale(scale, scale)
          postTranslate(dx, dy)
        }
        val transformed = Path()
        basePath.transform(matrix, transformed)
        canvas.drawPath(transformed, paint)
      }
      override fun setAlpha(alpha: Int) { paint.alpha = alpha }
      override fun setColorFilter(cf: ColorFilter?) { paint.colorFilter = cf }
      @Deprecated("Deprecated in Java")
      override fun getOpacity(): Int = PixelFormat.TRANSLUCENT
      override fun getIntrinsicWidth(): Int = sizePx
      override fun getIntrinsicHeight(): Int = sizePx
    }
  }
  private val imageExecutor = Executors.newFixedThreadPool(2)
  private val mainHandler = Handler(Looper.getMainLooper())
  private val avatarCache = java.util.concurrent.ConcurrentHashMap<String, Bitmap>()

  fun render(context: Context, cardJson: String?, onOpenRoute: ((String) -> Unit)? = null): View? {
    if (cardJson.isNullOrBlank()) return null
    val json = try {
      JSONObject(cardJson)
    } catch (_: Exception) {
      return null
    }

    val type = json.optString("type", "")
    if (type.isBlank() || type == "conversation") return null

    return when (type) {
      "token_list" -> renderTokenList(context, json, onOpenRoute)
      "token_overview" -> renderTokenOverview(context, json, onOpenRoute)
      "token_comparison" -> renderTokenComparison(context, json)
      "portfolio_snapshot" -> renderPortfolioSnapshot(context, json, onOpenRoute)
      "wallet_preview" -> renderWalletPreview(context, json)
      "wallet_tx_history" -> renderWalletTxHistory(context, json)
      "swap_preview" -> renderSwapPreview(context, json)
      "prediction_market" -> renderPredictionMarket(context, json)
      "perp_market" -> renderPerpMarket(context, json)
      "nft_collection" -> renderNftCollection(context, json)
      "nft_item" -> renderNftItem(context, json)
      else -> null
    }
  }

  private fun dp(context: Context, value: Float): Int =
    TypedValue.applyDimension(
      TypedValue.COMPLEX_UNIT_DIP,
      value,
      context.resources.displayMetrics
    ).toInt()

  private fun makeCardContainer(context: Context): LinearLayout {
    val bg = GradientDrawable().apply {
      shape = GradientDrawable.RECTANGLE
      cornerRadius = dp(context, 24f).toFloat()
      setColor(SURFACE_BG)
      setStroke(dp(context, 1f), CARD_BORDER)
    }
    return LinearLayout(context).apply {
      orientation = LinearLayout.VERTICAL
      background = bg
      setPadding(dp(context, 14f), dp(context, 14f), dp(context, 14f), dp(context, 14f))
      layoutParams = LinearLayout.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.WRAP_CONTENT
      ).apply {
        bottomMargin = dp(context, 12f)
      }
    }
  }

  private fun makeText(
    context: Context,
    text: String,
    sp: Float = 13f,
    color: Int = TEXT_PRIMARY,
    bold: Boolean = false,
    maxLines: Int = 2
  ): TextView = TextView(context).apply {
    this.text = text
    setTextColor(color)
    setTextSize(TypedValue.COMPLEX_UNIT_SP, sp)
    if (bold) setTypeface(Typeface.DEFAULT, Typeface.BOLD)
    this.maxLines = maxLines
    ellipsize = TextUtils.TruncateAt.END
  }

  private fun makeChangePill(context: Context, pct: Double?): TextView {
    val value = pct ?: 0.0
    val positive = value >= 0.0
    val bg = GradientDrawable().apply {
      shape = GradientDrawable.RECTANGLE
      cornerRadius = dp(context, 8f).toFloat()
      setColor(if (positive) POSITIVE_BG else NEGATIVE_BG)
    }
    val label = String.format(Locale.US, "%s%.2f%%", if (positive) "+" else "", value)
    return TextView(context).apply {
      text = label
      background = bg
      setTextColor(if (positive) POSITIVE_GREEN else NEGATIVE_RED)
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
      setTypeface(Typeface.DEFAULT, Typeface.BOLD)
      setPadding(dp(context, 7f), dp(context, 3f), dp(context, 7f), dp(context, 3f))
    }
  }

  private fun makeStatCell(context: Context, label: String, value: String): LinearLayout {
    val bg = GradientDrawable().apply {
      shape = GradientDrawable.RECTANGLE
      cornerRadius = dp(context, 12f).toFloat()
      setColor(Color.parseColor("#1B1B1D"))
    }
    return LinearLayout(context).apply {
      orientation = LinearLayout.VERTICAL
      background = bg
      setPadding(dp(context, 10f), dp(context, 8f), dp(context, 10f), dp(context, 8f))
      layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
      addView(makeText(context, label, 11f, TEXT_SECONDARY, maxLines = 1))
      addView(makeText(context, value, 13f, TEXT_PRIMARY, bold = true, maxLines = 1))
    }
  }

  private fun toSubscriptNumber(n: Int): String =
    n.toString().map { ch ->
      val d = ch - '0'
      if (d in 0..9) SUBSCRIPT_DIGITS[d] else ch
    }.joinToString("")

  private fun formatUsd(value: Double?): String {
    if (value == null || value.isNaN() || value.isInfinite()) return "—"
    val absVal = abs(value)
    val sign = if (value < 0) "-" else ""
    return when {
      absVal >= 1_000_000_000.0 -> String.format(Locale.US, "%s$%.2fB", sign, absVal / 1_000_000_000.0)
      absVal >= 1_000_000.0 -> String.format(Locale.US, "%s$%.2fM", sign, absVal / 1_000_000.0)
      absVal >= 1_000.0 -> String.format(Locale.US, "%s$%.2fK", sign, absVal / 1_000.0)
      absVal >= 1.0 -> String.format(Locale.US, "%s$%.2f", sign, absVal)
      absVal >= 0.1 -> String.format(Locale.US, "%s$%.2f", sign, absVal)
      absVal >= 0.01 -> String.format(Locale.US, "%s$%.4f", sign, absVal).trimEnd('0').trimEnd('.')
      absVal > 0.0 -> {
        val plain = String.format(Locale.US, "%.12f", absVal)
        val frac = plain.substringAfter('.', "")
        val leadingZeros = frac.takeWhile { it == '0' }.length
        val sig = frac.drop(leadingZeros).take(3).trimEnd('0').ifEmpty { "0" }
        if (leadingZeros >= 3) {
          "${sign}$0.0${toSubscriptNumber(leadingZeros)}$sig"
        } else {
          String.format(Locale.US, "%s$%.4f", sign, absVal).trimEnd('0').trimEnd('.')
        }
      }
      else -> "$0.00"
    }
  }

  private fun optNullableDouble(obj: JSONObject, key: String): Double? {
    if (obj.isNull(key)) return null
    val v = obj.optDouble(key, Double.NaN)
    return if (v.isNaN()) null else v
  }

  private fun renderTokenList(
    context: Context,
    json: JSONObject,
    onOpenRoute: ((String) -> Unit)?
  ): View {
    val container = LinearLayout(context).apply {
      orientation = LinearLayout.VERTICAL
      layoutParams = LinearLayout.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.WRAP_CONTENT
      ).apply {
        bottomMargin = dp(context, 10f)
      }
    }
    val title = json.optString("title", "Solana Tokens")
    container.addView(
      makeText(context, title, 14.5f, TEXT_PRIMARY, bold = true, maxLines = 1).apply {
        setPadding(dp(context, 2f), 0, dp(context, 2f), dp(context, 8f))
      }
    )

    val tokens = json.optJSONArray("tokens") ?: JSONArray()
    val count = minOf(tokens.length(), 6)
    for (i in 0 until count) {
      val item = tokens.optJSONObject(i) ?: continue
      val mintAddress = item.optString("mintAddress", "")
      val ticker = item.optString("ticker", item.optString("symbol", "TOKEN"))
      val name = item.optString("name", ticker)
      val logoUrl = if (item.isNull("logoUrl")) null else item.optString("logoUrl", "")
      val mcap = optNullableDouble(item, "marketCapUsd")

      val row = LinearLayout(context).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
        background = GradientDrawable().apply {
          shape = GradientDrawable.RECTANGLE
          cornerRadius = dp(context, 16f).toFloat()
          setColor(INNER_PILL_BG)
        }
        setPadding(dp(context, 10f), dp(context, 9f), dp(context, 12f), dp(context, 9f))
        layoutParams = LinearLayout.LayoutParams(
          ViewGroup.LayoutParams.MATCH_PARENT,
          ViewGroup.LayoutParams.WRAP_CONTENT
        ).apply {
          if (i < count - 1) bottomMargin = dp(context, 8f)
        }
        if (onOpenRoute != null && mintAddress.length in 32..44) {
          isClickable = true
          setOnClickListener { onOpenRoute.invoke("token:$mintAddress") }
        }
      }

      row.addView(makeTokenAvatar(context, logoUrl, ticker, 34f))

      val left = LinearLayout(context).apply {
        orientation = LinearLayout.VERTICAL
        layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply {
          rightMargin = dp(context, 10f)
        }
      }
      left.addView(makeText(context, name, 13.5f, TEXT_PRIMARY, bold = true, maxLines = 1))
      val subRow = LinearLayout(context).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
      }
      subRow.addView(makeText(context, ticker, 11.5f, TEXT_SECONDARY, maxLines = 1))
      if (mcap != null && mcap > 0) {
        subRow.addView(
          makeText(context, "  MCAP ${formatUsd(mcap)}", 11f, WARNING_AMBER, bold = true, maxLines = 1)
        )
      }
      left.addView(subRow)
      row.addView(left)

      val right = LinearLayout(context).apply {
        orientation = LinearLayout.VERTICAL
        gravity = Gravity.END
        layoutParams = LinearLayout.LayoutParams(
          ViewGroup.LayoutParams.WRAP_CONTENT,
          ViewGroup.LayoutParams.WRAP_CONTENT
        )
        setPadding(dp(context, 4f), 0, dp(context, 2f), 0)
      }
      val price = optNullableDouble(item, "priceUsd")
      val change = optNullableDouble(item, "priceChange24h")
      right.addView(
        makeText(context, formatUsd(price), 13.5f, TEXT_PRIMARY, bold = true, maxLines = 1).apply {
          ellipsize = null
          setSingleLine(true)
        }
      )
      if (change != null) {
        val pos = change >= 0.0
        right.addView(
          makeText(
            context,
            String.format(Locale.US, "%s%.2f%%", if (pos) "+" else "", change),
            11.5f,
            if (pos) POSITIVE_GREEN else NEGATIVE_RED,
            bold = true,
            maxLines = 1
          ).apply {
            setPadding(0, dp(context, 2f), 0, 0)
          }
        )
      }
      row.addView(right)
      container.addView(row)
    }
    return container
  }

  private fun makeInlineStatPill(
    context: Context,
    label: String,
    value: String,
    valueColor: Int = TEXT_PRIMARY,
    bgColor: Int = INNER_PILL_BG,
    borderColor: Int? = null,
    labelColor: Int = TEXT_SECONDARY
  ): LinearLayout {
    val bg = GradientDrawable().apply {
      shape = GradientDrawable.RECTANGLE
      cornerRadius = dp(context, 12f).toFloat()
      setColor(bgColor)
      if (borderColor != null) {
        setStroke(dp(context, 1f), borderColor)
      }
    }
    return LinearLayout(context).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.CENTER
      background = bg
      setPadding(dp(context, 10f), dp(context, 9f), dp(context, 10f), dp(context, 9f))
      layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
      addView(
        makeText(context, label, 11f, labelColor, bold = true, maxLines = 1).apply {
          gravity = Gravity.CENTER
        }
      )
      addView(
        makeText(context, value, 13.5f, valueColor, bold = true, maxLines = 1).apply {
          gravity = Gravity.CENTER
          setPadding(0, dp(context, 3f), 0, 0)
        }
      )
    }
  }

  private fun makeTokenAvatar(context: Context, logoUrl: String?, ticker: String, sizeDp: Float = 34f): View {
    val sizePx = dp(context, sizeDp)
    val bg = GradientDrawable().apply {
      shape = GradientDrawable.OVAL
      setColor(Color.parseColor("#2C2C30"))
    }
    val container = android.widget.FrameLayout(context).apply {
      background = bg
      clipToOutline = true
      layoutParams = LinearLayout.LayoutParams(sizePx, sizePx).apply {
        rightMargin = dp(context, 10f)
      }
    }
    val fallbackText = TextView(context).apply {
      text = ticker.take(2).uppercase(Locale.US)
      setTextColor(Color.WHITE)
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
      setTypeface(Typeface.DEFAULT, Typeface.BOLD)
      gravity = Gravity.CENTER
      layoutParams = android.widget.FrameLayout.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.MATCH_PARENT
      )
    }
    val img = ImageView(context).apply {
      scaleType = ImageView.ScaleType.CENTER_CROP
      visibility = View.GONE
      layoutParams = android.widget.FrameLayout.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.MATCH_PARENT
      )
    }
    container.addView(fallbackText)
    container.addView(img)

    if (!logoUrl.isNullOrBlank() && logoUrl.startsWith("https://")) {
      val cached = avatarCache[logoUrl]
      if (cached != null) {
        img.setImageBitmap(cached)
        img.visibility = View.VISIBLE
        fallbackText.visibility = View.GONE
      } else {
        imageExecutor.execute {
          try {
            val conn = (URL(logoUrl).openConnection() as HttpURLConnection).apply {
              connectTimeout = 4000
              readTimeout = 4000
              instanceFollowRedirects = true
            }
            conn.inputStream.use { stream ->
              val bmp = BitmapFactory.decodeStream(stream)
              if (bmp != null) {
                avatarCache[logoUrl] = bmp
                mainHandler.post {
                  img.setImageBitmap(bmp)
                  img.visibility = View.VISIBLE
                  fallbackText.visibility = View.GONE
                }
              }
            }
          } catch (_: Exception) {
            // Keep clean letter avatar fallback
          }
        }
      }
    }
    return container
  }

  private fun openSafeHttpsUrl(context: Context, rawUrl: String?) {
    if (rawUrl.isNullOrBlank() || !rawUrl.startsWith("https://")) return
    try {
      val intent = Intent(Intent.ACTION_VIEW, Uri.parse(rawUrl)).apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      context.startActivity(intent)
    } catch (_: Exception) {
      // ignore invalid external link
    }
  }

  private fun optCleanString(obj: JSONObject, key: String, fallback: String = "N/A"): String {
    if (obj.isNull(key)) return fallback
    val v = obj.optString(key, "").trim()
    return if (v.isEmpty() || v.equals("null", ignoreCase = true)) fallback else v
  }

  private fun renderTokenOverview(
    context: Context,
    json: JSONObject,
    onOpenRoute: ((String) -> Unit)?
  ): View {
    val container = makeCardContainer(context)
    val mintAddress = json.optString("mintAddress", "")
    val ticker = json.optString("ticker", "TOKEN")
    val name = json.optString("name", ticker)
    val logoUrl = if (json.isNull("logoUrl")) null else json.optString("logoUrl", "")
    val change = optNullableDouble(json, "priceChange24h")
    val isPositive = (change ?: 0.0) >= 0.0
    val changeColor = if (isPositive) POSITIVE_GREEN else NEGATIVE_RED

    // 1. Chart Section at top (1:1 with old mobile TokenInfoCard.tsx)
    val rawChart = json.optJSONArray("chartData")
    if (rawChart != null && rawChart.length() >= 2) {
      val values = ArrayList<Double>(rawChart.length())
      for (i in 0 until rawChart.length()) {
        val pt = rawChart.optJSONObject(i) ?: continue
        val v = pt.optDouble("value", Double.NaN)
        if (!v.isNaN() && !v.isInfinite()) {
          values.add(v)
        }
      }
      if (values.size >= 2) {
        val sparkline = NativeTokenSparklineView(context, values, changeColor).apply {
          layoutParams = LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            dp(context, 118f)
          ).apply {
            bottomMargin = dp(context, 12f)
          }
        }
        container.addView(sparkline)
      }
    }

    // 2. Token Header Info (Avatar + Name/Ticker | Price + 24h Change)
    val header = LinearLayout(context).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER_VERTICAL
      if (onOpenRoute != null && mintAddress.length in 32..44) {
        isClickable = true
        setOnClickListener { onOpenRoute.invoke("token:$mintAddress") }
      }
    }
    header.addView(makeTokenAvatar(context, logoUrl, ticker, 34f))

    val left = LinearLayout(context).apply {
      orientation = LinearLayout.VERTICAL
      layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply {
        rightMargin = dp(context, 8f)
      }
    }
    left.addView(makeText(context, name, 14.5f, TEXT_PRIMARY, bold = true, maxLines = 1))
    left.addView(makeText(context, ticker, 12f, TEXT_SECONDARY, maxLines = 1))
    header.addView(left)

    val right = LinearLayout(context).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.END
    }
    right.addView(makeText(context, formatUsd(optNullableDouble(json, "priceUsd")), 15f, TEXT_PRIMARY, bold = true, maxLines = 1))
    if (change != null) {
      val changeLabel = String.format(Locale.US, "%s%.2f%%", if (isPositive) "+" else "", change)
      right.addView(makeText(context, changeLabel, 12f, changeColor, bold = true, maxLines = 1))
    }
    header.addView(right)
    container.addView(header)

    // Optional Security Badge pill
    val secLevel = optCleanString(json, "securityLevel", "")
    val secLabel = optCleanString(json, "securityLabel", "")
    if (secLevel.isNotEmpty() || secLabel.isNotEmpty()) {
      val badgeColor = when (secLevel.lowercase(Locale.US)) {
        "verified" -> Color.parseColor("#FFCC00")
        "healthy" -> POSITIVE_GREEN
        "low" -> WARNING_AMBER
        "whale" -> ACCENT_BLUE
        "rug" -> NEGATIVE_RED
        else -> TEXT_PRIMARY
      }
      val pillText = if (secLabel.isNotEmpty()) secLabel else secLevel.replaceFirstChar { it.uppercase(Locale.US) }
      val badgePill = LinearLayout(context).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
        background = GradientDrawable().apply {
          shape = GradientDrawable.RECTANGLE
          cornerRadius = dp(context, 99f).toFloat()
          setColor(Color.parseColor("#1A1A1D"))
        }
        setPadding(dp(context, 10f), dp(context, 5f), dp(context, 10f), dp(context, 5f))
        layoutParams = LinearLayout.LayoutParams(
          ViewGroup.LayoutParams.WRAP_CONTENT,
          ViewGroup.LayoutParams.WRAP_CONTENT
        ).apply { topMargin = dp(context, 8f) }
        addView(makeText(context, "● ", 10f, badgeColor, bold = true, maxLines = 1))
        addView(makeText(context, pillText, 11.5f, TEXT_PRIMARY, bold = true, maxLines = 1))
      }
      container.addView(badgePill)
    }

    // 3. Exact 3x3 Inline Pill Stats Grid matching old mobile TokenInfoCard.tsx
    val rawAudit = optCleanString(json, "audit", "N/A").lowercase(Locale.US)
    val auditDisplay = when (rawAudit) {
      "pass" -> "Pass"
      "warn" -> "Warn"
      "fail" -> "Fail"
      else -> "N/A"
    }
    val auditColor = when (rawAudit) {
      "pass" -> POSITIVE_GREEN
      "warn" -> WARNING_AMBER
      "fail" -> NEGATIVE_RED
      else -> TEXT_PRIMARY
    }

    fun makeStatsRow(topDp: Float, a: View, b: View, c: View): LinearLayout =
      LinearLayout(context).apply {
        orientation = LinearLayout.HORIZONTAL
        layoutParams = LinearLayout.LayoutParams(
          ViewGroup.LayoutParams.MATCH_PARENT,
          ViewGroup.LayoutParams.WRAP_CONTENT
        ).apply { topMargin = dp(context, topDp) }
        addView(a)
        addView(View(context).apply { layoutParams = LinearLayout.LayoutParams(dp(context, 6f), 1) })
        addView(b)
        addView(View(context).apply { layoutParams = LinearLayout.LayoutParams(dp(context, 6f), 1) })
        addView(c)
      }

    container.addView(
      makeStatsRow(
        10f,
        makeInlineStatPill(context, "Mcap", formatUsd(optNullableDouble(json, "marketCapUsd"))),
        makeInlineStatPill(context, "Liq", formatUsd(optNullableDouble(json, "liquidityUsd"))),
        makeInlineStatPill(context, "Vol", formatUsd(optNullableDouble(json, "volume24hUsd")))
      )
    )
    container.addView(
      makeStatsRow(
        6f,
        makeInlineStatPill(context, "Dex", optCleanString(json, "dexPaid")),
        makeInlineStatPill(context, "Insider", optCleanString(json, "insidersPct")),
        makeInlineStatPill(context, "Dev", optCleanString(json, "devHoldingsPct"))
      )
    )
    container.addView(
      makeStatsRow(
        6f,
        makeInlineStatPill(context, "Top 10", optCleanString(json, "top10HoldersPct")),
        makeInlineStatPill(context, "Holders", optCleanString(json, "holderCount")),
        makeInlineStatPill(context, "Audit", auditDisplay, auditColor)
      )
    )

    // 4. Bottom Actions Row (Website / TG / X + Crimson "Get" button matching old mobile TokenInfoCard.tsx)
    val actionsRow = LinearLayout(context).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER_VERTICAL
      layoutParams = LinearLayout.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.WRAP_CONTENT
      ).apply { topMargin = dp(context, 12f) }
    }

    fun makeSecondaryIconBtn(iconPath: String, desc: String, url: String): ImageView = ImageView(context).apply {
      setImageDrawable(createVectorDrawable(context, iconPath, 18f, Color.parseColor("#CCCCCC")))
      scaleType = ImageView.ScaleType.CENTER
      contentDescription = desc
      background = GradientDrawable().apply {
        shape = GradientDrawable.RECTANGLE
        cornerRadius = dp(context, 12f).toFloat()
        setColor(INNER_PILL_BG)
      }
      layoutParams = LinearLayout.LayoutParams(dp(context, 42f), dp(context, 40f)).apply {
        rightMargin = dp(context, 8f)
      }
      isClickable = true
      setOnClickListener { openSafeHttpsUrl(context, url) }
    }

    val webUrl = optCleanString(json, "websiteUrl", "")
    val tgUrl = optCleanString(json, "telegramUrl", "")
    val xUrl = optCleanString(json, "twitterUrl", "")
    if (webUrl.startsWith("https://")) actionsRow.addView(makeSecondaryIconBtn(GLOBE_ICON_PATH, "Website", webUrl))
    if (tgUrl.startsWith("https://")) actionsRow.addView(makeSecondaryIconBtn(TELEGRAM_ICON_PATH, "Telegram", tgUrl))
    if (xUrl.startsWith("https://")) actionsRow.addView(makeSecondaryIconBtn(X_ICON_PATH, "X", xUrl))

    val getBtn = LinearLayout(context).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER
      background = GradientDrawable().apply {
        shape = GradientDrawable.RECTANGLE
        cornerRadius = dp(context, 12f).toFloat()
        setColor(ACCENT_RED)
      }
      layoutParams = LinearLayout.LayoutParams(0, dp(context, 40f), 1f)
      isClickable = true
      setOnClickListener {
        if (onOpenRoute != null && mintAddress.length in 32..44) {
          onOpenRoute.invoke("token:$mintAddress")
        }
      }
      addView(
        ImageView(context).apply {
          setImageDrawable(createVectorDrawable(context, WALLET_ICON_PATH, 16f, Color.WHITE))
          scaleType = ImageView.ScaleType.CENTER
          layoutParams = LinearLayout.LayoutParams(dp(context, 18f), dp(context, 18f)).apply {
            rightMargin = dp(context, 6f)
          }
        }
      )
      addView(makeText(context, "Get", 13.5f, Color.WHITE, bold = true, maxLines = 1))
    }
    actionsRow.addView(getBtn)
    container.addView(actionsRow)

    return container
  }

  private fun renderTokenComparison(context: Context, json: JSONObject): View {
    val container = makeCardContainer(context)
    container.addView(
      makeText(context, "Token Comparison", 14.5f, TEXT_PRIMARY, bold = true, maxLines = 1).apply {
        setPadding(0, 0, 0, dp(context, 10f))
      }
    )

    fun makeSideColumn(token: JSONObject): LinearLayout {
      val col = LinearLayout(context).apply {
        orientation = LinearLayout.VERTICAL
        background = GradientDrawable().apply {
          shape = GradientDrawable.RECTANGLE
          cornerRadius = dp(context, 14f).toFloat()
          setColor(Color.parseColor("#1A1A1D"))
        }
        setPadding(dp(context, 10f), dp(context, 10f), dp(context, 10f), dp(context, 10f))
        layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
      }
      val ticker = token.optString("ticker", "TOKEN")
      val logoUrl = if (token.isNull("logoUrl")) null else token.optString("logoUrl", "")
      val hdr = LinearLayout(context).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
      }
      hdr.addView(makeTokenAvatar(context, logoUrl, ticker, 24f))
      hdr.addView(makeText(context, ticker, 13.5f, TEXT_PRIMARY, bold = true, maxLines = 1))
      col.addView(hdr)

      col.addView(
        makeText(context, formatUsd(optNullableDouble(token, "priceUsd")), 14f, TEXT_PRIMARY, bold = true, maxLines = 1).apply {
          setPadding(0, dp(context, 6f), 0, dp(context, 2f))
        }
      )
      val pct = optNullableDouble(token, "priceChange24h")
      if (pct != null) {
        val pos = pct >= 0.0
        col.addView(
          makeText(
            context,
            String.format(Locale.US, "%s%.2f%%", if (pos) "+" else "", pct),
            11.5f,
            if (pos) POSITIVE_GREEN else NEGATIVE_RED,
            bold = true,
            maxLines = 1
          )
        )
      }
      col.addView(
        makeText(context, "MC: ${formatUsd(optNullableDouble(token, "marketCapUsd"))}", 11f, TEXT_SECONDARY, maxLines = 1).apply {
          setPadding(0, dp(context, 6f), 0, 0)
        }
      )
      col.addView(makeText(context, "Vol: ${formatUsd(optNullableDouble(token, "volume24hUsd"))}", 11f, TEXT_SECONDARY, maxLines = 1))
      col.addView(makeText(context, "Liq: ${formatUsd(optNullableDouble(token, "liquidityUsd"))}", 11f, TEXT_SECONDARY, maxLines = 1))
      return col
    }

    val row = LinearLayout(context).apply { orientation = LinearLayout.HORIZONTAL }
    val tokenA = json.optJSONObject("tokenA")
    val tokenB = json.optJSONObject("tokenB")
    if (tokenA != null) row.addView(makeSideColumn(tokenA))
    row.addView(View(context).apply { layoutParams = LinearLayout.LayoutParams(dp(context, 8f), 1) })
    if (tokenB != null) row.addView(makeSideColumn(tokenB))
    container.addView(row)

    val winner = optCleanString(json, "winnerTicker", "")
    val verdict = optCleanString(json, "verdict", "")
    if (winner.isNotEmpty() || verdict.isNotEmpty()) {
      val verdictBox = LinearLayout(context).apply {
        orientation = LinearLayout.VERTICAL
        background = GradientDrawable().apply {
          shape = GradientDrawable.RECTANGLE
          cornerRadius = dp(context, 12f).toFloat()
          setColor(Color.parseColor("#1A1A1D"))
        }
        setPadding(dp(context, 10f), dp(context, 8f), dp(context, 10f), dp(context, 8f))
        layoutParams = LinearLayout.LayoutParams(
          ViewGroup.LayoutParams.MATCH_PARENT,
          ViewGroup.LayoutParams.WRAP_CONTENT
        ).apply { topMargin = dp(context, 8f) }
      }
      if (winner.isNotEmpty()) {
        verdictBox.addView(makeText(context, "Winner: $winner", 12f, POSITIVE_GREEN, bold = true, maxLines = 1))
      }
      if (verdict.isNotEmpty()) {
        verdictBox.addView(makeText(context, verdict, 12f, TEXT_SECONDARY, maxLines = 3))
      }
      container.addView(verdictBox)
    }
    return container
  }

  private fun renderPortfolioSnapshot(
    context: Context,
    json: JSONObject,
    onOpenRoute: ((String) -> Unit)?
  ): View {
    val container = makeCardContainer(context)
    container.addView(makeText(context, "Portfolio Overview", 12f, TEXT_SECONDARY, maxLines = 1))
    val headerRow = LinearLayout(context).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER_VERTICAL
      setPadding(0, dp(context, 2f), 0, dp(context, 10f))
    }
    headerRow.addView(
      makeText(context, formatUsd(optNullableDouble(json, "totalValueUsd")), 20f, TEXT_PRIMARY, bold = true, maxLines = 1).apply {
        layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
      }
    )
    val pct = optNullableDouble(json, "change24hPct")
    if (pct != null) headerRow.addView(makeChangePill(context, pct))
    container.addView(headerRow)

    val allocations = json.optJSONArray("allocations") ?: json.optJSONArray("holdings") ?: JSONArray()
    if (allocations.length() > 0) {
      // Segmented allocation bar
      val bar = LinearLayout(context).apply {
        orientation = LinearLayout.HORIZONTAL
        layoutParams = LinearLayout.LayoutParams(
          ViewGroup.LayoutParams.MATCH_PARENT,
          dp(context, 8f)
        ).apply { bottomMargin = dp(context, 10f) }
      }
      val count = minOf(allocations.length(), 5)
      for (i in 0 until count) {
        val a = allocations.optJSONObject(i) ?: continue
        val weight = maxOf(0.05f, a.optDouble("percentage", 20.0).toFloat())
        val rawColor = optCleanString(a, "color", "#FF4245")
        val segColor = try { Color.parseColor(rawColor) } catch (_: Exception) { ACCENT_RED }
        bar.addView(
          View(context).apply {
            background = GradientDrawable().apply {
              shape = GradientDrawable.RECTANGLE
              cornerRadius = dp(context, 4f).toFloat()
              setColor(segColor)
            }
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, weight).apply {
              if (i < count - 1) rightMargin = dp(context, 3f)
            }
          }
        )
      }
      container.addView(bar)

      for (i in 0 until count) {
        val a = allocations.optJSONObject(i) ?: continue
        val rawColor = optCleanString(a, "color", "#FF4245")
        val dotColor = try { Color.parseColor(rawColor) } catch (_: Exception) { ACCENT_RED }
        val row = LinearLayout(context).apply {
          orientation = LinearLayout.HORIZONTAL
          gravity = Gravity.CENTER_VERTICAL
          setPadding(0, dp(context, 4f), 0, dp(context, 4f))
        }
        row.addView(
          View(context).apply {
            background = GradientDrawable().apply {
              shape = GradientDrawable.OVAL
              setColor(dotColor)
            }
            layoutParams = LinearLayout.LayoutParams(dp(context, 8f), dp(context, 8f)).apply {
              rightMargin = dp(context, 8f)
            }
          }
        )
        val sym = a.optString("symbol", "TOKEN")
        val allocPct = optNullableDouble(a, "percentage")
        val label = if (allocPct != null) "$sym (${String.format(Locale.US, "%.1f%%", allocPct)})" else sym
        row.addView(
          makeText(context, label, 13f, TEXT_PRIMARY, bold = true, maxLines = 1).apply {
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
          }
        )
        row.addView(makeText(context, formatUsd(optNullableDouble(a, "valueUsd")), 13f, TEXT_SECONDARY, bold = true, maxLines = 1))
        container.addView(row)
      }
    } else {
      container.addView(makeText(context, "No funded token positions yet.", 12.5f, TEXT_SECONDARY, maxLines = 1))
    }

    if (onOpenRoute != null) {
      val openBtn = TextView(context).apply {
        text = "Open Portfolio"
        setTextColor(Color.WHITE)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
        setTypeface(Typeface.DEFAULT, Typeface.BOLD)
        gravity = Gravity.CENTER
        background = GradientDrawable().apply {
          shape = GradientDrawable.RECTANGLE
          cornerRadius = dp(context, 12f).toFloat()
          setColor(ACCENT_RED)
        }
        layoutParams = LinearLayout.LayoutParams(
          ViewGroup.LayoutParams.MATCH_PARENT,
          dp(context, 36f)
        ).apply { topMargin = dp(context, 10f) }
        isClickable = true
        setOnClickListener { onOpenRoute.invoke("portfolio") }
      }
      container.addView(openBtn)
    }
    return container
  }

  private fun renderWalletPreview(context: Context, json: JSONObject): View {
    val container = makeCardContainer(context)
    val domain = optCleanString(json, "domainName", "")
    val addr = json.optString("address", "")
    val shortAddr = if (addr.length > 10) "${addr.take(4)}…${addr.takeLast(4)}" else addr
    val title = if (domain.isNotEmpty()) domain else shortAddr

    val header = LinearLayout(context).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER_VERTICAL
    }
    header.addView(makeTokenAvatar(context, null, title.take(2), 32f))
    val titleCol = LinearLayout(context).apply {
      orientation = LinearLayout.VERTICAL
      layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
    }
    titleCol.addView(makeText(context, title, 14.5f, TEXT_PRIMARY, bold = true, maxLines = 1))
    if (domain.isNotEmpty() && shortAddr.isNotEmpty()) {
      titleCol.addView(makeText(context, shortAddr, 11.5f, TEXT_SECONDARY, maxLines = 1))
    } else {
      titleCol.addView(makeText(context, "Solana Wallet", 11.5f, TEXT_SECONDARY, maxLines = 1))
    }
    header.addView(titleCol)
    container.addView(header)

    val statsRow = LinearLayout(context).apply {
      orientation = LinearLayout.HORIZONTAL
      layoutParams = LinearLayout.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.WRAP_CONTENT
      ).apply { topMargin = dp(context, 10f) }
    }
    statsRow.addView(
      makeInlineStatPill(
        context = context,
        label = "Total Balance",
        value = formatUsd(optNullableDouble(json, "totalValueUsd")),
        valueColor = POSITIVE_GREEN,
        bgColor = Color.parseColor("#14261B"),
        borderColor = Color.parseColor("#4030D158"),
        labelColor = Color.parseColor("#8CE9A5")
      )
    )
    statsRow.addView(View(context).apply { layoutParams = LinearLayout.LayoutParams(dp(context, 8f), 1) })
    statsRow.addView(
      makeInlineStatPill(
        context = context,
        label = "SOL Balance",
        value = "${String.format(Locale.US, "%.4f", optNullableDouble(json, "solBalance") ?: 0.0)} SOL",
        valueColor = Color.parseColor("#C084FC"),
        bgColor = Color.parseColor("#201733"),
        borderColor = Color.parseColor("#4D9945FF"),
        labelColor = Color.parseColor("#D8B4FE")
      )
    )
    container.addView(statsRow)

    val holdings = json.optJSONArray("holdings") ?: JSONArray()
    if (holdings.length() > 0) {
      container.addView(
        makeText(context, "Holdings", 11.5f, TEXT_SECONDARY, bold = true, maxLines = 1).apply {
          setPadding(0, dp(context, 10f), 0, dp(context, 4f))
        }
      )
      val count = minOf(holdings.length(), 5)
      for (i in 0 until count) {
        val h = holdings.optJSONObject(i) ?: continue
        val sym = h.optString("symbol", "TOKEN")
        val logo = if (h.isNull("logoUrl")) null else h.optString("logoUrl", "")
        val row = LinearLayout(context).apply {
          orientation = LinearLayout.HORIZONTAL
          gravity = Gravity.CENTER_VERTICAL
          setPadding(0, dp(context, 5f), 0, dp(context, 5f))
        }
        row.addView(makeTokenAvatar(context, logo, sym, 24f))
        val col = LinearLayout(context).apply {
          orientation = LinearLayout.VERTICAL
          layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
        }
        col.addView(makeText(context, sym, 13f, TEXT_PRIMARY, bold = true, maxLines = 1))
        col.addView(makeText(context, h.optString("amount", "0"), 11f, TEXT_SECONDARY, maxLines = 1))
        row.addView(col)
        row.addView(makeText(context, formatUsd(optNullableDouble(h, "valueUsd")), 13f, TEXT_PRIMARY, bold = true, maxLines = 1))
        container.addView(row)
      }
    }

    val activity = json.optJSONArray("recentActivity") ?: JSONArray()
    if (activity.length() > 0) {
      container.addView(
        makeText(context, "Recent Activity", 11.5f, TEXT_SECONDARY, bold = true, maxLines = 1).apply {
          setPadding(0, dp(context, 8f), 0, dp(context, 4f))
        }
      )
      val count = minOf(activity.length(), 3)
      for (i in 0 until count) {
        val act = activity.optJSONObject(i) ?: continue
        val actRow = LinearLayout(context).apply {
          orientation = LinearLayout.HORIZONTAL
          gravity = Gravity.CENTER_VERTICAL
          setPadding(0, dp(context, 4f), 0, dp(context, 4f))
        }
        actRow.addView(
          makeText(context, act.optString("activityType", "TX").uppercase(Locale.US), 10.5f, ACCENT_RED, bold = true, maxLines = 1).apply {
            setPadding(0, 0, dp(context, 8f), 0)
          }
        )
        actRow.addView(
          makeText(context, act.optString("description", ""), 12f, TEXT_PRIMARY, maxLines = 1).apply {
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
          }
        )
        actRow.addView(makeText(context, act.optString("timeAgo", ""), 11f, TEXT_SECONDARY, maxLines = 1))
        container.addView(actRow)
      }
    }

    return container
  }

  private fun renderWalletTxHistory(context: Context, json: JSONObject): View {
    val container = makeCardContainer(context)
    container.addView(
      makeText(context, "Recent Transactions", 14.5f, TEXT_PRIMARY, bold = true, maxLines = 1).apply {
        setPadding(0, 0, 0, dp(context, 8f))
      }
    )
    val txs = json.optJSONArray("transactions") ?: JSONArray()
    val count = minOf(txs.length(), 5)
    for (i in 0 until count) {
      val tx = txs.optJSONObject(i) ?: continue
      val row = LinearLayout(context).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
        background = GradientDrawable().apply {
          shape = GradientDrawable.RECTANGLE
          cornerRadius = dp(context, 10f).toFloat()
          setColor(Color.parseColor("#1A1A1D"))
        }
        setPadding(dp(context, 10f), dp(context, 8f), dp(context, 10f), dp(context, 8f))
        layoutParams = LinearLayout.LayoutParams(
          ViewGroup.LayoutParams.MATCH_PARENT,
          ViewGroup.LayoutParams.WRAP_CONTENT
        ).apply { bottomMargin = dp(context, 6f) }
      }
      val col = LinearLayout(context).apply {
        orientation = LinearLayout.VERTICAL
        layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
      }
      col.addView(makeText(context, tx.optString("txType", "TX").uppercase(Locale.US), 11.5f, TEXT_PRIMARY, bold = true, maxLines = 1))
      col.addView(makeText(context, tx.optString("description", ""), 12f, TEXT_SECONDARY, maxLines = 2))
      row.addView(col)
      val status = tx.optString("status", "confirmed").lowercase(Locale.US)
      row.addView(
        makeText(
          context,
          if (status == "failed") "Failed" else "Confirmed",
          11f,
          if (status == "failed") NEGATIVE_RED else POSITIVE_GREEN,
          bold = true,
          maxLines = 1
        )
      )
      container.addView(row)
    }
    return container
  }

  private fun renderSwapPreview(context: Context, json: JSONObject): View {
    val container = makeCardContainer(context)
    container.addView(makeText(context, "Jupiter Swap Preview", 12f, TEXT_SECONDARY, bold = true, maxLines = 1))

    val pairRow = LinearLayout(context).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER_VERTICAL
      background = GradientDrawable().apply {
        shape = GradientDrawable.RECTANGLE
        cornerRadius = dp(context, 12f).toFloat()
        setColor(Color.parseColor("#1A1A1D"))
      }
      setPadding(dp(context, 12f), dp(context, 10f), dp(context, 12f), dp(context, 10f))
      layoutParams = LinearLayout.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.WRAP_CONTENT
      ).apply { topMargin = dp(context, 8f) }
    }
    pairRow.addView(
      makeText(context, "${json.optString("inputAmount")} ${json.optString("inputSymbol")}", 14.5f, TEXT_PRIMARY, bold = true, maxLines = 1).apply {
        layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
      }
    )
    pairRow.addView(makeText(context, " → ", 14.5f, ACCENT_RED, bold = true, maxLines = 1))
    pairRow.addView(
      makeText(context, "${json.optString("estimatedOutputAmount")} ${json.optString("outputSymbol")}", 14.5f, POSITIVE_GREEN, bold = true, maxLines = 1)
    )
    container.addView(pairRow)

    val rate = optCleanString(json, "rateLabel", "N/A")
    val impact = optCleanString(json, "priceImpactPct", "N/A")
    val statsRow = LinearLayout(context).apply {
      orientation = LinearLayout.HORIZONTAL
      layoutParams = LinearLayout.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.WRAP_CONTENT
      ).apply { topMargin = dp(context, 8f) }
    }
    statsRow.addView(makeInlineStatPill(context, "Rate", rate))
    statsRow.addView(View(context).apply { layoutParams = LinearLayout.LayoutParams(dp(context, 6f), 1) })
    statsRow.addView(makeInlineStatPill(context, "Impact", impact))
    container.addView(statsRow)
    return container
  }

  private fun renderPredictionMarket(context: Context, json: JSONObject): View {
    val container = makeCardContainer(context)
    val category = optCleanString(json, "category", "")
    if (category.isNotEmpty()) {
      container.addView(makeText(context, category.uppercase(Locale.US), 10.5f, ACCENT_RED, bold = true, maxLines = 1))
    }
    container.addView(
      makeText(context, json.optString("title", "Prediction Market"), 14.5f, TEXT_PRIMARY, bold = true, maxLines = 2).apply {
        setPadding(0, dp(context, 2f), 0, dp(context, 8f))
      }
    )
    val outcomes = json.optJSONArray("outcomes") ?: JSONArray()
    val count = minOf(outcomes.length(), 4)
    for (i in 0 until count) {
      val outcome = outcomes.optJSONObject(i) ?: continue
      val prob = outcome.optDouble("probabilityPct", 0.0).coerceIn(0.0, 100.0)
      val row = LinearLayout(context).apply {
        orientation = LinearLayout.VERTICAL
        background = GradientDrawable().apply {
          shape = GradientDrawable.RECTANGLE
          cornerRadius = dp(context, 10f).toFloat()
          setColor(Color.parseColor("#1A1A1D"))
        }
        setPadding(dp(context, 10f), dp(context, 8f), dp(context, 10f), dp(context, 8f))
        layoutParams = LinearLayout.LayoutParams(
          ViewGroup.LayoutParams.MATCH_PARENT,
          ViewGroup.LayoutParams.WRAP_CONTENT
        ).apply { bottomMargin = dp(context, 6f) }
      }
      val top = LinearLayout(context).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
      }
      top.addView(
        makeText(context, outcome.optString("name", "Outcome"), 13f, TEXT_PRIMARY, bold = true, maxLines = 1).apply {
          layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
        }
      )
      top.addView(makeText(context, String.format(Locale.US, "%.0f%%", prob), 13f, POSITIVE_GREEN, bold = true, maxLines = 1))
      row.addView(top)

      val barTrack = LinearLayout(context).apply {
        orientation = LinearLayout.HORIZONTAL
        background = GradientDrawable().apply {
          shape = GradientDrawable.RECTANGLE
          cornerRadius = dp(context, 3f).toFloat()
          setColor(Color.parseColor("#2A2A2E"))
        }
        layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(context, 5f)).apply {
          topMargin = dp(context, 6f)
        }
      }
      val fillWeight = maxOf(0.02f, (prob / 100.0).toFloat())
      barTrack.addView(
        View(context).apply {
          background = GradientDrawable().apply {
            shape = GradientDrawable.RECTANGLE
            cornerRadius = dp(context, 3f).toFloat()
            setColor(POSITIVE_GREEN)
          }
          layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, fillWeight)
        }
      )
      if (fillWeight < 1f) {
        barTrack.addView(View(context).apply { layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1f - fillWeight) })
      }
      row.addView(barTrack)
      container.addView(row)
    }
    return container
  }

  private fun renderPerpMarket(context: Context, json: JSONObject): View {
    val container = makeCardContainer(context)
    val symbol = json.optString("marketSymbol", "PERP")
    val base = json.optString("baseSymbol", symbol.substringBefore("-"))
    val logoUrl = if (json.isNull("logoUrl")) null else json.optString("logoUrl", "")
    val header = LinearLayout(context).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER_VERTICAL
    }
    header.addView(makeTokenAvatar(context, logoUrl, base, 32f))
    val left = LinearLayout(context).apply {
      orientation = LinearLayout.VERTICAL
      layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
    }
    left.addView(makeText(context, symbol, 15f, TEXT_PRIMARY, bold = true, maxLines = 1))
    left.addView(makeText(context, "Phoenix Perpetual", 11.5f, TEXT_SECONDARY, maxLines = 1))
    header.addView(left)

    val right = LinearLayout(context).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.END
    }
    right.addView(makeText(context, formatUsd(optNullableDouble(json, "markPriceUsd")), 15f, TEXT_PRIMARY, bold = true, maxLines = 1))
    val pct = optNullableDouble(json, "change24hPct")
    if (pct != null) right.addView(makeChangePill(context, pct))
    header.addView(right)
    container.addView(header)

    val funding = optNullableDouble(json, "fundingRatePct")
    val oi = optNullableDouble(json, "openInterestUsd")
    val maxLev = optNullableDouble(json, "maxLeverage")
    val statsRow = LinearLayout(context).apply {
      orientation = LinearLayout.HORIZONTAL
      layoutParams = LinearLayout.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.WRAP_CONTENT
      ).apply { topMargin = dp(context, 10f) }
    }
    statsRow.addView(makeInlineStatPill(context, "Fund", if (funding != null) String.format(Locale.US, "%.4f%%", funding) else "N/A"))
    statsRow.addView(View(context).apply { layoutParams = LinearLayout.LayoutParams(dp(context, 6f), 1) })
    statsRow.addView(makeInlineStatPill(context, "OI", formatUsd(oi)))
    statsRow.addView(View(context).apply { layoutParams = LinearLayout.LayoutParams(dp(context, 6f), 1) })
    statsRow.addView(makeInlineStatPill(context, "Lev", if (maxLev != null) String.format(Locale.US, "%.0fx", maxLev) else "N/A"))
    container.addView(statsRow)
    return container
  }

  private fun renderNftCollection(context: Context, json: JSONObject): View {
    val container = makeCardContainer(context)
    val name = json.optString("name", "NFT Collection")
    val imgUrl = if (json.isNull("imageUrl")) null else json.optString("imageUrl", "")
    val header = LinearLayout(context).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER_VERTICAL
    }
    header.addView(makeTokenAvatar(context, imgUrl, name.take(2), 36f))
    val col = LinearLayout(context).apply {
      orientation = LinearLayout.VERTICAL
      layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
    }
    col.addView(makeText(context, name, 14.5f, TEXT_PRIMARY, bold = true, maxLines = 1))
    col.addView(makeText(context, "Solana NFT Collection", 11.5f, TEXT_SECONDARY, maxLines = 1))
    header.addView(col)
    container.addView(header)

    val floorSol = optNullableDouble(json, "floorPriceSol")
    val floorUsd = optNullableDouble(json, "floorPriceUsd")
    val vol = optNullableDouble(json, "volume24hUsd")
    val statsRow = LinearLayout(context).apply {
      orientation = LinearLayout.HORIZONTAL
      layoutParams = LinearLayout.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.WRAP_CONTENT
      ).apply { topMargin = dp(context, 10f) }
    }
    statsRow.addView(makeInlineStatPill(context, "Floor", if (floorSol != null) String.format(Locale.US, "%.2f◎", floorSol) else "N/A"))
    statsRow.addView(View(context).apply { layoutParams = LinearLayout.LayoutParams(dp(context, 6f), 1) })
    statsRow.addView(makeInlineStatPill(context, "USD", formatUsd(floorUsd)))
    statsRow.addView(View(context).apply { layoutParams = LinearLayout.LayoutParams(dp(context, 6f), 1) })
    statsRow.addView(makeInlineStatPill(context, "24h", formatUsd(vol)))
    container.addView(statsRow)
    return container
  }

  private fun renderNftItem(context: Context, json: JSONObject): View {
    val container = makeCardContainer(context)
    val name = json.optString("name", "NFT")
    val imgUrl = if (json.isNull("imageUrl")) null else json.optString("imageUrl", "")
    val colName = optCleanString(json, "collectionName", "")
    val header = LinearLayout(context).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER_VERTICAL
    }
    header.addView(makeTokenAvatar(context, imgUrl, name.take(2), 40f))
    val col = LinearLayout(context).apply {
      orientation = LinearLayout.VERTICAL
      layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
    }
    col.addView(makeText(context, name, 14.5f, TEXT_PRIMARY, bold = true, maxLines = 1))
    if (colName.isNotEmpty()) {
      col.addView(makeText(context, colName, 12f, TEXT_SECONDARY, maxLines = 1))
    }
    header.addView(col)
    container.addView(header)
    return container
  }
}
