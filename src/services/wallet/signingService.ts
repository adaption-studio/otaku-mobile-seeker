import { ed25519 } from '@noble/curves/ed25519.js';
import bs58 from 'bs58';

import { seekerConnectService } from '@/services/seeker';
import type { KeyringData } from '@/services/vault/types';
import { walletAccountService } from '@/services/wallet/walletAccountService';

import {
  DEFAULT_SOLANA_DERIVATION_PATH,
  deriveSlip10KeypairFromMnemonic,
  parsePrivateKeyBytes,
} from './solanaKeyDerivation';

/**
 * Message-signing boundary (the only place that touches signing key material).
 *
 * Security invariants:
 * 1. The vault must be unlocked; the app never caches a decrypted key.
 * 2. The private key is derived per call and zeroed before returning.
 * 3. Messages are bounded in size and must be non-empty.
 * 4. Message bytes and key material are never logged, persisted, or returned.
 *
 * Encoding follows the Solana wallet standard: a 64-byte Ed25519 detached
 * signature, exposed as Base58 (the encoding the Otaku backend verifies with
 * `nacl.sign.detached.verify`).
 */
export type SigningErrorCode = 'locked' | 'empty_message' | 'message_too_large' | 'unsupported_keyring';

export class SigningError extends Error {
  readonly code: SigningErrorCode;

  constructor(code: SigningErrorCode, message: string) {
    super(message);
    this.name = 'SigningError';
    this.code = code;
  }
}

export type SignedMessage = {
  /** Raw 64-byte Ed25519 signature. */
  signature: Uint8Array;
  /** Base58 signature encoding expected by dApps and the Otaku backend. */
  signatureBase58: string;
  /** Base58 public key that produced the signature. */
  publicKey: string;
};

/** Hard cap so a malicious or buggy caller cannot force an unbounded signature. */
export const MAX_MESSAGE_BYTES = 4_096;

function deriveKeypair(keyring: KeyringData) {
  if (keyring.type === 'HD Key Tree') {
    const mnemonic = keyring.data.mnemonic;

    if (mnemonic === undefined) {
      throw new SigningError('unsupported_keyring', 'HD keyring is missing its mnemonic.');
    }

    return deriveSlip10KeypairFromMnemonic(mnemonic, keyring.data.hdPath ?? DEFAULT_SOLANA_DERIVATION_PATH);
  }

  const rawKey = keyring.data.privateKeys?.[0];

  if (rawKey === undefined) {
    throw new SigningError('unsupported_keyring', 'Simple key pair is missing its private key.');
  }

  const privateKey = parsePrivateKeyBytes(rawKey);

  return { privateKey, publicKey: ed25519.getPublicKey(privateKey) };
}

/** Base58 public key of the primary account, or null when unavailable/locked. */
export async function getPrimaryPublicKey(): Promise<string | null> {
  if (walletAccountService.isSeekerConnectMode()) {
    const active = walletAccountService.getActiveAddress();

    if (active !== null && active.length > 0) {
      return active;
    }

    const restored = await seekerConnectService.restoreAuthorization();

    return restored?.accounts[0]?.address ?? null;
  }

  const { vaultService } = await import('@/services/vault');
  const keyring = vaultService.getPrimaryKeyring();

  if (keyring === null) {
    return null;
  }

  const { privateKey, publicKey } = deriveKeypair(keyring);

  try {
    return bs58.encode(publicKey);
  } finally {
    privateKey.fill(0);
  }
}

/**
 * Signs raw message bytes and returns the detached Ed25519 signature.
 * Requires an unlocked vault (or connected Seeker wallet); private keys are zeroed before returning.
 */
export async function signMessage(message: Uint8Array): Promise<SignedMessage> {
  if (message.length === 0) {
    throw new SigningError('empty_message', 'Refusing to sign an empty message.');
  }

  if (message.length > MAX_MESSAGE_BYTES) {
    throw new SigningError('message_too_large', 'Message exceeds the signing size limit.');
  }

  if (walletAccountService.isSeekerConnectMode()) {
    const address = await getPrimaryPublicKey();

    if (address === null || address.length === 0) {
      throw new SigningError('locked', 'Connect your Seeker wallet to sign.');
    }

    return await seekerConnectService.signDetachedMessage(address, message);
  }

  const { vaultService } = await import('@/services/vault');
  const keyring = vaultService.getPrimaryKeyring();

  if (keyring === null) {
    throw new SigningError('locked', 'The wallet must be unlocked to sign.');
  }

  const { privateKey, publicKey } = deriveKeypair(keyring);

  try {
    const signature = ed25519.sign(message, privateKey);

    return { signature, signatureBase58: bs58.encode(signature), publicKey: bs58.encode(publicKey) };
  } finally {
    privateKey.fill(0);
  }
}

/**
 * Signs the UTF-8 auth-challenge message and returns the Base58 signature
 * expected by `POST /api/v1/auth/verify` and `POST /api/v1/wallet/register`.
 */
export async function signAuthChallenge(message: string): Promise<string> {
  const signed = await signMessage(new TextEncoder().encode(message));

  return signed.signatureBase58;
}
