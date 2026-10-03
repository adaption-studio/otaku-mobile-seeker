const { withAppBuildGradle } = require("@expo/config-plugins");

const withAndroidBuildPathFix = (config) => {
  return withAppBuildGradle(config, (config) => {
    if (config.modResults.language === "groovy") {
      const buildGradle = config.modResults.contents;

      // Check if already applied to avoid duplication
      if (
        !buildGradle.includes(
          "System.getProperty('os.name').toLowerCase().contains('windows')",
        )
      ) {
        const pattern = /android\s*{/;

        const replacement = `android {
    // Fix for Windows MAX_PATH limit on C++ build artifacts
    if (System.getProperty('os.name').toLowerCase().contains('windows')) {
        externalNativeBuild {
            cmake {
                buildStagingDirectory = new File("C:/Users/NCC/om_cxx")
            }
        }
    }`;

        config.modResults.contents = buildGradle.replace(pattern, replacement);
      }
    }

    return config;
  });
};

module.exports = withAndroidBuildPathFix;
