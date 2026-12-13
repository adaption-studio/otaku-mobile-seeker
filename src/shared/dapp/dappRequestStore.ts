import type { SolanaSignInInput } from '@solana/wallet-standard-features';

import type { SerializedSiwsOutput, VerifyValidationStatus } from '@/services/siws';
import type { SolanaCommitment } from '@/services/solana/rpcClient';

export type DappTransport = 'webview' | 'walletconnect' | 'mwa';

export type DappRequestMethod =
  | 'connect'
  | 'disconnect'
  | 'signIn'
  | 'wcSessionAuthenticate'
  | 'signMessage'
  | 'signTransaction'
  | 'signAllTransactions'
  | 'signAndSendTransaction';

export type DappVerifyInfo = {
  isLocallyVerifiedHttpsOrigin: boolean;
  claimedOriginUrl?: string;
  verifyValidation?: VerifyValidationStatus;
  verifiedOriginUrl?: string;
  isScam?: boolean;
  connectionId?: string;
  dappName?: string;
  dappIcon?: string;
  chains?: string[];
  callingPackage?: string;
  associationSource?: string;
};

/** Normalized params emitted by the injected WebView provider, WalletConnect v2, or MWA 2.0 session. */
export type DappRequestParams = {
  /** signMessage / wcSessionAuthenticate: raw UTF-8 string or raw bytes. */
  message?: string | number[];
  /** signMessage batch (MWA 2.0 `sign_messages` with 1..N payloads). */
  messages?: number[][];
  /** signTransaction / signAndSendTransaction: serialized transaction (base64). */
  transaction?: string;
  /** signAllTransactions: serialized transactions (base64). */
  transactions?: string[];
  /** connect. */
  onlyIfTrusted?: boolean;
  /** signMessage display encoding hint. */
  display?: string;
  /** signIn: official Solana Wallet Standard `SolanaSignInInput`. */
  signInInput?: SolanaSignInInput;
  /** sendOptions for signAndSendTransaction. */
  options?: {
    skipPreflight?: boolean;
    maxRetries?: number;
    minContextSlot?: number;
    commitment?: SolanaCommitment;
  };
};

export type DappRequest = {
  id: number;
  origin: string;
  originUrl?: string;
  transport?: DappTransport;
  verifyInfo?: DappVerifyInfo;
  method: DappRequestMethod;
  params: DappRequestParams;
  createdAt: number;
};

export type DappConnectResult = { publicKey: string };

export type DappSignMessageResult = { signature: string; publicKey: string };

export type DappSignAllMessagesResult = { signatures: string[]; publicKey: string };

export type DappSignTransactionResult = {
  signature: string;
  signedTransactionBase64: string;
};

export type DappResult =
  | DappConnectResult
  | DappSignMessageResult
  | DappSignAllMessagesResult
  | DappSignTransactionResult
  | SerializedSiwsOutput
  | string
  | string[];

export type DappResponse = {
  id: number;
  transport?: DappTransport;
  method: DappRequestMethod;
  result?: DappResult;
  error?: { message: string };
};

type DappResponseListener = (response: DappResponse) => void;

type DappInboundRequestListener = (request: DappRequest) => void;

type DeferredWaiter = {
  resolve: (result: DappResult) => void;
  reject: (error: Error) => void;
};

/**
 * Shared approval request bus bridging both the in-app WebView Solana provider
 * and external WalletConnect v2 sessions into the single explicit-consent modal
 * pipeline (`ConnectWalletModal` and `SignRequestModal`).
 */
class DappRequestStore {
  #pending = new Map<number, DappRequest>();

  #waiters = new Map<number, DeferredWaiter>();

  #listeners = new Set<DappResponseListener>();

  #inboundListeners = new Set<DappInboundRequestListener>();

  #nextSyntheticId = 1_000_000;

  nextRequestId(): number {
    this.#nextSyntheticId += 1;

    return this.#nextSyntheticId;
  }

  add(request: DappRequest): void {
    this.#pending.set(request.id, request);

    for (const listener of this.#inboundListeners) {
      try {
        listener(request);
      } catch (cause: unknown) {
        console.error('[DappRequestStore] Inbound request listener error:', cause);
      }
    }
  }

  requestAndWait(
    input: Omit<DappRequest, 'id' | 'createdAt'> & { id?: number }
  ): Promise<DappResult> {
    const id = input.id ?? this.nextRequestId();

    const request: DappRequest = {
      ...input,
      id,
      createdAt: Date.now(),
    };

    return new Promise<DappResult>((resolve, reject) => {
      this.#waiters.set(id, { resolve, reject });
      this.add(request);
    });
  }

  get(id: number): DappRequest | null {
    return this.#pending.get(id) ?? null;
  }

  hasPendingRequests(): boolean {
    return this.#pending.size > 0;
  }

  resolve(id: number, method: DappRequestMethod, result: DappResult): void {
    const existing = this.#pending.get(id);
    this.#pending.delete(id);

    const waiter = this.#waiters.get(id);

    if (waiter) {
      this.#waiters.delete(id);
      waiter.resolve(result);
    }

    this.#emit({
      id,
      transport: existing?.transport,
      method,
      result,
    });
  }

  reject(id: number, method: DappRequestMethod, message: string): void {
    const existing = this.#pending.get(id);
    this.#pending.delete(id);

    const waiter = this.#waiters.get(id);

    if (waiter) {
      this.#waiters.delete(id);
      waiter.reject(new Error(message));
    }

    this.#emit({
      id,
      transport: existing?.transport,
      method,
      error: { message },
    });
  }

  rejectAllPending(reason = 'Wallet locked or session reset.'): void {
    const entries = Array.from(this.#pending.values());

    for (const req of entries) {
      this.reject(req.id, req.method, reason);
    }
  }

  subscribe(listener: DappResponseListener): () => void {
    this.#listeners.add(listener);

    return () => {
      this.#listeners.delete(listener);
    };
  }

  subscribeInboundRequests(listener: DappInboundRequestListener): () => void {
    this.#inboundListeners.add(listener);

    return () => {
      this.#inboundListeners.delete(listener);
    };
  }

  #emit(response: DappResponse): void {
    for (const listener of this.#listeners) {
      try {
        listener(response);
      } catch (cause: unknown) {
        console.error('[DappRequestStore] Response listener error:', cause);
      }
    }
  }
}

export const dappRequestStore = new DappRequestStore();
