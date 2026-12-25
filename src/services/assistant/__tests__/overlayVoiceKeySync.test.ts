import { describe, expect, it } from 'bun:test';

import {
  OVERLAY_VOICE_KEY_REFRESH_BUFFER_MS,
  runClearLocalOverlayVoiceKey,
  runOverlayVoiceKeyProvision,
  type OverlayVoiceKeySyncDeps,
} from '@/services/assistant/overlayVoiceKeySyncCore';

function createFakeDeps(overrides: Partial<OverlayVoiceKeySyncDeps> = {}) {
  let metadataRaw: string | undefined;
  let currentNow = Date.parse('2026-12-25T14:00:00.000Z');
  let requestCount = 0;
  let clearedCount = 0;
  const sealedCalls: Array<{ readonly url: string; readonly key: string }> = [];

  const deps: OverlayVoiceKeySyncDeps = {
    isAndroid: () => true,
    isNativeAssistantAvailable: () => true,
    nowMs: () => currentNow,
    getMetadataRaw: () => metadataRaw,
    setMetadataRaw: (val) => {
      metadataRaw = val;
    },
    removeMetadataRaw: () => {
      metadataRaw = undefined;
    },
    ensureSessionLoaded: async () => undefined,
    getAccessToken: () => 'jwt_active_session',
    requestVoiceKey: async () => {
      requestCount += 1;

      return {
        success: true,
        apiKey: `otkv1_test_key_material_${String(requestCount).padStart(20, '0')}`,
        expiresAt: new Date(currentNow + 90 * 24 * 60 * 60 * 1000).toISOString(),
      };
    },
    sealCredential: async (url, key) => {
      sealedCalls.push({ url, key });

      return true;
    },
    clearSealedCredential: async () => {
      clearedCount += 1;
    },
    apiBaseUrl: 'https://api.otakufinance.trade',
    ...overrides,
  };

  return {
    deps,
    getMetadataRaw: () => metadataRaw,
    getRequestCount: () => requestCount,
    getClearedCount: () => clearedCount,
    getSealedCalls: () => sealedCalls,
    advanceMs: (delta: number) => {
      currentNow += delta;
    },
  };
}

describe('overlayVoiceKeySyncCore — invisible AndroidKeyStore voice key lifecycle', () => {
  it('provisions once, seals in AndroidKeyStore, stores only non-secret metadata, and skips while fresh', async () => {
    const harness = createFakeDeps();

    await runOverlayVoiceKeyProvision('WalletA1111111111111111111111111111111111', harness.deps);

    expect(harness.getRequestCount()).toBe(1);
    expect(harness.getSealedCalls().length).toBe(1);
    expect(harness.getSealedCalls()[0]?.url).toBe('https://api.otakufinance.trade');
    expect(harness.getSealedCalls()[0]?.key.startsWith('otkv1_')).toBe(true);

    // Non-secret MMKV metadata MUST NEVER contain the raw otkv1_ secret
    const rawMeta = harness.getMetadataRaw();
    expect(rawMeta).toBeDefined();
    expect(rawMeta?.includes('otkv1_')).toBe(false);

    // Subsequent call within 90d - 14d buffer is a zero-network no-op
    await runOverlayVoiceKeyProvision('WalletA1111111111111111111111111111111111', harness.deps);
    expect(harness.getRequestCount()).toBe(1);
  });

  it('rotates automatically when within the 14-day expiry buffer or when switching wallets', async () => {
    const harness = createFakeDeps();

    await runOverlayVoiceKeyProvision('WalletA1111111111111111111111111111111111', harness.deps);
    expect(harness.getRequestCount()).toBe(1);

    // Switching wallet forces immediate rotation
    await runOverlayVoiceKeyProvision('WalletB2222222222222222222222222222222222', harness.deps);
    expect(harness.getRequestCount()).toBe(2);

    // Advancing past 77 days (< 14-day buffer remaining) forces silent background refresh
    harness.advanceMs(90 * 24 * 60 * 60 * 1000 - OVERLAY_VOICE_KEY_REFRESH_BUFFER_MS + 1000);
    await runOverlayVoiceKeyProvision('WalletB2222222222222222222222222222222222', harness.deps);
    expect(harness.getRequestCount()).toBe(3);
  });

  it('does not cache metadata if AndroidKeyStore sealing fails and wipes both on logout', async () => {
    const failSeal = createFakeDeps({
      sealCredential: async () => false,
    });

    await runOverlayVoiceKeyProvision('WalletA1111111111111111111111111111111111', failSeal.deps);
    expect(failSeal.getMetadataRaw()).toBeUndefined();

    const okHarness = createFakeDeps();
    await runOverlayVoiceKeyProvision('WalletA1111111111111111111111111111111111', okHarness.deps);
    expect(okHarness.getMetadataRaw()).toBeDefined();

    await runClearLocalOverlayVoiceKey(okHarness.deps);
    expect(okHarness.getMetadataRaw()).toBeUndefined();
    expect(okHarness.getClearedCount()).toBe(1);
  });

  it('skips cleanly on non-Android platforms or when no session access token exists', async () => {
    const iosHarness = createFakeDeps({ isAndroid: () => false });
    await runOverlayVoiceKeyProvision('WalletA1111111111111111111111111111111111', iosHarness.deps);
    expect(harnessCountZero(iosHarness.getRequestCount())).toBe(true);

    const loggedOutHarness = createFakeDeps({ getAccessToken: () => null });
    await runOverlayVoiceKeyProvision('WalletA1111111111111111111111111111111111', loggedOutHarness.deps);
    expect(loggedOutHarness.getRequestCount()).toBe(0);
  });
});

function harnessCountZero(count: number): boolean {
  return count === 0;
}
