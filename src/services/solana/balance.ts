import { rpcClient } from './rpcClient';

/**
 * Real wallet balance reads (SOL + SPL token accounts) via RPC.
 *
 * Queries both the legacy Token program and Token-2022 so token accounts are
 * discovered regardless of program.
 */
export interface TokenBalance {
  mint: string;
  amountRaw: bigint;
  decimals: number;
  uiAmount: number;
}

const TOKEN_PROGRAM_ID = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA';

const TOKEN_2022_PROGRAM_ID = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb';

export async function getSolBalance(address: string): Promise<number> {
  const lamports = await rpcClient.getBalance(address);

  return lamports / 1_000_000_000;
}

export async function getTokenBalances(address: string): Promise<TokenBalance[]> {
  const [legacy, token2022] = await Promise.all([
    rpcClient.getTokenAccountsByOwner(address, TOKEN_PROGRAM_ID).catch(() => []),
    rpcClient.getTokenAccountsByOwner(address, TOKEN_2022_PROGRAM_ID).catch(() => []),
  ]);

  const balances: TokenBalance[] = [];

  for (const entry of [...legacy, ...token2022]) {
    const data = entry.account.data;

    if (Array.isArray(data)) {
      continue;
    }

    const info = data.parsed?.info;
    const mint = info?.mint;
    const tokenAmount = info?.tokenAmount;

    if (mint === undefined || tokenAmount === undefined) {
      continue;
    }

    const decimals = tokenAmount.decimals ?? 0;

    const amountRaw = tokenAmount.amount === undefined ? 0n : BigInt(tokenAmount.amount);

    const uiAmount =
      tokenAmount.uiAmountString === undefined
        ? Number(amountRaw) / Math.pow(10, decimals)
        : Number(tokenAmount.uiAmountString);

    balances.push({ mint, amountRaw, decimals, uiAmount });
  }

  return balances;
}
