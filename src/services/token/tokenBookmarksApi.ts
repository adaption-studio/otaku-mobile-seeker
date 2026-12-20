import { z } from 'zod';

import { apiClient } from '@/services/api/apiClient';
import { Endpoints } from '@/services/api/endpoints';
import { sessionStore } from '@/services/auth/sessionStore';

import type { BookmarkedToken } from './tokenBookmarksService';

const remoteBookmarkSchema = z.object({
  id: z.string().trim().min(1).max(128).optional(),
  mintAddress: z.string().trim().min(1).max(128).optional(),
  name: z.string().optional(),
  ticker: z.string().trim().min(1).max(24).optional(),
  symbol: z.string().trim().min(1).max(24).optional(),
  iconUri: z.string().nullable().optional(),
  iconUrl: z.string().nullable().optional(),
  priceUsd: z.number().finite().optional(),
  priceChangePercent: z.number().finite().optional(),
  priceChange24h: z.number().finite().optional(),
  marketCap: z.number().finite().optional(),
  marketCapUsd: z.number().finite().optional(),
  bookmarkedAt: z.number().finite().optional(),
});

const bookmarkListEnvelopeSchema = z.object({
  success: z.boolean().optional(),
  bookmarks: z.array(remoteBookmarkSchema).default([]),
});

function sanitizeHttpsUri(raw: string | null | undefined): string | undefined {
  if (raw === null || raw === undefined) {
    return undefined;
  }

  const trimmed = raw.trim();

  if (trimmed.length === 0 || trimmed.length > 2048 || !trimmed.startsWith('https://')) {
    return undefined;
  }

  try {
    const parsed = new URL(trimmed);

    return parsed.protocol === 'https:' ? parsed.toString() : undefined;
  } catch {
    return undefined;
  }
}

function decodeBookmarkList(rawBody: string): BookmarkedToken[] {
  const parsedJson = JSON.parse(rawBody) as unknown;
  const envelope = bookmarkListEnvelopeSchema.safeParse(parsedJson);

  if (!envelope.success) {
    return [];
  }

  const items: BookmarkedToken[] = [];

  for (const row of envelope.data.bookmarks) {
    const id = (row.id ?? row.mintAddress ?? '').trim();
    const ticker = (row.ticker ?? row.symbol ?? '').trim().slice(0, 24);

    if (id.length === 0 || ticker.length === 0) {
      continue;
    }

    const cleanName = (row.name ?? '').trim().slice(0, 64);

    items.push({
      id,
      name: cleanName.length > 0 ? cleanName : ticker,
      ticker,
      iconUri: sanitizeHttpsUri(row.iconUri ?? row.iconUrl),
      priceUsd: Math.max(0, row.priceUsd ?? 0),
      priceChangePercent: row.priceChangePercent ?? row.priceChange24h ?? 0,
      marketCap: Math.max(0, row.marketCap ?? row.marketCapUsd ?? 0),
      bookmarkedAt: Math.max(0, Math.floor(row.bookmarkedAt ?? Date.now())),
    });
  }

  return items;
}

async function hasActiveAuthSession(): Promise<boolean> {
  await sessionStore.ensureLoaded();

  return sessionStore.getAccessToken() !== null;
}

export interface BookmarkRemoteSyncAdapter {
  upsertBookmark(item: BookmarkedToken): Promise<void>;
  removeBookmark(mintAddress: string): Promise<void>;
  syncBookmarks(localItems: readonly BookmarkedToken[]): Promise<BookmarkedToken[] | null>;
}

export const tokenBookmarksApi: BookmarkRemoteSyncAdapter = {
  async upsertBookmark(item: BookmarkedToken): Promise<void> {
    if (!(await hasActiveAuthSession())) {
      return;
    }

    await apiClient.request({
      method: 'POST',
      path: Endpoints.bookmarks.base,
      body: {
        id: item.id,
        mintAddress: item.id,
        name: item.name,
        ticker: item.ticker,
        symbol: item.ticker,
        iconUri: item.iconUri ?? null,
        priceUsd: item.priceUsd,
        priceChangePercent: item.priceChangePercent,
        marketCap: item.marketCap,
        bookmarkedAt: item.bookmarkedAt,
      },
      parse: () => undefined,
    });
  },

  async removeBookmark(mintAddress: string): Promise<void> {
    if (!(await hasActiveAuthSession())) {
      return;
    }

    await apiClient.request({
      method: 'DELETE',
      path: Endpoints.bookmarks.remove(mintAddress),
      parse: () => undefined,
    });
  },

  async syncBookmarks(localItems: readonly BookmarkedToken[]): Promise<BookmarkedToken[] | null> {
    if (!(await hasActiveAuthSession())) {
      return null;
    }

    return apiClient.request({
      method: 'PUT',
      path: Endpoints.bookmarks.sync,
      body: {
        bookmarks: localItems.map((item) => ({
          id: item.id,
          mintAddress: item.id,
          name: item.name,
          ticker: item.ticker,
          symbol: item.ticker,
          iconUri: item.iconUri ?? null,
          priceUsd: item.priceUsd,
          priceChangePercent: item.priceChangePercent,
          marketCap: item.marketCap,
          bookmarkedAt: item.bookmarkedAt,
        })),
      },
      parse: decodeBookmarkList,
    });
  },
};
