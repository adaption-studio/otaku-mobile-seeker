package com.otaku.seedvault

import android.content.Context
import android.content.Intent
import androidx.activity.ComponentActivity
import androidx.activity.result.ActivityResultLauncher
import androidx.activity.result.contract.ActivityResultContracts
import com.solanamobile.seedvault.Wallet
import com.solanamobile.seedvault.WalletContractV1
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Bridges the Solana Mobile Seed Vault Wallet SDK to React Native.
 *
 * Seed Vault exposes its UI through Intents, so each action launches an activity
 * for result and resolves the JS promise with the returned auth token. Secrets
 * never cross this boundary — only the auth token and (future) public metadata.
 */
class SeedVaultModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("SeedVault")

    AsyncFunction("createSeed") { promise: Promise ->
      launchSeedAction(promise) { context -> Wallet.createSeed(context, PURPOSE) }
    }

    AsyncFunction("importSeed") { promise: Promise ->
      launchSeedAction(promise) { context -> Wallet.importSeed(context, PURPOSE) }
    }

    AsyncFunction("authorizeSeed") { promise: Promise ->
      launchSeedAction(promise) { context -> Wallet.authorizeSeed(context, PURPOSE) }
    }
  }

  private fun launchSeedAction(promise: Promise, buildIntent: (Context) -> Intent) {
    val activity = appContext.currentActivity as? ComponentActivity
    if (activity == null) {
      promise.reject("E_NO_ACTIVITY", "No foreground activity to present the Seed Vault UI.", null)
      return
    }

    val intent = try {
      buildIntent(activity)
    } catch (error: IllegalStateException) {
      // Thrown when the app lacks ACCESS_SEED_VAULT or no Seed Vault is installed.
      promise.reject("E_SEED_VAULT_UNAVAILABLE", error.message ?: "Seed Vault is unavailable.", error)
      return
    } catch (error: android.content.ActivityNotFoundException) {
      promise.reject("E_SEED_VAULT_UNAVAILABLE", "No Seed Vault implementation is installed.", error)
      return
    }

    val key = "seedvault_" + System.nanoTime()

    lateinit var launcher: ActivityResultLauncher<Intent>
    launcher = activity.activityResultRegistry.register(
      key,
      ActivityResultContracts.StartActivityForResult()
    ) { result ->
      launcher.unregister()

      try {
        val authToken = when (intent.action) {
          WalletContractV1.ACTION_CREATE_SEED ->
            Wallet.onCreateSeedResult(result.resultCode, result.data)

          WalletContractV1.ACTION_IMPORT_SEED ->
            Wallet.onImportSeedResult(result.resultCode, result.data)

          else ->
            Wallet.onAuthorizeSeedResult(result.resultCode, result.data)
        }

        promise.resolve(authToken.toDouble())
      } catch (error: Wallet.ActionFailedException) {
        promise.reject("E_SEED_VAULT", error.message ?: "Seed Vault action failed.", error)
      }
    }

    launcher.launch(intent)
  }

  private companion object {
    const val PURPOSE = WalletContractV1.PURPOSE_SIGN_SOLANA_TRANSACTION
  }
}
