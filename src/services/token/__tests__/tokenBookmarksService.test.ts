import { beforeEach, describe, expect, it, mock } from 'bun:test';

const store = new Map<string, string>();

mock.module('@/services/storage/nonSecretStorage', () => ({
  nonSecretStorage: {
    getString: (key: string) => store.get(key),
    setString: (key: string, value: string) => {
      store.set(key, value);
    },
    getBoolean: () => undefined,
    setBoolean: () => {},
    delete: (key: string) => {
      store.delete(key);
    },
  },
}));

const { tokenBookmarksService } = await import('../tokenBookmarksService');

describe('tokenBookmarksService', () => {
  beforeEach(() => {
    store.clear();
  });

  it('toggles bookmarks on and off and notifies subscribers', () => {
    let notifications = 0;
    const unsubscribe = tokenBookmarksService.subscribe(() => {
      notifications += 1;
    });

    const added = tokenBookmarksService.toggleBookmark({
      id: 'So11111111111111111111111111111111111111112',
      name: 'Solana',
      ticker: 'SOL',
      iconUri: 'https://cdn.example.com/sol.png',
      priceUsd: 182.45,
      priceChangePercent: 4.12,
      marketCap: 85_000_000_000,
    });

    expect(added).toBe(true);
    expect(tokenBookmarksService.isBookmarked('So11111111111111111111111111111111111111112')).toBe(true);
    expect(tokenBookmarksService.getBookmarks()).toHaveLength(1);
    expect(notifications).toBe(1);

    const removed = tokenBookmarksService.toggleBookmark({
      id: 'So11111111111111111111111111111111111111112',
      name: 'Solana',
      ticker: 'SOL',
      priceUsd: 182.45,
      priceChangePercent: 4.12,
      marketCap: 85_000_000_000,
    });

    expect(removed).toBe(false);
    expect(tokenBookmarksService.getBookmarks()).toHaveLength(0);
    expect(notifications).toBe(2);

    unsubscribe();
  });

  it('strips non-HTTPS icon URIs and handles corrupt JSON safely', () => {
    tokenBookmarksService.toggleBookmark({
      id: 'bonk-mint',
      name: 'Bonk',
      ticker: 'BONK',
      iconUri: 'javascript:alert(1)',
      priceUsd: 0.00002,
      priceChangePercent: -2.5,
      marketCap: 1_500_000_000,
    });

    const saved = tokenBookmarksService.getBookmarks();
    expect(saved).toHaveLength(1);
    expect(saved[0]?.iconUri).toBeUndefined();

    store.set('tokens.bookmarks', '{not valid json');
    expect(tokenBookmarksService.getBookmarks()).toEqual([]);
  });

  it('updates bookmarked token prices in place', () => {
    tokenBookmarksService.toggleBookmark({
      id: 'nvda-x',
      name: 'NVIDIA Corp',
      ticker: 'NVDA',
      priceUsd: 150,
      priceChangePercent: 1.0,
      marketCap: 3_000_000_000_000,
    });

    tokenBookmarksService.updateBookmarkPrices([
      { id: 'nvda-x', priceUsd: 156.67, priceChangePercent: 4.12 },
    ]);

    const updated = tokenBookmarksService.getBookmarks()[0];
    expect(updated?.priceUsd).toBe(156.67);
    expect(updated?.priceChangePercent).toBe(4.12);
  });
});
