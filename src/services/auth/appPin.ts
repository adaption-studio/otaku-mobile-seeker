import { sha256 } from '@noble/hashes/sha256';
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils';
import * as SecureStore from 'expo-secure-store';

import { StorageKeys } from '@/services/storage/keys';
import { nonSecretStorage } from '@/services/storage/nonSecretStorage';

const SECURE_KEY = 'otaku.appPin';

function randomSalt(): string {
  let salt = '';

  for (let index = 0; index < 4; index += 1) {
    salt += Math.floor(Math.random() * 0xffffffff)
      .toString(16)
      .padStart(8, '0');
  }

  return salt;
}

function hashPin(pin: string, salt: string): string {
  return bytesToHex(sha256(utf8ToBytes(`${salt}:${pin}`)));
}

/**
 * Local app-PIN boundary.
 *
 * DEVATION FROM THE NO-SECRET BASELINE: the app PIN is an additional local lock
 * (the old app had one). We store only a salted SHA-256 hash — never the PIN —
 * in the OS keystore. Seed Vault remains the sole custody/signing layer. If the
 * no-PIN baseline stands, remove this module and the `(auth)/pin` step.
 */
export function hasAppPin(): boolean {
  return nonSecretStorage.getBoolean(StorageKeys.lockPinSet) ?? false;
}

export async function setAppPin(pin: string): Promise<void> {
  const salt = randomSalt();
  const hash = hashPin(pin, salt);

  await SecureStore.setItemAsync(SECURE_KEY, JSON.stringify({ salt, hash }));
  nonSecretStorage.setBoolean(StorageKeys.lockPinSet, true);
}

export async function verifyAppPin(pin: string): Promise<boolean> {
  const stored = await SecureStore.getItemAsync(SECURE_KEY);

  if (!stored) {
    return false;
  }

  try {
    // SAFETY: the value is JSON we serialized ourselves in `setAppPin`.
    const { salt, hash } = JSON.parse(stored) as { salt: string; hash: string };

    return hashPin(pin, salt) === hash;
  } catch {
    return false;
  }
}

export async function clearAppPin(): Promise<void> {
  await SecureStore.deleteItemAsync(SECURE_KEY);
  nonSecretStorage.setBoolean(StorageKeys.lockPinSet, false);
}
