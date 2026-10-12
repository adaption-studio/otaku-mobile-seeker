package finance.otaku.wallet.assistant

import android.app.Activity
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.Bitmap
import android.graphics.PixelFormat
import android.hardware.display.DisplayManager
import android.hardware.display.VirtualDisplay
import android.media.Image
import android.media.ImageReader
import android.media.projection.MediaProjection
import android.media.projection.MediaProjectionManager
import android.os.Build
import android.os.Handler
import android.os.HandlerThread
import android.os.IBinder
import android.os.Looper
import android.util.Base64
import android.util.Log
import android.view.WindowManager
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import androidx.core.content.IntentCompat
import java.io.ByteArrayOutputStream

/**
 * Foreground service (type `mediaProjection`) that owns the one active screen
 * capture session.
 *
 * Android 14+ requires the service to be running *before* `getMediaProjection()`,
 * forbids calling `createVirtualDisplay()` more than once per `MediaProjection`,
 * and requires a registered [MediaProjection.Callback].
 *
 * Performance: instead of mirroring the screen continuously, the surface is
 * **detached while idle** (`VirtualDisplay.setSurface(null)`, which the platform
 * documents as having "a similar effect to turning off the screen") and only
 * reattached for the duration of a capture. The full-resolution encode runs on a
 * dedicated background thread so the main thread never blocks.
 */
class ScreenCaptureService : Service() {
  companion object {
    private const val TAG = "ScreenCaptureService"
    private const val CHANNEL_ID = "otaku_screen_capture"
    private const val NOTIFICATION_ID = 4202
    private const val CAPTURE_TIMEOUT_MS = 600L
    private const val ACTION_START = "finance.otaku.wallet.assistant.SCREEN_START"
    private const val ACTION_CAPTURE = "finance.otaku.wallet.assistant.SCREEN_CAPTURE"
    private const val ACTION_STOP = "finance.otaku.wallet.assistant.SCREEN_STOP"
    private const val EXTRA_RESULT_CODE = "resultCode"
    private const val EXTRA_RESULT_DATA = "resultData"

    fun isActive(): Boolean = ScreenCaptureHolder.isActive

    /** Starts the projection session from a granted consent token. */
    fun start(context: Context, resultCode: Int, data: Intent) {
      val intent = Intent(context, ScreenCaptureService::class.java).apply {
        action = ACTION_START
        putExtra(EXTRA_RESULT_CODE, resultCode)
        putExtra(EXTRA_RESULT_DATA, data)
      }

      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        context.startForegroundService(intent)
      } else {
        context.startService(intent)
      }
    }

    /** Requests a single frame to be captured and forwarded as an attachment. */
    fun capture(context: Context) {
      context.startService(Intent(context, ScreenCaptureService::class.java).apply {
        action = ACTION_CAPTURE
      })
    }

    fun stop(context: Context) {
      context.startService(Intent(context, ScreenCaptureService::class.java).apply {
        action = ACTION_STOP
      })
    }
  }

  private val mainHandler = Handler(Looper.getMainLooper())
  private var captureThread: HandlerThread? = null
  private var captureHandler: Handler? = null

  private var projection: MediaProjection? = null
  private var virtualDisplay: VirtualDisplay? = null
  private var imageReader: ImageReader? = null
  private var surfaceAttached = false
  private var pendingCapture = false
  private var started = false
  private var captureWidth = 0
  private var captureHeight = 0

  private val captureTimeout = Runnable {
    if (pendingCapture) {
      pendingCapture = false
      detachSurface()
    }
  }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onCreate() {
    super.onCreate()
    captureThread = HandlerThread("otaku-capture").also { it.start() }
    captureHandler = Handler(captureThread!!.looper)
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    when (intent?.action) {
      ACTION_START -> handleStart(intent)
      ACTION_CAPTURE -> requestCapture()
      ACTION_STOP -> {
        teardown()
        stopSelf()
      }
    }

    return START_NOT_STICKY
  }

  private fun handleStart(intent: Intent) {
    if (started) {
      return
    }

    val resultCode = intent.getIntExtra(EXTRA_RESULT_CODE, Activity.RESULT_CANCELED)
    val data: Intent? = IntentCompat.getParcelableExtra(intent, EXTRA_RESULT_DATA, Intent::class.java)

    if (data == null) {
      Log.e(TAG, "Missing consent result data.")
      stopSelf()

      return
    }

    startForegroundCompat()

    try {
      val manager = getSystemService(MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
      val mediaProjection = manager.getMediaProjection(resultCode, data)

      if (mediaProjection == null) {
        Log.e(TAG, "getMediaProjection returned null.")
        teardown()
        stopSelf()

        return
      }

      // Required before createVirtualDisplay() on Android 14+.
      mediaProjection.registerCallback(
        object : MediaProjection.Callback() {
          override fun onStop() {
            // Covers the Android 15+ status-bar chip and auto-stop on screen lock.
            teardown()
            stopSelf()
          }
        },
        mainHandler
      )

      val (width, height) = screenSize()
      captureWidth = width
      captureHeight = height

      val reader = ImageReader.newInstance(width, height, PixelFormat.RGBA_8888, 2)
      reader.setOnImageAvailableListener({ r -> onFrameAvailable(r) }, captureHandler)

      val display = mediaProjection.createVirtualDisplay(
        "otaku-screen",
        width,
        height,
        resources.displayMetrics.densityDpi,
        DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR,
        reader.surface,
        null,
        null
      )

      projection = mediaProjection
      imageReader = reader
      virtualDisplay = display

      ScreenCaptureHolder.projection = mediaProjection
      ScreenCaptureHolder.imageReader = reader
      ScreenCaptureHolder.virtualDisplay = display
      started = true

      // Idle: stop mirroring until a capture is actually requested.
      detachSurface()
    } catch (e: Exception) {
      Log.e(TAG, "Failed to start screen capture", e)
      teardown()
      stopSelf()
    }
  }

  private fun requestCapture() {
    if (!started) {
      Log.w(TAG, "Capture requested before the session was ready.")
      return
    }

    if (!surfaceAttached) {
      virtualDisplay?.setSurface(imageReader?.surface)
      surfaceAttached = true
    }

    pendingCapture = true
    mainHandler.removeCallbacks(captureTimeout)
    mainHandler.postDelayed(captureTimeout, CAPTURE_TIMEOUT_MS)
  }

  private fun onFrameAvailable(reader: ImageReader) {
    if (!pendingCapture) {
      return
    }

    pendingCapture = false
    mainHandler.removeCallbacks(captureTimeout)

    val image = reader.acquireLatestImage()

    // Stop mirroring immediately; the frame we need is already in hand.
    detachSurface()

    if (image == null) {
      return
    }

    try {
      val bitmap = imageToBitmap(image)
      encodeAndEmit(bitmap)
    } catch (e: Exception) {
      Log.e(TAG, "Failed to capture screenshot", e)
    } finally {
      image.close()
    }
  }

  private fun imageToBitmap(image: Image): Bitmap {
    val plane = image.planes[0]
    val rowStride = plane.rowStride
    val pixelStride = plane.pixelStride
    val rowPadding = rowStride - pixelStride * captureWidth
    val padded = Bitmap.createBitmap(
      captureWidth + rowPadding / pixelStride,
      captureHeight,
      Bitmap.Config.ARGB_8888
    )
    padded.copyPixelsFromBuffer(plane.buffer)

    return Bitmap.createBitmap(padded, 0, 0, captureWidth, captureHeight)
  }

  private fun encodeAndEmit(bitmap: Bitmap) {
    val stream = ByteArrayOutputStream()
    bitmap.compress(Bitmap.CompressFormat.PNG, 100, stream)
    bitmap.recycle()

    val dataUrl = "data:image/png;base64," +
      Base64.encodeToString(stream.toByteArray(), Base64.NO_WRAP)

    mainHandler.post {
      NativeAssistantModule.notifyAttachment(
        mapOf(
          "kind" to "screen",
          "mediaType" to "image/png",
          "dataUrl" to dataUrl,
          "name" to "screenshot.png"
        )
      )
    }
  }

  private fun detachSurface() {
    if (surfaceAttached) {
      try {
        virtualDisplay?.setSurface(null)
      } catch (e: Exception) {
        Log.e(TAG, "Failed to detach surface", e)
      }
      surfaceAttached = false
    }
  }

  private fun screenSize(): Pair<Int, Int> {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
      val bounds = getSystemService(WindowManager::class.java).maximumWindowMetrics.bounds

      return bounds.width() to bounds.height()
    }

    val metrics = resources.displayMetrics

    return metrics.widthPixels to metrics.heightPixels
  }

  private fun startForegroundCompat() {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      val channel = NotificationChannel(
        CHANNEL_ID,
        "Screen capture",
        NotificationManager.IMPORTANCE_LOW
      )
      val manager = getSystemService(NOTIFICATION_SERVICE) as NotificationManager
      manager.createNotificationChannel(channel)
    }

    val notification = NotificationCompat.Builder(this, CHANNEL_ID)
      .setContentTitle("Otaku assistant")
      .setContentText("Ready to attach a screenshot")
      .setSmallIcon(android.R.drawable.ic_menu_camera)
      .setOngoing(true)
      .setPriority(NotificationCompat.PRIORITY_LOW)
      .build()

    ServiceCompat.startForeground(
      this,
      NOTIFICATION_ID,
      notification,
      ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION
    )
  }

  private fun teardown() {
    mainHandler.removeCallbacks(captureTimeout)
    surfaceAttached = false
    pendingCapture = false
    started = false
    projection = null
    imageReader = null
    virtualDisplay = null
    ScreenCaptureHolder.clear()
    ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE)
  }

  override fun onDestroy() {
    teardown()
    captureThread?.quitSafely()
    captureThread = null
    captureHandler = null
    super.onDestroy()
  }
}
