const path = require('path');

const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

const originalResolveRequest = config.resolver.resolveRequest;

// Directly resolve @noble/hashes/crypto to its ESM entry point to avoid Metro export map
// fallback warnings caused by missing .js subpath mapping in @noble/hashes/package.json.
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === '@noble/hashes/crypto' || moduleName === '@noble/hashes/crypto.js') {
    return {
      type: 'sourceFile',
      filePath: path.resolve(__dirname, 'node_modules/@noble/hashes/esm/crypto.js'),
    };
  }

  if (moduleName === '@noble/curves/ed25519') {
    return {
      type: 'sourceFile',
      filePath: path.resolve(__dirname, 'node_modules/@noble/curves/ed25519.js'),
    };
  }

  if (originalResolveRequest) {
    return originalResolveRequest(context, moduleName, platform);
  }

  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
