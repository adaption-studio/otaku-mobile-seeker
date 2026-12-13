import { SOLANA_CHAINS } from '@solana/wallet-standard-chains';
import {
  SolanaSignAndSendTransaction,
  SolanaSignIn,
  SolanaSignMessage,
  SolanaSignTransaction,
  type SolanaSignInInput,
  type SolanaSignInOutput,
} from '@solana/wallet-standard-features';
import {
  createSignInMessage,
  createSignInMessageText,
  parseSignInMessageText,
  verifySignIn,
  type SolanaSignInInputWithRequiredFields,
} from '@solana/wallet-standard-util';
import type { WalletAccount } from '@wallet-standard/base';
import bs58 from 'bs58';

import type { SignedMessage } from '@/services/wallet/signingService';

export type SiwsErrorCode =
  | 'insecure_origin'
  | 'domain_mismatch'
  | 'uri_origin_mismatch'
  | 'address_mismatch'
  | 'invalid_timestamp'
  | 'expired_challenge'
  | 'not_yet_valid'
  | 'scam_origin'
  | 'transaction_smuggling_blocked'
  | 'binary_blind_sign_blocked'
  | 'invalid_wallet_address'
  | 'verification_failed';

export class SiwsSecurityError extends Error {
  readonly code: SiwsErrorCode;

  constructor(code: SiwsErrorCode, message: string) {
    super(message);
    this.name = 'SiwsSecurityError';
    this.code = code;
  }
}

export type VerifyValidationStatus = 'VALID' | 'INVALID' | 'UNKNOWN';

export type OriginVerifyContext = {
  /** True when the origin comes directly from a wallet-controlled HTTPS WebView navigation event. */
  isLocallyVerifiedHttpsOrigin: boolean;
  /** Hostname (including port if non-default) from WebView or self-reported peer metadata. */
  claimedOriginUrl?: string;
  /** WalletConnect Verify API result when request arrived over remote WalletConnect relay. */
  verifyValidation?: VerifyValidationStatus;
  verifiedOriginUrl?: string;
  isScam?: boolean;
};

export type SiwsRiskLevel = 'verified' | 'unverified' | 'mismatch' | 'scam';

export type SiwsInspectionResult = {
  isSiws: boolean;
  parsed: SolanaSignInInputWithRequiredFields | null;
  formattedText: string;
  riskLevel: SiwsRiskLevel;
  blockingError: string | null;
  warnings: string[];
};

export type PreparedSiwsRequest = {
  rawInput: SolanaSignInInput;
  canonicalInput: SolanaSignInInputWithRequiredFields;
  messageText: string;
  messageBytes: Uint8Array;
  verifiedHost: string;
};

export type SerializedSiwsOutput = {
  account: {
    address: string;
    publicKeyBase58: string;
    chains: readonly string[];
    features: readonly string[];
  };
  signedMessageBase64: string;
  signatureBase58: string;
  signatureType: 'ed25519';
};

/** 5-minute clock-skew allowance for `notBefore` checks. */
const CLOCK_SKEW_TOLERANCE_MS = 5 * 60 * 1_000;

/** Official sRFC-3 Solana off-chain message prefix: `\xffsolana offchain` */
const SOLANA_OFFCHAIN_PREFIX = new Uint8Array([
  0xff, 0x73, 0x6f, 0x6c, 0x61, 0x6e, 0x61, 0x20,
  0x6f, 0x66, 0x66, 0x63, 0x68, 0x61, 0x69, 0x6e,
]);

const sharedUtf8Decoder = new TextDecoder('utf-8');

const WALLET_ACCOUNT_FEATURES = [
  'standard:connect',
  'standard:disconnect',
  'standard:events',
  SolanaSignIn,
  SolanaSignMessage,
  SolanaSignTransaction,
  SolanaSignAndSendTransaction,
] as const;

function bytesToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  let binary = '';

  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    const slice = bytes.subarray(offset, Math.min(offset + chunkSize, bytes.length));
    binary += String.fromCharCode(...slice);
  }

  return btoa(binary);
}

type ParsedOriginParts = {
  protocol: string;
  host: string;
  hostname: string;
};

function parseUrlHostAndProtocol(rawUrl: string): ParsedOriginParts | null {
  const trimmed = rawUrl.trim();

  if (!trimmed || !trimmed.includes('://')) {
    return null;
  }

  try {
    const parsed = new URL(trimmed);

    return {
      protocol: parsed.protocol.toLowerCase(),
      host: parsed.host.toLowerCase(),
      hostname: parsed.hostname.toLowerCase(),
    };
  } catch (err: unknown) {
    console.warn(
      '[SiwsSecurity] Rejected malformed URL:',
      err instanceof Error ? err.message : String(err)
    );

    return null;
  }
}

function normalizeDomainHost(domain: string): string {
  const trimmed = domain.trim().toLowerCase();

  if (trimmed.includes('://')) {
    const parsed = parseUrlHostAndProtocol(trimmed);

    return parsed ? parsed.host : trimmed;
  }

  const slashIdx = trimmed.indexOf('/');

  return slashIdx === -1 ? trimmed : trimmed.slice(0, slashIdx);
}

function domainsMatch(siwsDomain: string, referenceUrlOrHost: string): boolean {
  const normalizedSiws = normalizeDomainHost(siwsDomain);

  const parsedRef = referenceUrlOrHost.includes('://')
    ? parseUrlHostAndProtocol(referenceUrlOrHost)
    : null;

  if (parsedRef) {
    return normalizedSiws === parsedRef.host || normalizedSiws === parsedRef.hostname;
  }

  const normalizedRef = normalizeDomainHost(referenceUrlOrHost);

  return normalizedSiws === normalizedRef;
}

/**
 * Checks whether `bytes` starts with the official sRFC-3 `\xffsolana offchain`
 * domain separator (which Solana validators cryptographically reject as an on-chain transaction).
 */
function hasSolanaOffchainDomainPrefix(bytes: Uint8Array): boolean {
  if (bytes.length <= SOLANA_OFFCHAIN_PREFIX.length + 1) {
    return false;
  }

  for (let i = 0; i < SOLANA_OFFCHAIN_PREFIX.length; i += 1) {
    if (bytes[i] !== SOLANA_OFFCHAIN_PREFIX[i]) {
      return false;
    }
  }

  const headerVersion = bytes[SOLANA_OFFCHAIN_PREFIX.length];

  return headerVersion === 0 || headerVersion === 1;
}

/**
 * Pure $O(n)$ RFC-3629 UTF-8 & printable-character check with zero exception overhead.
 * Rejects overlong sequences, UTF-16 surrogates, NUL bytes, DEL (0x7F), and C0 binary control bytes
 * (allowing only `\t`, `\n`, `\r`).
 */
function isStrictPrintableUtf8(bytes: Uint8Array): boolean {
  let i = 0;
  const len = bytes.length;

  while (i < len) {
    const b0 = bytes[i]!;

    if (b0 < 0x80) {
      const isAllowedWhitespace = b0 === 0x09 || b0 === 0x0a || b0 === 0x0d;

      if (!isAllowedWhitespace && (b0 < 0x20 || b0 === 0x7f)) {
        return false;
      }

      i += 1;
      continue;
    }

    if (b0 >= 0xc2 && b0 <= 0xdf) {
      if (i + 1 >= len) {
        return false;
      }

      const b1 = bytes[i + 1]!;

      if ((b1 & 0xc0) !== 0x80) {
        return false;
      }

      i += 2;
      continue;
    }

    if (b0 >= 0xe0 && b0 <= 0xef) {
      if (i + 2 >= len) {
        return false;
      }

      const b1 = bytes[i + 1]!;
      const b2 = bytes[i + 2]!;

      if ((b1 & 0xc0) !== 0x80 || (b2 & 0xc0) !== 0x80) {
        return false;
      }

      // Reject overlong 3-byte sequences and UTF-16 surrogates (U+D800..U+DFFF)
      if ((b0 === 0xe0 && b1 < 0xa0) || (b0 === 0xed && b1 >= 0xa0)) {
        return false;
      }

      i += 3;
      continue;
    }

    if (b0 >= 0xf0 && b0 <= 0xf4) {
      if (i + 3 >= len) {
        return false;
      }

      const b1 = bytes[i + 1]!;
      const b2 = bytes[i + 2]!;
      const b3 = bytes[i + 3]!;

      if ((b1 & 0xc0) !== 0x80 || (b2 & 0xc0) !== 0x80 || (b3 & 0xc0) !== 0x80) {
        return false;
      }

      if ((b0 === 0xf0 && b1 < 0x90) || (b0 === 0xf4 && b1 >= 0x90)) {
        return false;
      }

      i += 4;
      continue;
    }

    return false;
  }

  return true;
}

function readCompactU16(bytes: Uint8Array, startOffset: number): { value: number; nextOffset: number } | null {
  let value = 0;
  let shift = 0;
  let offset = startOffset;

  for (let count = 0; count < 3; count += 1) {
    if (offset >= bytes.length) {
      return null;
    }

    const byte = bytes[offset]!;
    offset += 1;
    value |= (byte & 0x7f) << shift;

    if ((byte & 0x80) === 0) {
      if (count === 2 && byte > 0x03) {
        return null;
      }

      return { value, nextOffset: offset };
    }

    shift += 7;
  }

  return null;
}

function matches32BytesAt(haystack: Uint8Array, offset: number, needle32: Uint8Array): boolean {
  if (offset + 32 > haystack.length || needle32.length !== 32) {
    return false;
  }

  for (let i = 0; i < 32; i += 1) {
    if (haystack[offset + i] !== needle32[i]) {
      return false;
    }
  }

  return true;
}

/**
 * Pure $O(k)$ zero-throw structural check for Legacy, Versioned v0 (`0x80`), and
 * SIMD-0385 Transaction v1 (`0x81`) compiled Solana transaction messages.
 */
function matchesCompiledSolanaTransactionWire(
  bytes: Uint8Array,
  walletPubkeyBytes: Uint8Array | null
): boolean {
  // Minimum compiled message: 3-byte header + 1-byte account len + 32-byte signer + 32-byte blockhash + 1-byte ix len = 69 bytes
  if (bytes.length < 69) {
    return false;
  }

  const first = bytes[0]!;
  let headerOffset = 0;

  if ((first & 0x80) !== 0) {
    const version = first & 0x7f;

    // Version 0 (0x80) and SIMD-0385 Version 1 (0x81) are valid Solana transaction versions.
    if (version !== 0 && version !== 1) {
      return false;
    }

    headerOffset = 1;
  }

  if (headerOffset + 3 >= bytes.length) {
    return false;
  }

  const numRequiredSignatures = bytes[headerOffset]!;
  const numReadonlySigned = bytes[headerOffset + 1]!;
  const numReadonlyUnsigned = bytes[headerOffset + 2]!;

  // A Solana packet (<= 4096 bytes even in v1) requires >= 1 signer and realistic header bounds.
  if (
    numRequiredSignatures === 0 ||
    numRequiredSignatures > 64 ||
    numReadonlySigned >= numRequiredSignatures
  ) {
    return false;
  }

  let cursor = headerOffset + 3;

  // In SIMD-0385 v1 (`version === 1`), a 4-byte config mask + optional 4/8-byte config fields precede staticAccounts.
  if (headerOffset === 1 && (first & 0x7f) === 1) {
    if (cursor + 4 > bytes.length) {
      return false;
    }

    // Scan remaining buffer directly for the wallet's 32-byte public key on any v1 message prefix.
    if (walletPubkeyBytes !== null) {
      for (let pos = cursor; pos + 32 <= bytes.length; pos += 1) {
        if (matches32BytesAt(bytes, pos, walletPubkeyBytes)) {
          return true;
        }
      }
    }

    return true;
  }

  const accountsCountInfo = readCompactU16(bytes, cursor);

  if (!accountsCountInfo) {
    return false;
  }

  const accountCount = accountsCountInfo.value;
  cursor = accountsCountInfo.nextOffset;

  if (
    accountCount < numRequiredSignatures + numReadonlyUnsigned ||
    accountCount > 128 ||
    cursor + accountCount * 32 + 32 > bytes.length
  ) {
    return false;
  }

  if (walletPubkeyBytes !== null) {
    for (let idx = 0; idx < numRequiredSignatures; idx += 1) {
      if (matches32BytesAt(bytes, cursor + idx * 32, walletPubkeyBytes)) {
        return true;
      }
    }
  }

  // Advance past staticAccounts + 32-byte recentBlockhash and verify compact-u16 instruction table structure
  cursor += accountCount * 32 + 32;
  const ixCountInfo = readCompactU16(bytes, cursor);

  if (!ixCountInfo || ixCountInfo.value > 128) {
    return false;
  }

  cursor = ixCountInfo.nextOffset;

  for (let ix = 0; ix < ixCountInfo.value; ix += 1) {
    if (cursor >= bytes.length) {
      return false;
    }

    const programIdIndex = bytes[cursor]!;
    cursor += 1;

    if (programIdIndex >= accountCount) {
      return false;
    }

    const ixAccInfo = readCompactU16(bytes, cursor);

    if (!ixAccInfo || ixAccInfo.nextOffset + ixAccInfo.value > bytes.length) {
      return false;
    }

    cursor = ixAccInfo.nextOffset;

    for (let a = 0; a < ixAccInfo.value; a += 1) {
      if (bytes[cursor + a]! >= accountCount) {
        return false;
      }
    }

    cursor += ixAccInfo.value;
    const dataInfo = readCompactU16(bytes, cursor);

    if (!dataInfo || dataInfo.nextOffset + dataInfo.value > bytes.length) {
      return false;
    }

    cursor = dataInfo.nextOffset + dataInfo.value;
  }

  // Legacy transactions end right at `cursor`; v0 transactions follow with compact-u16 addressTableLookups.
  if (headerOffset === 0) {
    return cursor === bytes.length;
  }

  const lutInfo = readCompactU16(bytes, cursor);

  return lutInfo !== null;
}

function decodeWalletPubkeyOrNull(walletPublicKeyBase58: string): Uint8Array | null {
  if (!walletPublicKeyBase58) {
    return null;
  }

  try {
    const decoded = bs58.decode(walletPublicKeyBase58);

    return decoded.length === 32 ? decoded : null;
  } catch (err: unknown) {
    console.error(
      '[SiwsSecurity] Invalid Base58 wallet public key supplied to anti-smuggling check:',
      err instanceof Error ? err.message : String(err)
    );
    throw new SiwsSecurityError(
      'invalid_wallet_address',
      'Cannot verify message safety: active wallet public key is malformed.'
    );
  }
}

function validateTimestamps(
  input: Pick<SolanaSignInInput, 'issuedAt' | 'expirationTime' | 'notBefore'>,
  nowMs = Date.now()
): void {
  if (input.issuedAt !== undefined) {
    const issuedMs = Date.parse(input.issuedAt);

    if (Number.isNaN(issuedMs)) {
      throw new SiwsSecurityError('invalid_timestamp', 'SIWS issuedAt is not a valid ISO-8601 timestamp.');
    }
  }

  if (input.expirationTime !== undefined) {
    const expMs = Date.parse(input.expirationTime);

    if (Number.isNaN(expMs)) {
      throw new SiwsSecurityError('invalid_timestamp', 'SIWS expirationTime is not a valid ISO-8601 timestamp.');
    }

    if (expMs <= nowMs) {
      throw new SiwsSecurityError('expired_challenge', 'This Sign-In With Solana request has expired.');
    }
  }

  if (input.notBefore !== undefined) {
    const nbfMs = Date.parse(input.notBefore);

    if (Number.isNaN(nbfMs)) {
      throw new SiwsSecurityError('invalid_timestamp', 'SIWS notBefore is not a valid ISO-8601 timestamp.');
    }

    if (nbfMs > nowMs + CLOCK_SKEW_TOLERANCE_MS) {
      throw new SiwsSecurityError('not_yet_valid', 'This Sign-In With Solana request is not valid yet.');
    }
  }
}

/**
 * Fail-closed anti-blind-signing & transaction-smuggling guard for all off-chain
 * message-signing flows (`signMessage`, `solana_signMessage`, `solana:signIn`, `session_authenticate`):
 * 1. Allows official sRFC-3 `\xffsolana offchain` prefixed messages (cryptographically rejected by validators as txns).
 * 2. Runs a zero-throw structural check against Legacy, v0 (`0x80`), and SIMD-0385 v1 (`0x81`) Solana transaction wire layouts.
 * 3. Rejects arbitrary non-UTF-8 or binary-control payloads so users can never blind-sign disguised binary blobs.
 */
export function assertNotDisguisedTransaction(
  messageBytes: Uint8Array,
  walletPublicKeyBase58: string
): void {
  if (hasSolanaOffchainDomainPrefix(messageBytes)) {
    return;
  }

  const walletPubkeyBytes = decodeWalletPubkeyOrNull(walletPublicKeyBase58);

  if (matchesCompiledSolanaTransactionWire(messageBytes, walletPubkeyBytes)) {
    console.error('[SiwsSecurity] Blocked disguised Solana transaction inside message-signing request.');
    throw new SiwsSecurityError(
      'transaction_smuggling_blocked',
      'Blocked a disguised Solana transaction inside a message-signing request.'
    );
  }

  if (!isStrictPrintableUtf8(messageBytes)) {
    console.warn('[SiwsSecurity] Blocked non-UTF8 or binary control payload in message-signing request.');
    throw new SiwsSecurityError(
      'binary_blind_sign_blocked',
      'Blocked unverified binary payload in message signing. Only readable UTF-8 text or sRFC-3 off-chain messages are permitted.'
    );
  }
}

/**
 * Validates and prepares a `solana:signIn` (`SolanaSignInInput`) request against
 * a wallet-verified HTTPS origin and the active wallet address, preserving exact
 * optional fields so the dApp backend's `verifySignIn(rawInput, output)` succeeds 1:1.
 */
export function prepareVerifiedSiwsRequest(
  rawInput: SolanaSignInInput,
  verifiedOriginUrl: string,
  walletAddress: string,
  nowMs = Date.now()
): PreparedSiwsRequest {
  const parsedOrigin = parseUrlHostAndProtocol(verifiedOriginUrl);

  if (!parsedOrigin || parsedOrigin.protocol !== 'https:') {
    throw new SiwsSecurityError(
      'insecure_origin',
      'Sign-In With Solana requires a verified HTTPS origin.'
    );
  }

  if (rawInput.domain !== undefined && !domainsMatch(rawInput.domain, verifiedOriginUrl)) {
    throw new SiwsSecurityError(
      'domain_mismatch',
      `SIWS domain "${rawInput.domain}" does not match verified origin "${parsedOrigin.host}".`
    );
  }

  if (rawInput.address !== undefined && rawInput.address !== walletAddress) {
    throw new SiwsSecurityError(
      'address_mismatch',
      'SIWS request address does not match the active wallet account.'
    );
  }

  if (rawInput.uri !== undefined) {
    const parsedUri = parseUrlHostAndProtocol(rawInput.uri);

    if (!parsedUri || (parsedUri.host !== parsedOrigin.host && parsedUri.hostname !== parsedOrigin.hostname)) {
      throw new SiwsSecurityError(
        'uri_origin_mismatch',
        `SIWS URI "${rawInput.uri}" does not belong to origin "${parsedOrigin.host}".`
      );
    }
  }

  validateTimestamps(rawInput, nowMs);

  const canonicalInput: SolanaSignInInputWithRequiredFields = {
    ...rawInput,
    domain: rawInput.domain ?? parsedOrigin.host,
    address: walletAddress,
  };

  const messageText = createSignInMessageText(canonicalInput);
  const messageBytes = createSignInMessage(canonicalInput);

  return {
    rawInput,
    canonicalInput,
    messageText,
    messageBytes,
    verifiedHost: parsedOrigin.host,
  };
}

/**
 * Builds the official `@wallet-standard/base` `WalletAccount` descriptor for a Base58 public key.
 */
export function buildStandardWalletAccount(walletAddress: string): WalletAccount {
  const publicKeyBytes = bs58.decode(walletAddress);

  return {
    address: walletAddress,
    publicKey: new Uint8Array(publicKeyBytes),
    chains: SOLANA_CHAINS,
    features: WALLET_ACCOUNT_FEATURES,
  };
}

/**
 * Executes an official `solana:signIn` flow end-to-end:
 * 1. Validates domain, URI, address, HTTPS origin, and expiration timestamps.
 * 2. Generates canonical SIWS message bytes via `@solana/wallet-standard-util`.
 * 3. Signs with Ed25519 via `signingService.signMessage` (zeroing private key RAM immediately).
 * 4. Cryptographically self-verifies via official `verifySignIn(rawInput, output)` before returning.
 */
export async function executeVerifiedSiwsSignIn(
  rawInput: SolanaSignInInput,
  verifiedOriginUrl: string,
  walletAddress: string,
  nowMs = Date.now(),
  signerOverride?: (messageBytes: Uint8Array) => Promise<SignedMessage>
): Promise<{ output: SolanaSignInOutput; serialized: SerializedSiwsOutput; messageText: string }> {
  const prepared = prepareVerifiedSiwsRequest(rawInput, verifiedOriginUrl, walletAddress, nowMs);
  assertNotDisguisedTransaction(prepared.messageBytes, walletAddress);

  const signer =
    signerOverride ??
    (await import('@/services/wallet/signingService')).signMessage;

  const signed = await signer(prepared.messageBytes);
  const account = buildStandardWalletAccount(signed.publicKey);

  const output: SolanaSignInOutput = {
    account,
    signedMessage: prepared.messageBytes,
    signature: signed.signature,
    signatureType: 'ed25519',
  };

  if (!verifySignIn(rawInput, output)) {
    throw new SiwsSecurityError(
      'verification_failed',
      'Cryptographic self-verification of Sign-In With Solana output failed.'
    );
  }

  return {
    output,
    messageText: prepared.messageText,
    serialized: {
      account: {
        address: account.address,
        publicKeyBase58: signed.publicKey,
        chains: SOLANA_CHAINS,
        features: WALLET_ACCOUNT_FEATURES,
      },
      signedMessageBase64: bytesToBase64(prepared.messageBytes),
      signatureBase58: signed.signatureBase58,
      signatureType: 'ed25519',
    },
  };
}

/**
 * Decodes message bytes using a shared UTF-8 decoder after safety checks.
 */
export function decodeUtf8Message(bytes: Uint8Array): string {
  return sharedUtf8Decoder.decode(bytes);
}

/**
 * Inspects an incoming `signMessage`, `solana_signMessage`, or `session_authenticate`
 * message using official `parseSignInMessageText` + origin/VerifyContext provenance checks.
 */
export function inspectMessageForSiws(
  messageText: string,
  walletAddress: string,
  originContext: OriginVerifyContext,
  nowMs = Date.now()
): SiwsInspectionResult {
  const warnings: string[] = [];
  const parsed = parseSignInMessageText(messageText);

  if (originContext.isScam === true) {
    return {
      isSiws: parsed !== null,
      parsed,
      formattedText: messageText,
      riskLevel: 'scam',
      blockingError: 'Security Alert: WalletConnect Verify flagged this domain as a known phishing/scam site.',
      warnings,
    };
  }

  if (originContext.verifyValidation === 'INVALID') {
    return {
      isSiws: parsed !== null,
      parsed,
      formattedText: messageText,
      riskLevel: 'mismatch',
      blockingError:
        'Security Alert: The dApp origin does not match its registered domain (WalletConnect Verify: INVALID).',
      warnings,
    };
  }

  if (parsed === null) {
    const riskLevel: SiwsRiskLevel =
      originContext.isLocallyVerifiedHttpsOrigin || originContext.verifyValidation === 'VALID'
        ? 'verified'
        : 'unverified';

    if (riskLevel === 'unverified') {
      warnings.push('Remote dApp domain could not be independently verified.');
    }

    return {
      isSiws: false,
      parsed: null,
      formattedText: messageText,
      riskLevel,
      blockingError: null,
      warnings,
    };
  }

  if (parsed.address !== walletAddress) {
    return {
      isSiws: true,
      parsed,
      formattedText: messageText,
      riskLevel: 'mismatch',
      blockingError: `SIWS account mismatch: message targets ${parsed.address}, not your active wallet.`,
      warnings,
    };
  }

  try {
    validateTimestamps(parsed, nowMs);
  } catch (err: unknown) {
    console.warn(
      '[SiwsSecurity] Rejected SIWS challenge due to invalid/expired timestamp:',
      err instanceof Error ? err.message : String(err)
    );

    return {
      isSiws: true,
      parsed,
      formattedText: messageText,
      riskLevel: 'mismatch',
      blockingError: err instanceof Error ? err.message : 'Invalid SIWS challenge timestamps.',
      warnings,
    };
  }

  if (parsed.uri !== undefined) {
    const parsedUri = parseUrlHostAndProtocol(parsed.uri);

    if (!parsedUri || !domainsMatch(parsed.domain, parsed.uri)) {
      return {
        isSiws: true,
        parsed,
        formattedText: messageText,
        riskLevel: 'mismatch',
        blockingError: `SIWS URI "${parsed.uri}" does not match SIWS domain "${parsed.domain}".`,
        warnings,
      };
    }
  }

  if (originContext.isLocallyVerifiedHttpsOrigin && originContext.claimedOriginUrl) {
    if (!domainsMatch(parsed.domain, originContext.claimedOriginUrl)) {
      return {
        isSiws: true,
        parsed,
        formattedText: messageText,
        riskLevel: 'mismatch',
        blockingError: `Phishing Alert: SIWS message claims domain "${parsed.domain}" on page "${originContext.claimedOriginUrl}".`,
        warnings,
      };
    }

    return {
      isSiws: true,
      parsed,
      formattedText: messageText,
      riskLevel: 'verified',
      blockingError: null,
      warnings,
    };
  }

  if (originContext.verifyValidation === 'VALID' && originContext.verifiedOriginUrl) {
    if (!domainsMatch(parsed.domain, originContext.verifiedOriginUrl)) {
      return {
        isSiws: true,
        parsed,
        formattedText: messageText,
        riskLevel: 'mismatch',
        blockingError: `Phishing Alert: SIWS message claims "${parsed.domain}" but verified sender is "${originContext.verifiedOriginUrl}".`,
        warnings,
      };
    }

    return {
      isSiws: true,
      parsed,
      formattedText: messageText,
      riskLevel: 'verified',
      blockingError: null,
      warnings,
    };
  }

  if (originContext.claimedOriginUrl && !domainsMatch(parsed.domain, originContext.claimedOriginUrl)) {
    return {
      isSiws: true,
      parsed,
      formattedText: messageText,
      riskLevel: 'mismatch',
      blockingError: `Domain Mismatch: SIWS message claims "${parsed.domain}" while session peer claims "${originContext.claimedOriginUrl}".`,
      warnings,
    };
  }

  warnings.push(
    `Confirm you are signing in on "${parsed.domain}". Remote WalletConnect metadata is unverified.`
  );

  return {
    isSiws: true,
    parsed,
    formattedText: messageText,
    riskLevel: 'unverified',
    blockingError: null,
    warnings,
  };
}
