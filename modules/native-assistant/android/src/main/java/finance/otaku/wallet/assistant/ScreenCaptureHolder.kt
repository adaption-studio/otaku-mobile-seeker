package finance.otaku.wallet.assistant

import android.hardware.display.VirtualDisplay
import android.media.ImageReader
import android.media.projection.MediaProjection

/**
 * Holds the single active MediaProjection session started by [ScreenCaptureService].
 *
 * Android 14+ allows `createVirtualDisplay()` only once per MediaProjection and the
 * consent token is single-use, so the projection, its virtual display, and the
 * backing [ImageReader] are created once and reused for every screenshot.
 */
object ScreenCaptureHolder {
  @Volatile
  var projection: MediaProjection? = null

  @Volatile
  var virtualDisplay: VirtualDisplay? = null

  @Volatile
  var imageReader: ImageReader? = null

  val isActive: Boolean
    get() = projection != null && imageReader != null

  /** Releases resources without stopping the projection (caller owns stop/teardown). */
  fun releaseResources() {
    try {
      virtualDisplay?.release()
    } catch (_: Exception) {
      // Already released.
    }

    try {
      imageReader?.close()
    } catch (_: Exception) {
      // Already closed.
    }

    virtualDisplay = null
    imageReader = null
  }

  fun clear() {
    releaseResources()

    try {
      projection?.stop()
    } catch (_: Exception) {
      // Already stopped.
    }

    projection = null
  }
}
