import { useCallback, useEffect, useState } from 'react';

import type { SwapToken } from '@/features/swap/domain/swapTypes';
import { fetchPortfolio, type UnifiedPortfolio } from '@/services/portfolio/portfolioApi';
import { getSolBalance, getTokenBalances, type TokenBalance } from '@/services/solana/balance';
import { useActiveWalletAddress } from '@/services/wallet/walletAccountService';

import { metadataByMint, NATIVE_SOL_MINT, GENERIC_TOKEN_ICON, TOKEN_METADATA } from './tokenMetadata';

export type UseWalletTokensReturn = {
  tokens: SwapToken[];
  isLoading: boolean;
  refresh: () => Promise<void>;
};

/** The backend portfolio labels native SOL with this sentinel instead of a mint. */
const NATIVE_SOL_PORTFOLIO_MINT = 'NATIVE_SOL_IDENTIFIER';

/** Canonicalises SOL's several spellings so prices match across sources. */
function priceKey(mint: string): string {
  return mint === NATIVE_SOL_PORTFOLIO_MINT ? NATIVE_SOL_MINT : mint;
}

interface PortfolioMintSnapshot {
  readonly price: number;
  readonly balance: number;
  readonly name: string;
  readonly symbol: string;
  readonly icon: string;
}

/** Live metadata & USD prices keyed by mint, sourced from `GET /api/v1/portfolio`. */
function buildPortfolioMap(portfolio: UnifiedPortfolio): Map<string, PortfolioMintSnapshot> {
  const byMint = new Map<string, PortfolioMintSnapshot>();

  for (const item of portfolio.items) {
    const key = priceKey(item.mintAddress);

    byMint.set(key, {
      price: item.price > 0 ? item.price : 0,
      balance: Number.isFinite(item.balance) && item.balance >= 0 ? item.balance : 0,
      name: item.name,
      symbol: item.symbol,
      icon: item.icon,
    });
  }

  return byMint;
}

/** The bundled token list (SOL + known defaults) with zero balances. */
function defaultTokens(): SwapToken[] {
  return TOKEN_METADATA.map((meta) => ({
    id: meta.id,
    name: meta.name,
    ticker: meta.ticker,
    icon: meta.icon,
    priceUsd: meta.priceUsd,
    balance: 0,
    mint: meta.mint ?? undefined,
    decimals: meta.decimals,
  }));
}

function heldToken(balance: TokenBalance, priceUsd: number): SwapToken {
  const short = balance.mint.slice(0, 4).toUpperCase();

  return {
    id: balance.mint,
    name: `Token ${balance.mint.slice(0, 4)}…${balance.mint.slice(-4)}`,
    ticker: `$${short}`,
    icon: GENERIC_TOKEN_ICON,
    priceUsd,
    balance: balance.uiAmount,
    mint: balance.mint,
    decimals: balance.decimals,
  };
}

/**
 * Merges on-chain balances with live portfolio prices. The default tokens are
 * always present (so their prices are available for quoting) and held SPL
 * tokens are added on top with their real balances.
 */
function buildTokens(
  solBalance: number,
  splBalances: TokenBalance[],
  portfolioByMint: Map<string, PortfolioMintSnapshot>,
): SwapToken[] {
  const tokens = defaultTokens();
  const byMint = new Map<string, SwapToken>();

  for (const token of tokens) {
    if (token.mint !== undefined) {
      const snap = portfolioByMint.get(token.mint);

      if (snap !== undefined && snap.price > 0) {
        token.priceUsd = snap.price;
      }

      byMint.set(token.mint, token);
    }

    if (token.mint === NATIVE_SOL_MINT) {
      token.balance = solBalance;
    }
  }

  for (const balance of splBalances) {
    if (balance.uiAmount <= 0) {
      continue;
    }

    const existing = byMint.get(balance.mint);

    if (existing !== undefined) {
      existing.balance = balance.uiAmount;

      continue;
    }

    const meta = metadataByMint(balance.mint);
    const snap = portfolioByMint.get(balance.mint);
    const price = (snap !== undefined && snap.price > 0 ? snap.price : undefined) ?? meta?.priceUsd ?? 0;

    if (meta !== null) {
      tokens.push({
        id: meta.id,
        name: meta.name,
        ticker: meta.ticker,
        icon: meta.icon,
        priceUsd: price,
        balance: balance.uiAmount,
        mint: meta.mint ?? balance.mint,
        decimals: meta.decimals,
      });
    } else if (snap !== undefined && snap.symbol.trim().length > 0) {
      const cleanSym = snap.symbol.trim().replace(/^\$/u, '');

      tokens.push({
        id: balance.mint,
        name: snap.name.trim().length > 0 ? snap.name.trim() : cleanSym,
        ticker: `$${cleanSym}`,
        icon: snap.icon.trim().length > 0 ? snap.icon.trim() : GENERIC_TOKEN_ICON,
        priceUsd: price,
        balance: balance.uiAmount,
        mint: balance.mint,
        decimals: balance.decimals,
      });
    } else {
      tokens.push(heldToken(balance, price));
    }
  }

  return tokens;
}

/**
 * The user's tokens (defaults + held) enriched with **live** prices from the
 * backend portfolio (`/api/v1/portfolio`), which proxies Jupiter pricing.
 * Balances always come from chain state. Falls back to the bundled list when
 * offline / no wallet is available so send and swap remain usable.
 */
export function useWalletTokens(): UseWalletTokensReturn {
  const address = useActiveWalletAddress();
  const [tokens, setTokens] = useState<SwapToken[]>(() => defaultTokens());
  const [isLoading, setIsLoading] = useState(false);

  const refresh = useCallback(async () => {
    if (address === null || address.length === 0) {
      setTokens(defaultTokens());

      return;
    }

    setIsLoading(true);

    try {
      // Settle independently: a failing RPC call must not discard live prices,
      // and vice versa. Balances/prices are never fabricated.
      const [solResult, splResult, portfolioResult] = await Promise.allSettled([
        getSolBalance(address),
        getTokenBalances(address),
        fetchPortfolio(),
      ]);

      const portfolioByMint =
        portfolioResult.status === 'fulfilled'
          ? buildPortfolioMap(portfolioResult.value)
          : new Map<string, PortfolioMintSnapshot>();

      const solBalance =
        solResult.status === 'fulfilled'
          ? solResult.value
          : (portfolioByMint.get(NATIVE_SOL_MINT)?.balance ?? 0);

      const splBalances = splResult.status === 'fulfilled' ? splResult.value : [];

      setTokens(buildTokens(solBalance, splBalances, portfolioByMint));
    } catch (cause: unknown) {
      // Last resort: real metadata with zero balances (never mock values).
      console.warn('[useWalletTokens] Using metadata defaults:', cause);
      setTokens(defaultTokens());
    } finally {
      setIsLoading(false);
    }
  }, [address]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { tokens, isLoading, refresh };
}
