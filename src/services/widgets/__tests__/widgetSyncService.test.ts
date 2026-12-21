import { describe, expect, it, mock } from 'bun:test';

mock.module('@/services/storage/nonSecretStorage', () => ({
  nonSecretStorage: {
    getString: () => undefined,
    setString: () => {},
    getBoolean: () => undefined,
    setBoolean: () => {},
    delete: () => {},
  },
}));

mock.module('@/services/api/apiClient', () => ({
  apiClient: {
    request: async () => ({ data: [] }),
  },
}));

mock.module('../OtakuMarketWidget', () => ({
  default: {
    updateSnapshot: () => {},
    reload: () => {},
  },
}));

const { parseWidgetSource, parseWidgetTheme } = await import('../widgetPreferences');

const {
  buildTokenDeepLink,
  buildWidgetSnapshotProps,
  formatWidgetChange,
  formatWidgetPrice,
} = await import('../widgetSyncService');

describe('widget preferences & snapshot builder', () => {
  it('validates widget source and theme preferences against strict allowlists', () => {
    expect(parseWidgetSource('bookmarked')).toBe('bookmarked');
    expect(parseWidgetSource('stocks')).toBe('stocks');
    expect(parseWidgetSource('memes')).toBe('memes');
    expect(parseWidgetSource('invalid-source')).toBe('memes');
    expect(parseWidgetSource(undefined)).toBe('memes');

    expect(parseWidgetTheme('auto')).toBe('auto');
    expect(parseWidgetTheme('light')).toBe('light');
    expect(parseWidgetTheme('dark')).toBe('dark');
    expect(parseWidgetTheme('rainbow')).toBe('auto');
  });

  it('formats widget prices and percent changes cleanly', () => {
    expect(formatWidgetPrice(50935.33)).toBe('$50,935.33');
    expect(formatWidgetPrice(156.67)).toBe('$156.67');
    expect(formatWidgetPrice(0.0425)).toBe('$0.0425');
    expect(formatWidgetPrice(0.000123)).toBe('$0.000123');
    expect(formatWidgetPrice(Number.NaN)).toBe('$0.00');

    expect(formatWidgetChange(4.82)).toBe('+4.82%');
    expect(formatWidgetChange(-11.74)).toBe('-11.74%');
  });

  it('sanitizes deep links to prevent scheme or path injection', () => {
    expect(buildTokenDeepLink('So11111111111111111111111111111111111111112')).toBe(
      'otakufinance://token/So11111111111111111111111111111111111111112',
    );
    expect(buildTokenDeepLink('../../evil?redirect=https://attacker.tld')).toBe(
      'otakufinance://discover',
    );
    expect(buildTokenDeepLink('javascript:alert(1)')).toBe('otakufinance://discover');
  });

  it('builds a bounded widget snapshot with theme and formatted rows', () => {
    const props = buildWidgetSnapshotProps({
      source: 'stocks',
      themeMode: 'light',
      tokens: [
        {
          id: 'NVDA',
          symbol: '$NVDA',
          name: 'NVIDIA Corporation',
          priceUsd: 156.67,
          priceChangePercent: 4.12,
        },
        {
          id: 'MSFT',
          symbol: 'MSFT',
          name: 'Microsoft Corporation',
          priceUsd: 475.46,
          priceChangePercent: -11.74,
        },
      ],
    });

    expect(props.title).toBe('Top Stocks');
    expect(props.themeMode).toBe('light');
    expect(props.items).toHaveLength(2);
    expect(props.items[0]).toEqual({
      id: 'NVDA',
      symbol: 'NVDA',
      name: 'NVIDIA Corporation',
      priceText: '$156.67',
      changeText: '+4.12%',
      isPositive: true,
      deepLink: 'otakufinance://token/NVDA',
    });
    expect(props.items[1]?.isPositive).toBe(false);
    expect(props.items[1]?.changeText).toBe('-11.74%');
  });
});
