package finance.otaku.wallet.assistant

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import android.util.Log
import java.nio.charset.StandardCharsets
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/**
 * Hardware-backed Android Keystore (AES-256-GCM) vault storing the scoped device
 * Voice API key (`otkv1_...`) and backend base URL so `OtakuVoiceInteractionSession`
 * can run live voice and chat 100% natively even when MainActivity / React Native
 * has been closed by the user or evicted by Android.
 */
object OtakuOverlayCredentialStore {
  private const val TAG = "OtakuOverlayCredStore"
  private const val KEYSTORE_PROVIDER = "AndroidKeyStore"
  private const val KEY_ALIAS = "otaku_overlay_voice_aes256_v1"
  private const val PREFS_NAME = "otaku_overlay_secure_vault"
  private const val KEY_API_KEY_CT = "voice_api_key_ct"
  private const val KEY_API_KEY_IV = "voice_api_key_iv"
  private const val KEY_BASE_URL = "api_base_url"
  private const val KEY_PENDING_TX_JSON = "pending_tx_proposal_json"
  private const val GCM_TAG_BITS = 128

  data class OverlayCredential(
    val apiBaseUrl: String,
    val apiKey: String,
  )

  @Synchronized
  private fun getOrCreateKey(): SecretKey {
    val ks = KeyStore.getInstance(KEYSTORE_PROVIDER).apply { load(null) }
    val existing = ks.getKey(KEY_ALIAS, null) as? SecretKey
    if (existing != null) return existing

    val spec = KeyGenParameterSpec.Builder(
      KEY_ALIAS,
      KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT
    )
      .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
      .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
      .setKeySize(256)
      .setRandomizedEncryptionRequired(true)
      .build()

    val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, KEYSTORE_PROVIDER)
    generator.init(spec)
    return generator.generateKey()
  }

  fun saveCredential(context: Context, apiBaseUrl: String, apiKey: String): Boolean {
    val cleanUrl = apiBaseUrl.trim().trimEnd('/')
    val cleanKey = apiKey.trim()
    if (!cleanUrl.startsWith("https://") && !cleanUrl.startsWith("http://")) {
      return false
    }
    if (!cleanKey.startsWith("otkv1_") || cleanKey.length < 38) {
      return false
    }

    return try {
      val cipher = Cipher.getInstance("AES/GCM/NoPadding")
      cipher.init(Cipher.ENCRYPT_MODE, getOrCreateKey())
      val iv = cipher.iv
      val ciphertext = cipher.doFinal(cleanKey.toByteArray(StandardCharsets.UTF_8))

      context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        .edit()
        .putString(KEY_BASE_URL, cleanUrl)
        .putString(KEY_API_KEY_IV, Base64.encodeToString(iv, Base64.NO_WRAP))
        .putString(KEY_API_KEY_CT, Base64.encodeToString(ciphertext, Base64.NO_WRAP))
        .apply()
      true
    } catch (e: Exception) {
      Log.e(TAG, "Failed to seal overlay voice credential in AndroidKeyStore", e)
      false
    }
  }

  fun loadCredential(context: Context): OverlayCredential? {
    val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    val baseUrl = prefs.getString(KEY_BASE_URL, null)?.trim() ?: return null
    val ivB64 = prefs.getString(KEY_API_KEY_IV, null) ?: return null
    val ctB64 = prefs.getString(KEY_API_KEY_CT, null) ?: return null

    return try {
      val iv = Base64.decode(ivB64, Base64.NO_WRAP)
      val ciphertext = Base64.decode(ctB64, Base64.NO_WRAP)
      val cipher = Cipher.getInstance("AES/GCM/NoPadding")
      cipher.init(Cipher.DECRYPT_MODE, getOrCreateKey(), GCMParameterSpec(GCM_TAG_BITS, iv))
      val plain = String(cipher.doFinal(ciphertext), StandardCharsets.UTF_8).trim()
      if (!plain.startsWith("otkv1_")) return null
      OverlayCredential(apiBaseUrl = baseUrl, apiKey = plain)
    } catch (e: Exception) {
      Log.w(TAG, "Failed to decrypt overlay voice credential; clearing stale entry", e)
      clearCredential(context)
      null
    }
  }

  fun clearCredential(context: Context) {
    context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
      .edit()
      .remove(KEY_API_KEY_CT)
      .remove(KEY_API_KEY_IV)
      .remove(KEY_BASE_URL)
      .remove(KEY_PENDING_TX_JSON)
      .apply()
  }

  fun savePendingTxProposal(context: Context, proposalJson: String) {
    context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
      .edit()
      .putString(KEY_PENDING_TX_JSON, proposalJson)
      .apply()
  }

  fun consumePendingTxProposal(context: Context): String? {
    val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    val raw = prefs.getString(KEY_PENDING_TX_JSON, null)
    if (raw != null) {
      prefs.edit().remove(KEY_PENDING_TX_JSON).apply()
    }
    return raw
  }
}
