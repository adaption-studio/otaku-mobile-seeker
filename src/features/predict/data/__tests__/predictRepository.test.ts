import { beforeEach, describe, expect, it, mock } from 'bun:test';

import { ApiError } from '@/services/api/apiError';

const memoryStore = new Map<string, string>();

mock.module('@/services/storage/nonSecretStorage', () => ({
  nonSecretStorage: {
    getString: (key: string) => memoryStore.get(key),
    setString: (key: string, val: string) => {
      memoryStore.set(key, val);
    },
    remove: (key: string) => {
      memoryStore.delete(key);
    },
  },
  subscribeToStorage: () => () => {},
}));

mock.module('@/services/auth/deviceAuth', () => ({
  authenticate: async () => true,
}));

mock.module('@/services/wallet/signingService', () => ({
  getPrimaryPublicKey: async () => '7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU',
}));

mock.module('@/services/prediction/predictOrderSigner', () => ({
  signPredictOrder: async () => ({ signature: '5wHuZ8gmocksignature123' }),
}));

const requestMock = mock();

mock.module('@/services/api/apiClient', () => ({
  apiClient: {
    request: requestMock,
  },
}));

mock.module('@/services/wallet/walletAccountService', () => ({
  walletAccountService: {
    getActiveAddress: () => '7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU',
    getRequiredActiveAddress: () => '7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU',
    isSeekerConnectMode: () => false,
  },
}));

describe('predictRepository', () => {
  let predictRepository: typeof import('../predictRepository').predictRepository;

  beforeEach(async () => {
    memoryStore.clear();
    requestMock.mockReset();
    const mod = await import('../predictRepository');
    predictRepository = mod.predictRepository;
  });

  describe('getMarket', () => {
    it('fetches remote Panta market and maps to ExtendedPredictMarketDetail', async () => {
      requestMock.mockImplementationOnce(async () => ({
        success: true,
        data: {
          marketId: 'TestMarket111',
          title: 'Will Solana hit $500 in 2026?',
          category: 'Crypto',
          description: 'Solana price prediction',
          images: [],
          phase: 'primary',
          marketType: 'binary',
          startTime: 1700000000,
          endTime: 1800000000,
          resolutionTime: 1800000000,
          region: 'global',
          resolved: false,
          status: 'active',
          volumeUsdc: '500000',
          campaignId: null,
          createdByPartner: false,
          yesPrice: '0.65',
          noPrice: '0.35',
          primaryYesPrice: null,
          primaryNoPrice: null,
          secondaryYesPrice: null,
          secondaryNoPrice: null,
          disclaimer: 'Test mode - simulated prices and orders',
        },
      }));

      const market = await predictRepository.getMarket('TestMarket111');

      expect(market.id).toBe('TestMarket111');
      expect(market.title).toBe('Will Solana hit $500 in 2026?');
      expect(market.disclaimer).toBe('Test mode - simulated prices and orders');
      expect(market.outcomes).toHaveLength(2);
      expect(market.outcomes[0].name).toBe('Yes');
      expect(market.outcomes[0].probabilityPercent).toBe(65);
      expect(market.outcomes[1].name).toBe('No');
      expect(market.outcomes[1].probabilityPercent).toBe(35);
      expect(market.volume24hUsd).toBe('$500,000');
    });

    it('rejects on 502 PANTA_* with user-friendly unavailable message', async () => {
      requestMock.mockImplementationOnce(async () => {
        throw new ApiError('Panta upstream gateway error', 'server', 502, 'req-1', undefined, 'PANTA_ERROR');
      });

      await expect(predictRepository.getMarket('market-err')).rejects.toThrow('Market temporarily unavailable.');
    });

    it('requires a valid non-empty marketId', async () => {
      await expect(predictRepository.getMarket('')).rejects.toThrow('Market ID is required.');
    });
  });

  describe('quoteOrder', () => {
    it('validates amount and requests order quote from backend', async () => {
      requestMock.mockImplementationOnce(async () => ({
        success: true,
        data: {
          quoteId: 'quote-123',
          marketId: 'TestMarket111',
          side: 'yes',
          amountUsdc: '25.00',
          shares: '38.46',
          avgPrice: '0.65',
          feeUsdc: '0.25',
          expiresAt: '2026-10-12T18:00:00Z',
        },
      }));

      const quote = await predictRepository.quoteOrder({
        marketId: 'TestMarket111',
        side: 'yes',
        amountUsdc: '25.00',
      });

      expect(quote.quoteId).toBe('quote-123');
      expect(quote.shares).toBe('38.46');
      expect(quote.feeUsdc).toBe('0.25');
    });

    it('rejects invalid non-decimal amounts', async () => {
      await expect(
        predictRepository.quoteOrder({
          marketId: 'TestMarket111',
          side: 'yes',
          amountUsdc: '-5',
        }),
      ).rejects.toThrow('Enter a valid USDC amount.');
    });
  });

  describe('buy', () => {
    it('executes quote, build, sign, and submit order flow', async () => {
      // 1. Quote
      requestMock.mockImplementationOnce(async () => ({
        success: true,
        data: {
          quoteId: 'quote-456',
          marketId: 'TestMarket111',
          side: 'yes',
          amountUsdc: '10.00',
          shares: '15.38',
          feeUsdc: '0.10',
          expiresAt: '2026-10-12T18:00:00Z',
        },
      }));

      // 2. Build
      requestMock.mockImplementationOnce(async () => ({
        success: true,
        data: {
          orderId: 'order-789',
          quoteId: 'quote-456',
          wallet: '7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU',
          instructions: [],
          recentBlockhash: '4hM8...mock',
          lastValidBlockHeight: 123456,
        },
      }));

      // 3. Submit
      requestMock.mockImplementationOnce(async () => ({
        success: true,
        data: {
          orderId: 'order-789',
          status: 'submitted',
          signature: '5wHuZ8gmocksignature123',
        },
      }));

      const result = await predictRepository.buy({
        marketId: 'TestMarket111',
        side: 'yes',
        amountUsdc: '10.00',
      });

      expect(result.orderId).toBe('order-789');
      expect(result.signature).toBe('5wHuZ8gmocksignature123');
    });
  });

  describe('favorites', () => {
    it('toggles and persists favorite status in MMKV storage', () => {
      const testId = 'test-market-fav-1';

      expect(predictRepository.isFavorite(testId)).toBe(false);

      const added = predictRepository.toggleFavorite(testId);

      expect(added).toBe(true);
      expect(predictRepository.isFavorite(testId)).toBe(true);

      const removed = predictRepository.toggleFavorite(testId);

      expect(removed).toBe(false);
      expect(predictRepository.isFavorite(testId)).toBe(false);
    });
  });
});
