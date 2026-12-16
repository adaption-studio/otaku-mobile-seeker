import { ed25519 } from '@noble/curves/ed25519.js';
import {
  SeekerConnectError,
  SeekerConnectErrorCode,
  type DappIdentity,
  type SeekerChain,
  type SeekerConnectBaseConfig,
  type SeekerSignInPayload,
  type SeekerWalletCapabilities,
  type StoredAuthorization,
} from '@solana-mobile/seeker-connect-core';
import type { SeekerConnect as SeekerConnectType } from '@solana-mobile/seeker-connect-react-native';
import { getTransactionDecoder, type SignatureBytes, type Transaction } from '@solana/kit';
import bs58 from 'bs58';

import { Env } from '@/config/environment';
import { base64ToBytes, bytesToBase58, bytesToBase64 } from '@/services/solana/codec';
import type { SignedTransactionResult } from '@/services/solana/transaction';
import { walletAccountService } from '@/services/wallet/walletAccountService';
import { isAndroidRuntime } from './seekerDevice';

export const OTAKU_SEEKER_IDENTITY = {
  name: 'Otaku',
  uri: 'https://otaku.finance',
  icon: 'favicon.ico',
} satisfies DappIdentity;

const MAX_SEEKER_MESSAGE_BYTES = 4_096;

const DEFAULT_EMPTY_CAPABILITIES: SeekerWalletCapabilities = {
  supportedTransactionVersions: ['legacy', 0],
  features: [],
  supportsSignAndSendTransactions: true,
};

export type SeekerConnectSdk = Pick<
  typeof SeekerConnectType,
  | 'configure'
  | 'walletAvailability'
  | 'restore'
  | 'connect'
  | 'signIn'
  | 'signMessages'
  | 'signTransactions'
  | 'disconnect'
>;

export type SeekerConnectedAccount = {
  readonly address: string;
  readonly label?: string;
};

export type SeekerSignedInProof = {
  readonly address: string;
  readonly signedMessageBase64: string;
  readonly signatureBase58: string;
};

export type SeekerSignedMessage = {
  readonly signature: Uint8Array;
  readonly signatureBase58: string;
  readonly publicKey: string;
};

type SignaturesMap = Record<string, SignatureBytes | null>;

function signaturesOf(tx: Transaction): SignaturesMap {
  // SAFETY: `@solana/kit` indexes `Transaction.signatures` by Base58 signer address strings.
  return tx.signatures as SignaturesMap;
}

function resolveSeekerChain(): SeekerChain {
  if (Env.solanaCluster === 'devnet') {
    return 'solana:devnet';
  }

  if (Env.solanaCluster === 'testnet') {
    return 'solana:testnet';
  }

  return 'solana:mainnet';
}

function decodePublicKeyBytes(address: string): Uint8Array {
  try {
    const bytes = bs58.decode(address);

    if (bytes.length !== 32) {
      throw new Error('Public key must decode to 32 bytes.');
    }

    return bytes;
  } catch {
    throw new SeekerConnectError(
      SeekerConnectErrorCode.walletError,
      'Seeker Connect returned an invalid Solana public key.',
    );
  }
}

function extractDetachedSignature(signedPayload: Uint8Array, message: Uint8Array): Uint8Array {
  if (signedPayload.length === 64) {
    return signedPayload;
  }

  if (signedPayload.length === message.length + 64) {
    return signedPayload.subarray(message.length);
  }

  throw new SeekerConnectError(
    SeekerConnectErrorCode.walletError,
    'Seeker Connect returned an unexpected signed message length.',
  );
}

let sdkOverride: SeekerConnectSdk | null = null;

let androidOverride: boolean | null = null;

let configuredPromise: Promise<void> | null = null;

async function resolveSdk(): Promise<SeekerConnectSdk> {
  if (sdkOverride !== null) {
    return sdkOverride;
  }

  const mod = await import('@solana-mobile/seeker-connect-react-native');

  return mod.SeekerConnect;
}

function isAndroidPlatform(): boolean {
  if (androidOverride !== null) {
    return androidOverride;
  }

  return isAndroidRuntime();
}

/** Dependency-injection hook for unit tests without `mock.module`. */
export function setSeekerConnectSdkForTests(
  override: SeekerConnectSdk | null,
  options?: { readonly isAndroid?: boolean },
): void {
  sdkOverride = override;
  androidOverride = options?.isAndroid ?? null;
  configuredPromise = null;
}

export const seekerConnectService = {
  /** Configures the native Seeker Connect SDK once with Otaku's HTTPS identity. */
  async ensureConfigured(): Promise<void> {
    if (configuredPromise !== null) {
      return configuredPromise;
    }

    const config: SeekerConnectBaseConfig = {
      identity: OTAKU_SEEKER_IDENTITY,
      chain: resolveSeekerChain(),
    };

    const run = resolveSdk()
      .then((sdk) => sdk.configure(config))
      .catch((cause) => {
        configuredPromise = null;
        throw cause;
      });

    configuredPromise = run;

    return run;
  },

  /** Probes whether a Solana Mobile certified wallet can answer Seeker Connect requests. */
  async checkCertifiedWalletAvailable(): Promise<boolean> {
    if (!isAndroidPlatform()) {
      return false;
    }

    try {
      await this.ensureConfigured();
      const sdk = await resolveSdk();
      const availability = await sdk.walletAvailability();

      return availability === 'certified';
    } catch (err) {
      console.warn(
        '[SeekerConnectService] Unable to inspect Seeker wallet availability:',
        err instanceof Error ? err.message : String(err),
      );

      return false;
    }
  },

  /**
   * True when the user closed or declined inside Seeker Connect's native Compose dialog
   * (where the SDK has already displayed feedback).
   */
  isUserDismissedSeekerError(error: Error | null | undefined): boolean {
    if (!(error instanceof SeekerConnectError)) {
      return false;
    }

    return (
      error.code === SeekerConnectErrorCode.cancelled ||
      error.code === SeekerConnectErrorCode.authorizationDeclined ||
      error.code === SeekerConnectErrorCode.requestDeclined
    );
  },

  /** Restores cached Seeker Connect authorization without launching the wallet UI. */
  async restoreAuthorization(): Promise<StoredAuthorization | null> {
    if (!isAndroidPlatform()) {
      return null;
    }

    await this.ensureConfigured();
    const sdk = await resolveSdk();
    const restored = await sdk.restore();

    if (
      restored !== null &&
      walletAccountService.isSeekerConnectMode() &&
      restored.accounts[0]?.address
    ) {
      const address = restored.accounts[0].address;
      const active = walletAccountService.getActiveAddress();

      if (active === null || active.length === 0) {
        walletAccountService.addAccount({
          address,
          name: restored.accounts[0].label?.trim() || 'Seeker Wallet',
          type: 'seeker',
          createdAt: Date.now(),
        });
        walletAccountService.setActiveAddress(address);
      }
    }

    return restored;
  },

  /** Launches Seeker Connect consent, validates the returned account, and activates signer mode. */
  async connectAndActivateAccount(): Promise<SeekerConnectedAccount> {
    await this.ensureConfigured();
    const sdk = await resolveSdk();
    const authorization = await sdk.connect();
    const primary = authorization.accounts[0];

    if (primary === undefined || primary.address.trim().length === 0) {
      throw new SeekerConnectError(
        SeekerConnectErrorCode.walletError,
        'Seeker Connect did not return an authorized Solana account.',
      );
    }

    decodePublicKeyBytes(primary.address);

    const label = primary.label?.trim();
    const displayName = label && label.length > 0 ? label : 'Seeker Wallet';

    walletAccountService.clear();
    walletAccountService.setSignerMode('seeker');
    walletAccountService.addAccount({
      address: primary.address,
      name: displayName,
      type: 'seeker',
      createdAt: Date.now(),
    });
    walletAccountService.setActiveAddress(primary.address);

    return {
      address: primary.address,
      label: label && label.length > 0 ? label : undefined,
    };
  },

  /**
   * 1-tap Solana Mobile SIWS authentication: authorizes and signs the server's
   * structured SIWS challenge in one native wallet prompt, verifies Ed25519
   * locally, and activates `'seeker'` signer mode.
   */
  async signInAndActivateAccount(payload: SeekerSignInPayload): Promise<SeekerSignedInProof> {
    await this.ensureConfigured();
    const sdk = await resolveSdk();
    const result = await sdk.signIn(payload);

    if (result.address.trim().length === 0 || result.signedMessage.byteLength === 0) {
      throw new SeekerConnectError(
        SeekerConnectErrorCode.walletError,
        'Seeker Connect returned an incomplete SIWS sign-in result.',
      );
    }

    const publicKeyBytes = decodePublicKeyBytes(result.address);

    if (
      result.signature.byteLength !== 64 ||
      !ed25519.verify(result.signature, result.signedMessage, publicKeyBytes)
    ) {
      throw new SeekerConnectError(
        SeekerConnectErrorCode.walletError,
        'Seeker Connect returned an invalid SIWS Ed25519 signature.',
      );
    }

    walletAccountService.clear();
    walletAccountService.setSignerMode('seeker');
    walletAccountService.addAccount({
      address: result.address,
      name: 'Seeker Wallet',
      type: 'seeker',
      createdAt: Date.now(),
    });
    walletAccountService.setActiveAddress(result.address);

    return {
      address: result.address,
      signedMessageBase64: bytesToBase64(result.signedMessage),
      signatureBase58: bytesToBase58(result.signature),
    };
  },

  /** Requests an Ed25519 signature via MWA `signMessages` and cryptographically verifies it. */
  async signDetachedMessage(address: string, message: Uint8Array): Promise<SeekerSignedMessage> {
    if (message.length === 0 || message.length > MAX_SEEKER_MESSAGE_BYTES) {
      throw new SeekerConnectError(
        SeekerConnectErrorCode.invalidArgument,
        'Message length is outside the allowed signing bounds.',
      );
    }

    const publicKeyBytes = decodePublicKeyBytes(address);
    await this.ensureConfigured();
    const sdk = await resolveSdk();
    const signedPayloads = await sdk.signMessages([address], [message]);
    const payload = signedPayloads[0];

    if (payload === undefined) {
      throw new SeekerConnectError(
        SeekerConnectErrorCode.walletError,
        'Seeker Connect did not return a signed message payload.',
      );
    }

    const signature = extractDetachedSignature(payload, message);
    const verified = ed25519.verify(signature, message, publicKeyBytes);

    if (!verified) {
      throw new SeekerConnectError(
        SeekerConnectErrorCode.walletError,
        'Seeker Connect returned an invalid Ed25519 signature.',
      );
    }

    return {
      signature,
      signatureBase58: bs58.encode(signature),
      publicKey: address,
    };
  },

  /** Signs an unsigned Solana transaction via MWA `signTransactions` without altering message bytes. */
  async signSerializedTx(
    transactionBase64: string,
    signerAddress: string,
  ): Promise<SignedTransactionResult> {
    const rawTxBytes = base64ToBytes(transactionBase64);
    const originalTx = getTransactionDecoder().decode(rawTxBytes);
    const originalSigners = signaturesOf(originalTx);

    if (!(signerAddress in originalSigners)) {
      throw new SeekerConnectError(
        SeekerConnectErrorCode.invalidArgument,
        'This Seeker wallet is not a required signer for the transaction.',
      );
    }

    await this.ensureConfigured();
    const sdk = await resolveSdk();
    const signedPayloads = await sdk.signTransactions([rawTxBytes]);
    const signedBytes = signedPayloads[0];

    if (signedBytes === undefined) {
      throw new SeekerConnectError(
        SeekerConnectErrorCode.walletError,
        'Seeker Connect did not return a signed transaction.',
      );
    }

    const signedTx = getTransactionDecoder().decode(signedBytes);

    if (bytesToBase64(Uint8Array.from(signedTx.messageBytes)) !== bytesToBase64(Uint8Array.from(originalTx.messageBytes))) {
      throw new SeekerConnectError(
        SeekerConnectErrorCode.walletError,
        'Seeker Connect modified the transaction message unexpectedly.',
      );
    }

    const signatureBytes = signaturesOf(signedTx)[signerAddress];

    if (signatureBytes === null || signatureBytes === undefined || signatureBytes.length !== 64) {
      throw new SeekerConnectError(
        SeekerConnectErrorCode.walletError,
        'Seeker Connect returned a transaction missing the required signature.',
      );
    }

    return {
      signedTransactionBase64: bytesToBase64(signedBytes),
      signature: bytesToBase58(Uint8Array.from(signatureBytes)),
      signerAddress,
    };
  },

  /** Clears the cached Seeker Connect grant and restores default `'vault'` signer mode. */
  async disconnectAndClear(): Promise<void> {
    if (isAndroidPlatform()) {
      try {
        await this.ensureConfigured();
        const sdk = await resolveSdk();
        await sdk.disconnect();
      } catch (err) {
        console.warn(
          '[SeekerConnectService] Disconnect failed:',
          err instanceof Error ? err.message : String(err),
        );
      }
    }

    walletAccountService.setSignerMode('vault');
  },
};

export { DEFAULT_EMPTY_CAPABILITIES };
