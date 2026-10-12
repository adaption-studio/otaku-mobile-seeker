/**
 * Global polyfills that must run before any app code.
 *
 * React Native has no Node/Web globals, but our crypto stack expects them:
 *  - `bip39` (and other libs) call `Buffer.from(...)`.
 *  - `@noble/hashes` (nested under `bip39`) reads `globalThis.crypto` at module
 *    load time and calls `crypto.getRandomValues(...)`.
 *
 * Both are installed here, before the app entry loads. Mirrors MetaMask
 * mobile's `shim.js`, using `expo-crypto` as the CSPRNG (already a dependency).
 */
import { getRandomValues, randomUUID } from 'expo-crypto';
import { Buffer } from 'buffer';

global.Buffer = Buffer;

global.crypto = { ...global.crypto, getRandomValues, randomUUID };
