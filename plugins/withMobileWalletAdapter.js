const { withAndroidManifest } = require("@expo/config-plugins");

/**
 * Expo Config Plugin for Solana Mobile Wallet Adapter 2.0 (`solana-wallet://`).
 *
 * Guarantees `OtakuMwaActivity` and its official MWA 2.0 `solana-wallet` intent filters
 * (`order="1"` VIEW/DEFAULT/BROWSABLE + `order="0"` DEFAULT) are preserved in AndroidManifest.xml
 * across `expo prebuild` runs.
 */
const withMobileWalletAdapter = (config) => {
  return withAndroidManifest(config, (modConfig) => {
    const manifest = modConfig.modResults.manifest;
    const application = manifest.application?.[0];

    if (!application) {
      return modConfig;
    }

    application.activity = application.activity || [];

    const MWA_ACTIVITY = "finance.otaku.wallet.mwa.OtakuMwaActivity";

    const exists = application.activity.some(
      (activity) => activity.$?.["android:name"] === MWA_ACTIVITY,
    );

    if (!exists) {
      application.activity.push({
        $: {
          "android:name": MWA_ACTIVITY,
          "android:exported": "true",
          "android:excludeFromRecents": "true",
          "android:noHistory": "false",
          "android:theme": "@android:style/Theme.Translucent.NoTitleBar",
        },
        "intent-filter": [
          {
            $: { "android:order": "1" },
            action: [{ $: { "android:name": "android.intent.action.VIEW" } }],
            category: [
              { $: { "android:name": "android.intent.category.DEFAULT" } },
              { $: { "android:name": "android.intent.category.BROWSABLE" } },
            ],
            data: [{ $: { "android:scheme": "solana-wallet" } }],
          },
          {
            $: { "android:order": "0" },
            category: [
              { $: { "android:name": "android.intent.category.DEFAULT" } },
            ],
            data: [{ $: { "android:scheme": "solana-wallet" } }],
          },
        ],
      });
    }

    return modConfig;
  });
};

module.exports = withMobileWalletAdapter;
