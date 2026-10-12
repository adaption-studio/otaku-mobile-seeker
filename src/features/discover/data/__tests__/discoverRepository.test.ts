import { describe, expect, it } from 'bun:test';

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
});
