import { beforeEach, describe, expect, it, mock } from 'bun:test';

import type { SessionTokens } from '@/services/auth/sessionStore';

const secure = new Map<string, string>();

mock.module('expo-secure-store', () => ({
  getItemAsync: async (key: string) => secure.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => {
    secure.set(key, value);
  },
  deleteItemAsync: async (key: string) => {
    secure.delete(key);
  },
}));

describe('sessionStore', () => {
  let sessionStore: typeof import('@/services/auth/sessionStore').sessionStore;

  beforeEach(async () => {
    secure.clear();
    const mod = await import('@/services/auth/sessionStore');
    sessionStore = mod.sessionStore;
    await sessionStore.clearSession();
  });

  it('stores tokens and exposes them synchronously', async () => {
    const expiresAt = Date.now() + 60_000;

    await sessionStore.setSession({ accessToken: 'access-1', refreshToken: 'refresh-1', expiresAt });

    expect(sessionStore.getAccessToken()).toBe('access-1');
    expect(sessionStore.getRefreshToken()).toBe('refresh-1');
    expect(sessionStore.isAccessTokenExpired()).toBe(false);
  });

  it('persists the session to secure storage', async () => {
    await sessionStore.setSession({ accessToken: 'a', refreshToken: 'r', expiresAt: Date.now() + 1000 });

    const persisted = secure.get('otaku.session.tokens') ?? '';

    expect(JSON.parse(persisted).accessToken).toBe('a');
  });

  it('reports an expired access token with skew applied', async () => {
    await sessionStore.setSession({ accessToken: 'a', refreshToken: 'r', expiresAt: Date.now() + 10_000 });

    expect(sessionStore.isAccessTokenExpired(30_000)).toBe(true);
  });

  it('notifies subscribers on change and clears on demand', async () => {
    let seen: SessionTokens | null = null;

    const unsubscribe = sessionStore.subscribe((session) => {
      seen = session;
    });

    await sessionStore.setSession({ accessToken: 'a', refreshToken: 'r', expiresAt: Date.now() + 1000 });
    expect(seen).not.toBeNull();

    await sessionStore.clearSession();
    expect(seen).toBeNull();
    expect(sessionStore.getSession()).toBeNull();

    unsubscribe();
  });
});
