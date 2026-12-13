/**
 * Global polyfills installed before any application code evaluates.
 *
 * React Native / Hermes lacks Node/Web globals expected by `@scure/bip39`
 * and `@noble/*` v2 (`Buffer.from(...)`, `crypto.getRandomValues(...)`).
 * Installs `Buffer` and `expo-crypto` CSPRNG primitives, then freezes
 * `global.crypto` descriptors before runtime intrinsics lockdown.
 */
import { getRandomValues, randomUUID } from 'expo-crypto';
import { Buffer } from 'buffer';

global.Buffer = Buffer;

global.crypto = { ...global.crypto, getRandomValues, randomUUID };

Object.defineProperty(global.crypto, 'getRandomValues', {
  value: getRandomValues,
  writable: false,
  configurable: false,
});

Object.defineProperty(global.crypto, 'randomUUID', {
  value: randomUUID,
  writable: false,
  configurable: false,
});

Object.freeze(global.crypto);
