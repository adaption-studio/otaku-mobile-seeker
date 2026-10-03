const { withProjectBuildGradle } = require('@expo/config-plugins');

const INJECTION = `// Some networks corrupt TLS downloads from the Gradle Plugin Portal
// (bad_record_mac). Register a uniquely named Maven Central repository first in
// every project's buildscript so those modules resolve from Maven Central.
gradle.beforeProject { project ->
  project.buildscript.repositories.maven { repo ->
    repo.name = 'mavenCentralFirst'
    repo.url = 'https://repo.maven.apache.org/maven2'
  }
}

`;

/**
 * Ensures Maven Central is tried before the Gradle Plugin Portal when resolving
 * subproject buildscript classpaths. Idempotent.
 */
const withAndroidBuildscriptRepos = (config) =>
  withProjectBuildGradle(config, (config) => {
    if (config.modResults.language !== 'groovy') {
      return config;
    }

    if (!config.modResults.contents.includes('mavenCentralFirst')) {
      config.modResults.contents = INJECTION + config.modResults.contents;
    }

    return config;
  });

module.exports = withAndroidBuildscriptRepos;
