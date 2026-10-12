import bcrypt from 'bcryptjs';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';

import { StorageKeys } from '@/services/storage/keys';
import { nonSecretStorage } from '@/services/storage/nonSecretStorage';

const SECURE_KEY = 'otaku.appPin';

const BCRYPT_ROUNDS = 10;

/**
 * Configure bcryptjs to use expo-crypto's native PRNG for salt generation
 * in the React Native / Hermes environment.
 */
bcrypt.setRandomFallback((len: number) => Array.from(Crypto.getRandomBytes(len)));

/**
 * Local app-PIN boundary.
 *
 * Uses bcrypt (10 rounds) to securely derive and verify the PIN hash stored in
 * OS SecureStore. Seed Vault remains the sole custody/signing layer.
 */
export function hasAppPin(): boolean {
  return nonSecretStorage.getBoolean(StorageKeys.lockPinSet) ?? false;
}

export async function setAppPin(pin: string): Promise<void> {
  const hash = await bcrypt.hash(pin, BCRYPT_ROUNDS);

  await SecureStore.setItemAsync(SECURE_KEY, hash);
  nonSecretStorage.setBoolean(StorageKeys.lockPinSet, true);
}

export async function verifyAppPin(pin: string): Promise<boolean> {
  const stored = await SecureStore.getItemAsync(SECURE_KEY);

  if (!stored) {
    return false;
  }

  try {
    return await bcrypt.compare(pin, stored);
  } catch (err: unknown) {
    console.error(
      '[AppPin] PIN verification comparison failed:',
      err instanceof Error ? err.message : String(err)
    );

    return false;
  }
}

export async function clearAppPin(): Promise<void> {
  await SecureStore.deleteItemAsync(SECURE_KEY);
  nonSecretStorage.setBoolean(StorageKeys.lockPinSet, false);
}
