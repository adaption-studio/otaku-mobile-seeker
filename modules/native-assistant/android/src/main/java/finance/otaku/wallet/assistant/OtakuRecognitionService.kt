package finance.otaku.wallet.assistant

import android.content.Intent
import android.speech.RecognitionService
import android.util.Log

class OtakuRecognitionService : RecognitionService() {
  companion object {
    private const val TAG = "OtakuRecognitionService"
  }

  override fun onStartListening(recognizerIntent: Intent?, listener: Callback?) {
    Log.i(TAG, "RecognitionService started listening.")
  }

  override fun onStopListening(listener: Callback?) {
    Log.i(TAG, "RecognitionService stopped listening.")
  }

  override fun onCancel(listener: Callback?) {
    Log.i(TAG, "RecognitionService cancelled.")
  }
}
