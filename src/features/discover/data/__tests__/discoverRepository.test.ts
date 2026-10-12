import { describe, expect, it } from 'bun:test';

import { apiClient } from '@/services/api/apiClient';
import { discoverRepository, MOCK_DAPPS, MOCK_PREDICT_MARKETS } from '../discoverRepository';

describe('discoverRepository', () => {
  describe('getTokens', () => {
    it('returns tokens sorted by trending by default', () => {
      const tokens = discoverRepository.getTokens('trending');
      expect(tokens.length).toBeGreaterThan(0);
      expect(tokens[0].id).toBe('sol');
    });

    it('returns tokens sorted by top_gainers descending', () => {
      const tokens = discoverRepository.getTokens('top_gainers');
      expect(tokens[0].priceChangePercent).toBeGreaterThanOrEqual(tokens[1].priceChangePercent);
    });

    it('returns tokens sorted by volume descending', () => {
      const tokens = discoverRepository.getTokens('volume');
      expect((tokens[0].volume24h ?? 0)).toBeGreaterThanOrEqual((tokens[1].volume24h ?? 0));
    });

    it('returns tokens sorted by newest created', () => {
      const tokens = discoverRepository.getTokens('new');
      expect((tokens[0].createdAt ?? 0)).toBeGreaterThanOrEqual((tokens[1].createdAt ?? 0));
    });
  });

  describe('getDapps', () => {
    it('returns all curated dApps sorted by rank by default', () => {
      const dapps = discoverRepository.getDapps();
      expect(dapps.length).toBe(MOCK_DAPPS.length);
      expect(dapps[0].rank).toBe(1);
      expect(dapps[0].name).toBe('Jupiter');
      expect(dapps[1].rank).toBe(2);
      expect(dapps[1].name).toBe('GMGN');
      expect(dapps[2].rank).toBe(3);
      expect(dapps[2].name).toBe('pump.fun');
    });

    it('filters dApps by category', () => {
      const toolsDapps = discoverRepository.getDapps('Tools');
      expect(toolsDapps.length).toBeGreaterThan(0);
      expect(toolsDapps.every((dapp) => dapp.category === 'Tools')).toBe(true);
      expect(toolsDapps.some((dapp) => dapp.name === 'Sol Incinerator')).toBe(true);

      const marketplaceDapps = discoverRepository.getDapps('Marketplace');
      expect(marketplaceDapps.every((dapp) => dapp.category === 'Marketplace')).toBe(true);
      expect(marketplaceDapps.some((dapp) => dapp.name === 'Magic Eden')).toBe(true);
    });

    it('sorts dApps alphabetically when sort is name', () => {
      const dapps = discoverRepository.getDapps('All', 'name');
      expect(dapps[0].name.localeCompare(dapps[1].name)).toBeLessThanOrEqual(0);
    });
  });

  describe('getPredictMarkets', () => {
    it('returns all prediction markets by default', () => {
      const markets = discoverRepository.getPredictMarkets();
      expect(markets.length).toBe(MOCK_PREDICT_MARKETS.length);
      expect(markets.some((m) => m.title.includes('2026 Senate Control'))).toBe(true);
      expect(markets.some((m) => m.title.includes('2028 US Presidential Election'))).toBe(true);
    });

    it('filters prediction markets by category', () => {
      const politicsMarkets = discoverRepository.getPredictMarkets('Politics');
      expect(politicsMarkets.length).toBeGreaterThan(0);
      expect(politicsMarkets.every((m) => m.category === 'Politics')).toBe(true);

      const cryptoMarkets = discoverRepository.getPredictMarkets('Crypto');
      expect(cryptoMarkets.length).toBeGreaterThan(0);
      expect(cryptoMarkets.every((m) => m.category === 'Crypto')).toBe(true);
      expect(cryptoMarkets.some((m) => m.title.includes('Solana'))).toBe(true);

      const sportsMarkets = discoverRepository.getPredictMarkets('Sports');
      expect(sportsMarkets.length).toBeGreaterThan(0);
      expect(sportsMarkets.every((m) => m.category === 'Sports')).toBe(true);
    });
  });

  describe('fetchExploreDapps', () => {
    it('returns explore feed dapps when apiClient succeeds', async () => {
      const originalRequest = apiClient.request;

      // SAFETY: mocking apiClient.request for unit test
      (apiClient as { request: typeof originalRequest }).request = (async () => ({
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
                tags: ['lending'],
                rank: 1,
              },
            ],
          },
        ],
      })) as typeof originalRequest;

      try {
        const dapps = await discoverRepository.fetchExploreDapps();

        expect(dapps.length).toBe(1);
        expect(dapps[0].id).toBe('dapp-1');
        expect(dapps[0].name).toBe('Kamino Finance');
        expect(dapps[0].category).toBe('DeFi');
        expect(dapps[0].rank).toBe(1);
      } finally {
        apiClient.request = originalRequest;
      }
    });

    it('falls back to curated dApps when backend request rejects', async () => {
      const originalRequest = apiClient.request;

      // SAFETY: mocking apiClient.request for unit test
      (apiClient as { request: typeof originalRequest }).request = (async () => {
        throw new Error('Network error');
      }) as typeof originalRequest;

      try {
        const dapps = await discoverRepository.fetchExploreDapps('Tools');

        expect(dapps.length).toBeGreaterThan(0);
        expect(dapps.some((d) => d.name === 'Sol Incinerator')).toBe(true);
      } finally {
        apiClient.request = originalRequest;
      }
    });
  });

  describe('fetchPredictionMarkets', () => {
    it('returns Panta prediction markets when apiClient succeeds', async () => {
      const originalRequest = apiClient.request;

      // SAFETY: mocking apiClient.request for unit test
      (apiClient as { request: typeof originalRequest }).request = (async () => ({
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
      })) as typeof originalRequest;

      try {
        const markets = await discoverRepository.fetchPredictionMarkets();

        expect(markets.length).toBe(1);
        expect(markets[0].id).toBe('panta-market-1');
        expect(markets[0].title).toBe('Will Solana hit $500 in 2026?');
        expect(markets[0].category).toBe('Crypto');
        expect(markets[0].outcomes[0].probabilityPercent).toBe(72);
        expect(markets[0].outcomes[1].probabilityPercent).toBe(28);
      } finally {
        apiClient.request = originalRequest;
      }
    });

    it('falls back to curated markets when backend request fails', async () => {
      const originalRequest = apiClient.request;

      // SAFETY: mocking apiClient.request for unit test
      (apiClient as { request: typeof originalRequest }).request = (async () => {
        throw new Error('Service unavailable');
      }) as typeof originalRequest;

      try {
        const markets = await discoverRepository.fetchPredictionMarkets('Politics');

        expect(markets.length).toBeGreaterThan(0);
        expect(markets.some((m) => m.title.includes('2026 Senate Control'))).toBe(true);
      } finally {
        apiClient.request = originalRequest;
      }
    });
  });

  describe('recordDappVisit', () => {
    it('safely calls visit without throwing on failure', async () => {
      const originalRequest = apiClient.request;

      // SAFETY: mocking apiClient.request for unit test
      (apiClient as { request: typeof originalRequest }).request = (async () => {
        throw new Error('Silent fail');
      }) as typeof originalRequest;

      try {
        await expect(
          discoverRepository.recordDappVisit('dapp-1', 'https://example.com'),
        ).resolves.toBeUndefined();
      } finally {
        apiClient.request = originalRequest;
      }
    });
  });
});
