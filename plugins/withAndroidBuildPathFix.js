const { withAppBuildGradle, withProjectBuildGradle } = require("@expo/config-plugins");

const SUBPROJECT_CXX_FIX = `
// Fix for Windows MAX_PATH limit on C++ build artifacts in library subprojects
if (System.getProperty('os.name').toLowerCase().contains('windows')) {
  subprojects { subproject ->
    afterEvaluate {
      if (subproject.plugins.hasPlugin("com.android.library")) {
        def androidExt = subproject.extensions.findByName("android")
        if (androidExt != null && androidExt.externalNativeBuild?.cmake?.path != null) {
          def shortKey = subproject.name.take(10) + "_" + Integer.toHexString(subproject.name.hashCode())
          androidExt.externalNativeBuild.cmake.buildStagingDirectory = new File("C:/Users/NCC/om_cxx/\${shortKey}")
        }
      }
    }
  }
}
`;

const APP_AUTOLINKING_SHORTEN_FIX = `
// Shorten CMake autolinking subdir names & root path on Windows so Ninja object paths stay under MAX_PATH (260 chars)
if (System.getProperty('os.name').toLowerCase().contains('windows')) {
    def shortenAutolinking = {
        def cmakeFile = file("\${buildDir}/generated/autolinking/src/main/jni/Android-autolinking.cmake")
        if (cmakeFile.exists()) {
            def text = cmakeFile.getText('UTF-8')
            def idx = 0
            def shortened = text.replaceAll(/[A-Za-z0-9_]+_autolinked_build/) { "a\${idx++}" }
            def shortRoot = new File("C:/Users/NCC/o")
            if (shortRoot.exists()) {
                def rootNorm = rootProject.projectDir.parentFile.absolutePath.replace('\\\\', '/')
                shortened = shortened.replace(rootNorm, "C:/Users/NCC/o")
            }
            if (shortened != text) {
                cmakeFile.setText(shortened, 'UTF-8')
            }
        }
    }
    tasks.matching { it.name == 'generateAutolinkingNewArchitectureFiles' || it.name.startsWith('configureCMake') }.configureEach {
        doFirst { shortenAutolinking() }
        doLast { shortenAutolinking() }
    }
}
`;

const withAndroidBuildPathFix = (config) => {
  config = withAppBuildGradle(config, (config) => {
    if (config.modResults.language === "groovy") {
      let buildGradle = config.modResults.contents;

      if (!buildGradle.includes("C:/Users/NCC/c")) {
        const pattern = /android\s*{/;

        const replacement = `android {
    // Fix for Windows MAX_PATH limit on C++ build artifacts
    if (System.getProperty('os.name').toLowerCase().contains('windows')) {
        externalNativeBuild {
            cmake {
                buildStagingDirectory = new File("C:/Users/NCC/c")
            }
        }
    }`;

        buildGradle = buildGradle.replace(pattern, replacement);
      }

      if (!buildGradle.includes("_autolinked_build")) {
        buildGradle = `${buildGradle}\n${APP_AUTOLINKING_SHORTEN_FIX}`;
      }

      config.modResults.contents = buildGradle;
    }

    return config;
  });

  config = withProjectBuildGradle(config, (config) => {
    if (config.modResults.language === "groovy") {
      const projectGradle = config.modResults.contents;

      if (!projectGradle.includes("om_cxx")) {
        config.modResults.contents = `${projectGradle}\n${SUBPROJECT_CXX_FIX}`;
      }
    }

    return config;
  });

  return config;
};

module.exports = withAndroidBuildPathFix;
