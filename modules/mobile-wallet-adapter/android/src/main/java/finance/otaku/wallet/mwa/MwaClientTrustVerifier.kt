package finance.otaku.wallet.mwa

import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.util.Log
import com.solana.digitalassetlinks.AndroidAppPackageVerifier
import com.solana.mobilewalletadapter.walletlib.association.AssociationUri
import com.solana.mobilewalletadapter.walletlib.association.LocalAssociationUri
import com.solana.mobilewalletadapter.walletlib.association.RemoteAssociationUri
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeoutOrNull
import java.net.URI

/**
 * Verifies calling dApp provenance according to the official Solana Mobile Wallet Adapter 2.0
 * Client Trust specification:
 * - Local Android App (`callingPackage != null`): verifies Digital Asset Links (`assetlinks.json`)
 *   at `clientIdentityUri` against the calling APK's signing certificate via
 *   `com.solanamobile:digital-asset-links-android` and binds the authorization scope to the
 *   kernel-assigned Android package UID (`app,<uid>`).
 * - Local Browser (`callingPackage == null` on `LocalAssociationUri`): validates `https://`
 *   identity URI structure and scopes the token to `web,<host>` without overstating cryptographic
 *   origin verification (`validation = "UNKNOWN"`, `isLocallyVerified = false`).
 * - Remote Reflector (`RemoteAssociationUri`): scopes to `rem` (`validation = "UNKNOWN"`).
 */
class MwaClientTrustVerifier(
  private val packageManager: PackageManager,
  val callingPackage: String?,
  associationUri: AssociationUri,
) {
  enum class AssociationSource(val scopeTag: String) {
    LOCAL_FROM_BROWSER("web"),
    LOCAL_FROM_APP("app"),
    REMOTE("rem"),
  }

  data class VerificationResult(
    val authorizationScope: String,
    val verifyValidation: String,
    val isLocallyVerifiedHttpsOrigin: Boolean,
    val verifiedOriginUrl: String?,
    val associationSource: String,
    val callingPackage: String?,
  )

  val source: AssociationSource = when (associationUri) {
    is LocalAssociationUri -> {
      if (!callingPackage.isNullOrBlank()) {
        AssociationSource.LOCAL_FROM_APP
      } else {
        AssociationSource.LOCAL_FROM_BROWSER
      }
    }
    is RemoteAssociationUri -> AssociationSource.REMOTE
    else -> AssociationSource.REMOTE
  }

  suspend fun verifyAuthorizationSource(clientIdentityUri: Uri?): VerificationResult {
    return when (source) {
      AssociationSource.LOCAL_FROM_APP -> verifyAndroidAppSource(clientIdentityUri)
      AssociationSource.LOCAL_FROM_BROWSER -> verifyBrowserSource(clientIdentityUri)
      AssociationSource.REMOTE -> VerificationResult(
        authorizationScope = AssociationSource.REMOTE.scopeTag,
        verifyValidation = VALIDATION_UNKNOWN,
        isLocallyVerifiedHttpsOrigin = false,
        verifiedOriginUrl = null,
        associationSource = "remote",
        callingPackage = null,
      )
    }
  }

  private suspend fun verifyAndroidAppSource(clientIdentityUri: Uri?): VerificationResult {
    val pkg = callingPackage
    if (pkg.isNullOrBlank()) {
      return VerificationResult(
        authorizationScope = AssociationSource.LOCAL_FROM_APP.scopeTag,
        verifyValidation = VALIDATION_UNKNOWN,
        isLocallyVerifiedHttpsOrigin = false,
        verifiedOriginUrl = null,
        associationSource = "android-app",
        callingPackage = null,
      )
    }

    if (clientIdentityUri == null) {
      Log.w(TAG, "Rejecting Android app '$pkg' without identityUri (MWA 2.0 Spec §Native dapp)")
      return VerificationResult(
        authorizationScope = AssociationSource.LOCAL_FROM_APP.scopeTag,
        verifyValidation = VALIDATION_INVALID,
        isLocallyVerifiedHttpsOrigin = false,
        verifiedOriginUrl = null,
        associationSource = "android-app",
        callingPackage = pkg,
      )
    }

    val scheme = clientIdentityUri.scheme?.lowercase()
    val host = clientIdentityUri.host
    if (scheme != "https" || host.isNullOrBlank()) {
      Log.w(TAG, "Rejecting non-HTTPS identityUri '$clientIdentityUri' from package '$pkg'")
      return VerificationResult(
        authorizationScope = AssociationSource.LOCAL_FROM_APP.scopeTag,
        verifyValidation = VALIDATION_INVALID,
        isLocallyVerifiedHttpsOrigin = false,
        verifiedOriginUrl = null,
        associationSource = "android-app",
        callingPackage = pkg,
      )
    }

    val verified = withTimeoutOrNull(VERIFICATION_TIMEOUT_MS) {
      withContext(Dispatchers.IO) {
        try {
          val verifier = AndroidAppPackageVerifier(packageManager)
          verifier.verify(pkg, URI.create(clientIdentityUri.toString()))
        } catch (err: AndroidAppPackageVerifier.CouldNotVerifyPackageException) {
          Log.w(
            TAG,
            "Digital Asset Links verification could not verify package=$pkg uri=$clientIdentityUri: ${err.message}"
          )
          false
        } catch (err: IllegalArgumentException) {
          Log.w(TAG, "Malformed identity URI '$clientIdentityUri' for DAL check: ${err.message}")
          false
        }
      }
    }

    if (verified == true) {
      val uid = resolvePackageUidOrNull(pkg)
      if (uid != null) {
        val originUrl = "${scheme}://${clientIdentityUri.authority}"
        return VerificationResult(
          authorizationScope = "${AssociationSource.LOCAL_FROM_APP.scopeTag}$SCOPE_DELIMITER$uid",
          verifyValidation = VALIDATION_VALID,
          isLocallyVerifiedHttpsOrigin = true,
          verifiedOriginUrl = originUrl,
          associationSource = "android-app",
          callingPackage = pkg,
        )
      }
    }

    if (verified == null) {
      Log.w(TAG, "Timed out verifying Digital Asset Links for package=$pkg uri=$clientIdentityUri; failing closed")
      return VerificationResult(
        authorizationScope = AssociationSource.LOCAL_FROM_APP.scopeTag,
        verifyValidation = VALIDATION_INVALID,
        isLocallyVerifiedHttpsOrigin = false,
        verifiedOriginUrl = null,
        associationSource = "android-app",
        callingPackage = pkg,
      )
    }

    Log.w(TAG, "Digital Asset Links mismatch for package=$pkg claiming uri=$clientIdentityUri")
    return VerificationResult(
      authorizationScope = AssociationSource.LOCAL_FROM_APP.scopeTag,
      verifyValidation = VALIDATION_INVALID,
      isLocallyVerifiedHttpsOrigin = false,
      verifiedOriginUrl = null,
      associationSource = "android-app",
      callingPackage = pkg,
    )
  }

  private fun verifyBrowserSource(clientIdentityUri: Uri?): VerificationResult {
    if (clientIdentityUri == null) {
      return VerificationResult(
        authorizationScope = AssociationSource.LOCAL_FROM_BROWSER.scopeTag,
        verifyValidation = VALIDATION_UNKNOWN,
        isLocallyVerifiedHttpsOrigin = false,
        verifiedOriginUrl = null,
        associationSource = "local-browser",
        callingPackage = null,
      )
    }

    val scheme = clientIdentityUri.scheme?.lowercase()
    val authority = clientIdentityUri.authority
    val host = clientIdentityUri.host?.lowercase()

    val isAllowedScheme =
      scheme == "https" || (scheme == "http" && (host == "localhost" || host == "127.0.0.1"))

    if (!isAllowedScheme || authority.isNullOrBlank()) {
      Log.w(TAG, "Rejecting insecure or malformed browser identityUri '$clientIdentityUri'")
      return VerificationResult(
        authorizationScope = AssociationSource.LOCAL_FROM_BROWSER.scopeTag,
        verifyValidation = VALIDATION_INVALID,
        isLocallyVerifiedHttpsOrigin = false,
        verifiedOriginUrl = null,
        associationSource = "local-browser",
        callingPackage = null,
      )
    }

    return VerificationResult(
      authorizationScope = "${AssociationSource.LOCAL_FROM_BROWSER.scopeTag}$SCOPE_DELIMITER$authority",
      verifyValidation = VALIDATION_UNKNOWN,
      isLocallyVerifiedHttpsOrigin = false,
      verifiedOriginUrl = null,
      associationSource = "local-browser",
      callingPackage = null,
    )
  }

  suspend fun verifyReauthorizationSource(
    authorizationScope: String,
    clientIdentityUri: Uri?,
  ): Boolean {
    if (!authorizationScope.startsWith(source.scopeTag)) {
      Log.w(TAG, "Reauthorization scope '$authorizationScope' does not match source '${source.scopeTag}'")
      return false
    }

    if (!verifyPrivilegedMethodSource(authorizationScope, clientIdentityUri)) {
      return false
    }

    if (authorizationScope.length == source.scopeTag.length) {
      return true
    }

    val fresh = verifyAuthorizationSource(clientIdentityUri)
    return fresh.verifyValidation != VALIDATION_INVALID
  }

  fun verifyPrivilegedMethodSource(
    authorizationScope: String,
    clientIdentityUri: Uri?,
  ): Boolean {
    return when {
      authorizationScope.startsWith(AssociationSource.LOCAL_FROM_BROWSER.scopeTag) -> {
        if (source != AssociationSource.LOCAL_FROM_BROWSER) {
          Log.w(TAG, "Blocked replay of browser-scoped MWA token from non-browser caller")
          false
        } else if (authorizationScope.length == AssociationSource.LOCAL_FROM_BROWSER.scopeTag.length) {
          true
        } else if (authorizationScope[AssociationSource.LOCAL_FROM_BROWSER.scopeTag.length] != SCOPE_DELIMITER) {
          false
        } else {
          val scopedAuthority =
            authorizationScope.substring(AssociationSource.LOCAL_FROM_BROWSER.scopeTag.length + 1)
          val claimedAuthority = clientIdentityUri?.authority
          claimedAuthority != null && scopedAuthority.equals(claimedAuthority, ignoreCase = true)
        }
      }

      authorizationScope.startsWith(AssociationSource.LOCAL_FROM_APP.scopeTag) -> {
        if (source != AssociationSource.LOCAL_FROM_APP) {
          Log.w(TAG, "Blocked replay of app-scoped MWA token from non-app caller")
          false
        } else if (authorizationScope.length == AssociationSource.LOCAL_FROM_APP.scopeTag.length) {
          true
        } else if (authorizationScope[AssociationSource.LOCAL_FROM_APP.scopeTag.length] != SCOPE_DELIMITER) {
          false
        } else {
          val expectedUid = try {
            authorizationScope
              .substring(AssociationSource.LOCAL_FROM_APP.scopeTag.length + 1)
              .toInt()
          } catch (err: NumberFormatException) {
            Log.w(TAG, "App-scoped MWA authorization contains malformed UID: ${err.message}")
            return false
          }

          val actualUid = callingPackage?.let { resolvePackageUidOrNull(it) }
          if (actualUid == null || actualUid != expectedUid) {
            Log.w(TAG, "App-scoped MWA token UID mismatch (expected=$expectedUid, actual=$actualUid)")
            false
          } else {
            true
          }
        }
      }

      authorizationScope == AssociationSource.REMOTE.scopeTag -> {
        source == AssociationSource.REMOTE
      }

      else -> {
        Log.w(TAG, "Rejected unknown MWA authorization scope '$authorizationScope'")
        false
      }
    }
  }

  private fun resolvePackageUidOrNull(packageName: String): Int? {
    return try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
        packageManager.getPackageUid(packageName, 0)
      } else {
        packageManager.getApplicationInfo(packageName, 0).uid
      }
    } catch (err: PackageManager.NameNotFoundException) {
      Log.w(TAG, "Calling package '$packageName' not found in PackageManager: ${err.message}")
      null
    }
  }

  companion object {
    private const val TAG = "MwaClientTrustVerifier"
    private const val SCOPE_DELIMITER = ','
    private const val VERIFICATION_TIMEOUT_MS = 3_000L

    const val VALIDATION_VALID = "VALID"
    const val VALIDATION_INVALID = "INVALID"
    const val VALIDATION_UNKNOWN = "UNKNOWN"
  }
}
