const {
  withAndroidManifest,
  withProjectBuildGradle,
} = require("@expo/config-plugins");

/**
 * Expo Config Plugin for Otaku Native Voice Assistant.
 *
 * Configures:
 * 1. AndroidManifest.xml with required permissions and voice assistant service declarations:
 *    - Permissions: RECORD_AUDIO, SYSTEM_ALERT_WINDOW, MODIFY_AUDIO_SETTINGS, FOREGROUND_SERVICE
 *    - Services: OtakuVoiceInteractionService, OtakuVoiceInteractionSessionService, OtakuRecognitionService
 * 2. Root build.gradle allprojects repositories with local Maven repo for react-native-wakeword AAR.
 */
const withVoiceAssistantManifest = (config) => {
  return withAndroidManifest(config, (config) => {
    const manifest = config.modResults.manifest;

    manifest["uses-permission"] = manifest["uses-permission"] || [];

    const requiredPermissions = [
      "android.permission.RECORD_AUDIO",
      "android.permission.SYSTEM_ALERT_WINDOW",
      "android.permission.MODIFY_AUDIO_SETTINGS",
      "android.permission.FOREGROUND_SERVICE",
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
          "android:process": ":assistant",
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

    const hasSessionService = application.service.some(
      (s) => s.$?.["android:name"] === SESSION_SERVICE,
    );

    if (!hasSessionService) {
      application.service.push({
        $: {
          "android:name": SESSION_SERVICE,
          "android:permission": "android.permission.BIND_VOICE_INTERACTION",
          "android:process": ":assistant",
          "android:exported": "true",
        },
      });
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

    return config;
  });
};

const withVoiceAssistantGradle = (config) => {
  return withProjectBuildGradle(config, (config) => {
    if (config.modResults.language !== "groovy") {
      return config;
    }

    let buildGradle = config.modResults.contents;

    const wakewordMaven =
      '    maven { url "$rootDir/../node_modules/react-native-wakeword/android/libs" }\n';

    if (!buildGradle.includes("react-native-wakeword/android/libs")) {
      buildGradle = buildGradle.replace(
        /allprojects\s*\{\s*repositories\s*\{/,
        (match) => `${match}\n${wakewordMaven}`
      );
    }

    const subprojectSdkFix = `
subprojects { subproject ->
  afterEvaluate {
    if (subproject.plugins.hasPlugin("com.android.library")) {
      subproject.android {
        compileSdkVersion 36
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
