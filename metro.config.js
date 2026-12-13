const os = require('os');

const path = require('path');

const { getDefaultConfig } = require('expo/metro-config');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

/**
 * Works around an upstream `metro-resolver` order-of-operations bug when
 * `unstable_enablePackageExports` is enabled: `resolveModuleFromTargetPath`
 * applies legacy `package.json#browser` subpath redirects (`redirectModulePath`)
 * BEFORE checking `package.json#exports`. Packages that publish both a legacy
 * `"browser"` subpath map and a modern `"exports"` map (`@noble/hashes@1.8.0`,
 * `uint8arrays`, `multiformats`) get their valid export specifier (e.g.
 * `@noble/hashes/crypto`, `uint8arrays/from-string`, `multiformats/basics`)
 * rewritten to an unexported internal file path (`./crypto.js`,
 * `./cjs/src/from-string.js`, `./cjs/src/basics.js`), triggering false-positive
 * `PackagePathNotExportedError` fallback warnings.
 *
 * Stripping `'browser'` from `context.mainFields` for those bare export-subpath
 * requests lets `metro-resolver` resolve them directly through `package.json#exports`
 * as intended by the Node/WinterCG specification.
 */
function shouldBypassLegacyBrowserMainFieldRedirect(moduleName) {
  return (
    moduleName === '@noble/hashes/crypto' ||
    moduleName.startsWith('uint8arrays/') ||
    moduleName.startsWith('multiformats/')
  );
}

config.resolver.unstable_enablePackageExports = true;

const existingResolveRequest = config.resolver.resolveRequest;

const wcSecureStoragePath = path.resolve(
  __dirname,
  'src/services/walletconnect/wcSecureStorage.ts'
);

config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === '@walletconnect/keyvaluestorage') {
    return {
      type: 'sourceFile',
      filePath: wcSecureStoragePath,
    };
  }

  const nextContext = shouldBypassLegacyBrowserMainFieldRedirect(moduleName)
    ? {
        ...context,
        mainFields: context.mainFields.filter((field) => field !== 'browser'),
        unstable_conditionNames:
          moduleName === 'multiformats/hashes/sha2' &&
          !context.unstable_conditionNames.includes('browser')
            ? [...context.unstable_conditionNames, 'browser']
            : context.unstable_conditionNames,
      }
    : context;

  if (existingResolveRequest) {
    return existingResolveRequest(nextContext, moduleName, platform);
  }

  return context.resolveRequest(nextContext, moduleName, platform);
};

const existingBlockList = Array.isArray(config.resolver.blockList)
  ? config.resolver.blockList
  : config.resolver.blockList
    ? [config.resolver.blockList]
    : [];

config.resolver.blockList = [
  ...existingBlockList,
  /[\\/]android[\\/]\.cxx[\\/].*/,
  /[\\/]android[\\/]\.gradle[\\/].*/,
  /[\\/]android[\\/]app[\\/]build[\\/].*/,
  /[\\/]android[\\/]build[\\/].*/,
  /[\\/]modules[\\/][^\\/]+[\\/]android[\\/]build[\\/].*/,
];

config.maxWorkers = process.env.METRO_MAX_WORKERS
  ? Math.max(2, Number.parseInt(process.env.METRO_MAX_WORKERS, 10))
  : Math.ceil(
      Math.max(
        2,
        os.availableParallelism() *
          Math.min(1, os.totalmem() / (64 * 1024 * 1024 * 1024))
      )
    );

const defaultGetTransformOptions = config.transformer.getTransformOptions;

config.transformer.getTransformOptions = async (
  entryPoints,
  options,
  getDependenciesOf
) => {
  const base = defaultGetTransformOptions
    ? await defaultGetTransformOptions(entryPoints, options, getDependenciesOf)
    : {};

  return {
    ...base,
    transform: {
      ...(base ? base.transform : undefined),
      inlineRequires: true,
    },
  };
};

module.exports = config;
