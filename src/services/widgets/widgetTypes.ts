export type WidgetMarketSource = 'bookmarked' | 'stocks' | 'memes';

export type WidgetThemePreference = 'auto' | 'light' | 'dark';

export type WidgetTokenRow = {
  readonly id: string;
  readonly symbol: string;
  readonly name: string;
  readonly priceText: string;
  readonly changeText: string;
  readonly isPositive: boolean;
  readonly deepLink: string;
};

export type OtakuMarketWidgetProps = {
  readonly title: string;
  readonly themeMode: WidgetThemePreference;
  readonly actionLabel: string;
  readonly actionUrl: string;
  readonly emptyTitle: string;
  readonly emptySubtitle: string;
  readonly items: readonly WidgetTokenRow[];
};

export const WIDGET_NAME = 'OtakuMarketWidget';

export const WIDGET_SOURCE_OPTIONS: ReadonlyArray<{
  readonly value: WidgetMarketSource;
  readonly title: string;
  readonly subtitle: string;
}> = [
  {
    value: 'bookmarked',
    title: 'Bookmarked',
    subtitle: 'Your starred tokens from Otaku',
  },
  {
    value: 'stocks',
    title: 'Top Stocks',
    subtitle: 'Tokenized equities & ETFs',
  },
  {
    value: 'memes',
    title: 'Top Memes',
    subtitle: 'Trending Solana meme tokens',
  },
];

export const WIDGET_THEME_OPTIONS: ReadonlyArray<{
  readonly value: WidgetThemePreference;
  readonly title: string;
  readonly subtitle: string;
}> = [
  {
    value: 'auto',
    title: 'Auto (System)',
    subtitle: 'Follow device light or dark mode',
  },
  {
    value: 'light',
    title: 'Light',
    subtitle: 'Always use light widget card',
  },
  {
    value: 'dark',
    title: 'Dark',
    subtitle: 'Always use dark Otaku card',
  },
];
