import { getBase16Decoder, getBase16Encoder, getBase64Decoder, getBase64Encoder } from '@solana/kit';
import bs58 from 'bs58';

/**
 * Binary/text codecs used across the Solana services.
 *
 * Kit models a codec with the *string* as the value and the *bytes* as the
 * encoding, so converting a base64/hex string to bytes uses the corresponding
 * `Encoder`, and converting bytes to a string uses the `Decoder`. No Node
 * `Buffer` is required (it is not polyfilled in this app).
 */
export function base64ToBytes(value: string): Uint8Array {
  return new Uint8Array(getBase64Encoder().encode(value));
}

export function bytesToBase64(bytes: Uint8Array): string {
  return getBase64Decoder().decode(bytes);
}

export function hexToBytes(value: string): Uint8Array {
  return new Uint8Array(getBase16Encoder().encode(value));
}

export function bytesToHex(bytes: Uint8Array): string {
  return getBase16Decoder().decode(bytes);
}

export function base58ToBytes(value: string): Uint8Array {
  return bs58.decode(value);
}

export function bytesToBase58(bytes: Uint8Array): string {
  return bs58.encode(bytes);
}
