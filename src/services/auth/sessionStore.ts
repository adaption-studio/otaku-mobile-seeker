import * as SecureStore from 'expo-secure-store';

import { parseJsonBody } from '@/services/api/json';

/**
 * Access/refresh token pair issued by the Otaku auth server after a successful
 * challenge/signature verification. This is a bearer credential, so it is
 * persisted only in hardware-backed OS secure storage — never MMKV or logs.
 */
export type SessionTokens = {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
};

const SECURE_SESSION_KEY = 'otaku.session.tokens';

type SessionListener = (session: SessionTokens | null) => void;

class SessionStore {
  #session: SessionTokens | null = null;
  #loadPromise: Promise<void> | null = null;
  #listeners = new Set<SessionListener>();

  /** Loads the persisted session once. Safe to call concurrently. */
  async ensureLoaded(): Promise<void> {
    if (this.#loadPromise !== null) {
      return this.#loadPromise;
    }

    this.#loadPromise = this.#load();

    return this.#loadPromise;
  }

  async #load(): Promise<void> {
    try {
      const raw = await SecureStore.getItemAsync(SECURE_SESSION_KEY);

      if (raw === null) {
        return;
      }

      this.#session = parseJsonBody<SessionTokens>(raw);
    } catch (error: unknown) {
      console.error('[SessionStore] Failed to load persisted session:', error);
      this.#session = null;
    }
  }

  /** Synchronous snapshot of the in-memory session (call `ensureLoaded` first). */
  getSession(): SessionTokens | null {
    return this.#session;
  }

  getAccessToken(): string | null {
    return this.#session?.accessToken ?? null;
  }

  getRefreshToken(): string | null {
    return this.#session?.refreshToken ?? null;
  }

  /** True when there is no session or the access token is expired (with optional skew). */
  isAccessTokenExpired(skewMs = 30_000): boolean {
    if (this.#session === null) {
      return true;
    }

    return Date.now() >= this.#session.expiresAt - skewMs;
  }

  async setSession(session: SessionTokens): Promise<void> {
    this.#session = session;
    this.#emit();

    try {
      await SecureStore.setItemAsync(SECURE_SESSION_KEY, JSON.stringify(session));
    } catch (error: unknown) {
      console.error('[SessionStore] Failed to persist session:', error);
    }
  }

  async clearSession(): Promise<void> {
    this.#session = null;
    this.#emit();

    try {
      await SecureStore.deleteItemAsync(SECURE_SESSION_KEY);
    } catch (error: unknown) {
      console.error('[SessionStore] Failed to clear persisted session:', error);
    }

    try {
      const { clearLocalOverlayVoiceKey } = await import('@/services/assistant/overlayVoiceKeySync');
      await clearLocalOverlayVoiceKey();
    } catch (error: unknown) {
      console.warn('[SessionStore] Failed to clear overlay voice key on logout:', error);
    }
  }

  /** Subscribe to session changes. Returns an unsubscribe function. */
  subscribe(listener: SessionListener): () => void {
    this.#listeners.add(listener);

    return () => {
      this.#listeners.delete(listener);
    };
  }

  #emit(): void {
    for (const listener of this.#listeners) {
      try {
        listener(this.#session);
      } catch (error: unknown) {
        console.error('[SessionStore] Listener invocation error:', error);
      }
    }
  }
}

export const sessionStore = new SessionStore();
