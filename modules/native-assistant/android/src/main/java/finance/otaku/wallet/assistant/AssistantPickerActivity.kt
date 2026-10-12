package finance.otaku.wallet.assistant

import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.net.Uri
import android.os.Bundle
import android.provider.MediaStore
import android.provider.Settings
import android.util.Base64
import android.util.Log
import androidx.activity.ComponentActivity
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.FileProvider
import java.io.ByteArrayOutputStream
import java.io.File

/**
 * Transparent Activity that resolves an assistant attachment (screen, photos,
 * camera, files) and forwards it to the active voice session as a base64 data URL.
 *
 * A VoiceInteractionSession cannot start activities for result, so attachments
 * are resolved here and pushed back through NativeAssistantModule.
 */
class AssistantPickerActivity : ComponentActivity() {
  companion object {
    private const val TAG = "AssistantPicker"
    const val EXTRA_KIND = "kind"
  }

  private var cameraOutputUri: Uri? = null

  private val imagePicker = registerForActivityResult(ActivityResultContracts.GetContent()) { uri ->
    if (uri != null) {
      emitUriAttachment(uri, "photos")
    }

    finish()
  }

  private val filePicker = registerForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
    if (uri != null) {
      emitUriAttachment(uri, "files")
    }

    finish()
  }

  private val cameraLauncher =
    registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
      val uri = cameraOutputUri

      if (result.resultCode == RESULT_OK && uri != null) {
        emitUriAttachment(uri, "camera", "image/jpeg")
      } else {
        val bitmap = result.data?.extras?.get("data") as? Bitmap

        if (bitmap != null) {
          emitAttachment("camera", "image/png", bitmapToDataUrl(bitmap), "camera.png")
        }
      }

      finish()
    }

  private val cameraPermission =
    registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
      if (granted) {
        launchCameraNow()
      } else {
        finish()
      }
    }

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)

    val kind = intent.getStringExtra(EXTRA_KIND) ?: "photos"

    try {
      when (kind) {
        "camera" -> launchCamera()
        "files" -> filePicker.launch(arrayOf("application/pdf", "text/plain"))
        "screen" -> launchScreenCapture()
        else -> imagePicker.launch("image/*")
      }
    } catch (e: Exception) {
      Log.e(TAG, "Failed to launch picker for $kind", e)
      finish()
    }
  }

  private fun launchCamera() {
    if (checkSelfPermission(android.Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
      launchCameraNow()
    } else {
      cameraPermission.launch(android.Manifest.permission.CAMERA)
    }
  }

  private fun launchCameraNow() {
    // Full-resolution capture: write to a FileProvider URI in the cache dir.
    val output = File(cacheDir, "assistant_capture_${System.currentTimeMillis()}.jpg")
    val uri = FileProvider.getUriForFile(this, "$packageName.fileprovider", output)
    cameraOutputUri = uri

    val intent = Intent(MediaStore.ACTION_IMAGE_CAPTURE).apply {
      putExtra(MediaStore.EXTRA_OUTPUT, uri)
      addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION or Intent.FLAG_GRANT_READ_URI_PERMISSION)
    }
    cameraLauncher.launch(intent)
  }

  private fun launchScreenCapture() {
    // Chip-free capture via the screenshot accessibility service. If the user
    // hasn't enabled it yet, send them to Accessibility settings to turn it on.
    if (!OtakuScreenshotService.capture()) {
      try {
        startActivity(
          Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        )
      } catch (e: Exception) {
        Log.e(TAG, "Failed to open accessibility settings", e)
      }
    }

    finish()
  }

  private fun emitUriAttachment(
    uri: Uri,
    kind: String,
    fallbackMediaType: String = "application/octet-stream"
  ) {
    try {
      val bytes = contentResolver.openInputStream(uri)?.use { it.readBytes() } ?: return
      val mediaType = contentResolver.getType(uri) ?: fallbackMediaType
      val dataUrl = "data:$mediaType;base64,${Base64.encodeToString(bytes, Base64.NO_WRAP)}"
      emitAttachment(kind, mediaType, dataUrl, uri.lastPathSegment ?: "attachment")
    } catch (e: Exception) {
      Log.e(TAG, "Failed to read attachment", e)
    }
  }

  private fun emitAttachment(kind: String, mediaType: String, dataUrl: String, name: String) {
    NativeAssistantModule.notifyAttachment(
      mapOf(
        "kind" to kind,
        "mediaType" to mediaType,
        "dataUrl" to dataUrl,
        "name" to name
      )
    )
  }

  private fun bitmapToDataUrl(bitmap: Bitmap): String {
    val stream = ByteArrayOutputStream()
    bitmap.compress(Bitmap.CompressFormat.PNG, 100, stream)

    return "data:image/png;base64,${Base64.encodeToString(stream.toByteArray(), Base64.NO_WRAP)}"
  }
}
