import { beforeEach, describe, expect, it, mock } from 'bun:test';

const requestMock = mock(async () => ({ success: true }));

mock.module('@/services/api/apiClient', () => ({
  apiClient: {
    request: requestMock,
    newIdempotencyKey: () => 'idem-test',
  },
}));

describe('discoverRepository', () => {
  let discoverRepository: typeof import('../discoverRepository').discoverRepository;

  beforeEach(async () => {
    requestMock.mockClear();
    const mod = await import('../discoverRepository');
    discoverRepository = mod.discoverRepository;
  });

  describe('fetchDiscoverTokens', () => {
    it('maps backend market tokens to discover tokens', async () => {
      requestMock.mockImplementationOnce(async () => ({
        success: true,
        data: [
          {
            mint: 'So11111111111111111111111111111111111111112',
            name: 'Solana',
            symbol: 'SOL',
            icon: 'https://example.com/sol.png',
            price: 175.2,
            volume: 18500000,
            priceChange: 3.5,
            marketCap: 58000000000,
          },
        ],
      }));

      const tokens = await discoverRepository.fetchDiscoverTokens('trending');

      expect(tokens).toHaveLength(1);
      expect(tokens[0].id).toBe('So11111111111111111111111111111111111111112');
      expect(tokens[0].ticker).toBe('$SOL');
      expect(tokens[0].priceUsd).toBe(175.2);
      expect(tokens[0].priceChangePercent).toBe(3.5);
    });

    it('returns an empty list when the backend returns no data', async () => {
      requestMock.mockImplementationOnce(async () => ({ success: true }));

      await expect(discoverRepository.fetchDiscoverTokens('volume')).resolves.toEqual([]);
    });

    it('requests /api/v1/market/stocks and /api/v1/market/market-cap for stocks and market_cap tabs', async () => {
      requestMock.mockImplementation(async () => ({ success: true, data: [] }));

      await discoverRepository.fetchDiscoverTokens('stocks');
      expect(requestMock).toHaveBeenCalledWith(
        expect.objectContaining({ path: '/api/v1/market/stocks' }),
      );

      await discoverRepository.fetchDiscoverTokens('market_cap');
      expect(requestMock).toHaveBeenCalledWith(
        expect.objectContaining({ path: '/api/v1/market/market-cap' }),
      );
    });
  });

  describe('fetchExploreDapps', () => {
    it('maps explore feed dApps', async () => {
      requestMock.mockImplementationOnce(async () => ({
        success: true,
        sections: [
          {
            type: 'global',
            label: 'Trending',
            dapps: [
              {
                id: 'dapp-1',
                name: 'Kamino Finance',
                url: 'https://kamino.finance',
                icon: 'https://kamino.finance/logo.png',
                category: 'defi',
                rank: 1,
              },
            ],
          },
        ],
      }));

      const dapps = await discoverRepository.fetchExploreDapps();

      expect(dapps).toHaveLength(1);
      expect(dapps[0].id).toBe('dapp-1');
      expect(dapps[0].category).toBe('DeFi');
    });

    it('propagates backend failures (no dummy fallback)', async () => {
      requestMock.mockImplementationOnce(async () => {
        throw new Error('Network error');
      });

      await expect(discoverRepository.fetchExploreDapps('Tools')).rejects.toThrow('Network error');
    });
  });

  describe('fetchPredictionMarkets', () => {
    it('maps Panta markets to Yes/No outcomes', async () => {
      requestMock.mockImplementationOnce(async () => ({
        success: true,
        data: {
          items: [
            {
              marketId: 'panta-market-1',
              title: 'Will Solana hit $500 in 2026?',
              category: 'crypto',
              description: 'Prediction market',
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
              yesPrice: '0.72',
              noPrice: '0.28',
              primaryYesPrice: null,
              primaryNoPrice: null,
              secondaryYesPrice: null,
              secondaryNoPrice: null,
            },
          ],
        },
      }));

      const markets = await discoverRepository.fetchPredictionMarkets();

      expect(markets).toHaveLength(1);
      expect(markets[0].id).toBe('panta-market-1');
      expect(markets[0].category).toBe('Crypto');
      expect(markets[0].outcomes[0].probabilityPercent).toBe(72);
      expect(markets[0].outcomes[1].probabilityPercent).toBe(28);
    });

    it('propagates backend failures (no dummy fallback)', async () => {
      requestMock.mockImplementationOnce(async () => {
        throw new Error('Service unavailable');
      });

      await expect(discoverRepository.fetchPredictionMarkets('Politics')).rejects.toThrow('Service unavailable');
    });
  });

  describe('recordDappVisit', () => {
    it('never throws on failure', async () => {
      requestMock.mockImplementationOnce(async () => {
        throw new Error('Silent fail');
      });

      await expect(discoverRepository.recordDappVisit('dapp-1', 'https://example.com')).resolves.toBeUndefined();
    });
  });
});
