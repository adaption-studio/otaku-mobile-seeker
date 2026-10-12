package finance.otaku.wallet.assistant

import android.accessibilityservice.AccessibilityService
import android.accessibilityservice.AccessibilityServiceInfo
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.os.Build
import android.util.Base64
import android.util.Log
import android.view.Display
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityManager
import androidx.annotation.RequiresApi
import java.io.ByteArrayOutputStream

/**
 * Accessibility service used solely to grab a single screenshot on demand via
 * the system [AccessibilityService.takeScreenshot] API (Android 11+).
 *
 * Unlike MediaProjection this does **not** show the screen-recording indicator,
 * needs no per-shot consent, and no foreground service. The trade-off is that
 * the user must enable this service once in Settings → Accessibility, and an
 * enabled accessibility service is a powerful permission (it can read screen
 * content) — this declaration requests only the screenshot capability.
 */
class OtakuScreenshotService : AccessibilityService() {
  companion object {
    private const val TAG = "OtakuScreenshot"

    @Volatile
    private var instance: OtakuScreenshotService? = null

    /** True when this service is enabled in the system's accessibility settings. */
    fun isEnabled(context: Context): Boolean {
      val manager = context.getSystemService(Context.ACCESSIBILITY_SERVICE) as? AccessibilityManager
        ?: return false
      val serviceId = "${context.packageName}/${OtakuScreenshotService::class.java.name}"

      return manager
        .getEnabledAccessibilityServiceList(AccessibilityServiceInfo.FEEDBACK_ALL_MASK)
        .any { it.id == serviceId }
    }

    /**
     * Captures one frame and forwards it to the active assistant session.
     * Returns false when the service is not connected (i.e. not enabled yet).
     */
    fun capture(): Boolean {
      val service = instance ?: return false

      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) {
        Log.e(TAG, "takeScreenshot requires API 30+.")
        return false
      }

      return service.captureOnce()
    }
  }

  override fun onServiceConnected() {
    super.onServiceConnected()
    instance = this
    Log.i(TAG, "OtakuScreenshotService connected.")
  }

  @RequiresApi(Build.VERSION_CODES.R)
  private fun captureOnce(): Boolean {
    return try {
      takeScreenshot(
        Display.DEFAULT_DISPLAY,
        mainExecutor,
        object : TakeScreenshotCallback {
          override fun onSuccess(result: ScreenshotResult) {
            emit(result)
          }

          override fun onFailure(errorCode: Int) {
            // e.g. ERROR_TAKE_SCREENSHOT_INTERVAL_TIME_SHORT when requested too soon.
            Log.e(TAG, "takeScreenshot failed (code $errorCode).")
          }
        }
      )
      true
    } catch (e: Exception) {
      Log.e(TAG, "takeScreenshot threw", e)
      false
    }
  }

  @RequiresApi(Build.VERSION_CODES.R)
  private fun emit(result: ScreenshotResult) {
    val hardwareBuffer = result.hardwareBuffer

    try {
      val hardwareBitmap = Bitmap.wrapHardwareBuffer(hardwareBuffer, result.colorSpace)
      val software = hardwareBitmap?.copy(Bitmap.Config.ARGB_8888, false)

      if (software == null) {
        Log.e(TAG, "Failed to convert screenshot to a bitmap.")
        return
      }

      val stream = ByteArrayOutputStream()
      software.compress(Bitmap.CompressFormat.PNG, 100, stream)
      software.recycle()
      val dataUrl = "data:image/png;base64," +
        Base64.encodeToString(stream.toByteArray(), Base64.NO_WRAP)

      NativeAssistantModule.notifyAttachment(
        mapOf(
          "kind" to "screen",
          "mediaType" to "image/png",
          "dataUrl" to dataUrl,
          "name" to "screenshot.png"
        )
      )
    } catch (e: Exception) {
      Log.e(TAG, "Failed to emit screenshot", e)
    } finally {
      hardwareBuffer.close()
    }
  }

  override fun onAccessibilityEvent(event: AccessibilityEvent?) {
    // No event handling needed — screenshots are captured only on demand.
  }

  override fun onInterrupt() {
    // No-op.
  }

  override fun onUnbind(intent: Intent?): Boolean {
    if (instance === this) {
      instance = null
    }

    return super.onUnbind(intent)
  }

  override fun onDestroy() {
    if (instance === this) {
      instance = null
    }

    super.onDestroy()
  }
}
