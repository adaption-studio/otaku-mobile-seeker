package finance.otaku.wallet.mwa

import android.app.Activity
import android.content.Intent
import android.os.Bundle
import android.util.Log
import android.view.WindowManager

/**
 * Dedicated translucent MWA 2.0 endpoint Activity registered for `solana-wallet://`.
 *
 * Why a dedicated standard-launchMode Activity is mandatory for MWA 2.0 on React Native:
 * 1. Native Android dApps (`mobile-wallet-adapter-clientlib-ktx` `ActivityResultSender`) invoke
 *    `startActivityForResult(solana-wallet:/v1/associate/local?...)`. Using `standard` launchMode
 *    preserves `callingPackage` for Digital Asset Links (`AndroidAppPackageVerifier`) and prevents
 *    `singleTask` from firing `RESULT_CANCELED` prematurely (which causes `clientlib` to close
 *    its WebSocket immediately or after a 5s timer!).
 * 2. Starts the local MWA WebSocket `Scenario` immediately in native code (<50ms, even on cold
 *    app boot) and foregrounds `MainActivity` so the user approves via Otaku's React Native
 *    hardware-sealed vault & `FLAG_SECURE` confirmation modals.
 * 3. Remains alive behind `MainActivity` for the lifetime of the MWA `Scenario`, finishing cleanly
 *    with `RESULT_OK` on `onScenarioTeardownComplete` so Android returns directly to the dApp.
 */
class OtakuMwaActivity : Activity() {
  private var hasStoppedForMainUi = false
  private var sessionCompleted = false

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    window?.addFlags(WindowManager.LayoutParams.FLAG_SECURE)

    val started = OtakuMwaSessionManager.startSession(
      context = applicationContext,
      intent = intent,
      callingPackage = callingPackage,
      hostActivity = this,
    )

    if (!started) {
      setResult(RESULT_CANCELED)
      finish()
      overridePendingTransition(0, 0)
      return
    }

    bringMainWalletUiToForeground()
  }

  override fun onStop() {
    super.onStop()
    if (!isFinishing && !sessionCompleted) {
      hasStoppedForMainUi = true
    }
  }

  override fun onResume() {
    super.onResume()
    // If `MainActivity` already covered this translucent host once (`hasStoppedForMainUi == true`)
    // and the user navigated back here before the MWA session completed, abort cleanly so the user
    // is never stranded on a translucent activity.
    if (hasStoppedForMainUi && !sessionCompleted && !isFinishing) {
      OtakuMwaSessionManager.onHostYieldedBackToUser(this)
    }
  }

  fun completeSessionAndFinish(resultCode: Int) {
    if (sessionCompleted || isFinishing) {
      return
    }
    sessionCompleted = true
    setResult(resultCode)
    finish()
    overridePendingTransition(0, 0)
  }

  private fun bringMainWalletUiToForeground() {
    val launchIntent = packageManager.getLaunchIntentForPackage(packageName)
    if (launchIntent == null) {
      Log.e(TAG, "Could not resolve launch intent for package '$packageName'")
      completeSessionAndFinish(RESULT_CANCELED)
      return
    }

    launchIntent.addFlags(
      Intent.FLAG_ACTIVITY_NEW_TASK or
        Intent.FLAG_ACTIVITY_SINGLE_TOP or
        Intent.FLAG_ACTIVITY_REORDER_TO_FRONT
    )
    launchIntent.putExtra(EXTRA_FROM_MWA, true)
    startActivity(launchIntent)
    overridePendingTransition(0, 0)
  }

  companion object {
    private const val TAG = "OtakuMwaActivity"
    const val EXTRA_FROM_MWA = "finance.otaku.wallet.mwa.EXTRA_FROM_MWA"
  }
}
