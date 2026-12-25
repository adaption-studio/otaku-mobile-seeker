const {
  withAndroidManifest,
  withProjectBuildGradle,
} = require("@expo/config-plugins");

/**
 * Expo Config Plugin for Otaku Native Voice Assistant.
 *
 * Configures:
 * 1. AndroidManifest.xml with required permissions and voice assistant service declarations:
 *    - Permissions: SYSTEM_ALERT_WINDOW, POST_NOTIFICATIONS, CAMERA
 *    - Services: OtakuVoiceInteractionService, OtakuVoiceInteractionSessionService, OtakuRecognitionService
 * 2. Root build.gradle subproject compileSdk alignment for native Android modules.
 */
const withVoiceAssistantManifest = (config) => {
  return withAndroidManifest(config, (config) => {
    const manifest = config.modResults.manifest;

    manifest["uses-permission"] = manifest["uses-permission"] || [];

    const requiredPermissions = [
      "android.permission.ACCESS_NETWORK_STATE",
      "android.permission.SYSTEM_ALERT_WINDOW",
      "android.permission.POST_NOTIFICATIONS",
      "android.permission.CAMERA",
      "android.permission.FOREGROUND_SERVICE_MICROPHONE",
    ];

    for (const permission of requiredPermissions) {
      const exists = manifest["uses-permission"].some(
        (p) => p.$?.["android:name"] === permission,
      );

      if (!exists) {
        manifest["uses-permission"].push({
          $: { "android:name": permission },
        });
      }
    }

    const application = manifest.application?.[0];

    if (!application) return config;

    application.service = application.service || [];

    const VOICE_SERVICE =
      "finance.otaku.wallet.assistant.OtakuVoiceInteractionService";

    const SESSION_SERVICE =
      "finance.otaku.wallet.assistant.OtakuVoiceInteractionSessionService";

    const RECOGNITION_SERVICE =
      "finance.otaku.wallet.assistant.OtakuRecognitionService";

    const hasVoiceService = application.service.some(
      (s) => s.$?.["android:name"] === VOICE_SERVICE,
    );

    if (!hasVoiceService) {
      application.service.push({
        $: {
          "android:name": VOICE_SERVICE,
          "android:permission": "android.permission.BIND_VOICE_INTERACTION",
          "android:exported": "true",
        },
        "meta-data": [
          {
            $: {
              "android:name": "android.voice_interaction",
              "android:resource": "@xml/voice_interaction_service",
            },
          },
        ],
        "intent-filter": [
          {
            action: [
              {
                $: {
                  "android:name":
                    "android.service.voice.VoiceInteractionService",
                },
              },
            ],
          },
        ],
      });
    }

    const existingSessionService = application.service.find(
      (s) => s.$?.["android:name"] === SESSION_SERVICE,
    );

    if (!existingSessionService) {
      application.service.push({
        $: {
          "android:name": SESSION_SERVICE,
          "android:permission": "android.permission.BIND_VOICE_INTERACTION",
          "android:foregroundServiceType": "microphone",
          "android:exported": "true",
        },
      });
    } else if (existingSessionService.$) {
      existingSessionService.$["android:foregroundServiceType"] = "microphone";
    }

    const hasRecognitionService = application.service.some(
      (s) => s.$?.["android:name"] === RECOGNITION_SERVICE,
    );

    if (!hasRecognitionService) {
      application.service.push({
        $: {
          "android:name": RECOGNITION_SERVICE,
          "android:exported": "true",
        },
        "meta-data": [
          {
            $: {
              "android:name": "android.speech",
              "android:resource": "@xml/recognition_service",
            },
          },
        ],
        "intent-filter": [
          {
            action: [
              {
                $: {
                  "android:name": "android.speech.RecognitionService",
                },
              },
            ],
            category: [
              {
                $: {
                  "android:name": "android.intent.category.DEFAULT",
                },
              },
            ],
          },
        ],
      });
    }

    const PICKER_ACTIVITY =
      "finance.otaku.wallet.assistant.AssistantPickerActivity";

    application.activity = application.activity || [];

    const hasPickerActivity = application.activity.some(
      (a) => a.$?.["android:name"] === PICKER_ACTIVITY,
    );

    if (!hasPickerActivity) {
      application.activity.push({
        $: {
          "android:name": PICKER_ACTIVITY,
          "android:exported": "false",
          "android:excludeFromRecents": "true",
          "android:launchMode": "singleInstance",
          "android:taskAffinity": "",
          "android:theme": "@android:style/Theme.Translucent.NoTitleBar",
        },
      });
    }

    const SCREENSHOT_SERVICE =
      "finance.otaku.wallet.assistant.OtakuScreenshotService";

    const hasScreenshotService = application.service.some(
      (s) => s.$?.["android:name"] === SCREENSHOT_SERVICE,
    );

    if (!hasScreenshotService) {
      application.service.push({
        $: {
          "android:name": SCREENSHOT_SERVICE,
          "android:permission":
            "android.permission.BIND_ACCESSIBILITY_SERVICE",
          "android:exported": "true",
        },
        "intent-filter": [
          {
            action: [
              {
                $: {
                  "android:name":
                    "android.accessibilityservice.AccessibilityService",
                },
              },
            ],
          },
        ],
        "meta-data": [
          {
            $: {
              "android:name": "android.accessibilityservice",
              "android:resource": "@xml/otaku_screenshot_service",
            },
          },
        ],
      });
    }

    const FILE_PROVIDER = "androidx.core.content.FileProvider";

    application.provider = application.provider || [];

    const hasFileProvider = application.provider.some(
      (p) => p.$?.["android:name"] === FILE_PROVIDER,
    );

    if (!hasFileProvider) {
      application.provider.push({
        $: {
          "android:name": FILE_PROVIDER,
          "android:authorities": "${applicationId}.fileprovider",
          "android:exported": "false",
          "android:grantUriPermissions": "true",
        },
        "meta-data": [
          {
            $: {
              "android:name": "android.support.FILE_PROVIDER_PATHS",
              "android:resource": "@xml/assistant_file_paths",
            },
          },
        ],
      });
    }

    return config;
  });
};

const withVoiceAssistantGradle = (config) => {
  return withProjectBuildGradle(config, (config) => {
    if (config.modResults.language !== "groovy") {
      return config;
    }

    let buildGradle = config.modResults.contents;

    const subprojectSdkFix = `
subprojects { subproject ->
  afterEvaluate {
    if (subproject.plugins.hasPlugin("com.android.library")) {
      subproject.android {
        compileSdkVersion (rootProject.ext.has("compileSdkVersion") ? rootProject.ext.compileSdkVersion : 37)
      }
    }
  }
}
`;

    if (!buildGradle.includes("subprojects { subproject ->")) {
      buildGradle = buildGradle.replace(
        /(allprojects\s*\{[\s\S]*?\n\})/,
        (match) => `${match}\n${subprojectSdkFix}`
      );
    }

    config.modResults.contents = buildGradle;

    return config;
  });
};

const withVoiceAssistant = (config) => {
  return withVoiceAssistantGradle(withVoiceAssistantManifest(config));
};

module.exports = withVoiceAssistant;
