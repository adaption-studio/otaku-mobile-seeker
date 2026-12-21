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
    tokenBookmarksService.setRemoteSyncAdapter(null);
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

  it('syncs bookmarks with backend and pushes toggle mutations in background', async () => {
    const pushedUpserts: string[] = [];
    const pushedRemovals: string[] = [];

    tokenBookmarksService.setRemoteSyncAdapter({
      async upsertBookmark(item) {
        pushedUpserts.push(item.id);
      },
      async removeBookmark(mintAddress) {
        pushedRemovals.push(mintAddress);
      },
      async syncBookmarks(localItems) {
        return [
          ...localItems,
          {
            id: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN',
            name: 'Jupiter',
            ticker: 'JUP',
            iconUri: 'https://cdn.example.com/jup.png',
            priceUsd: 1.15,
            priceChangePercent: 5.2,
            marketCap: 1_500_000_000,
            bookmarkedAt: 1_760_000_000_000,
          },
        ];
      },
    });

    tokenBookmarksService.toggleBookmark({
      id: 'So11111111111111111111111111111111111111112',
      name: 'Solana',
      ticker: 'SOL',
      priceUsd: 180,
      priceChangePercent: 2.0,
      marketCap: 85_000_000_000,
    });

    await Promise.resolve();
    expect(pushedUpserts).toEqual(['So11111111111111111111111111111111111111112']);

    const merged = await tokenBookmarksService.syncFromBackend();
    expect(merged).toHaveLength(2);
    expect(tokenBookmarksService.isBookmarked('JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN')).toBe(
      true,
    );

    tokenBookmarksService.toggleBookmark({
      id: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN',
      name: 'Jupiter',
      ticker: 'JUP',
      priceUsd: 1.15,
      priceChangePercent: 5.2,
      marketCap: 1_500_000_000,
    });

    await Promise.resolve();
    expect(pushedRemovals).toEqual(['JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN']);
  });
});
