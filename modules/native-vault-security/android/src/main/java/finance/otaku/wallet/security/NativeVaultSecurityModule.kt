package finance.otaku.wallet.security

import android.content.DialogInterface
import android.hardware.biometrics.BiometricManager
import android.hardware.biometrics.BiometricPrompt
import android.os.Build
import android.os.CancellationSignal
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyPermanentlyInvalidatedException
import android.security.keystore.KeyProperties
import android.util.Base64
import android.view.WindowManager
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import org.json.JSONObject
import java.io.File
import java.security.KeyPairGenerator
import java.security.KeyStore
import java.security.SecureRandom
import java.security.spec.MGF1ParameterSpec
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.Mac
import javax.crypto.SecretKey
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.OAEPParameterSpec
import javax.crypto.spec.PBEKeySpec
import javax.crypto.spec.PSource
import javax.crypto.spec.SecretKeySpec

class NativeVaultSecurityModule : Module() {
  companion object {
    private const val HARDWARE_WRAP_KEY_ALIAS = "otaku.vault.hw.wrap.v1"
    private const val HARDWARE_KDF_HMAC_ALIAS = "otaku.vault.kdf.hmac.v1"
    private const val BIOMETRIC_RSA_KEY_ALIAS = "otaku.vault.biometric.crypto.v1"
    private const val ANDROID_KEYSTORE = "AndroidKeyStore"
    private const val AES_GCM_TRANSFORMATION = "AES/GCM/NoPadding"
    private const val RSA_OAEP_TRANSFORMATION = "RSA/ECB/OAEPWithSHA-256AndMGF1Padding"
    private const val HMAC_SHA256_ALGORITHM = "HmacSHA256"
    private const val HW_ENVELOPE_PREFIX = "hw1:"
    private const val BIO_ENVELOPE_PREFIX = "bio1:"
    private const val GCM_TAG_BITS = 128
    private const val MIN_OWASP_ITERATIONS = 210_000
    private const val RATE_LIMIT_FILENAME = "otaku_pin_rl.hw1"
    private const val MIN_ATTEMPT_INTERVAL_MS = 250L
    private const val SECOND_MS = 1_000L
    private const val MINUTE_MS = 60L * SECOND_MS
  }

  private val cryptoExecutor: ExecutorService = Executors.newFixedThreadPool(2)
  private val mainHandler = Handler(Looper.getMainLooper())
  private val keyLock = Any()
  private val rateLimitLock = Any()
  private val secureRandom = SecureRandom()

  @Volatile
  private var lastKdfAttemptElapsedMs = 0L

  override fun definition() = ModuleDefinition {
    Name("NativeVaultSecurity")

    OnDestroy {
      cryptoExecutor.shutdownNow()
    }

    AsyncFunction("derivePbkdf2Sha512Hex") { password: String, saltHex: String, iterations: Int, keyLengthBytes: Int, promise: Promise ->
      if (iterations < MIN_OWASP_ITERATIONS || keyLengthBytes !in 16..64) {
        promise.reject("E_PBKDF2_ARGS", "Iterations must meet >= 210,000 OWASP PBKDF2-SHA512 standard", null)
        return@AsyncFunction
      }

      cryptoExecutor.execute {
        val remainingLockout = synchronized(rateLimitLock) {
          getRemainingLockoutLocked(System.currentTimeMillis())
        }

        if (remainingLockout > 0L) {
          promise.reject("E_VAULT_LOCKOUT", "LOCKOUT:$remainingLockout", null)
          return@execute
        }

        synchronized(rateLimitLock) {
          val nowElapsed = SystemClock.elapsedRealtime()
          val elapsedSinceLast = nowElapsed - lastKdfAttemptElapsedMs
          if (lastKdfAttemptElapsedMs > 0L && elapsedSinceLast in 0 until MIN_ATTEMPT_INTERVAL_MS) {
            try {
              Thread.sleep(MIN_ATTEMPT_INTERVAL_MS - elapsedSinceLast)
            } catch (_: InterruptedException) {
              Thread.currentThread().interrupt()
            }
          }
          lastKdfAttemptElapsedMs = SystemClock.elapsedRealtime()
        }

        val passwordBytes = password.toByteArray(Charsets.UTF_8)
        val saltBytes = decodeHex(saltHex)
        val kdfInput = ByteArray(passwordBytes.size + 1 + saltBytes.size)
        System.arraycopy(passwordBytes, 0, kdfInput, 0, passwordBytes.size)
        kdfInput[passwordBytes.size] = 0x00
        System.arraycopy(saltBytes, 0, kdfInput, passwordBytes.size + 1, saltBytes.size)

        var pepperedBytes: ByteArray? = null
        var pepperedChars: CharArray? = null
        var spec: PBEKeySpec? = null
        var derived: ByteArray? = null

        try {
          val macKey = getOrCreateHardwareHmacKey()
          val mac = Mac.getInstance(HMAC_SHA256_ALGORITHM)
          mac.init(macKey)
          pepperedBytes = mac.doFinal(kdfInput)
          pepperedChars = encodeHexChars(pepperedBytes)

          spec = PBEKeySpec(pepperedChars, saltBytes, iterations, keyLengthBytes * 8)
          val factory = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA512")
          derived = factory.generateSecret(spec).encoded
          promise.resolve(encodeHex(derived))
        } catch (err: Throwable) {
          promise.reject("E_PBKDF2_FAILED", err.message ?: "PBKDF2 key derivation failed", err)
        } finally {
          spec?.clearPassword()
          passwordBytes.fill(0)
          kdfInput.fill(0)
          pepperedBytes?.fill(0)
          pepperedChars?.fill('\u0000')
          saltBytes.fill(0)
          derived?.fill(0)
        }
      }
    }

    AsyncFunction("hardwareSeal") { plaintext: String, promise: Promise ->
      cryptoExecutor.execute {
        try {
          promise.resolve(sealStringInternal(plaintext))
        } catch (err: Throwable) {
          promise.reject("E_HW_SEAL_FAILED", err.message ?: "Hardware sealing failed", err)
        }
      }
    }

    AsyncFunction("hardwareOpen") { sealedPayload: String, promise: Promise ->
      if (!sealedPayload.startsWith(HW_ENVELOPE_PREFIX)) {
        promise.reject("E_HW_FORMAT", "Payload is not hardware-sealed", null)
        return@AsyncFunction
      }

      cryptoExecutor.execute {
        try {
          promise.resolve(openStringInternal(sealedPayload))
        } catch (err: Throwable) {
          promise.reject("E_HW_OPEN_FAILED", err.message ?: "Hardware unsealing failed", err)
        }
      }
    }

    AsyncFunction("biometricSeal") { plaintext: String, promise: Promise ->
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.P) {
        promise.reject("E_BIO_UNSUPPORTED", "Hardware BiometricPrompt requires Android 9+", null)
        return@AsyncFunction
      }

      cryptoExecutor.execute {
        val plaintextBytes = plaintext.toByteArray(Charsets.UTF_8)
        val sessionKey = ByteArray(32)

        try {
          secureRandom.nextBytes(sessionKey)

          val aesCipher = Cipher.getInstance(AES_GCM_TRANSFORMATION)
          aesCipher.init(Cipher.ENCRYPT_MODE, SecretKeySpec(sessionKey, "AES"))
          val aesIv = aesCipher.iv
          val aesCt = aesCipher.doFinal(plaintextBytes)

          val publicKey = getOrCreateBiometricPublicKey()
          val rsaCipher = Cipher.getInstance(RSA_OAEP_TRANSFORMATION)
          rsaCipher.init(Cipher.ENCRYPT_MODE, publicKey, createOaepSpec())
          val wrappedKey = rsaCipher.doFinal(sessionKey)

          val wrappedB64 = Base64.encodeToString(wrappedKey, Base64.NO_WRAP)
          val ivB64 = Base64.encodeToString(aesIv, Base64.NO_WRAP)
          val ctB64 = Base64.encodeToString(aesCt, Base64.NO_WRAP)

          promise.resolve("$BIO_ENVELOPE_PREFIX$wrappedB64:$ivB64:$ctB64")
        } catch (err: Throwable) {
          promise.reject("E_BIO_SEAL_FAILED", err.message ?: "Biometric sealing failed", err)
        } finally {
          sessionKey.fill(0)
          plaintextBytes.fill(0)
        }
      }
    }

    AsyncFunction("biometricOpen") { sealedPayload: String, promptTitle: String, cancelLabel: String, promise: Promise ->
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.P) {
        promise.resolve(null)
        return@AsyncFunction
      }

      if (!sealedPayload.startsWith(BIO_ENVELOPE_PREFIX)) {
        promise.reject("E_BIO_FORMAT", "Biometric secret missing bio1 hardware envelope", null)
        return@AsyncFunction
      }

      val parts = sealedPayload.split(":")
      if (parts.size != 4 || parts[0] != "bio1" || parts[1].isEmpty() || parts[2].isEmpty() || parts[3].isEmpty()) {
        promise.reject("E_BIO_FORMAT", "Malformed bio1 biometric envelope", null)
        return@AsyncFunction
      }

      val wrappedKey = try {
        Base64.decode(parts[1], Base64.NO_WRAP)
      } catch (err: Throwable) {
        promise.reject("E_BIO_FORMAT", "Invalid biometric key encoding", err)
        return@AsyncFunction
      }

      val aesIv = try {
        Base64.decode(parts[2], Base64.NO_WRAP)
      } catch (err: Throwable) {
        promise.reject("E_BIO_FORMAT", "Invalid biometric IV encoding", err)
        return@AsyncFunction
      }

      val aesCt = try {
        Base64.decode(parts[3], Base64.NO_WRAP)
      } catch (err: Throwable) {
        promise.reject("E_BIO_FORMAT", "Invalid biometric ciphertext encoding", err)
        return@AsyncFunction
      }

      mainHandler.post {
        val activity = appContext.currentActivity
        if (activity == null) {
          promise.resolve(null)
          return@post
        }

        val rsaCipher = try {
          val keyStore = KeyStore.getInstance(ANDROID_KEYSTORE)
          keyStore.load(null)
          val entry = keyStore.getEntry(BIOMETRIC_RSA_KEY_ALIAS, null) as? KeyStore.PrivateKeyEntry
          if (entry == null) {
            promise.resolve(null)
            return@post
          }

          Cipher.getInstance(RSA_OAEP_TRANSFORMATION).apply {
            init(Cipher.DECRYPT_MODE, entry.privateKey, createOaepSpec())
          }
        } catch (_: KeyPermanentlyInvalidatedException) {
          deleteBiometricKeyEntry()
          promise.resolve(null)
          return@post
        } catch (_: Throwable) {
          promise.resolve(null)
          return@post
        }

        val settled = AtomicBoolean(false)
        val cancellationSignal = CancellationSignal()

        val promptBuilder = BiometricPrompt.Builder(activity)
          .setTitle(promptTitle)
          .setNegativeButton(
            cancelLabel,
            cryptoExecutor,
            DialogInterface.OnClickListener { _, _ ->
              if (settled.compareAndSet(false, true)) {
                promise.resolve(null)
              }
            }
          )

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
          promptBuilder.setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_STRONG)
        }

        val prompt = promptBuilder.build()
        prompt.authenticate(
          BiometricPrompt.CryptoObject(rsaCipher),
          cancellationSignal,
          cryptoExecutor,
          object : BiometricPrompt.AuthenticationCallback() {
            override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult?) {
              if (!settled.compareAndSet(false, true)) {
                return
              }

              var sessionKey: ByteArray? = null
              var plaintextBytes: ByteArray? = null

              try {
                val authedCipher = result?.cryptoObject?.cipher
                if (authedCipher == null) {
                  promise.resolve(null)
                  return
                }

                sessionKey = authedCipher.doFinal(wrappedKey)
                val aesCipher = Cipher.getInstance(AES_GCM_TRANSFORMATION)
                aesCipher.init(
                  Cipher.DECRYPT_MODE,
                  SecretKeySpec(sessionKey, "AES"),
                  GCMParameterSpec(GCM_TAG_BITS, aesIv)
                )
                plaintextBytes = aesCipher.doFinal(aesCt)
                promise.resolve(String(plaintextBytes, Charsets.UTF_8))
              } catch (_: Throwable) {
                promise.resolve(null)
              } finally {
                sessionKey?.fill(0)
                plaintextBytes?.fill(0)
              }
            }

            override fun onAuthenticationError(errorCode: Int, errString: CharSequence?) {
              if (settled.compareAndSet(false, true)) {
                promise.resolve(null)
              }
            }

            override fun onAuthenticationFailed() {
              // Keep prompt open for subsequent biometric retries
            }
          }
        )
      }
    }

    AsyncFunction("clearBiometricKey") { promise: Promise ->
      cryptoExecutor.execute {
        try {
          deleteBiometricKeyEntry()
          promise.resolve(true)
        } catch (err: Throwable) {
          promise.reject("E_BIO_CLEAR_FAILED", err.message ?: "Failed to clear biometric key", err)
        }
      }
    }

    AsyncFunction("getPinLockoutRemainingMs") { promise: Promise ->
      cryptoExecutor.execute {
        val remaining = synchronized(rateLimitLock) {
          getRemainingLockoutLocked(System.currentTimeMillis())
        }
        promise.resolve(remaining.toDouble())
      }
    }

    AsyncFunction("recordPinFailure") { promise: Promise ->
      cryptoExecutor.execute {
        try {
          val outcome = synchronized(rateLimitLock) {
            val nowMs = System.currentTimeMillis()
            val (prevAttempts, _) = readRateLimitLocked(nowMs)
            val failedAttempts = prevAttempts + 1
            val lockoutMs = computeLockoutMs(failedAttempts)
            val lockoutUntilMs = if (lockoutMs > 0L) nowMs + lockoutMs else 0L
            writeRateLimitLocked(failedAttempts, lockoutUntilMs)
            mapOf(
              "failedAttempts" to failedAttempts,
              "lockoutMs" to lockoutMs.toDouble()
            )
          }
          promise.resolve(outcome)
        } catch (err: Throwable) {
          promise.reject("E_RATELIMIT_FAILED", err.message ?: "Failed to record PIN failure", err)
        }
      }
    }

    AsyncFunction("resetPinFailures") { promise: Promise ->
      cryptoExecutor.execute {
        try {
          synchronized(rateLimitLock) {
            val file = getRateLimitFile()
            if (file.exists()) {
              file.delete()
            }
          }
          promise.resolve(true)
        } catch (err: Throwable) {
          promise.reject("E_RATELIMIT_RESET_FAILED", err.message ?: "Failed to reset PIN failures", err)
        }
      }
    }

    AsyncFunction("setWindowSecure") { secure: Boolean, promise: Promise ->
      mainHandler.post {
        try {
          val activity = appContext.currentActivity
          if (activity != null) {
            if (secure) {
              activity.window?.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
            } else {
              activity.window?.clearFlags(WindowManager.LayoutParams.FLAG_SECURE)
            }

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
              activity.setRecentsScreenshotEnabled(!secure)
            }
          }

          promise.resolve(activity != null)
        } catch (err: Throwable) {
          promise.reject("E_WINDOW_SECURE_FAILED", err.message ?: "Failed to update FLAG_SECURE", err)
        }
      }
    }

    AsyncFunction("minimizeApp") { promise: Promise ->
      mainHandler.post {
        try {
          val activity = appContext.currentActivity
          val moved = activity?.moveTaskToBack(true) ?: false
          promise.resolve(moved)
        } catch (err: Throwable) {
          promise.reject("E_MINIMIZE_FAILED", err.message ?: "Failed to return to calling app", err)
        }
      }
    }
  }

  private fun sealStringInternal(plaintext: String): String {
    val plaintextBytes = plaintext.toByteArray(Charsets.UTF_8)

    return try {
      val secretKey = getOrCreateHardwareWrapKey()
      val cipher = Cipher.getInstance(AES_GCM_TRANSFORMATION)
      cipher.init(Cipher.ENCRYPT_MODE, secretKey)
      val iv = cipher.iv
      val ciphertext = cipher.doFinal(plaintextBytes)
      val ivB64 = Base64.encodeToString(iv, Base64.NO_WRAP)
      val ctB64 = Base64.encodeToString(ciphertext, Base64.NO_WRAP)
      "$HW_ENVELOPE_PREFIX$ivB64:$ctB64"
    } finally {
      plaintextBytes.fill(0)
    }
  }

  private fun openStringInternal(sealedPayload: String): String {
    val parts = sealedPayload.split(":")
    if (parts.size != 3 || parts[0] != "hw1" || parts[1].isEmpty() || parts[2].isEmpty()) {
      throw IllegalArgumentException("Malformed hardware-sealed payload")
    }

    val iv = Base64.decode(parts[1], Base64.NO_WRAP)
    val ciphertext = Base64.decode(parts[2], Base64.NO_WRAP)
    val secretKey = getOrCreateHardwareWrapKey()
    val cipher = Cipher.getInstance(AES_GCM_TRANSFORMATION)
    cipher.init(Cipher.DECRYPT_MODE, secretKey, GCMParameterSpec(GCM_TAG_BITS, iv))

    var plaintextBytes: ByteArray? = null
    return try {
      plaintextBytes = cipher.doFinal(ciphertext)
      String(plaintextBytes, Charsets.UTF_8)
    } finally {
      plaintextBytes?.fill(0)
    }
  }

  private fun getRateLimitFile(): File {
    val reactCtx = appContext.reactContext
      ?: throw IllegalStateException("React context unavailable for security storage")
    return File(reactCtx.noBackupFilesDir, RATE_LIMIT_FILENAME)
  }

  private fun readRateLimitLocked(nowMs: Long): Pair<Int, Long> {
    val file = getRateLimitFile()
    if (!file.exists()) {
      return 0 to 0L
    }

    return try {
      val raw = file.readText(Charsets.UTF_8)
      val unsealed = openStringInternal(raw)
      val json = JSONObject(unsealed)
      val attempts = json.optInt("failedAttempts", 0).coerceAtLeast(0)
      val lockoutUntil = json.optLong("lockoutUntilMs", 0L).coerceAtLeast(0L)
      attempts to lockoutUntil
    } catch (_: Throwable) {
      // Fail-closed 30s cooldown if rate-limit file is tampered with
      5 to (nowMs + 30L * SECOND_MS)
    }
  }

  private fun writeRateLimitLocked(failedAttempts: Int, lockoutUntilMs: Long) {
    val json = JSONObject()
      .put("failedAttempts", failedAttempts)
      .put("lockoutUntilMs", lockoutUntilMs)
      .toString()
    val sealed = sealStringInternal(json)
    getRateLimitFile().writeText(sealed, Charsets.UTF_8)
  }

  private fun getRemainingLockoutLocked(nowMs: Long): Long {
    val (_, lockoutUntilMs) = readRateLimitLocked(nowMs)
    return (lockoutUntilMs - nowMs).coerceAtLeast(0L)
  }

  private fun computeLockoutMs(failedAttempts: Int): Long {
    return when {
      failedAttempts < 5 -> 0L
      failedAttempts == 5 -> 30L * SECOND_MS
      failedAttempts == 6 -> MINUTE_MS
      failedAttempts == 7 -> 5L * MINUTE_MS
      failedAttempts <= 9 -> 15L * MINUTE_MS
      else -> 30L * MINUTE_MS
    }
  }

  private fun getOrCreateHardwareWrapKey(): SecretKey = synchronized(keyLock) {
    val keyStore = KeyStore.getInstance(ANDROID_KEYSTORE)
    keyStore.load(null)

    if (keyStore.containsAlias(HARDWARE_WRAP_KEY_ALIAS)) {
      val entry = keyStore.getEntry(HARDWARE_WRAP_KEY_ALIAS, null)
      if (entry is KeyStore.SecretKeyEntry) {
        return@synchronized entry.secretKey
      }
      keyStore.deleteEntry(HARDWARE_WRAP_KEY_ALIAS)
    }

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
      try {
        return@synchronized generateHardwareAesKey(useStrongBox = true)
      } catch (_: Exception) {
        // Fallback to TEE hardware Keystore if StrongBox Keymaster is unavailable
      }
    }

    return@synchronized generateHardwareAesKey(useStrongBox = false)
  }

  private fun generateHardwareAesKey(useStrongBox: Boolean): SecretKey {
    val builder = KeyGenParameterSpec.Builder(
      HARDWARE_WRAP_KEY_ALIAS,
      KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT
    )
      .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
      .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
      .setKeySize(256)
      .setRandomizedEncryptionRequired(true)

    if (useStrongBox && Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
      builder.setIsStrongBoxBacked(true)
    }

    val keyGenerator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, ANDROID_KEYSTORE)
    keyGenerator.init(builder.build())
    return keyGenerator.generateKey()
  }

  private fun getOrCreateHardwareHmacKey(): SecretKey = synchronized(keyLock) {
    val keyStore = KeyStore.getInstance(ANDROID_KEYSTORE)
    keyStore.load(null)

    if (keyStore.containsAlias(HARDWARE_KDF_HMAC_ALIAS)) {
      val entry = keyStore.getEntry(HARDWARE_KDF_HMAC_ALIAS, null)
      if (entry is KeyStore.SecretKeyEntry) {
        return@synchronized entry.secretKey
      }
      keyStore.deleteEntry(HARDWARE_KDF_HMAC_ALIAS)
    }

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
      try {
        return@synchronized generateHardwareHmacKey(useStrongBox = true)
      } catch (_: Exception) {
        // Fallback to TEE hardware Keystore if StrongBox Keymaster is unavailable
      }
    }

    return@synchronized generateHardwareHmacKey(useStrongBox = false)
  }

  private fun generateHardwareHmacKey(useStrongBox: Boolean): SecretKey {
    val builder = KeyGenParameterSpec.Builder(
      HARDWARE_KDF_HMAC_ALIAS,
      KeyProperties.PURPOSE_SIGN
    )
      .setDigests(KeyProperties.DIGEST_SHA256)
      .setKeySize(256)

    if (useStrongBox && Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
      builder.setIsStrongBoxBacked(true)
    }

    val keyGenerator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_HMAC_SHA256, ANDROID_KEYSTORE)
    keyGenerator.init(builder.build())
    return keyGenerator.generateKey()
  }

  private fun getOrCreateBiometricPublicKey() = synchronized(keyLock) {
    val keyStore = KeyStore.getInstance(ANDROID_KEYSTORE)
    keyStore.load(null)

    if (keyStore.containsAlias(BIOMETRIC_RSA_KEY_ALIAS)) {
      val entry = keyStore.getEntry(BIOMETRIC_RSA_KEY_ALIAS, null)
      if (entry is KeyStore.PrivateKeyEntry) {
        return@synchronized entry.certificate.publicKey
      }
      keyStore.deleteEntry(BIOMETRIC_RSA_KEY_ALIAS)
    }

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
      try {
        return@synchronized generateBiometricRsaKeyPair(useStrongBox = true).public
      } catch (_: Exception) {
        // Fallback to TEE hardware Keystore if StrongBox Keymaster is unavailable
      }
    }

    return@synchronized generateBiometricRsaKeyPair(useStrongBox = false).public
  }

  private fun generateBiometricRsaKeyPair(useStrongBox: Boolean) = run {
    val builder = KeyGenParameterSpec.Builder(
      BIOMETRIC_RSA_KEY_ALIAS,
      KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT
    )
      .setKeySize(2048)
      .setDigests(KeyProperties.DIGEST_SHA256, KeyProperties.DIGEST_SHA1)
      .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_RSA_OAEP)
      .setBlockModes(KeyProperties.BLOCK_MODE_ECB)
      .setUserAuthenticationRequired(true)
      .setInvalidatedByBiometricEnrollment(true)

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
      builder.setUserAuthenticationParameters(0, KeyProperties.AUTH_BIOMETRIC_STRONG)
    } else {
      @Suppress("DEPRECATION")
      builder.setUserAuthenticationValidityDurationSeconds(-1)
    }

    if (useStrongBox && Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
      builder.setIsStrongBoxBacked(true)
    }

    val kpg = KeyPairGenerator.getInstance(KeyProperties.KEY_ALGORITHM_RSA, ANDROID_KEYSTORE)
    kpg.initialize(builder.build())
    kpg.generateKeyPair()
  }

  private fun deleteBiometricKeyEntry() = synchronized(keyLock) {
    val keyStore = KeyStore.getInstance(ANDROID_KEYSTORE)
    keyStore.load(null)
    if (keyStore.containsAlias(BIOMETRIC_RSA_KEY_ALIAS)) {
      keyStore.deleteEntry(BIOMETRIC_RSA_KEY_ALIAS)
    }
  }

  private fun createOaepSpec(): OAEPParameterSpec {
    return OAEPParameterSpec("SHA-256", "MGF1", MGF1ParameterSpec.SHA1, PSource.PSpecified.DEFAULT)
  }

  private fun decodeHex(hex: String): ByteArray {
    val clean = if (hex.startsWith("0x")) hex.substring(2) else hex
    if (clean.length % 2 != 0) {
      throw IllegalArgumentException("Hex string must have even length")
    }

    val result = ByteArray(clean.length / 2)
    for (i in result.indices) {
      val hi = Character.digit(clean[i * 2], 16)
      val lo = Character.digit(clean[i * 2 + 1], 16)
      if (hi == -1 || lo == -1) {
        throw IllegalArgumentException("Invalid hex character")
      }
      result[i] = ((hi shl 4) or lo).toByte()
    }
    return result
  }

  private fun encodeHexChars(bytes: ByteArray): CharArray {
    val hexChars = "0123456789abcdef"
    val out = CharArray(bytes.size * 2)
    for (i in bytes.indices) {
      val v = bytes[i].toInt() and 0xFF
      out[i * 2] = hexChars[v ushr 4]
      out[i * 2 + 1] = hexChars[v and 0x0F]
    }
    return out
  }

  private fun encodeHex(bytes: ByteArray): String {
    val out = encodeHexChars(bytes)
    return try {
      String(out)
    } finally {
      out.fill('\u0000')
    }
  }
}
