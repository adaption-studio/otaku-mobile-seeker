import { useCallback, useEffect, useMemo, useState } from 'react';

import { parseJsonBody } from '@/services/api/json';
import { authenticate } from '@/services/auth/deviceAuth';
import { dappPermissionsService, parseTrustedDappOrigin } from '@/services/dapp';
import {
  SiwsSecurityError,
  assertNotDisguisedTransaction,
  decodeUtf8Message,
  executeVerifiedSiwsSignIn,
  inspectMessageForSiws,
  prepareVerifiedSiwsRequest,
  type OriginVerifyContext,
  type SiwsInspectionResult,
} from '@/services/siws';
import { rpcClient } from '@/services/solana/rpcClient';
import { previewTransaction, type TransactionPreview } from '@/services/solana/simulation';
import { signSerializedTransaction } from '@/services/solana/transaction';
import { getPrimaryPublicKey, signMessage } from '@/services/wallet/signingService';
import { walletAccountService } from '@/services/wallet/walletAccountService';
import {
  dappRequestStore,
  type DappRequestMethod,
  type DappRequestParams,
  type DappResult,
  type DappTransport,
  type DappVerifyInfo,
} from '@/shared/dapp/dappRequestStore';

export type UseDappSignRequestParams = {
  requestId: number;
  origin: string;
  method: DappRequestMethod;
  /** JSON-encoded `params` fallback from route params. */
  payload: string;
};

export type UseDappSignRequestReturn = {
  isLoading: boolean;
  isSigning: boolean;
  error: string | null;
  blockingError: string | null;
  preview: TransactionPreview | null;
  transactionCount: number;
  messageText: string | null;
  isSiwsRequest: boolean;
  siwsInspection: SiwsInspectionResult | null;
  transport: DappTransport;
  verifyInfo: DappVerifyInfo | undefined;
  approve: () => Promise<boolean>;
  reject: () => void;
};

const SIGN_TX_REASON = 'Confirm to sign with Otaku';

const SIGN_IN_REASON = 'Confirm to sign in with Otaku';

const sharedEncoder = new TextEncoder();

function toMessageBytes(message: DappRequestParams['message']): Uint8Array {
  if (message === undefined) {
    throw new Error('The signature request is missing a message.');
  }

  return Array.isArray(message) ? Uint8Array.from(message) : sharedEncoder.encode(message);
}

function toMessageText(message: DappRequestParams['message']): string {
  if (message === undefined) {
    return '';
  }

  return Array.isArray(message) ? decodeUtf8Message(Uint8Array.from(message)) : message;
}

function toOriginVerifyContext(
  verifyInfo: DappVerifyInfo | undefined,
  fallbackOriginUrl: string | undefined
): OriginVerifyContext {
  return {
    isLocallyVerifiedHttpsOrigin: verifyInfo?.isLocallyVerifiedHttpsOrigin ?? false,
    claimedOriginUrl: verifyInfo?.claimedOriginUrl ?? fallbackOriginUrl,
    verifyValidation: verifyInfo?.verifyValidation,
    verifiedOriginUrl: verifyInfo?.verifiedOriginUrl,
    isScam: verifyInfo?.isScam,
  };
}

/**
 * Orchestrates dApp SIWS (`signIn` / `wcSessionAuthenticate` / SIWS `signMessage`),
 * arbitrary message signing (with disguised-transaction smuggling protection), and
 * transaction simulation + signing behind an explicit biometric/PIN gate.
 */
export function useDappSignRequest({
  requestId,
  origin,
  method,
  payload,
}: UseDappSignRequestParams): UseDappSignRequestReturn {
  const storedRequest = useMemo(() => dappRequestStore.get(requestId), [requestId]);

  const params = useMemo<DappRequestParams>(() => {
    if (storedRequest) {
      return storedRequest.params;
    }

    return parseJsonBody<DappRequestParams>(payload);
  }, [payload, storedRequest]);

  const transport: DappTransport = storedRequest?.transport ?? 'webview';
  const verifyInfo = storedRequest?.verifyInfo;
  const originUrl = storedRequest?.originUrl ?? (origin.includes('://') ? origin : `https://${origin}`);

  const isOffchainAuthOrMessage =
    method === 'signMessage' || method === 'signIn' || method === 'wcSessionAuthenticate';

  const [preview, setPreview] = useState<TransactionPreview | null>(null);
  const [isLoading, setIsLoading] = useState(!isOffchainAuthOrMessage);
  const [isSigning, setIsSigning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeAddress = walletAccountService.getActiveAddress() ?? '';

  const originSecurityBlock = useMemo<string | null>(() => {
    if (verifyInfo?.isScam === true) {
      return 'Known phishing or scam domain blocked to protect your funds.';
    }

    if (verifyInfo?.verifyValidation === 'INVALID') {
      return 'Origin verification failed: the caller does not match the domain claimed in its metadata.';
    }

    if (transport === 'webview' && parseTrustedDappOrigin(originUrl) === null) {
      return 'Blocked request from insecure non-HTTPS origin.';
    }

    return null;
  }, [originUrl, transport, verifyInfo?.isScam, verifyInfo?.verifyValidation]);

  const messageEvaluation = useMemo<{
    messageText: string | null;
    siwsInspection: SiwsInspectionResult | null;
    blockingError: string | null;
  }>(() => {
    if (!isOffchainAuthOrMessage) {
      return { messageText: null, siwsInspection: null, blockingError: null };
    }

    const originCtx = toOriginVerifyContext(verifyInfo, originUrl);

    if (method === 'signIn') {
      if (!activeAddress) {
        return {
          messageText: null,
          siwsInspection: null,
          blockingError: 'Unlock your wallet to sign in.',
        };
      }

      try {
        const prepared = prepareVerifiedSiwsRequest(
          params.signInInput ?? {},
          originUrl,
          activeAddress
        );

        const inspected = inspectMessageForSiws(prepared.messageText, activeAddress, originCtx);

        return {
          messageText: prepared.messageText,
          siwsInspection: inspected,
          blockingError: inspected.blockingError,
        };
      } catch (err: unknown) {
        const reason =
          err instanceof SiwsSecurityError || err instanceof Error
            ? err.message
            : 'Invalid Sign-In With Solana request.';

        return {
          messageText: null,
          siwsInspection: null,
          blockingError: reason,
        };
      }
    }

    if (params.messages !== undefined && params.messages.length > 0) {
      const previewParts: string[] = [];
      let firstInspection: SiwsInspectionResult | null = null;

      for (let idx = 0; idx < params.messages.length; idx += 1) {
        const rawBytes = Uint8Array.from(params.messages[idx]);

        try {
          assertNotDisguisedTransaction(rawBytes, activeAddress);
        } catch (err: unknown) {
          return {
            messageText: '[Blocked binary transaction payload]',
            siwsInspection: null,
            blockingError:
              err instanceof Error
                ? err.message
                : 'Blocked disguised Solana transaction inside message request.',
          };
        }

        const decodedText = decodeUtf8Message(rawBytes);
        const inspected = inspectMessageForSiws(decodedText, activeAddress, originCtx);

        if (firstInspection === null) {
          firstInspection = inspected;
        }

        if (inspected.blockingError !== null) {
          return {
            messageText: decodedText,
            siwsInspection: inspected,
            blockingError: inspected.blockingError,
          };
        }

        previewParts.push(
          params.messages.length > 1
            ? `[Message ${idx + 1} of ${params.messages.length}]\n${decodedText}`
            : decodedText
        );
      }

      return {
        messageText: previewParts.join('\n\n'),
        siwsInspection: params.messages.length === 1 ? firstInspection : null,
        blockingError: null,
      };
    }

    let rawBytes: Uint8Array;

    try {
      rawBytes = toMessageBytes(params.message);
    } catch (err: unknown) {
      return {
        messageText: null,
        siwsInspection: null,
        blockingError: err instanceof Error ? err.message : 'Malformed message payload.',
      };
    }

    try {
      assertNotDisguisedTransaction(rawBytes, activeAddress);
    } catch (err: unknown) {
      return {
        messageText: '[Blocked binary transaction payload]',
        siwsInspection: null,
        blockingError:
          err instanceof Error
            ? err.message
            : 'Blocked disguised Solana transaction inside message request.',
      };
    }

    const decodedText = toMessageText(params.message);
    const inspected = inspectMessageForSiws(decodedText, activeAddress, originCtx);

    return {
      messageText: decodedText,
      siwsInspection: inspected,
      blockingError: inspected.blockingError,
    };
  }, [
    activeAddress,
    isOffchainAuthOrMessage,
    method,
    originUrl,
    params.message,
    params.messages,
    params.signInInput,
    verifyInfo,
  ]);

  const transactionCount =
    method === 'signAllTransactions' ? (params.transactions?.length ?? 0) : 1;

  const isSiwsRequest =
    method === 'signIn' ||
    method === 'wcSessionAuthenticate' ||
    Boolean(messageEvaluation.siwsInspection?.isSiws);

  useEffect(() => {
    if (isOffchainAuthOrMessage) {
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
          method === 'signAllTransactions'
            ? (params.transactions?.[0] ?? '')
            : (params.transaction ?? '');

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
  }, [isOffchainAuthOrMessage, method, params.transaction, params.transactions]);

  const resolve = useCallback(
    (result: DappResult) => {
      dappRequestStore.resolve(requestId, method, result);
    },
    [method, requestId]
  );

  const reject = useCallback(() => {
    dappRequestStore.reject(requestId, method, 'The user rejected the request.');
  }, [method, requestId]);

  // Guarantee Android hardware-back / gesture modal dismissal never leaves a hung RPC Promise.
  useEffect(() => {
    return () => {
      if (dappRequestStore.get(requestId) !== null) {
        dappRequestStore.reject(requestId, method, 'The user dismissed the signing prompt.');
      }
    };
  }, [method, requestId]);

  const effectiveBlockingError = originSecurityBlock ?? messageEvaluation.blockingError;

  const approve = useCallback(async (): Promise<boolean> => {
    if (isSigning) {
      return false;
    }

    if (effectiveBlockingError !== null) {
      setError(effectiveBlockingError);

      return false;
    }

    setIsSigning(true);
    setError(null);

    try {
      const gatePassed = await authenticate(isSiwsRequest ? SIGN_IN_REASON : SIGN_TX_REASON);

      if (!gatePassed) {
        setError('Biometric or PIN confirmation is required.');

        return false;
      }

      const publicKey = await getPrimaryPublicKey();

      if (publicKey === null) {
        throw new Error('Unlock your wallet to continue.');
      }

      if (method === 'signIn') {
        const { serialized } = await executeVerifiedSiwsSignIn(
          params.signInInput ?? {},
          originUrl,
          publicKey
        );

        if (transport === 'webview') {
          await dappPermissionsService.grantPermission(originUrl, publicKey);
        }

        resolve(serialized);

        return true;
      }

      if (method === 'signMessage' || method === 'wcSessionAuthenticate') {
        if (params.messages !== undefined && params.messages.length > 0) {
          const signatures: string[] = [];

          for (const rawEntry of params.messages) {
            const entryBytes = Uint8Array.from(rawEntry);
            assertNotDisguisedTransaction(entryBytes, publicKey);

            const entryText = decodeUtf8Message(entryBytes);

            const entryInspection = inspectMessageForSiws(
              entryText,
              publicKey,
              toOriginVerifyContext(verifyInfo, originUrl)
            );

            if (entryInspection.blockingError !== null) {
              throw new Error(entryInspection.blockingError);
            }

            const signedEntry = await signMessage(entryBytes);
            signatures.push(signedEntry.signatureBase58);
          }

          resolve({ signatures, publicKey });

          return true;
        }

        const messageBytes = toMessageBytes(params.message);
        assertNotDisguisedTransaction(messageBytes, publicKey);

        const text = toMessageText(params.message);

        const inspection = inspectMessageForSiws(
          text,
          publicKey,
          toOriginVerifyContext(verifyInfo, originUrl)
        );

        if (inspection.blockingError !== null) {
          throw new Error(inspection.blockingError);
        }

        const signed = await signMessage(messageBytes);
        resolve({ signature: signed.signatureBase58, publicKey: signed.publicKey });

        return true;
      }

      if (method === 'signAllTransactions') {
        const serialized = params.transactions ?? [];
        const signedTransactions: string[] = [];

        for (const transaction of serialized) {
          const signed = await signSerializedTransaction(transaction, publicKey);
          signedTransactions.push(signed.signedTransactionBase64);
        }

        resolve(signedTransactions);

        return true;
      }

      const serialized = params.transaction ?? '';
      const signed = await signSerializedTransaction(serialized, publicKey);

      if (method === 'signAndSendTransaction') {
        const signature = await rpcClient.sendTransaction(signed.signedTransactionBase64, {
          skipPreflight: params.options?.skipPreflight,
          maxRetries: params.options?.maxRetries,
          minContextSlot: params.options?.minContextSlot,
          preflightCommitment: params.options?.commitment,
        });

        resolve(signature);

        return true;
      }

      resolve({
        signature: signed.signature,
        signedTransactionBase64: signed.signedTransactionBase64,
      });

      return true;
    } catch (cause: unknown) {
      const message = cause instanceof Error ? cause.message : 'Signing failed.';
      setError(message);
      dappRequestStore.reject(requestId, method, message);

      return true;
    } finally {
      setIsSigning(false);
    }
  }, [
    isSigning,
    isSiwsRequest,
    effectiveBlockingError,
    method,
    originUrl,
    params.message,
    params.messages,
    params.options?.commitment,
    params.options?.maxRetries,
    params.options?.minContextSlot,
    params.options?.skipPreflight,
    params.signInInput,
    params.transaction,
    params.transactions,
    requestId,
    resolve,
    transport,
    verifyInfo,
  ]);

  return {
    isLoading,
    isSigning,
    error,
    blockingError: effectiveBlockingError,
    preview,
    transactionCount,
    messageText: messageEvaluation.messageText,
    isSiwsRequest,
    siwsInspection: messageEvaluation.siwsInspection,
    transport,
    verifyInfo,
    approve,
    reject,
  };
}
