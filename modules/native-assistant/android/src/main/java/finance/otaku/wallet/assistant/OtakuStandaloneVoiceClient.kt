package finance.otaku.wallet.assistant

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.net.ConnectivityManager
import android.net.Network
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.util.Log
import androidx.core.content.ContextCompat
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.Response
import okhttp3.WebSocket
import okhttp3.WebSocketListener
import org.json.JSONObject
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicInteger
import kotlin.math.min
import kotlin.random.Random

/**
 * 100% standalone native Android voice & overlay text client backed by OkHttp WebSockets
 * + `OtakuPcmAudioEngine` + the hardware-sealed `otkv1_...` Voice API key.
 *
 * Includes resilient auto-reconnect (exponential backoff with jitter, dead-socket heartbeat
 * watchdog, `chatId` preservation, and `ConnectivityManager` instant network-recovery) so
 * live voice and overlay chat survive Wi-Fi/5G switches, tunnels, and rolling backend deploys
 * even when Otaku Wallet (`MainActivity` / React Native) is completely closed.
 */
class OtakuStandaloneVoiceClient(
  private val context: Context,
  private val callbacks: Callbacks,
) {
  interface Callbacks {
    fun onVoiceUiUpdate(
      status: String,
      energy: Float,
      bass: Float,
      mid: Float,
      treble: Float,
      transcript: String,
      toolLabel: String?,
      error: String?,
      cardJson: String?,
    )

    fun onVoiceBands(energy: Float, bass: Float, mid: Float, treble: Float)
    fun onTextReplyUpdate(text: String, isFinal: Boolean, cardJson: String?)
    fun onTxProposal(title: String?, proposalJson: String)
    fun onFatalDisconnected(message: String)
  }

  companion object {
    private const val TAG = "OtakuStandaloneVoice"
    private const val HEARTBEAT_MS = 20_000L
    private const val LIVENESS_TIMEOUT_MS = 45_000L
    private const val MAX_QUEUED_FRAMES = 96
    private const val MAX_RECONNECT_ATTEMPTS = 6
    private const val RECONNECT_BASE_DELAY_MS = 600L
    private const val RECONNECT_MAX_DELAY_MS = 8_000L
  }

  private val httpClient = OkHttpClient.Builder()
    .connectTimeout(10, TimeUnit.SECONDS)
    .readTimeout(0, TimeUnit.MILLISECONDS)
    .pingInterval(20, TimeUnit.SECONDS)
    .build()

  private val mainHandler = Handler(Looper.getMainLooper())
  private val closed = AtomicBoolean(false)
  private val connecting = AtomicBoolean(false)
  private val speaking = AtomicBoolean(false)
  private val connectionGen = AtomicInteger(0)

  private var webSocket: WebSocket? = null
  private var audioEngine: OtakuPcmAudioEngine? = null
  private var activeCredential: OtakuOverlayCredentialStore.OverlayCredential? = null
  private var chatId: String? = null
  private var currentStatus: String = "listening"
  private var currentTranscript: String = ""
  private var currentToolLabel: String? = null
  private var currentError: String? = null
  private var currentCardJson: String? = null
  private var isTextOnlyMode: Boolean = false
  private var isMuted: Boolean = false
  private var reconnectAttempts: Int = 0
  private var lastServerActivityMs: Long = 0L
  private var inFlightTextCommand: String? = null
  private var networkCallbackRegistered: Boolean = false

  private val pendingFrames = ArrayDeque<String>(MAX_QUEUED_FRAMES)

  private val reconnectRunnable = Runnable {
    if (closed.get()) return@Runnable
    val cred = activeCredential ?: OtakuOverlayCredentialStore.loadCredential(context) ?: return@Runnable
    ensureConnected(cred)
  }

  private val heartbeatRunnable = object : Runnable {
    override fun run() {
      if (closed.get()) return
      val ws = webSocket
      if (ws != null) {
        val elapsedMs = SystemClock.elapsedRealtime() - lastServerActivityMs
        if (lastServerActivityMs > 0L && elapsedMs > LIVENESS_TIMEOUT_MS) {
          Log.w(TAG, "Standalone voice socket silent for ${elapsedMs}ms; recycling stale connection.")
          val staleGen = connectionGen.incrementAndGet()
          webSocket = null
          connecting.set(false)
          try {
            ws.close(1001, "Heartbeat timeout")
          } catch (_: Throwable) {
          }
          if (!closed.get() && staleGen == connectionGen.get()) {
            scheduleReconnect(immediate = true)
          }
          return
        }
        try {
          ws.send(JSONObject().put("type", "ping").toString())
        } catch (_: Throwable) {
        }
      }
      mainHandler.postDelayed(this, HEARTBEAT_MS)
    }
  }

  private val networkCallback = object : ConnectivityManager.NetworkCallback() {
    override fun onAvailable(network: Network) {
      if (closed.get()) return
      mainHandler.post {
        if (!closed.get() && webSocket == null && !connecting.get()) {
          Log.i(TAG, "Network restored; reconnecting standalone voice socket immediately.")
          reconnectAttempts = 0
          scheduleReconnect(immediate = true)
        }
      }
    }
  }

  fun startLiveVoice(): Boolean {
    val cred = OtakuOverlayCredentialStore.loadCredential(context) ?: return false

    val hasMic = ContextCompat.checkSelfPermission(
      context,
      Manifest.permission.RECORD_AUDIO
    ) == PackageManager.PERMISSION_GRANTED

    if (!hasMic) {
      callbacks.onVoiceUiUpdate(
        status = "listening",
        energy = 0.18f,
        bass = 0.08f,
        mid = 0.08f,
        treble = 0.05f,
        transcript = "",
        toolLabel = null,
        error = "Grant Microphone permission in Otaku Wallet once to enable live voice.",
        cardJson = null,
      )
      return true
    }

    closed.set(false)
    activeCredential = cred
    isTextOnlyMode = false
    reconnectAttempts = 0
    inFlightTextCommand = null
    currentStatus = "listening"
    currentTranscript = ""
    currentToolLabel = null
    currentError = null
    currentCardJson = null

    registerNetworkCallback()

    val engine = OtakuPcmAudioEngine(
      context = context,
      onAudioChunk = { audioBase64, _ ->
        if (!closed.get()) {
          val cmd = JSONObject()
            .put("type", "audio.append")
            .put("audioBase64", audioBase64)
            .toString()
          sendOrQueue(cmd, cred)
        }
      },
      onVadEvent = { vadType ->
        if (closed.get()) return@OtakuPcmAudioEngine
        if (vadType == "speech_start") {
          if (speaking.getAndSet(false)) {
            val playedMs = audioEngine?.stopPlaybackAndGetPlayedMs() ?: 0
            sendImmediate(
              JSONObject()
                .put("type", "interrupt")
                .put("audioEndMs", playedMs)
                .toString()
            )
          }
          currentStatus = "listening"
          currentTranscript = ""
          currentToolLabel = null
          currentError = null
          emitUiState(0.36f, 0.25f, 0.28f, 0.18f)
          sendOrQueue(JSONObject().put("type", "vad.speech_start").toString(), cred)
        } else if (vadType == "speech_end") {
          currentStatus = "thinking"
          emitUiState(0.52f, 0.35f, 0.40f, 0.25f)
          sendOrQueue(JSONObject().put("type", "vad.speech_end").toString(), cred)
        }
      },
      onMeterUpdate = { metrics, isPlayback ->
        if (closed.get()) return@OtakuPcmAudioEngine
        if (isPlayback || !speaking.get()) {
          callbacks.onVoiceBands(
            energy = metrics.energy.toFloat(),
            bass = metrics.bass.toFloat(),
            mid = metrics.mid.toFloat(),
            treble = metrics.treble.toFloat(),
          )
        }
      },
    )

    audioEngine = engine
    engine.setMuted(isMuted)

    val started = engine.startCapture()
    if (!started) {
      callbacks.onVoiceUiUpdate(
        status = "listening",
        energy = 0.18f,
        bass = 0.08f,
        mid = 0.08f,
        treble = 0.05f,
        transcript = "",
        toolLabel = null,
        error = "Microphone is busy in another app. Close the other mic session and try again.",
        cardJson = null,
      )
      return true
    }

    // Open socket eagerly so the first spoken turn has near-zero handshake latency.
    ensureConnected(cred)
    emitUiState(0.22f, 0.10f, 0.10f, 0.06f)
    return true
  }

  /** Sends a typed overlay prompt + optional attachments completely standalone (no RN needed). */
  fun sendStandaloneTextQuery(query: String, attachments: List<Map<String, Any>>): Boolean {
    val cred = OtakuOverlayCredentialStore.loadCredential(context) ?: return false
    closed.set(false)
    activeCredential = cred
    isTextOnlyMode = true
    reconnectAttempts = 0
    currentTranscript = ""
    currentCardJson = null
    currentToolLabel = null
    currentError = null

    registerNetworkCallback()
    ensureConnected(cred)

    for (att in attachments) {
      val mediaType = (att["mediaType"] as? String)?.trim() ?: continue
      val payload = JSONObject()
        .put("type", "attachment.add")
        .put("mediaType", mediaType)
      (att["name"] as? String)?.let { payload.put("name", it) }
      (att["dataUrl"] as? String)?.let { payload.put("dataUrl", it) }
      sendOrQueue(payload.toString(), cred)
    }

    val textCmd = JSONObject()
      .put("type", "text.send")
      .put("text", query.trim())
      .toString()
    inFlightTextCommand = textCmd
    sendOrQueue(textCmd, cred)
    return true
  }

  fun sendAttachmentInVoice(attachment: Map<String, Any>) {
    val cred = activeCredential ?: OtakuOverlayCredentialStore.loadCredential(context) ?: return
    val mediaType = (attachment["mediaType"] as? String)?.trim() ?: return
    val payload = JSONObject()
      .put("type", "attachment.add")
      .put("mediaType", mediaType)
    (attachment["name"] as? String)?.let { payload.put("name", it) }
    (attachment["dataUrl"] as? String)?.let { payload.put("dataUrl", it) }
    sendOrQueue(payload.toString(), cred)
  }

  fun setMuted(muted: Boolean) {
    isMuted = muted
    audioEngine?.setMuted(muted)
  }

  fun stop() {
    connectionGen.incrementAndGet()
    closed.set(true)
    connecting.set(false)
    speaking.set(false)
    reconnectAttempts = 0
    inFlightTextCommand = null
    mainHandler.removeCallbacks(heartbeatRunnable)
    mainHandler.removeCallbacks(reconnectRunnable)
    unregisterNetworkCallback()
    synchronized(pendingFrames) {
      pendingFrames.clear()
    }
    try {
      audioEngine?.dispose()
    } catch (_: Throwable) {
    }
    audioEngine = null
    try {
      webSocket?.close(1000, "Overlay closed")
    } catch (_: Throwable) {
    }
    webSocket = null
  }

  /** Releases OkHttp background threads and idle connections when the session is destroyed. */
  fun destroy() {
    stop()
    try {
      httpClient.dispatcher.executorService.shutdown()
      httpClient.connectionPool.evictAll()
    } catch (_: Throwable) {
    }
  }

  private fun registerNetworkCallback() {
    if (networkCallbackRegistered) return
    try {
      val cm = context.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager
      if (cm != null) {
        cm.registerDefaultNetworkCallback(networkCallback)
        networkCallbackRegistered = true
      }
    } catch (e: Throwable) {
      Log.w(TAG, "NetworkCallback unavailable; using timed backoff reconnect only", e)
    }
  }

  private fun unregisterNetworkCallback() {
    if (!networkCallbackRegistered) return
    try {
      val cm = context.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager
      cm?.unregisterNetworkCallback(networkCallback)
    } catch (_: Throwable) {
    }
    networkCallbackRegistered = false
  }

  private fun buildWsUrl(baseUrl: String): String {
    val wsBase = when {
      baseUrl.startsWith("https://") -> "wss://${baseUrl.removePrefix("https://")}"
      baseUrl.startsWith("http://") -> "ws://${baseUrl.removePrefix("http://")}"
      else -> baseUrl
    }
    val cid = chatId
    return if (!cid.isNullOrBlank()) {
      "$wsBase/api/v1/ai/voice?chatId=$cid"
    } else {
      "$wsBase/api/v1/ai/voice"
    }
  }

  private fun ensureConnected(cred: OtakuOverlayCredentialStore.OverlayCredential) {
    if (closed.get() || webSocket != null || !connecting.compareAndSet(false, true)) {
      return
    }

    mainHandler.removeCallbacks(reconnectRunnable)
    val gen = connectionGen.incrementAndGet()

    // Omit Origin header (native mobile client — matches React Native WebSocket and avoids
    // backend browser-origin CSWSH 403 rejection when apiBaseUrl is not in CORS allowlist).
    val request = Request.Builder()
      .url(buildWsUrl(cred.apiBaseUrl))
      .header("Sec-WebSocket-Protocol", "otaku.${cred.apiKey}")
      .build()

    httpClient.newWebSocket(request, object : WebSocketListener() {
      override fun onOpen(webSocket: WebSocket, response: Response) {
        if (closed.get() || gen != connectionGen.get()) {
          webSocket.close(1000, "Stale")
          return
        }
        connecting.set(false)
        reconnectAttempts = 0
        lastServerActivityMs = SystemClock.elapsedRealtime()
        this@OtakuStandaloneVoiceClient.webSocket = webSocket
        flushQueue(webSocket)
        mainHandler.removeCallbacks(heartbeatRunnable)
        mainHandler.postDelayed(heartbeatRunnable, HEARTBEAT_MS)
      }

      override fun onMessage(webSocket: WebSocket, text: String) {
        if (closed.get() || gen != connectionGen.get()) return
        lastServerActivityMs = SystemClock.elapsedRealtime()
        handleServerFrame(text)
      }

      override fun onFailure(webSocket: WebSocket, t: Throwable, response: Response?) {
        if (gen != connectionGen.get()) return
        connecting.set(false)
        this@OtakuStandaloneVoiceClient.webSocket = null
        mainHandler.removeCallbacks(heartbeatRunnable)
        if (closed.get()) return

        val httpCode = response?.code
        Log.w(TAG, "Standalone voice WS failure (http=$httpCode, attempt=$reconnectAttempts): ${t.message}")

        // Auth rejections (401/403) will never succeed on retry — fail fast cleanly.
        if (httpCode == 401 || httpCode == 403) {
          val expiredMsg = "Session expired. Open Otaku Wallet once to refresh live voice."
          currentError = expiredMsg
          inFlightTextCommand = null
          if (isTextOnlyMode) {
            callbacks.onTextReplyUpdate(expiredMsg, true, null)
          } else {
            callbacks.onFatalDisconnected(expiredMsg)
          }
          return
        }

        // If a standalone text query dropped before any tokens arrived, re-queue it once.
        val pendingText = inFlightTextCommand
        if (isTextOnlyMode && pendingText != null && currentTranscript.isBlank()) {
          synchronized(pendingFrames) {
            if (!pendingFrames.contains(pendingText)) {
              pendingFrames.addLast(pendingText)
            }
          }
        }

        scheduleReconnect(immediate = false)
      }

      override fun onClosed(webSocket: WebSocket, code: Int, reason: String) {
        if (gen != connectionGen.get()) return
        connecting.set(false)
        this@OtakuStandaloneVoiceClient.webSocket = null
        mainHandler.removeCallbacks(heartbeatRunnable)
        if (closed.get()) return

        // Reconnect automatically on idle/server restarts (1001, 1006, 1011, 1012, 1013).
        if (code == 4001 || code == 4401 || code == 4403) {
          val expiredMsg = "Session expired. Open Otaku Wallet once to refresh live voice."
          currentError = expiredMsg
          if (isTextOnlyMode) {
            callbacks.onTextReplyUpdate(expiredMsg, true, null)
          } else {
            callbacks.onFatalDisconnected(expiredMsg)
          }
        } else if (code != 1000 && !isTextOnlyMode) {
          scheduleReconnect(immediate = false)
        }
      }
    })
  }

  private fun scheduleReconnect(immediate: Boolean) {
    if (closed.get()) return

    if (!immediate && reconnectAttempts >= MAX_RECONNECT_ATTEMPTS) {
      val msg = "Could not reconnect to Otaku voice. Check your internet and try again."
      currentError = msg
      inFlightTextCommand = null
      if (isTextOnlyMode) {
        callbacks.onTextReplyUpdate(msg, true, null)
      } else {
        callbacks.onFatalDisconnected(msg)
      }
      return
    }

    val delayMs = if (immediate) {
      0L
    } else {
      val exp = min(RECONNECT_MAX_DELAY_MS, RECONNECT_BASE_DELAY_MS * (1L shl min(reconnectAttempts, 4)))
      val jitter = Random.nextLong(0L, 250L)
      reconnectAttempts += 1
      exp + jitter
    }

    if (!isTextOnlyMode) {
      currentToolLabel = "Reconnecting…"
      currentError = null
      emitUiState(0.16f, 0.06f, 0.06f, 0.04f)
    }

    mainHandler.removeCallbacks(reconnectRunnable)
    mainHandler.postDelayed(reconnectRunnable, delayMs)
  }

  private fun sendOrQueue(
    json: String,
    cred: OtakuOverlayCredentialStore.OverlayCredential? = null,
  ) {
    if (closed.get()) return
    val ws = webSocket
    if (ws != null) {
      try {
        if (ws.send(json)) {
          return
        }
      } catch (_: Throwable) {
      }
    }
    synchronized(pendingFrames) {
      if (pendingFrames.size >= MAX_QUEUED_FRAMES) {
        pendingFrames.removeFirst()
      }
      pendingFrames.addLast(json)
    }
    val resolvedCred = cred ?: activeCredential
    if (resolvedCred != null) {
      ensureConnected(resolvedCred)
    }
  }

  private fun sendImmediate(json: String) {
    try {
      webSocket?.send(json)
    } catch (_: Throwable) {
    }
  }

  private fun flushQueue(ws: WebSocket) {
    synchronized(pendingFrames) {
      while (pendingFrames.isNotEmpty()) {
        ws.send(pendingFrames.removeFirst())
      }
    }
  }

  private fun handleServerFrame(raw: String) {
    val obj = try {
      JSONObject(raw)
    } catch (_: Exception) {
      return
    }

    when (obj.optString("type")) {
      "pong" -> Unit

      "session.ready" -> {
        val cid = obj.optString("chatId")
        if (cid.isNotBlank()) chatId = cid
        reconnectAttempts = 0
        currentError = null
        currentToolLabel = null
        if (!isTextOnlyMode) {
          currentStatus = "listening"
          emitUiState(0.22f, 0.10f, 0.10f, 0.06f)
        }
      }

      "speech.started" -> {
        if (!isTextOnlyMode) {
          currentStatus = "listening"
          currentToolLabel = null
          if (speaking.getAndSet(false)) {
            val playedMs = audioEngine?.stopPlaybackAndGetPlayedMs() ?: 0
            sendImmediate(JSONObject().put("type", "interrupt").put("audioEndMs", playedMs).toString())
          }
          emitUiState(0.32f, 0.22f, 0.25f, 0.15f)
        }
      }

      "speech.stopped" -> {
        if (!isTextOnlyMode) {
          currentStatus = "thinking"
          emitUiState(0.50f, 0.34f, 0.38f, 0.24f)
        }
      }

      "transcript.user.delta", "transcript.user" -> {
        if (!isTextOnlyMode) {
          val text = obj.optString("text").trim()
          if (text.isNotEmpty()) {
            currentTranscript = "“$text”"
            emitUiState(0.38f, 0.24f, 0.28f, 0.18f)
          }
        }
      }

      "tool.start" -> {
        val toolName = obj.optString("name")
        currentStatus = "thinking"
        currentToolLabel = formatToolLabel(toolName)
        if (!isTextOnlyMode) {
          emitUiState(0.55f, 0.36f, 0.42f, 0.28f)
        }
      }

      "tool.result" -> {
        currentToolLabel = null
        val ok = obj.optBoolean("ok", false)
        val structured = obj.optJSONObject("structured")
        if (ok && structured != null) {
          val card = structured.optJSONObject("card")
          if (card != null) {
            currentCardJson = card.toString()
          }
        }
        if (isTextOnlyMode) {
          if (currentCardJson != null) {
            callbacks.onTextReplyUpdate(currentTranscript, false, currentCardJson)
          }
        } else {
          emitUiState(0.30f, 0.16f, 0.20f, 0.12f)
        }
      }

      "tx.proposal" -> {
        val proposal = obj.optJSONObject("proposal") ?: return
        val title = proposal.optString("advisoryTitle").takeIf { it.isNotBlank() }
        val proposalJson = proposal.toString()
        OtakuOverlayCredentialStore.savePendingTxProposal(context, proposalJson)
        callbacks.onTxProposal(title, proposalJson)
      }

      "response.started" -> {
        currentTranscript = ""
        currentToolLabel = null
        if (!isTextOnlyMode) {
          emitUiState(0.42f, 0.25f, 0.30f, 0.20f)
        }
      }

      "audio.delta" -> {
        if (!isTextOnlyMode) {
          val b64 = obj.optString("deltaBase64")
          if (b64.isNotEmpty()) {
            speaking.set(true)
            currentStatus = "speaking"
            audioEngine?.enqueuePlayback(b64)
          }
        }
      }

      "audio.done" -> {
        speaking.set(false)
        if (!isTextOnlyMode) {
          emitUiState(0.20f, 0.08f, 0.08f, 0.05f)
        }
      }

      "transcript.agent.delta" -> {
        val delta = obj.optString("delta")
        if (delta.isNotEmpty()) {
          inFlightTextCommand = null
          currentTranscript += delta
          if (isTextOnlyMode) {
            callbacks.onTextReplyUpdate(currentTranscript, false, currentCardJson)
          } else {
            emitUiState(0.60f, 0.38f, 0.45f, 0.30f)
          }
        }
      }

      "response.done" -> {
        speaking.set(false)
        inFlightTextCommand = null
        currentToolLabel = null
        val finalTranscript = obj.optString("transcript")
        if (finalTranscript.isNotBlank()) {
          currentTranscript = finalTranscript
        }
        if (isTextOnlyMode) {
          callbacks.onTextReplyUpdate(currentTranscript, true, currentCardJson)
        } else {
          currentStatus = "listening"
          emitUiState(0.20f, 0.08f, 0.08f, 0.05f)
        }
      }

      "error" -> {
        val message = obj.optString("message").ifBlank { "Voice error occurred." }
        val fatal = obj.optBoolean("fatal", false)
        currentError = message
        inFlightTextCommand = null
        if (isTextOnlyMode) {
          callbacks.onTextReplyUpdate(message, true, null)
        } else if (fatal) {
          callbacks.onFatalDisconnected(message)
        } else {
          emitUiState(0.20f, 0.08f, 0.08f, 0.05f)
        }
      }
    }
  }

  private fun emitUiState(energy: Float, bass: Float, mid: Float, treble: Float) {
    callbacks.onVoiceUiUpdate(
      status = currentStatus,
      energy = energy,
      bass = bass,
      mid = mid,
      treble = treble,
      transcript = currentTranscript,
      toolLabel = currentToolLabel,
      error = currentError,
      cardJson = currentCardJson,
    )
  }

  private fun formatToolLabel(name: String): String = when (name) {
    "searchTokens" -> "Searching Solana tokens…"
    "getMarketData" -> "Checking live market data…"
    "getTokenDetails" -> "Fetching token analytics…"
    "checkTokenSafety" -> "Running on-chain safety audit…"
    "analyzeWallet" -> "Inspecting wallet portfolio…"
    "getWalletTransactionHistory" -> "Reading recent transactions…"
    "getNftCollection", "getNftDetails" -> "Checking Solana NFTs…"
    "searchPredictionMarkets", "getMyPredictionPositions" -> "Checking prediction markets…"
    "getPerpMarkets", "getMyPerpPositions" -> "Checking perp markets…"
    "getLatestCryptoNews", "getSolanaKolPosts", "searchTwitter", "searchWeb" -> "Searching live updates…"
    else -> "Consulting Otaku tools…"
  }
}
