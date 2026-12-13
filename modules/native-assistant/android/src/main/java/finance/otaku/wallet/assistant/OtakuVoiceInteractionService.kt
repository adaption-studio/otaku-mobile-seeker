package finance.otaku.wallet.assistant

import android.os.Bundle
import android.service.voice.VoiceInteractionService
import android.service.voice.VoiceInteractionSession
import android.util.Log

class OtakuVoiceInteractionService : VoiceInteractionService() {
  companion object {
    private const val TAG = "OtakuVoiceService"
    var activeInstance: OtakuVoiceInteractionService? = null
      private set
  }

  override fun onReady() {
    super.onReady()
    activeInstance = this
    Log.i(TAG, "OtakuVoiceInteractionService ready.")
  }

  override fun onShutdown() {
    super.onShutdown()
    activeInstance = null
    Log.i(TAG, "OtakuVoiceInteractionService shutdown.")
  }

  fun triggerAssistantSession() {
    val args = Bundle().apply {
      putString("trigger_source", "hardware_gesture")
      putLong("timestamp", System.currentTimeMillis())
    }
    val flags = VoiceInteractionSession.SHOW_SOURCE_ASSIST_GESTURE or
      VoiceInteractionSession.SHOW_WITH_ASSIST or
      VoiceInteractionSession.SHOW_WITH_SCREENSHOT
    showSession(args, flags)
  }
}
