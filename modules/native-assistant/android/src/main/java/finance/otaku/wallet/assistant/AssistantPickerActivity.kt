package finance.otaku.wallet.assistant

import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.ImageDecoder
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.OpenableColumns
import android.provider.Settings
import android.util.Base64
import android.util.Log
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.FileProvider
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.InputStream

/**
 * Transparent Activity that resolves an assistant attachment (screen, photos,
 * camera, files) and forwards it to the active voice session as a base64 data URL.
 *
 * Uses modern AndroidX Activity Result contracts:
 * - [ActivityResultContracts.PickVisualMedia] (Android System Photo Picker, zero storage permissions)
 * - [ActivityResultContracts.TakePicture] with a scoped [FileProvider] cache URI that is
 *   immediately wiped from disk after encoding
 * - [ActivityResultContracts.OpenDocument] with strict size bounds (8 MB max)
 */
class AssistantPickerActivity : ComponentActivity() {
  companion object {
    private const val TAG = "AssistantPicker"
    const val EXTRA_KIND = "kind"
    private const val MAX_IMAGE_EDGE_PX = 1280
    private const val MAX_FILE_BYTES = 8 * 1024 * 1024 // 8 MB cap to prevent OOM
    private val ALLOWED_DOCUMENT_MIME_FILTER = arrayOf(
      "application/pdf",
      "text/plain",
      "text/markdown",
      "text/csv",
      "text/comma-separated-values",
      "text/tab-separated-values",
      "application/json",
      "image/jpeg",
      "image/png",
      "image/webp"
    )
    private val ALLOWED_DOCUMENT_EXTENSIONS = setOf(
      "pdf", "txt", "md", "markdown", "csv", "tsv", "json", "jsonl",
      "jpg", "jpeg", "png", "webp"
    )
  }

  private var cameraOutputFile: File? = null
  private var cameraOutputUri: Uri? = null

  private val photoPicker =
    registerForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri ->
      if (uri != null) {
        val kind = intent.getStringExtra(EXTRA_KIND) ?: "photos"
        val fallback = if (kind == "video") "video/mp4" else "image/jpeg"
        emitUriAttachment(uri, kind, fallback)
      }

      finish()
    }

  private val filePicker =
    registerForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
      if (uri != null) {
        emitUriAttachment(uri, "files")
      }

      finish()
    }

  private val takePictureLauncher =
    registerForActivityResult(ActivityResultContracts.TakePicture()) { saved ->
      val uri = cameraOutputUri

      try {
        if (saved && uri != null) {
          emitUriAttachment(uri, "camera", "image/jpeg")
        }
      } finally {
        cleanupCameraTempFile()
        finish()
      }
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
        "files" -> filePicker.launch(ALLOWED_DOCUMENT_MIME_FILTER)
        "video" ->
          photoPicker.launch(
            PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.VideoOnly)
          )
        "screen" -> launchScreenCapture()
        else ->
          photoPicker.launch(
            PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)
          )
      }
    } catch (e: Exception) {
      Log.e(TAG, "Failed to launch picker for $kind", e)
      cleanupCameraTempFile()
      finish()
    }
  }

  override fun onDestroy() {
    cleanupCameraTempFile()
    super.onDestroy()
    NativeAssistantModule.notifyPickerFinished()
  }

  private fun cleanupCameraTempFile() {
    try {
      cameraOutputFile?.let { file ->
        if (file.exists()) {
          file.delete()
        }
      }
    } catch (e: Exception) {
      Log.w(TAG, "Failed to delete temporary camera file", e)
    } finally {
      cameraOutputFile = null
      cameraOutputUri = null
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
    val output = File(cacheDir, "assistant_capture_${System.currentTimeMillis()}.jpg")
    val uri = FileProvider.getUriForFile(this, "$packageName.fileprovider", output)
    cameraOutputFile = output
    cameraOutputUri = uri
    takePictureLauncher.launch(uri)
  }

  private fun launchScreenCapture() {
    if (NativeAssistantModule.captureScreenBestEffort()) {
      finish()
      return
    }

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

  private fun resolveDisplayName(uri: Uri, fallback: String): String {
    try {
      contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { cursor ->
        val nameIndex = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
        if (nameIndex >= 0 && cursor.moveToFirst()) {
          val displayName = cursor.getString(nameIndex)
          if (!displayName.isNullOrBlank()) {
            return displayName
          }
        }
      }
    } catch (e: Exception) {
      Log.w(TAG, "Failed to query display name", e)
    }
    return uri.lastPathSegment?.substringAfterLast('/') ?: fallback
  }

  private fun queryFileSize(uri: Uri): Long? {
    try {
      contentResolver.query(uri, arrayOf(OpenableColumns.SIZE), null, null, null)?.use { cursor ->
        val sizeIndex = cursor.getColumnIndex(OpenableColumns.SIZE)
        if (sizeIndex >= 0 && cursor.moveToFirst() && !cursor.isNull(sizeIndex)) {
          return cursor.getLong(sizeIndex)
        }
      }
    } catch (e: Exception) {
      Log.w(TAG, "Failed to query file size", e)
    }
    return null
  }

  private fun decodeScaledBitmap(uri: Uri, maxEdge: Int): Bitmap? {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
      val source = ImageDecoder.createSource(contentResolver, uri)
      return ImageDecoder.decodeBitmap(source) { decoder, info, _ ->
        decoder.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
        decoder.isMutableRequired = false
        val width = info.size.width
        val height = info.size.height
        val longest = maxOf(width, height)
        if (longest > maxEdge && longest > 0) {
          val ratio = maxEdge.toFloat() / longest.toFloat()
          decoder.setTargetSize(
            maxOf(1, (width * ratio).toInt()),
            maxOf(1, (height * ratio).toInt())
          )
        }
      }
    }

    val boundsOptions = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    contentResolver.openInputStream(uri)?.use { stream ->
      BitmapFactory.decodeStream(stream, null, boundsOptions)
    }
    val width = boundsOptions.outWidth
    val height = boundsOptions.outHeight
    if (width <= 0 || height <= 0) return null

    var sampleSize = 1
    while (maxOf(width / sampleSize, height / sampleSize) > maxEdge * 2) {
      sampleSize *= 2
    }

    val decodeOptions = BitmapFactory.Options().apply { inSampleSize = sampleSize }
    val sampled = contentResolver.openInputStream(uri)?.use { stream ->
      BitmapFactory.decodeStream(stream, null, decodeOptions)
    } ?: return null

    val longest = maxOf(sampled.width, sampled.height)
    if (longest <= maxEdge || longest <= 0) return sampled
    val ratio = maxEdge.toFloat() / longest.toFloat()
    val scaled = Bitmap.createScaledBitmap(
      sampled,
      maxOf(1, (sampled.width * ratio).toInt()),
      maxOf(1, (sampled.height * ratio).toInt()),
      true
    )
    if (scaled !== sampled) {
      sampled.recycle()
    }
    return scaled
  }

  private fun readBoundedBytes(stream: InputStream, maxBytes: Int): ByteArray? {
    val buffer = ByteArray(8192)
    val output = ByteArrayOutputStream()
    var total = 0

    while (true) {
      val read = stream.read(buffer)
      if (read == -1) break
      total += read
      if (total > maxBytes) {
        return null
      }
      output.write(buffer, 0, read)
    }
    return output.toByteArray()
  }

  private fun emitUriAttachment(
    uri: Uri,
    kind: String,
    fallbackMediaType: String = "application/octet-stream"
  ) {
    try {
      val mediaType =
        contentResolver.getType(uri)
          ?: if (kind == "photos" || kind == "camera") "image/jpeg" else fallbackMediaType
      val defaultName = when (kind) {
        "camera" -> "camera_${System.currentTimeMillis()}.jpg"
        "photos" -> "photo_${System.currentTimeMillis()}.jpg"
        else -> "attachment"
      }
      val displayName = resolveDisplayName(uri, defaultName)
      if (kind == "files") {
        val ext = displayName.substringAfterLast('.', "").lowercase()
        if (ext.isNotEmpty() && ext !in ALLOWED_DOCUMENT_EXTENSIONS) {
          Toast.makeText(this, "Supported files: PDF, TXT, MD, CSV, TSV, JSON, or images", Toast.LENGTH_SHORT).show()
          return
        }
        if (mediaType.contains("svg") || mediaType.contains("xml") || mediaType.contains("html")) {
          Toast.makeText(this, "Unsupported file format", Toast.LENGTH_SHORT).show()
          return
        }
      }

      if (mediaType == "image/jpeg" || mediaType == "image/png" || mediaType == "image/webp") {
        val decoded = decodeScaledBitmap(uri, MAX_IMAGE_EDGE_PX)
        if (decoded != null) {
          val out = ByteArrayOutputStream()
          decoded.compress(Bitmap.CompressFormat.JPEG, 85, out)
          decoded.recycle()
          val dataUrl =
            "data:image/jpeg;base64,${Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)}"
          emitAttachment(kind, "image/jpeg", dataUrl, displayName)
          return
        }
      }

      val declaredSize = queryFileSize(uri)
      if (declaredSize != null && declaredSize > MAX_FILE_BYTES) {
        Toast.makeText(this, "File exceeds 8 MB limit", Toast.LENGTH_SHORT).show()
        return
      }

      val bytes = contentResolver.openInputStream(uri)?.use { stream ->
        readBoundedBytes(stream, MAX_FILE_BYTES)
      }
      if (bytes == null) {
        Toast.makeText(this, "File exceeds 8 MB limit", Toast.LENGTH_SHORT).show()
        return
      }

      val dataUrl = "data:$mediaType;base64,${Base64.encodeToString(bytes, Base64.NO_WRAP)}"
      emitAttachment(kind, mediaType, dataUrl, displayName)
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
}
