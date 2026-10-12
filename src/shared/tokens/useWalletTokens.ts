import { useCallback, useEffect, useState } from 'react';

import { MOCK_SWAP_TOKENS } from '@/features/swap/data/mockSwapTokens';
import type { SwapToken } from '@/features/swap/domain/swapTypes';
import { getSolBalance, getTokenBalances, type TokenBalance } from '@/services/solana/balance';
import { useActiveWalletAddress } from '@/services/wallet/walletAccountService';

import { GENERIC_TOKEN_ICON, metadataByMint, TOKEN_METADATA } from './tokenMetadata';

export type UseWalletTokensReturn = {
  tokens: SwapToken[];
  isLoading: boolean;
  refresh: () => Promise<void>;
};

function genericToken(balance: TokenBalance): SwapToken {
  const short = balance.mint.slice(0, 4).toUpperCase();

  return {
    id: balance.mint,
    name: `Token ${balance.mint.slice(0, 4)}…${balance.mint.slice(-4)}`,
    ticker: `$${short}`,
    icon: GENERIC_TOKEN_ICON,
    priceUsd: 0,
    balance: balance.uiAmount,
    mint: balance.mint,
    decimals: balance.decimals,
  };
}

function buildHeldTokens(solBalance: number, splBalances: TokenBalance[]): SwapToken[] {
  const solMetadata = TOKEN_METADATA[0]!;

  const tokens: SwapToken[] = [
    {
      id: solMetadata.id,
      name: solMetadata.name,
      ticker: solMetadata.ticker,
      icon: solMetadata.icon,
      priceUsd: solMetadata.priceUsd,
      balance: solBalance,
      mint: solMetadata.mint ?? undefined,
      decimals: solMetadata.decimals,
    },
  ];

  for (const balance of splBalances) {
    if (balance.uiAmount <= 0) {
      continue;
    }

    const metadata = metadataByMint(balance.mint);

    tokens.push(
      metadata === null
        ? genericToken(balance)
        : {
            id: metadata.id,
            name: metadata.name,
            ticker: metadata.ticker,
            icon: metadata.icon,
            priceUsd: metadata.priceUsd,
            balance: balance.uiAmount,
            mint: metadata.mint ?? balance.mint,
            decimals: metadata.decimals,
          },
    );
  }

  return tokens;
}

/**
 * The user's actual token holdings (SOL + SPL via RPC), enriched with known
 * metadata. Falls back to the bundled token list when offline / no wallet is
 * available so send and swap remain usable.
 */
export function useWalletTokens(): UseWalletTokensReturn {
  const address = useActiveWalletAddress();
  const [tokens, setTokens] = useState<SwapToken[]>(MOCK_SWAP_TOKENS);
  const [isLoading, setIsLoading] = useState(false);

  const refresh = useCallback(async () => {
    if (address === null || address.length === 0) {
      setTokens(MOCK_SWAP_TOKENS);

      return;
    }

    setIsLoading(true);

    try {
      const [solBalance, splBalances] = await Promise.all([getSolBalance(address), getTokenBalances(address)]);
      const held = buildHeldTokens(solBalance, splBalances);

      setTokens(held.length > 1 || solBalance > 0 ? held : MOCK_SWAP_TOKENS);
    } catch (cause: unknown) {
      console.warn('[useWalletTokens] Falling back to default tokens:', cause);
      setTokens(MOCK_SWAP_TOKENS);
    } finally {
      setIsLoading(false);
    }
  }, [address]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { tokens, isLoading, refresh };
}
