const { AndroidConfig, withAndroidColors, withAndroidStyles } = require("@expo/config-plugins");

/**
 * Forces Android's native AppTheme to `Theme.AppCompat.NoActionBar` with an opaque
 * `#1A1A1A` `android:windowBackground` so devices with OS Light Mode enabled never
 * expose a white `#FAFAFA` PhoneWindow during fragment transitions or backdrop captures.
 */
const withDarkWindowBackground = (config) => {
  config = withAndroidColors(config, (modConfig) => {
    modConfig.modResults = AndroidConfig.Colors.assignColorValue(modConfig.modResults, {
      name: "activityBackground",
      value: "#1A1A1A",
    });

    return modConfig;
  });

  config = withAndroidStyles(config, (modConfig) => {
    const styles = modConfig.modResults.resources?.style ?? [];
    const appTheme = styles.find((style) => style.$?.name === "AppTheme");

    if (appTheme) {
      appTheme.$.parent = "Theme.AppCompat.NoActionBar";
      appTheme.item = appTheme.item ?? [];

      const existing = appTheme.item.find(
        (item) => item.$?.name === "android:windowBackground",
      );

      if (existing) {
        existing._ = "@color/activityBackground";
      } else {
        appTheme.item.push({
          $: { name: "android:windowBackground" },
          _: "@color/activityBackground",
        });
      }
    }

    return modConfig;
  });

  return config;
};

module.exports = withDarkWindowBackground;
