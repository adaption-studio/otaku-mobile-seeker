import { fetchPortfolio, type PortfolioCollectible } from '@/services/portfolio/portfolioApi';

const collectibleCache = new Map<string, PortfolioCollectible>();

export const nftRepository = {
  seedFromPortfolio(collectibles: readonly PortfolioCollectible[]): void {
    for (const item of collectibles) {
      if (item.id.length > 0) {
        collectibleCache.set(item.id, item);
      }
    }
  },

  getCached(id: string): PortfolioCollectible | undefined {
    return collectibleCache.get(id);
  },

  async loadById(id: string): Promise<PortfolioCollectible | null> {
    const cached = collectibleCache.get(id);

    if (cached !== undefined) {
      return cached;
    }

    const portfolio = await fetchPortfolio();
    nftRepository.seedFromPortfolio(portfolio.collectibles);

    return collectibleCache.get(id) ?? null;
  },
};
