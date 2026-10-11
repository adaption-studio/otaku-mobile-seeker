import { beforeAll, describe, expect, it, mock } from 'bun:test';
import type { NetInfoState } from '@react-native-community/netinfo';

mock.module('@react-native-community/netinfo', () => ({
  default: {
    addEventListener: () => () => {},
    fetch: () => Promise.resolve({ isConnected: true, isInternetReachable: true }),
  },
}));

mock.module('react-native', () => ({
  NativeModules: {},
  Platform: { OS: 'android' },
}));

function createFixture(
  type: 'none' | 'wifi' | 'cellular' | 'unknown',
  isConnected: boolean | null,
  isInternetReachable: boolean | null,
): NetInfoState {
  // SAFETY: Fixture matches NetInfoState interface for unit testing
  return {
    type,
    isConnected,
    isInternetReachable,
    details: null,
  } as NetInfoState;
}

describe('hasInternetConnectivity', () => {
  let hasInternetConnectivity: typeof import('@/services/network/connectivityAdapter').hasInternetConnectivity;

  beforeAll(async () => {
    const mod = await import('@/services/network/connectivityAdapter');
    hasInternetConnectivity = mod.hasInternetConnectivity;
  });

  it('returns false when state is null', () => {
    expect(hasInternetConnectivity(null)).toBe(false);
  });

  it('returns false when isConnected is false', () => {
    const state = createFixture('none', false, false);
    expect(hasInternetConnectivity(state)).toBe(false);
  });

  it('returns false when isConnected is true but isInternetReachable is false', () => {
    const state = createFixture('wifi', true, false);
    expect(hasInternetConnectivity(state)).toBe(false);
  });

  it('returns true when isInternetReachable is true', () => {
    const state = createFixture('wifi', true, true);
    expect(hasInternetConnectivity(state)).toBe(true);
  });

  it('falls back to isConnected when isInternetReachable is null (initial probe)', () => {
    const connectedState = createFixture('cellular', true, null);
    expect(hasInternetConnectivity(connectedState)).toBe(true);

    const disconnectedState = createFixture('none', false, null);
    expect(hasInternetConnectivity(disconnectedState)).toBe(false);
  });
});
