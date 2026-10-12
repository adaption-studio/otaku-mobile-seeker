import { useCallback, useEffect, useMemo, useState } from 'react';

import { parseJsonBody } from '@/services/api/json';
import { authenticate } from '@/services/auth/deviceAuth';
import { rpcClient } from '@/services/solana/rpcClient';
import { previewTransaction, type TransactionPreview } from '@/services/solana/simulation';
import { signSerializedTransaction } from '@/services/solana/transaction';
import { getPrimaryPublicKey, signMessage } from '@/services/wallet/signingService';

import { dappRequestStore, type DappRequestMethod, type DappRequestParams, type DappResult } from '@/shared/dapp/dappRequestStore';

export type UseDappSignRequestParams = {
  requestId: number;
  origin: string;
  method: DappRequestMethod;
  /** JSON-encoded `params` from the injected provider. */
  payload: string;
};

export type UseDappSignRequestReturn = {
  isLoading: boolean;
  isSigning: boolean;
  error: string | null;
  preview: TransactionPreview | null;
  transactionCount: number;
  messageText: string | null;
  approve: () => Promise<void>;
  reject: () => void;
};

const SIGN_REASON = 'Confirm to sign with Otaku';

function toMessageBytes(message: DappRequestParams['message']): Uint8Array {
  if (message === undefined) {
    throw new Error('The signature request is missing a message.');
  }

  return Array.isArray(message) ? Uint8Array.from(message) : new TextEncoder().encode(message);
}

function toMessageText(message: DappRequestParams['message']): string {
  if (message === undefined) {
    return '';
  }

  return Array.isArray(message) ? new TextDecoder().decode(Uint8Array.from(message)) : message;
}

/**
 * Orchestrates a dApp signature request: builds the human-readable preview,
 * enforces an explicit biometric/PIN gate, then signs through the wallet's
 * single signing boundary and resolves the pending request.
 */
export function useDappSignRequest({
  requestId,
  method,
  payload,
}: UseDappSignRequestParams): UseDappSignRequestReturn {
  const params = useMemo(() => parseJsonBody<DappRequestParams>(payload), [payload]);
  const [preview, setPreview] = useState<TransactionPreview | null>(null);
  const [isLoading, setIsLoading] = useState(method !== 'signMessage');
  const [isSigning, setIsSigning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const transactionCount = method === 'signAllTransactions' ? (params.transactions?.length ?? 0) : 1;
  const messageText = method === 'signMessage' ? toMessageText(params.message) : null;

  useEffect(() => {
    if (method === 'signMessage') {
      setIsLoading(false);

      return;
    }

    let isMounted = true;
    setIsLoading(true);

    const load = async () => {
      try {
        const userAddress = await getPrimaryPublicKey();

        if (userAddress === null) {
          throw new Error('Unlock your wallet to review this transaction.');
        }

        const serialized =
          method === 'signAllTransactions' ? (params.transactions?.[0] ?? '') : (params.transaction ?? '');

        const result = await previewTransaction(serialized, userAddress);

        if (isMounted) {
          setPreview(result);
        }
      } catch (cause: unknown) {
        if (isMounted) {
          setError(cause instanceof Error ? cause.message : 'Could not simulate the transaction.');
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    void load();

    return () => {
      isMounted = false;
    };
  }, [method, params.transaction, params.transactions]);

  const resolve = useCallback(
    (result: DappResult) => {
      dappRequestStore.resolve(requestId, method, result);
    },
    [method, requestId],
  );

  const reject = useCallback(() => {
    dappRequestStore.reject(requestId, method, 'The user rejected the request.');
  }, [method, requestId]);

  const approve = useCallback(async () => {
    if (isSigning) {
      return;
    }

    setIsSigning(true);
    setError(null);

    try {
      const gatePassed = await authenticate(SIGN_REASON);

      if (!gatePassed) {
        setError('Authentication is required to sign.');

        return;
      }

      const publicKey = await getPrimaryPublicKey();

      if (publicKey === null) {
        throw new Error('Unlock your wallet to sign.');
      }

      if (method === 'signMessage') {
        const signed = await signMessage(toMessageBytes(params.message));
        resolve({ signature: signed.signatureBase58, publicKey: signed.publicKey });

        return;
      }

      if (method === 'signAllTransactions') {
        const serialized = params.transactions ?? [];
        const signedTransactions: string[] = [];

        for (const transaction of serialized) {
          const signed = await signSerializedTransaction(transaction, publicKey);
          signedTransactions.push(signed.signedTransactionBase64);
        }

        resolve(signedTransactions);

        return;
      }

      const serialized = params.transaction ?? '';
      const signed = await signSerializedTransaction(serialized, publicKey);

      if (method === 'signAndSendTransaction') {
        const signature = await rpcClient.sendTransaction(signed.signedTransactionBase64);
        resolve(signature);

        return;
      }

      resolve(signed.signedTransactionBase64);
    } catch (cause: unknown) {
      const message = cause instanceof Error ? cause.message : 'Signing failed.';
      setError(message);
      dappRequestStore.reject(requestId, method, message);
    } finally {
      setIsSigning(false);
    }
  }, [isSigning, method, params.message, params.transaction, params.transactions, requestId, resolve]);

  return { isLoading, isSigning, error, preview, transactionCount, messageText, approve, reject };
}
