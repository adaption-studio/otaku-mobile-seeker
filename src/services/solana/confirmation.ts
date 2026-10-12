import { SolanaRpcError, rpcClient } from './rpcClient';

export type TransactionConfirmation = {
  confirmed: boolean;
  confirmationStatus: 'processed' | 'confirmed' | 'finalized' | 'unknown';
  error?: string;
};

const DEFAULT_TIMEOUT_MS = 60_000;

const POLL_INTERVAL_MS = 2_000;

function formatError(cause: unknown): string | undefined {
  if (cause === null || cause === undefined) {
    return undefined;
  }

  const json = JSON.stringify(cause);

  return json.startsWith('"') && json.endsWith('"') ? json.slice(1, -1) : json;
}

/**
 * Polls signature statuses until the transaction is confirmed/finalized or the
 * timeout elapses (matching the legacy app's send-then-confirm behaviour).
 */
export async function confirmTransaction(
  signature: string,
  options: { timeoutMs?: number } = {},
): Promise<TransactionConfirmation> {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    const [status] = await rpcClient.getSignatureStatuses([signature]);

    if (status !== null && status !== undefined) {
      if (status.err !== null) {
        throw new SolanaRpcError(formatError(status.err) ?? 'The transaction failed on-chain.', -1);
      }

      if (status.confirmationStatus === 'confirmed' || status.confirmationStatus === 'finalized') {
        return { confirmed: true, confirmationStatus: status.confirmationStatus };
      }
    }

    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
  }

  return { confirmed: false, confirmationStatus: 'unknown' };
}
