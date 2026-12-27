import { ApiError } from '@/services/api/apiError';
import { authenticate } from '@/services/auth/deviceAuth';
import {
  buildPredictOrder,
  fetchPredictMarket,
  fetchPredictPositions,
  quotePredictOrder,
  submitPredictOrder,
  submitSignedPredictionTransaction,
  type PredictPosition,
  type PredictQuote,
  type PredictSide,
} from '@/services/prediction/predictionApi';
import { signPredictOrder } from '@/services/prediction/predictOrderSigner';
import { signSerializedTransaction } from '@/services/solana/transaction';
import { StorageKeys } from '@/services/storage/keys';
import { nonSecretStorage } from '@/services/storage/nonSecretStorage';
import { getPrimaryPublicKey } from '@/services/wallet/signingService';
import { walletAccountService } from '@/services/wallet/walletAccountService';
import type { ExtendedPredictMarketDetail } from '../domain/predictTypes';
import { mapPantaMarketToExtendedDetail } from './predictMarketMapper';

const DECIMAL_REGEX = /^\d+(\.\d+)?$/;

function parseFavorites(): Set<string> {
  const raw = nonSecretStorage.getString(StorageKeys.predictFavorites);

  if (!raw) {
    return new Set<string>();
  }

  try {
    // SAFETY: JSON array of string ids persisted by saveFavorites
    const list = JSON.parse(raw) as unknown[];

    if (Array.isArray(list)) {
      return new Set(list.map(String).filter((item) => item.length > 0));
    }
  } catch (cause: unknown) {
    console.warn('[predictRepository] Corrupted favorites storage, resetting:', cause);
  }

  return new Set<string>();
}

function saveFavorites(favorites: Set<string>): void {
  nonSecretStorage.setString(StorageKeys.predictFavorites, JSON.stringify(Array.from(favorites)));
}

/**
 * Prediction market repository — strictly implements the Panta Frontend Integration Guide
 * (docs/prediction-market.md). No mock guessing or fallback substitution.
 */
export const predictRepository = {
  /**
   * Fetches full market details from GET /api/v1/prediction-markets/{marketId}.
   * On 502/PANTA_* upstream failures, returns user-friendly unavailable error.
   */
  async getMarket(marketId: string): Promise<ExtendedPredictMarketDetail> {
    if (!marketId || marketId.trim().length === 0) {
      throw new Error('Market ID is required.');
    }

    try {
      const pantaMarket = await fetchPredictMarket(marketId.trim());

      return mapPantaMarketToExtendedDetail(pantaMarket);
    } catch (cause: unknown) {
      if (cause instanceof ApiError) {
        if (cause.status === 502 || cause.serverCode?.startsWith('PANTA_')) {
          throw new Error('Market temporarily unavailable.');
        }

        if (cause.status === 404) {
          throw new Error('Prediction market not found.');
        }
      }

      throw cause instanceof Error ? cause : new Error('Failed to load prediction market.');
    }
  },

  /**
   * Fetches live user positions for the active session wallet from GET /api/v1/prediction-markets/positions.
   */
  async getPositions(): Promise<PredictPosition[]> {
    const address = walletAccountService.getRequiredActiveAddress();

    return fetchPredictPositions(address);
  },

  /**
   * Queries real order quote from POST /api/v1/prediction-markets/orders/quote.
   * Money is strictly validated as a positive decimal string.
   */
  async quoteOrder(input: {
    marketId: string;
    side: PredictSide;
    amountUsdc: string;
  }): Promise<PredictQuote> {
    const wallet = walletAccountService.getRequiredActiveAddress();
    const cleanAmount = input.amountUsdc.trim();

    if (!DECIMAL_REGEX.test(cleanAmount) || Number(cleanAmount) <= 0) {
      throw new Error('Enter a valid USDC amount.');
    }

    return quotePredictOrder({
      wallet,
      marketId: input.marketId,
      side: input.side,
      amountUsdc: cleanAmount,
    });
  },

  /**
   * End-to-end primary order flow: quote -> build -> authenticate -> sign -> submit.
   * Uses Idempotency-Key header on build and submit to prevent double-execution.
   */
  async buy(input: {
    marketId: string;
    side: PredictSide;
    amountUsdc: string;
  }): Promise<{ orderId: string; signature: string }> {
    const wallet = walletAccountService.getRequiredActiveAddress();
    const cleanAmount = input.amountUsdc.trim();

    if (!DECIMAL_REGEX.test(cleanAmount) || Number(cleanAmount) <= 0) {
      throw new Error('Enter a valid USDC amount.');
    }

    const quote = await quotePredictOrder({
      wallet,
      marketId: input.marketId,
      side: input.side,
      amountUsdc: cleanAmount,
    });

    const order = await buildPredictOrder({
      wallet,
      quoteId: quote.quoteId,
      maxSlippageBps: 100,
    });

    if (!walletAccountService.isSeekerConnectMode()) {
      const gatePassed = await authenticate('Confirm prediction order');

      if (!gatePassed) {
        throw new Error('Authentication is required to place this order.');
      }
    }

    const publicKey = await getPrimaryPublicKey();

    if (publicKey === null) {
      throw new Error('Unlock your wallet to place an order.');
    }

    if (order.transaction !== undefined && order.transaction.length > 0) {
      const signed = await signSerializedTransaction(order.transaction, wallet);

      const submitted = await submitSignedPredictionTransaction({
        signedTransaction: signed.signedTransactionBase64,
        executionContext: order.executionContext ?? {},
      });

      return {
        orderId: order.orderId,
        signature: submitted.signature,
      };
    }

    if (order.instructions === undefined || order.recentBlockhash === undefined) {
      throw new Error('Prediction order builder did not return a signable transaction.');
    }

    const { signature } = await signPredictOrder({
      payer: wallet,
      instructions: order.instructions,
      recentBlockhash: order.recentBlockhash,
      lastValidBlockHeight: order.lastValidBlockHeight,
    });

    return submitPredictOrder({
      orderId: order.orderId,
      signature,
      wallet,
    });
  },

  isFavorite(marketId: string): boolean {
    const favs = parseFavorites();

    return favs.has(marketId);
  },

  toggleFavorite(marketId: string): boolean {
    const favs = parseFavorites();

    if (favs.has(marketId)) {
      favs.delete(marketId);
      saveFavorites(favs);

      return false;
    }

    favs.add(marketId);
    saveFavorites(favs);

    return true;
  },
};
