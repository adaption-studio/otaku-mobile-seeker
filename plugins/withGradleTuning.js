const { withGradleProperties } = require('@expo/config-plugins');

/**
 * Serializing dependency resolution and retrying repository downloads makes the
 * build resilient to intermittent TLS corruption (`bad_record_mac` /
 * `illegal_parameter`) seen on some networks. Persisted here so it survives
 * `expo prebuild`.
 */
const TUNING = {
  'org.gradle.parallel': 'false',
  'org.gradle.internal.repository.max.tentatives': '10',
  'org.gradle.internal.repository.initial.backoff': '2000',
};

const withGradleTuning = (config) =>
  withGradleProperties(config, (config) => {
    for (const [key, value] of Object.entries(TUNING)) {
      const existing = config.modResults.find(
        (item) => item.type === 'property' && item.key === key,
      );

      if (existing) {
        existing.value = value;
      } else {
        config.modResults.push({ type: 'property', key, value });
      }
    }

    return config;
  });

module.exports = withGradleTuning;
