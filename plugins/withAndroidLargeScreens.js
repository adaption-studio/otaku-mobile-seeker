const { withAndroidManifest } = require("@expo/config-plugins");

/**
 * Large-screen support (Android 16 requirement).
 *
 * From Android 16, the system ignores resizability and orientation
 * restrictions on large-screen devices (tablets, foldables, desktop).
 * Declaring portrait-only activities causes Play warnings and layout
 * issues in multi-window / landscape.
 *
 * What this plugin does:
 * 1. MainActivity: removes android:screenOrientation, sets
 *    android:resizeableActivity="true", and expands android:configChanges
 *    so the activity handles size/layout changes without recreation.
 * 2. ML Kit code-scanner activity
 *    (com.google.mlkit.vision.codescanner.internal.GmsBarcodeScanningDelegateActivity):
 *    the play-services-code-scanner AAR declares portrait. We override it
 *    here with tools:replace so the merged manifest is resizable.
 * 3. Adds <supports-screens> with largeScreens / xLargeScreens enabled.
 */
const withAndroidLargeScreens = (config) => {
  return withAndroidManifest(config, (config) => {
    const manifest = config.modResults.manifest;

    // 1. Declare support for all screen sizes.
    manifest["supports-screens"] = [
      {
        $: {
          "android:resizeable": "true",
          "android:smallScreens": "true",
          "android:normalScreens": "true",
          "android:largeScreens": "true",
          "android:xlargeScreens": "true",
        },
      },
    ];

    const application = manifest.application?.[0];

    if (!application) return config;

    application.activity = application.activity || [];

    // 2. Fix MainActivity — resizable, no orientation lock.
    const mainActivity = application.activity.find((a) =>
      [".MainActivity", "io.hellootaku.app.MainActivity"].includes(
        a.$?.["android:name"],
      ),
    );

    if (mainActivity) {
      // Remove portrait lock — this is what Play flags.
      delete mainActivity.$["android:screenOrientation"];
      mainActivity.$["android:resizeableActivity"] = "true";
      // Handle size/layout changes in-place (avoids restart on fold/rotate).
      mainActivity.$["android:configChanges"] =
        "keyboard|keyboardHidden|orientation|screenSize|smallestScreenSize|screenLayout|uiMode|density|layoutDirection";
    }

    // 3. Override the ML Kit GMS code-scanner activity (transitive dep via
    // expo-camera / play-services-code-scanner) which declares portrait.
    const MLKIT_ACTIVITY =
      "com.google.mlkit.vision.codescanner.internal.GmsBarcodeScanningDelegateActivity";

    const existing = application.activity.find(
      (a) => a.$?.["android:name"] === MLKIT_ACTIVITY,
    );

    const overrideAttrs = {
      "android:name": MLKIT_ACTIVITY,
      "android:screenOrientation": "unspecified",
      "android:resizeableActivity": "true",
      "tools:replace": "android:screenOrientation,android:resizeableActivity",
    };

    if (existing) {
      existing.$ = { ...existing.$, ...overrideAttrs };
    } else {
      application.activity.push({ $: overrideAttrs });
    }

    return config;
  });
};

module.exports = withAndroidLargeScreens;
