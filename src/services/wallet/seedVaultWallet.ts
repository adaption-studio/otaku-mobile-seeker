import { requireNativeModule } from 'expo-modules-core';
import { PermissionsAndroid, type Permission } from 'react-native';

/**
 * Auth token identifying a Seed Vault-authorized seed for this app. It is a
 * capability, not a secret to persist: never store it in MMKV/SecureStore, log
 * it, or send it off-device.
 */
export type AuthToken = number;

export type SeedVaultErrorCode = 'unavailable' | 'permission' | 'unknown';

/** Typed error so the UI can react to the specific failure. */
export class SeedVaultError extends Error {
  readonly code: SeedVaultErrorCode;

  constructor(code: SeedVaultErrorCode, message: string) {
    super(message);
    this.name = 'SeedVaultError';
    this.code = code;
  }
}

type SeedVaultNativeModule = {
  createSeed(): Promise<AuthToken>;
  importSeed(): Promise<AuthToken>;
  authorizeSeed(): Promise<AuthToken>;
};

const ACCESS_SEED_VAULT = 'com.solanamobile.seedvault.ACCESS_SEED_VAULT';

let nativeModule: SeedVaultNativeModule | null = null;

try {
  nativeModule = requireNativeModule<SeedVaultNativeModule>('SeedVault');
} catch {
  nativeModule = null;
}

/** True when the Seed Vault Wallet SDK is present (Seeker / Seed Vault build). */
export function isSeedVaultAvailable(): boolean {
  return nativeModule !== null;
}

function requireSeedVault(): SeedVaultNativeModule {
  if (nativeModule === null) {
    throw new SeedVaultError('unavailable', 'Seed Vault isn’t available in this build.');
  }

  return nativeModule;
}

/**
 * `ACCESS_SEED_VAULT` is a runtime permission; Seed Vault rejects callers that
 * do not hold it. Request it before every action (the OS no-ops when granted).
 */
async function ensureAccessPermission(): Promise<void> {
  // SAFETY: `ACCESS_SEED_VAULT` is an Android runtime permission declared in the app
  // manifest; RN's `Permission` union only enumerates built-in permissions.
  const permission = ACCESS_SEED_VAULT as Permission;
  const result = await PermissionsAndroid.request(permission);

  if (result !== PermissionsAndroid.RESULTS.GRANTED) {
    throw new SeedVaultError('permission', 'Otaku needs permission to use Seed Vault.');
  }
}

function toSeedVaultError(cause: unknown): SeedVaultError {
  if (cause instanceof SeedVaultError) {
    return cause;
  }

  const message = cause instanceof Error ? cause.message : '';

  if (message.includes('No access to Seed Vault') || message.includes('permission')) {
    return new SeedVaultError('permission', 'Otaku needs permission to use Seed Vault.');
  }

  if (message.includes('no Seed Vault implementation') || message.includes('ActivityNotFound')) {
    return new SeedVaultError('unavailable', 'Seed Vault isn’t available on this device.');
  }

  return new SeedVaultError('unknown', 'Seed Vault couldn’t complete the request.');
}

async function run(
  action: (module: SeedVaultNativeModule) => Promise<AuthToken>,
): Promise<AuthToken> {
  const module = requireSeedVault();
  await ensureAccessPermission();

  try {
    return await action(module);
  } catch (cause) {
    throw toSeedVaultError(cause);
  }
}

/**
 * The only app entry point for Seed Vault custody. Seed creation, import, and
 * authorization all happen inside Seed Vault; the app only receives an auth
 * token and (later) public account metadata.
 */
export const seedVaultWallet = {
  isAvailable: isSeedVaultAvailable,

  /** Create a brand-new seed in Seed Vault, authorized for this app. */
  createSeed(): Promise<AuthToken> {
    return run((module) => module.createSeed());
  },

  /** Import an existing seed into Seed Vault (recovery happens in Seed Vault UI). */
  importSeed(): Promise<AuthToken> {
    return run((module) => module.importSeed());
  },

  /** Authorize one of the seeds already present in Seed Vault. */
  authorizeSeed(): Promise<AuthToken> {
    return run((module) => module.authorizeSeed());
  },
};
