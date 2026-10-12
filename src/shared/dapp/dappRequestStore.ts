export type DappRequestMethod =
  | 'connect'
  | 'disconnect'
  | 'signMessage'
  | 'signTransaction'
  | 'signAllTransactions'
  | 'signAndSendTransaction';

/** Normalized params emitted by the injected provider (see `solanaProviderScript`). */
export type DappRequestParams = {
  /** signMessage: raw UTF-8 string or raw bytes. */
  message?: string | number[];
  /** signTransaction / signAndSendTransaction: serialized transaction (base64). */
  transaction?: string;
  /** signAllTransactions: serialized transactions (base64). */
  transactions?: string[];
  /** connect. */
  onlyIfTrusted?: boolean;
  /** signMessage display encoding hint. */
  display?: string;
};

export type DappRequest = {
  id: number;
  origin: string;
  method: DappRequestMethod;
  params: DappRequestParams;
  createdAt: number;
};

export type DappConnectResult = { publicKey: string };

export type DappSignMessageResult = { signature: string; publicKey: string };

export type DappResult = DappConnectResult | DappSignMessageResult | string | string[];

export type DappResponse = {
  id: number;
  method: DappRequestMethod;
  result?: DappResult;
  error?: { message: string };
};

type DappResponseListener = (response: DappResponse) => void;

/**
 * Bridge between the WebView dApp provider and the approval modals.
 *
 * The browser screen stores each inbound request here and opens the matching
 * modal; the modal resolves or rejects it, and the browser screen forwards the
 * outcome back into the WebView via `window.__otakuRpcResponse`.
 */
class DappRequestStore {
  #pending = new Map<number, DappRequest>();
  #listeners = new Set<DappResponseListener>();

  add(request: DappRequest): void {
    this.#pending.set(request.id, request);
  }

  get(id: number): DappRequest | null {
    return this.#pending.get(id) ?? null;
  }

  resolve(id: number, method: DappRequestMethod, result: DappResult): void {
    this.#pending.delete(id);
    this.#emit({ id, method, result });
  }

  reject(id: number, method: DappRequestMethod, message: string): void {
    this.#pending.delete(id);
    this.#emit({ id, method, error: { message } });
  }

  subscribe(listener: DappResponseListener): () => void {
    this.#listeners.add(listener);

    return () => {
      this.#listeners.delete(listener);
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
