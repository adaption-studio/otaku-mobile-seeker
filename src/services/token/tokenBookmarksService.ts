import { z } from 'zod';

import { StorageKeys } from '@/services/storage/keys';
import { nonSecretStorage } from '@/services/storage/nonSecretStorage';

export interface BookmarkRemoteSync {
  upsertBookmark(item: BookmarkedToken): Promise<void>;
  removeBookmark(mintAddress: string): Promise<void>;
  syncBookmarks(localItems: readonly BookmarkedToken[]): Promise<BookmarkedToken[] | null>;
}

let remoteSyncOverride: BookmarkRemoteSync | null | undefined;

let inflightSync: Promise<BookmarkedToken[]> | null = null;

async function resolveRemoteSync(): Promise<BookmarkRemoteSync | null> {
  if (remoteSyncOverride !== undefined) {
    return remoteSyncOverride;
  }

  try {
    const mod = await import('./tokenBookmarksApi');

    return mod.tokenBookmarksApi;
  } catch {
    return null;
  }
}

export type BookmarkedToken = {
  readonly id: string;
  readonly name: string;
  readonly ticker: string;
  readonly iconUri?: string;
  readonly priceUsd: number;
  readonly priceChangePercent: number;
  readonly marketCap: number;
  readonly bookmarkedAt: number;
};

export type BookmarkTokenInput = Omit<BookmarkedToken, 'bookmarkedAt'>;

export type BookmarkPricePatch = {
  readonly id: string;
  readonly priceUsd: number;
  readonly priceChangePercent: number;
  readonly marketCap?: number;
};

const MAX_BOOKMARKS = 50;

const listeners = new Set<() => void>();

const storedBookmarkSchema = z.object({
  id: z.string().trim().min(1).max(128),
  name: z.string().optional(),
  ticker: z.string().trim().min(1).max(24),
  iconUri: z.string().optional(),
  priceUsd: z.number().finite().optional(),
  priceChangePercent: z.number().finite().optional(),
  marketCap: z.number().finite().optional(),
  bookmarkedAt: z.number().finite().optional(),
});

const storedBookmarksListSchema = z.array(z.unknown());

function normalizeId(id: string): string {
  return id.trim();
}

function sanitizeHttpsUri(value: string | undefined): string | undefined {
  if (value === undefined) {
    return undefined;
  }

  const trimmed = value.trim();

  if (trimmed.length === 0 || trimmed.length > 2048) {
    return undefined;
  }

  try {
    const parsed = new URL(trimmed);

    if (parsed.protocol !== 'https:') {
      return undefined;
    }

    return parsed.toString();
  } catch {
    return undefined;
  }
}

function sanitizeFiniteNumber(value: number | undefined, fallback = 0): number {
  return value !== undefined && Number.isFinite(value) ? value : fallback;
}

function readBookmarks(): BookmarkedToken[] {
  const raw = nonSecretStorage.getString(StorageKeys.tokenBookmarks);

  if (!raw) {
    return [];
  }

  try {
    const parsedList = storedBookmarksListSchema.safeParse(JSON.parse(raw));

    if (!parsedList.success) {
      return [];
    }

    const deduped: BookmarkedToken[] = [];
    const seen = new Set<string>();

    for (const item of parsedList.data) {
      const parsedItem = storedBookmarkSchema.safeParse(item);

      if (!parsedItem.success) {
        continue;
      }

      const data = parsedItem.data;
      const key = data.id.toLowerCase();

      if (seen.has(key)) {
        continue;
      }

      seen.add(key);

      const cleanName = data.name?.trim().slice(0, 64) ?? '';

      deduped.push({
        id: data.id,
        name: cleanName.length > 0 ? cleanName : data.ticker,
        ticker: data.ticker,
        iconUri: sanitizeHttpsUri(data.iconUri),
        priceUsd: Math.max(0, sanitizeFiniteNumber(data.priceUsd, 0)),
        priceChangePercent: sanitizeFiniteNumber(data.priceChangePercent, 0),
        marketCap: Math.max(0, sanitizeFiniteNumber(data.marketCap, 0)),
        bookmarkedAt: Math.max(0, Math.floor(sanitizeFiniteNumber(data.bookmarkedAt, Date.now()))),
      });

      if (deduped.length >= MAX_BOOKMARKS) {
        break;
      }
    }

    return deduped;
  } catch {
    return [];
  }
}

function writeBookmarks(items: readonly BookmarkedToken[]): void {
  const bounded = items.slice(0, MAX_BOOKMARKS);

  nonSecretStorage.setString(StorageKeys.tokenBookmarks, JSON.stringify(bounded));

  for (const listener of listeners) {
    try {
      listener();
    } catch {
      // Never let a single subscriber error break persistence notification.
    }
  }
}

export const tokenBookmarksService = {
  getBookmarks(): BookmarkedToken[] {
    return readBookmarks();
  },

  isBookmarked(tokenId: string): boolean {
    const target = normalizeId(tokenId).toLowerCase();

    if (target.length === 0) {
      return false;
    }

    return readBookmarks().some((item) => item.id.toLowerCase() === target);
  },

  toggleBookmark(input: BookmarkTokenInput): boolean {
    const id = normalizeId(input.id);

    if (id.length === 0 || id.length > 128) {
      return false;
    }

    const current = readBookmarks();
    const targetKey = id.toLowerCase();
    const exists = current.some((item) => item.id.toLowerCase() === targetKey);

    if (exists) {
      writeBookmarks(current.filter((item) => item.id.toLowerCase() !== targetKey));

      void resolveRemoteSync().then((remote) => {
        if (remote !== null) {
          void remote.removeBookmark(id).catch(() => {});
        }
      });

      return false;
    }

    const nextItem: BookmarkedToken = {
      id,
      name: input.name.trim().slice(0, 64) || input.ticker.trim().slice(0, 24) || id,
      ticker: input.ticker.trim().slice(0, 24) || id.slice(0, 8),
      iconUri: sanitizeHttpsUri(input.iconUri),
      priceUsd: Math.max(0, sanitizeFiniteNumber(input.priceUsd, 0)),
      priceChangePercent: sanitizeFiniteNumber(input.priceChangePercent, 0),
      marketCap: Math.max(0, sanitizeFiniteNumber(input.marketCap, 0)),
      bookmarkedAt: Date.now(),
    };

    writeBookmarks([nextItem, ...current]);

    void resolveRemoteSync().then((remote) => {
      if (remote !== null) {
        void remote.upsertBookmark(nextItem).catch(() => {});
      }
    });

    return true;
  },

  updateBookmarkPrices(patches: readonly BookmarkPricePatch[]): void {
    if (patches.length === 0) {
      return;
    }

    const current = readBookmarks();

    if (current.length === 0) {
      return;
    }

    const patchById = new Map<string, BookmarkPricePatch>();

    for (const patch of patches) {
      const key = normalizeId(patch.id).toLowerCase();

      if (key.length > 0) {
        patchById.set(key, patch);
      }
    }

    let changed = false;

    const updated = current.map((item) => {
      const patch = patchById.get(item.id.toLowerCase());

      if (!patch) {
        return item;
      }

      const nextPrice = Math.max(0, sanitizeFiniteNumber(patch.priceUsd, item.priceUsd));
      const nextChange = sanitizeFiniteNumber(patch.priceChangePercent, item.priceChangePercent);

      const nextCap =
        patch.marketCap !== undefined
          ? Math.max(0, sanitizeFiniteNumber(patch.marketCap, item.marketCap))
          : item.marketCap;

      if (
        nextPrice === item.priceUsd &&
        nextChange === item.priceChangePercent &&
        nextCap === item.marketCap
      ) {
        return item;
      }

      changed = true;

      return {
        ...item,
        priceUsd: nextPrice,
        priceChangePercent: nextChange,
        marketCap: nextCap,
      };
    });

    if (changed) {
      writeBookmarks(updated);
    }
  },

  subscribe(listener: () => void): () => void {
    listeners.add(listener);

    return () => {
      listeners.delete(listener);
    };
  },

  setRemoteSyncAdapter(adapter: BookmarkRemoteSync | null | undefined): void {
    remoteSyncOverride = adapter;
  },

  async syncFromBackend(): Promise<BookmarkedToken[]> {
    if (inflightSync !== null) {
      return inflightSync;
    }

    const run = async (): Promise<BookmarkedToken[]> => {
      const local = readBookmarks();
      const remote = await resolveRemoteSync();

      if (remote === null) {
        return local;
      }

      try {
        const merged = await remote.syncBookmarks(local);

        if (merged !== null) {
          writeBookmarks(merged);

          return readBookmarks();
        }
      } catch {
        // Offline or unauthenticated — keep local bookmarks intact.
      }

      return local;
    };

    inflightSync = run().finally(() => {
      inflightSync = null;
    });

    return inflightSync;
  },
};
