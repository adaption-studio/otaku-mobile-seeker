package finance.otaku.wallet.mwa

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.util.Base64
import android.util.Log
import com.solana.mobilewalletadapter.common.ProtocolContract
import com.solana.mobilewalletadapter.common.signin.SignInWithSolana
import com.solana.mobilewalletadapter.walletlib.association.AssociationUri
import com.solana.mobilewalletadapter.walletlib.authorization.AuthIssuerConfig
import com.solana.mobilewalletadapter.walletlib.authorization.AuthRepositoryImpl
import com.solana.mobilewalletadapter.walletlib.protocol.MobileWalletAdapterConfig
import com.solana.mobilewalletadapter.walletlib.scenario.AuthorizeRequest
import com.solana.mobilewalletadapter.walletlib.scenario.AuthorizedAccount
import com.solana.mobilewalletadapter.walletlib.scenario.DeauthorizedEvent
import com.solana.mobilewalletadapter.walletlib.scenario.LocalScenario
import com.solana.mobilewalletadapter.walletlib.scenario.ReauthorizeRequest
import com.solana.mobilewalletadapter.walletlib.scenario.Scenario
import com.solana.mobilewalletadapter.walletlib.scenario.ScenarioRequest
import com.solana.mobilewalletadapter.walletlib.scenario.SignAndSendTransactionsRequest
import com.solana.mobilewalletadapter.walletlib.scenario.SignInResult
import com.solana.mobilewalletadapter.walletlib.scenario.SignMessagesRequest
import com.solana.mobilewalletadapter.walletlib.scenario.SignPayloadsRequest
import com.solana.mobilewalletadapter.walletlib.scenario.SignTransactionsRequest
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import java.io.File
import java.io.IOException
import java.lang.ref.WeakReference
import java.nio.charset.StandardCharsets
import java.util.UUID
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.ExecutionException

/**
 * Process-wide MWA 2.0 `Scenario` coordinator.
 *
 * Starts the local WebSocket responder immediately when `OtakuMwaActivity` receives a
 * `solana-wallet:/v1/associate/local?...` intent (so cold-start handshakes succeed within
 * milliseconds before React Native even finishes booting), verifies calling client trust via
 * Digital Asset Links, and bridges every user-consent operation (`authorize`, SIWS `sign_in_payload`,
 * `sign_messages`, `sign_transactions`, `sign_and_send_transactions`) to TypeScript `mwaService`.
 */
object OtakuMwaSessionManager {
  private const val TAG = "OtakuMwaSessionManager"
  private const val MAX_TRANSACTIONS_PER_REQUEST = 10
  private const val MAX_MESSAGES_PER_REQUEST = 10
  private const val LOW_POWER_NO_CONNECTION_TIMEOUT_MS = 3_000L
  private const val AUTH_ISSUER_NAME = "otaku"
  private const val ACTIVE_WALLET_MARKER_FILE = "otaku_mwa_active_addr.txt"

  private val AUTH_ISSUER_CONFIG = AuthIssuerConfig(AUTH_ISSUER_NAME)

  private val MWA_CONFIG = MobileWalletAdapterConfig(
    MAX_TRANSACTIONS_PER_REQUEST,
    MAX_MESSAGES_PER_REQUEST,
    arrayOf<Any>(MobileWalletAdapterConfig.LEGACY_TRANSACTION_VERSION, 0),
    LOW_POWER_NO_CONNECTION_TIMEOUT_MS,
    arrayOf(
      ProtocolContract.FEATURE_ID_SIGN_TRANSACTIONS,
      ProtocolContract.FEATURE_ID_SIGN_IN_WITH_SOLANA,
    ),
  )

  private val SUPPORTED_CHAINS = setOf(
    ProtocolContract.CHAIN_SOLANA_MAINNET,
    ProtocolContract.CHAIN_SOLANA_DEVNET,
    ProtocolContract.CHAIN_SOLANA_TESTNET,
    "mainnet-beta",
    "devnet",
    "testnet",
  )

  private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
  private val mainHandler = Handler(Looper.getMainLooper())

  private data class TrackedRequest(
    val id: String,
    val sessionToken: String,
    val scenarioRequest: ScenarioRequest,
    val authorizationScopeBytes: ByteArray,
    val payloadForJs: Map<String, Any?>,
  )

  private val pendingRequests = ConcurrentHashMap<String, TrackedRequest>()

  @Volatile
  private var activeScenario: Scenario? = null

  @Volatile
  private var activeSessionToken: String? = null

  @Volatile
  private var activeTrustVerifier: MwaClientTrustVerifier? = null

  @Volatile
  private var hostActivityRef: WeakReference<OtakuMwaActivity>? = null

  @Volatile
  private var unconsumedColdStartPayload: Map<String, Any?>? = null

  @Volatile
  private var cachedActiveWalletAddress: String? = null

  fun setActiveWalletAddress(context: Context, addressBase58: String?): Boolean {
    val normalized = addressBase58?.trim()?.takeIf { it.isNotEmpty() }
    cachedActiveWalletAddress = normalized
    val file = File(context.applicationContext.noBackupFilesDir, ACTIVE_WALLET_MARKER_FILE)
    return try {
      if (normalized == null) {
        if (file.exists()) {
          file.delete()
        }
      } else {
        file.writeText(normalized, StandardCharsets.UTF_8)
      }
      true
    } catch (err: IOException) {
      Log.w(TAG, "Failed persisting active MWA address marker: ${err.message}")
      false
    }
  }

  private fun readActiveWalletAddress(context: Context): String? {
    val inMemory = cachedActiveWalletAddress
    if (!inMemory.isNullOrEmpty()) {
      return inMemory
    }
    val file = File(context.applicationContext.noBackupFilesDir, ACTIVE_WALLET_MARKER_FILE)
    if (!file.exists()) {
      return null
    }
    return try {
      file.readText(StandardCharsets.UTF_8).trim().takeIf { it.isNotEmpty() }?.also {
        cachedActiveWalletAddress = it
      }
    } catch (err: IOException) {
      Log.w(TAG, "Failed reading active MWA address marker: ${err.message}")
      null
    }
  }

  /**
   * Starts an MWA 2.0 responder `Scenario` for an incoming `solana-wallet:` Intent.
   * Returns `true` if the association URI was valid and the scenario started booting.
   */
  fun startSession(
    context: Context,
    intent: Intent?,
    callingPackage: String?,
    hostActivity: OtakuMwaActivity,
  ): Boolean {
    val dataUri = intent?.data
    if (dataUri == null) {
      Log.e(TAG, "MWA launch intent is missing data URI")
      NativeMobileWalletAdapterModule.emitError(
        "Solana Mobile Wallet Adapter",
        "Incoming wallet connection request had no association URI.",
      )
      return false
    }

    val associationUri = AssociationUri.parse(dataUri)
    if (associationUri == null) {
      Log.e(TAG, "Unsupported MWA association URI: $dataUri")
      NativeMobileWalletAdapterModule.emitError(
        "Solana Mobile Wallet Adapter",
        "Unsupported or malformed Solana Mobile Wallet Adapter URI.",
      )
      return false
    }

    // Tear down any stale prior scenario before binding the new session.
    closeActiveScenarioInternal(cancelRequests = true)

    val sessionToken = UUID.randomUUID().toString()
    val appContext = context.applicationContext
    val trustVerifier = MwaClientTrustVerifier(
      appContext.packageManager,
      callingPackage,
      associationUri,
    )

    activeSessionToken = sessionToken
    activeTrustVerifier = trustVerifier
    hostActivityRef = WeakReference(hostActivity)

    val scenario = try {
      associationUri.createScenario(
        appContext,
        MWA_CONFIG,
        AUTH_ISSUER_CONFIG,
        ScenarioCallbacks(appContext, sessionToken, trustVerifier),
      )
    } catch (err: RuntimeException) {
      Log.e(TAG, "Failed to construct MWA scenario: ${err.message}", err)
      NativeMobileWalletAdapterModule.emitError(
        "Solana Mobile Wallet Adapter",
        err.message ?: "Failed to initialize local wallet session.",
      )
      return false
    }

    activeScenario = scenario

    scope.launch(Dispatchers.IO) {
      try {
        scenario.startAsync().get()
      } catch (err: ExecutionException) {
        Log.e(TAG, "Failed establishing MWA session ($sessionToken): ${err.cause?.message ?: err.message}", err)
        handleSessionStartupFailure(sessionToken, "Failed to establish encrypted local wallet session.")
      } catch (err: InterruptedException) {
        Log.w(TAG, "MWA session startup interrupted ($sessionToken): ${err.message}")
        handleSessionStartupFailure(sessionToken, "Local wallet session startup was interrupted.")
      } catch (err: RuntimeException) {
        Log.e(TAG, "Unexpected error starting MWA session ($sessionToken): ${err.message}", err)
        handleSessionStartupFailure(sessionToken, err.message ?: "Local wallet session failed.")
      }
    }

    return true
  }

  fun onHostYieldedBackToUser(hostActivity: OtakuMwaActivity) {
    val currentHost = hostActivityRef?.get()
    if (currentHost !== hostActivity) {
      return
    }

    val token = activeSessionToken
    if (token != null) {
      Log.i(TAG, "User navigated back out of wallet UI during MWA session $token; declining pending requests")
      declineAllForSession(token)
      closeActiveScenarioInternal(cancelRequests = false)
      NativeMobileWalletAdapterModule.emitSessionTerminated(token, shouldMinimizeHost = false)
    }

    hostActivity.completeSessionAndFinish(Activity.RESULT_CANCELED)
  }

  fun consumePendingRequest(): Map<String, Any?>? {
    val payload = unconsumedColdStartPayload
    unconsumedColdStartPayload = null
    return payload
  }

  fun resolveAuthorize(
    requestId: String,
    publicKeyBase64: String,
    displayAddress: String,
    accountLabel: String,
    chains: List<String>,
    features: List<String>,
    signInResultMap: Map<String, String>?,
  ): Boolean {
    val tracked = pendingRequests.remove(requestId)
    if (tracked == null) {
      Log.w(TAG, "resolveAuthorize called for unknown or expired requestId=$requestId")
      return false
    }

    val request = tracked.scenarioRequest as? AuthorizeRequest
    if (request == null) {
      Log.e(TAG, "resolveAuthorize called on non-AuthorizeRequest ($requestId)")
      return false
    }

    return try {
      val publicKeyBytes = decodeBase64Strict(publicKeyBase64)
      val optionalFeaturesSubset = if (features.isEmpty()) null else features.toTypedArray()
      val account = AuthorizedAccount(
        publicKeyBytes,
        displayAddress,
        "base58",
        accountLabel,
        null,
        chains.toTypedArray(),
        optionalFeaturesSubset,
      )

      val signInResult = if (signInResultMap != null) {
        val siwsPubKey = decodeBase64Strict(
          signInResultMap["publicKeyBase64"]
            ?: throw IllegalArgumentException("Missing signInResult.publicKeyBase64")
        )
        val signedMessage = decodeBase64Strict(
          signInResultMap["signedMessageBase64"]
            ?: throw IllegalArgumentException("Missing signInResult.signedMessageBase64")
        )
        val signature = decodeBase64Strict(
          signInResultMap["signatureBase64"]
            ?: throw IllegalArgumentException("Missing signInResult.signatureBase64")
        )
        val signatureType = signInResultMap["signatureType"] ?: "ed25519"
        SignInResult(siwsPubKey, signedMessage, signature, signatureType)
      } else {
        null
      }

      request.completeWithAuthorize(
        arrayOf(account),
        null,
        tracked.authorizationScopeBytes,
        signInResult,
      )
      NativeMobileWalletAdapterModule.emitSessionsChanged()
      true
    } catch (err: IllegalArgumentException) {
      Log.e(TAG, "Invalid Base64 or SIWS payload in resolveAuthorize: ${err.message}", err)
      request.completeWithInternalError(err)
      false
    } catch (err: RuntimeException) {
      Log.e(TAG, "Runtime failure completing MWA authorize: ${err.message}", err)
      request.completeWithInternalError(err)
      false
    }
  }

  fun resolveSignPayloads(
    requestId: String,
    signedPayloadsBase64: List<String>,
  ): Boolean {
    val tracked = pendingRequests.remove(requestId)
    if (tracked == null) {
      Log.w(TAG, "resolveSignPayloads called for unknown or expired requestId=$requestId")
      return false
    }

    val request = tracked.scenarioRequest as? SignPayloadsRequest
    if (request == null) {
      Log.e(TAG, "resolveSignPayloads called on non-SignPayloadsRequest ($requestId)")
      return false
    }

    return try {
      val decoded = Array(signedPayloadsBase64.size) { index ->
        decodeBase64Strict(signedPayloadsBase64[index])
      }
      request.completeWithSignedPayloads(decoded)
      true
    } catch (err: IllegalArgumentException) {
      Log.e(TAG, "Invalid Base64 payload in resolveSignPayloads: ${err.message}", err)
      request.completeWithInternalError(err)
      false
    } catch (err: RuntimeException) {
      Log.e(TAG, "Runtime failure completing MWA signPayloads: ${err.message}", err)
      request.completeWithInternalError(err)
      false
    }
  }

  fun resolveSignAndSendTransactions(
    requestId: String,
    signaturesBase64: List<String>,
  ): Boolean {
    val tracked = pendingRequests.remove(requestId)
    if (tracked == null) {
      Log.w(TAG, "resolveSignAndSendTransactions called for unknown or expired requestId=$requestId")
      return false
    }

    val request = tracked.scenarioRequest as? SignAndSendTransactionsRequest
    if (request == null) {
      Log.e(TAG, "resolveSignAndSendTransactions called on non-SignAndSendTransactionsRequest ($requestId)")
      return false
    }

    return try {
      val decoded = Array(signaturesBase64.size) { index ->
        decodeBase64Strict(signaturesBase64[index])
      }
      request.completeWithSignatures(decoded)
      true
    } catch (err: IllegalArgumentException) {
      Log.e(TAG, "Invalid Base64 signature in resolveSignAndSendTransactions: ${err.message}", err)
      request.completeWithInternalError(err)
      false
    } catch (err: RuntimeException) {
      Log.e(TAG, "Runtime failure completing MWA signAndSendTransactions: ${err.message}", err)
      request.completeWithInternalError(err)
      false
    }
  }

  fun rejectRequest(
    requestId: String,
    reasonCode: String,
    validMask: List<Boolean>?,
    submittedSignaturesBase64: List<String?>?,
    errorMessage: String?,
  ): Boolean {
    val tracked = pendingRequests.remove(requestId)
    if (tracked == null) {
      Log.w(TAG, "rejectRequest called for unknown or already completed requestId=$requestId")
      return false
    }

    val req = tracked.scenarioRequest
    try {
      when (reasonCode) {
        "cluster_not_supported" -> {
          if (req is AuthorizeRequest) {
            req.completeWithClusterNotSupported()
          } else {
            declineGeneric(req)
          }
        }
        "authorization_not_valid" -> {
          when (req) {
            is SignPayloadsRequest -> req.completeWithAuthorizationNotValid()
            is SignAndSendTransactionsRequest -> req.completeWithAuthorizationNotValid()
            else -> declineGeneric(req)
          }
        }
        "too_many_payloads" -> {
          when (req) {
            is SignPayloadsRequest -> req.completeWithTooManyPayloads()
            is SignAndSendTransactionsRequest -> req.completeWithTooManyPayloads()
            else -> declineGeneric(req)
          }
        }
        "invalid_payloads" -> {
          val mask = validMask?.toBooleanArray()
          when {
            req is SignPayloadsRequest && mask != null -> req.completeWithInvalidPayloads(mask)
            req is SignAndSendTransactionsRequest && mask != null -> req.completeWithInvalidSignatures(mask)
            else -> declineGeneric(req)
          }
        }
        "not_submitted" -> {
          if (req is SignAndSendTransactionsRequest && submittedSignaturesBase64 != null) {
            val sigs = Array<ByteArray?>(submittedSignaturesBase64.size) { index ->
              submittedSignaturesBase64[index]?.let { decodeBase64Strict(it) }
            }
            req.completeWithNotSubmitted(sigs)
          } else {
            declineGeneric(req)
          }
        }
        "internal_error" -> {
          req.completeWithInternalError(RuntimeException(errorMessage ?: "Wallet internal error"))
        }
        else -> {
          declineGeneric(req)
        }
      }
      return true
    } catch (err: RuntimeException) {
      Log.e(TAG, "Failed rejecting MWA request ($requestId, reason=$reasonCode): ${err.message}", err)
      return false
    }
  }

  fun listAuthorizedDapps(context: Context): List<Map<String, Any?>> {
    val repo = AuthRepositoryImpl(context.applicationContext, AUTH_ISSUER_CONFIG)
    repo.start()
    return try {
      val result = mutableListOf<Map<String, Any?>>()
      val identities = repo.authorizedIdentities
      for (identity in identities) {
        val authorizations = repo.getAuthorizations(identity)
          .filter { !it.isExpired && !it.isRevoked }
        if (authorizations.isEmpty()) {
          continue
        }
        val latest = authorizations.maxByOrNull { it.issued } ?: authorizations.first()
        val scopeText = String(latest.scope, StandardCharsets.UTF_8)
        val firstAccount = latest.authorizedAccounts.firstOrNull()
        result.add(
          mapOf(
            "identityKey" to buildIdentityKey(identity.name, identity.uri),
            "name" to identity.name,
            "uri" to (identity.uri?.toString() ?: ""),
            "iconRelativeUri" to (identity.relativeIconUri?.toString() ?: ""),
            "chain" to latest.chain,
            "scope" to scopeText,
            "issuedAt" to latest.issued,
            "expiresAt" to latest.expires,
            "displayAddress" to (firstAccount?.displayAddress ?: ""),
          )
        )
      }
      result
    } finally {
      repo.stop()
    }
  }

  fun revokeAuthorizedDapp(context: Context, identityKey: String): Boolean {
    val repo = AuthRepositoryImpl(context.applicationContext, AUTH_ISSUER_CONFIG)
    repo.start()
    return try {
      val target = repo.authorizedIdentities.firstOrNull { identity ->
        buildIdentityKey(identity.name, identity.uri) == identityKey
      }
      if (target == null) {
        false
      } else {
        val revoked = repo.revoke(target)
        if (revoked) {
          NativeMobileWalletAdapterModule.emitSessionsChanged()
        }
        revoked
      }
    } finally {
      repo.stop()
    }
  }

  fun clearAllAuthorizations(context: Context): Boolean {
    closeActiveScenarioInternal(cancelRequests = true)
    val appContext = context.applicationContext
    val repo = AuthRepositoryImpl(appContext, AUTH_ISSUER_CONFIG)
    repo.start()
    try {
      for (identity in repo.authorizedIdentities) {
        repo.revoke(identity)
      }
    } finally {
      repo.stop()
    }

    cachedActiveWalletAddress = null
    val markerFile = File(appContext.noBackupFilesDir, ACTIVE_WALLET_MARKER_FILE)
    if (markerFile.exists()) {
      markerFile.delete()
    }
    val dbName = "${AUTH_ISSUER_CONFIG.name}-solana-wallet-lib-auth.db"
    val deleted = appContext.deleteDatabase(dbName)
    NativeMobileWalletAdapterModule.emitSessionsChanged()
    return deleted
  }

  private fun doesAuthorizationMatchActiveAccount(
    appContext: Context,
    identityName: String?,
    identityUri: Uri?,
    chain: String?,
    activeDisplayAddress: String,
  ): Boolean {
    val repo = AuthRepositoryImpl(appContext, AUTH_ISSUER_CONFIG)
    repo.start()
    return try {
      val matchingIdentity = repo.authorizedIdentities.firstOrNull { identity ->
        identity.name == (identityName ?: "") &&
          (identity.uri?.toString() ?: "") == (identityUri?.toString() ?: "")
      } ?: return false

      val records = repo.getAuthorizations(matchingIdentity)
        .filter { !it.isExpired && !it.isRevoked && (chain == null || it.chain == chain) }

      records.any { record ->
        record.authorizedAccounts.any { account ->
          account.displayAddress == activeDisplayAddress
        }
      }
    } finally {
      repo.stop()
    }
  }

  private fun buildIdentityKey(name: String?, uri: Uri?): String {
    return "${name.orEmpty()}|${uri?.toString().orEmpty()}"
  }

  private fun declineGeneric(req: ScenarioRequest) {
    when (req) {
      is AuthorizeRequest -> req.completeWithDecline()
      is ReauthorizeRequest -> req.completeWithDecline()
      is SignPayloadsRequest -> req.completeWithDecline()
      is SignAndSendTransactionsRequest -> req.completeWithDecline()
      else -> req.cancel()
    }
  }

  private fun declineAllForSession(sessionToken: String) {
    val iterator = pendingRequests.entries.iterator()
    while (iterator.hasNext()) {
      val entry = iterator.next()
      if (entry.value.sessionToken == sessionToken) {
        iterator.remove()
        try {
          declineGeneric(entry.value.scenarioRequest)
        } catch (err: RuntimeException) {
          Log.w(TAG, "Error declining aborted request ${entry.key}: ${err.message}")
        }
      }
    }
    if (unconsumedColdStartPayload?.get("sessionToken") == sessionToken) {
      unconsumedColdStartPayload = null
    }
  }

  private fun closeActiveScenarioInternal(cancelRequests: Boolean) {
    val token = activeSessionToken
    if (cancelRequests && token != null) {
      declineAllForSession(token)
    }
    val existing = activeScenario
    activeScenario = null
    if (existing != null) {
      try {
        existing.close()
      } catch (err: RuntimeException) {
        Log.w(TAG, "Error closing active MWA scenario: ${err.message}")
      }
    }
  }

  private fun handleSessionStartupFailure(sessionToken: String, message: String) {
    mainHandler.post {
      if (activeSessionToken == sessionToken) {
        activeSessionToken = null
        activeScenario = null
        hostActivityRef?.get()?.completeSessionAndFinish(Activity.RESULT_CANCELED)
        hostActivityRef = null
      }
      NativeMobileWalletAdapterModule.emitError("Solana Mobile Wallet Adapter", message)
    }
  }

  private fun registerAndDispatchRequest(
    sessionToken: String,
    scenarioRequest: ScenarioRequest,
    scopeBytes: ByteArray,
    payload: Map<String, Any?>,
  ) {
    val requestId = payload["requestId"] as String
    // MWA processes one interactive request at a time within a session; cancel any stale request.
    val staleIterator = pendingRequests.entries.iterator()
    while (staleIterator.hasNext()) {
      val existing = staleIterator.next()
      if (existing.value.sessionToken == sessionToken) {
        staleIterator.remove()
        existing.value.scenarioRequest.cancel()
      }
    }

    val tracked = TrackedRequest(
      id = requestId,
      sessionToken = sessionToken,
      scenarioRequest = scenarioRequest,
      authorizationScopeBytes = scopeBytes,
      payloadForJs = payload,
    )
    pendingRequests[requestId] = tracked

    val deliveredLive = NativeMobileWalletAdapterModule.emitRequest(payload)
    if (!deliveredLive) {
      unconsumedColdStartPayload = payload
    }
  }

  private fun encodeBase64(bytes: ByteArray): String =
    Base64.encodeToString(bytes, Base64.NO_WRAP)

  private fun decodeBase64Strict(encoded: String): ByteArray =
    Base64.decode(encoded, Base64.DEFAULT)

  private fun serializeSignInPayload(payload: SignInWithSolana.Payload): Map<String, Any?> {
    return mapOf(
      "domain" to payload.domain,
      "addressBase64" to payload.addressRaw?.let { encodeBase64(it) },
      "statement" to payload.statement,
      "uri" to payload.uri?.toString(),
      "version" to payload.version,
      "chainId" to payload.chainId,
      "nonce" to payload.nonce,
      "issuedAt" to payload.issuedAt,
      "expirationTime" to payload.expirationTime,
      "notBefore" to payload.notBefore,
      "requestId" to payload.requestId,
      "resources" to payload.resources?.map { it.toString() },
    )
  }

  private class ScenarioCallbacks(
    private val appContext: Context,
    private val sessionToken: String,
    private val trustVerifier: MwaClientTrustVerifier,
  ) : LocalScenario.Callbacks {

    override fun onScenarioReady() = Unit

    override fun onScenarioServingClients() = Unit

    override fun onScenarioServingComplete() {
      mainHandler.post {
        if (activeSessionToken == sessionToken) {
          activeScenario?.close()
        }
      }
    }

    override fun onScenarioComplete() = Unit

    override fun onScenarioError() {
      Log.w(TAG, "MWA scenario protocol error ($sessionToken)")
      NativeMobileWalletAdapterModule.emitError(
        "Solana Mobile Wallet Adapter",
        "The connected dApp terminated the local wallet session unexpectedly.",
      )
    }

    override fun onScenarioTeardownComplete() {
      mainHandler.post {
        val isCurrent = activeSessionToken == sessionToken
        if (isCurrent) {
          activeSessionToken = null
          activeScenario = null
          activeTrustVerifier = null
          hostActivityRef?.get()?.completeSessionAndFinish(Activity.RESULT_OK)
          hostActivityRef = null
        }

        // Clean up any abandoned requests from this torn-down scenario.
        val iterator = pendingRequests.entries.iterator()
        while (iterator.hasNext()) {
          if (iterator.next().value.sessionToken == sessionToken) {
            iterator.remove()
          }
        }
        if (unconsumedColdStartPayload?.get("sessionToken") == sessionToken) {
          unconsumedColdStartPayload = null
        }

        NativeMobileWalletAdapterModule.emitSessionTerminated(
          sessionToken = sessionToken,
          shouldMinimizeHost = isCurrent,
        )
      }
    }

    override fun onLowPowerAndNoConnection() {
      Log.w(TAG, "Device power-save mode may have suppressed local WebSocket connection ($sessionToken)")
      NativeMobileWalletAdapterModule.emitError(
        "Battery Saver Active",
        "Android Battery Saver may block local dApp connections. Disable Battery Saver if connection fails.",
      )
    }

    override fun onAuthorizeRequest(request: AuthorizeRequest) {
      val requestedChain = request.chain
      if (!SUPPORTED_CHAINS.contains(requestedChain)) {
        Log.w(TAG, "Rejecting unsupported MWA chain '$requestedChain'")
        request.completeWithClusterNotSupported()
        return
      }

      scope.launch {
        val verification = trustVerifier.verifyAuthorizationSource(request.identityUri)
        val requestId = UUID.randomUUID().toString()
        val scopeBytes = verification.authorizationScope.toByteArray(StandardCharsets.UTF_8)

        val payload = mapOf(
          "requestId" to requestId,
          "sessionToken" to sessionToken,
          "method" to "authorize",
          "identityName" to request.identityName,
          "identityUri" to request.identityUri?.toString(),
          "iconRelativeUri" to request.iconRelativeUri?.toString(),
          "chain" to request.chain,
          "features" to request.features?.toList(),
          "addresses" to request.addresses?.toList(),
          "signInPayload" to request.signInPayload?.let { serializeSignInPayload(it) },
          "authorizationScope" to verification.authorizationScope,
          "verifyValidation" to verification.verifyValidation,
          "isLocallyVerifiedHttpsOrigin" to verification.isLocallyVerifiedHttpsOrigin,
          "verifiedOriginUrl" to verification.verifiedOriginUrl,
          "associationSource" to verification.associationSource,
          "callingPackage" to verification.callingPackage,
        )

        registerAndDispatchRequest(sessionToken, request, scopeBytes, payload)
      }
    }

    override fun onReauthorizeRequest(request: ReauthorizeRequest) {
      val scopeStr = String(request.authorizationScope, StandardCharsets.UTF_8)
      scope.launch {
        val activeAddress = readActiveWalletAddress(appContext)
        if (activeAddress == null) {
          Log.w(TAG, "Declining MWA reauthorize: no active wallet account configured")
          request.completeWithDecline()
          return@launch
        }

        val allowedByTrust = trustVerifier.verifyReauthorizationSource(scopeStr, request.identityUri)
        if (!allowedByTrust) {
          Log.w(TAG, "Declining MWA reauthorize for '${request.identityUri}' (scope='$scopeStr')")
          request.completeWithDecline()
          return@launch
        }

        val matchesActiveAccount = doesAuthorizationMatchActiveAccount(
          appContext = appContext,
          identityName = request.identityName,
          identityUri = request.identityUri,
          chain = request.chain,
          activeDisplayAddress = activeAddress,
        )
        if (!matchesActiveAccount) {
          Log.i(TAG, "Active wallet account changed since initial authorize; requiring fresh authorize")
          request.completeWithDecline()
          return@launch
        }

        request.completeWithReauthorize()
      }
    }

    override fun onDeauthorizedEvent(event: DeauthorizedEvent) {
      Log.i(TAG, "dApp '${event.identityName}' deauthorized MWA token")
      event.complete()
      NativeMobileWalletAdapterModule.emitSessionsChanged()
    }

    override fun onSignTransactionsRequest(request: SignTransactionsRequest) {
      val scopeStr = String(request.authorizationScope, StandardCharsets.UTF_8)
      if (!trustVerifier.verifyPrivilegedMethodSource(scopeStr, request.identityUri)) {
        request.completeWithDecline()
        return
      }

      if (request.payloads.size > MAX_TRANSACTIONS_PER_REQUEST) {
        request.completeWithTooManyPayloads()
        return
      }

      val requestId = UUID.randomUUID().toString()
      val payload = mapOf(
        "requestId" to requestId,
        "sessionToken" to sessionToken,
        "method" to "sign_transactions",
        "identityName" to request.identityName,
        "identityUri" to request.identityUri?.toString(),
        "iconRelativeUri" to request.iconRelativeUri?.toString(),
        "chain" to request.chain,
        "authorizationScope" to scopeStr,
        "isLocallyVerifiedHttpsOrigin" to scopeStr.startsWith("app,"),
        "verifyValidation" to if (scopeStr.startsWith("app,")) {
          MwaClientTrustVerifier.VALIDATION_VALID
        } else {
          MwaClientTrustVerifier.VALIDATION_UNKNOWN
        },
        "callingPackage" to trustVerifier.callingPackage,
        "authorizedAddressesBase64" to request.authorizedAccounts.map { encodeBase64(it.publicKey) },
        "payloadsBase64" to request.payloads.map { encodeBase64(it) },
      )

      registerAndDispatchRequest(sessionToken, request, request.authorizationScope, payload)
    }

    override fun onSignMessagesRequest(request: SignMessagesRequest) {
      val scopeStr = String(request.authorizationScope, StandardCharsets.UTF_8)
      if (!trustVerifier.verifyPrivilegedMethodSource(scopeStr, request.identityUri)) {
        request.completeWithDecline()
        return
      }

      val allAddressesAuthorized =
        request.addresses.isNotEmpty() &&
          request.addresses.all { requestedAddr ->
            request.authorizedAccounts.any { account ->
              account.publicKey.contentEquals(requestedAddr)
            }
          }
      if (!allAddressesAuthorized) {
        Log.w(TAG, "MWA sign_messages requested for one or more unauthorized signer addresses")
        request.completeWithAuthorizationNotValid()
        return
      }

      if (request.payloads.size > MAX_MESSAGES_PER_REQUEST) {
        request.completeWithTooManyPayloads()
        return
      }

      val requestId = UUID.randomUUID().toString()
      val payload = mapOf(
        "requestId" to requestId,
        "sessionToken" to sessionToken,
        "method" to "sign_messages",
        "identityName" to request.identityName,
        "identityUri" to request.identityUri?.toString(),
        "iconRelativeUri" to request.iconRelativeUri?.toString(),
        "chain" to request.chain,
        "authorizationScope" to scopeStr,
        "isLocallyVerifiedHttpsOrigin" to scopeStr.startsWith("app,"),
        "verifyValidation" to if (scopeStr.startsWith("app,")) {
          MwaClientTrustVerifier.VALIDATION_VALID
        } else {
          MwaClientTrustVerifier.VALIDATION_UNKNOWN
        },
        "callingPackage" to trustVerifier.callingPackage,
        "addressesBase64" to request.addresses.map { encodeBase64(it) },
        "authorizedAddressesBase64" to request.authorizedAccounts.map { encodeBase64(it.publicKey) },
        "payloadsBase64" to request.payloads.map { encodeBase64(it) },
      )

      registerAndDispatchRequest(sessionToken, request, request.authorizationScope, payload)
    }

    override fun onSignAndSendTransactionsRequest(request: SignAndSendTransactionsRequest) {
      val scopeStr = String(request.authorizationScope, StandardCharsets.UTF_8)
      if (!trustVerifier.verifyPrivilegedMethodSource(scopeStr, request.identityUri)) {
        request.completeWithDecline()
        return
      }

      if (request.payloads.size > MAX_TRANSACTIONS_PER_REQUEST) {
        request.completeWithTooManyPayloads()
        return
      }

      val requestId = UUID.randomUUID().toString()
      val payload = mapOf(
        "requestId" to requestId,
        "sessionToken" to sessionToken,
        "method" to "sign_and_send_transactions",
        "identityName" to request.identityName,
        "identityUri" to request.identityUri?.toString(),
        "iconRelativeUri" to request.iconRelativeUri?.toString(),
        "chain" to request.chain,
        "authorizationScope" to scopeStr,
        "isLocallyVerifiedHttpsOrigin" to scopeStr.startsWith("app,"),
        "verifyValidation" to if (scopeStr.startsWith("app,")) {
          MwaClientTrustVerifier.VALIDATION_VALID
        } else {
          MwaClientTrustVerifier.VALIDATION_UNKNOWN
        },
        "callingPackage" to trustVerifier.callingPackage,
        "authorizedAddressesBase64" to request.authorizedAccounts.map { encodeBase64(it.publicKey) },
        "payloadsBase64" to request.payloads.map { encodeBase64(it) },
        "minContextSlot" to request.minContextSlot,
        "commitment" to request.commitment,
        "skipPreflight" to request.skipPreflight,
        "maxRetries" to request.maxRetries,
        "waitForCommitmentToSendNextTransaction" to request.waitForCommitmentToSendNextTransaction,
      )

      registerAndDispatchRequest(sessionToken, request, request.authorizationScope, payload)
    }
  }
}
