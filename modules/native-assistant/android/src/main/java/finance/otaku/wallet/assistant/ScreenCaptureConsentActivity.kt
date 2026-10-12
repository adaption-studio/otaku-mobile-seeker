package finance.otaku.wallet.assistant

import android.content.Intent
import android.media.projection.MediaProjectionManager
import android.os.Bundle
import android.util.Log
import androidx.activity.ComponentActivity
import androidx.activity.result.ActivityResultLauncher
import androidx.activity.result.contract.ActivityResultContracts

/**
 * Requests the system MediaProjection consent, then starts [ScreenCaptureService]
 * with the granted token so the projection is ready for later screenshots.
 *
 * Android 14+ makes the consent token single-use, so a new session starts a fresh
 * foreground service each time consent is granted.
 */
class ScreenCaptureConsentActivity : ComponentActivity() {
  companion object {
    private const val TAG = "ScreenConsent"
    const val EXTRA_CAPTURE_NOW = "captureNow"
  }

  private lateinit var launcher: ActivityResultLauncher<Intent>

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)

    val captureNow = intent.getBooleanExtra(EXTRA_CAPTURE_NOW, false)

    launcher = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
      var granted = false

      if (result.resultCode == RESULT_OK && result.data != null) {
        try {
          ScreenCaptureService.start(this, result.resultCode, result.data!!)

          if (captureNow) {
            ScreenCaptureService.capture(this)
          }

          granted = true
        } catch (e: Exception) {
          Log.e(TAG, "Failed to start screen capture service", e)
        }
      }

      NativeAssistantModule.resolveScreenConsent(granted)
      finish()
    }

    try {
      val manager = getSystemService(MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
      launcher.launch(manager.createScreenCaptureIntent())
    } catch (e: Exception) {
      Log.e(TAG, "Failed to request screen capture consent", e)
      NativeAssistantModule.resolveScreenConsent(false)
      finish()
    }
  }
}
