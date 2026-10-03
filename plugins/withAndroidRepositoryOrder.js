const { withSettingsGradle } = require('@expo/config-plugins');

const REPOSITORIES_BLOCK = `  // Prefer Maven Central over the Gradle Plugin Portal. The portal repository can
  // fail with TLS errors (bad_record_mac) resolving the react-native-worklets
  // Spotless classpath on some networks; Maven Central serves the same modules.
  repositories {
    mavenCentral()
    gradlePluginPortal()
  }
`;

/**
 * Puts `mavenCentral()` before `gradlePluginPortal()` in the root
 * `pluginManagement` block so plugin classpaths resolve directly from Maven
 * Central. Idempotent.
 */
const withAndroidRepositoryOrder = (config) =>
  withSettingsGradle(config, (config) => {
    if (config.modResults.language !== 'groovy') {
      return config;
    }

    const contents = config.modResults.contents;

    if (!contents.includes('mavenCentral()')) {
      config.modResults.contents = contents.replace(
        /pluginManagement\s*\{\n/,
        (match) => `${match}${REPOSITORIES_BLOCK}`,
      );
    }

    return config;
  });

module.exports = withAndroidRepositoryOrder;
