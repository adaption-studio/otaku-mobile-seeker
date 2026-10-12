const { getDefaultConfig } = require('expo/metro-config');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

/**
 * Noble crypto (`@noble/hashes` / `@noble/curves`) v2 is ESM-only with a flat
 * layout and explicit `.js` export subpaths (e.g. `@noble/hashes/sha2.js`).
 * The internal `@noble/hashes/crypto` module was REMOVED in v2.
 *
 * Resolve everything through Metro's package-exports resolver — do NOT override
 * subpaths with hardcoded `filePath`s (that bypasses Metro's haste map and
 * throws "Failed to get the SHA-1"). `bip39` ships its own nested
 * `@noble/hashes@1.x`, which Metro resolves correctly on its own.
 */
config.resolver.unstable_enablePackageExports = true;

module.exports = config;
