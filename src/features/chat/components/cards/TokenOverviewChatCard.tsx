import { Ionicons } from '@expo/vector-icons';
import { Canvas, Circle, LinearGradient, Path, vec } from '@shopify/react-native-skia';
import { router } from 'expo-router';
import { memo, useMemo, useState } from 'react';
import { Pressable, StyleSheet, ToastAndroid, useWindowDimensions, View } from 'react-native';

import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';
import { tokenBookmarksService } from '@/services/token/tokenBookmarksService';
import { safeHttpsUrl, type OtakuCard } from '../../domain/structuredOutputSchema';
import {
  ChangeBadge,
  ChatCardSurface,
  safeOpenHttpsUrl,
  StatPill,
  TokenAvatar,
  useCardCurrencyFormatters,
} from './CardPrimitives';

type TokenOverviewCardData = Extract<OtakuCard, { type: 'token_overview' }>;

const CHART_HEIGHT = 140;

function getSecurityBadgeMeta(level: TokenOverviewCardData['securityLevel']) {
  switch (level) {
    case 'verified':
      return { color: '#FFCC00', icon: 'shield-checkmark' as const, defaultLabel: 'Verified crypto token' };
    case 'healthy':
      return { color: '#27C840', icon: 'flash' as const, defaultLabel: 'Healthy trust' };
    case 'fair':
      return { color: '#FFFFFF', icon: 'shield-half' as const, defaultLabel: 'Fair trust' };
    case 'low':
      return { color: '#FEBC2F', icon: 'warning' as const, defaultLabel: 'Low trust' };
    case 'whale':
      return { color: '#0088FF', icon: 'water' as const, defaultLabel: 'Whale activity' };
    case 'rug':
      return { color: '#FF4245', icon: 'alert-circle' as const, defaultLabel: 'Possible rug' };
    default:
      return null;
  }
}

const TokenChartSection = memo(function TokenChartSection({
  points,
  positive,
}: {
  points: NonNullable<TokenOverviewCardData['chartData']>;
  positive: boolean;
}) {
  const { width: windowWidth } = useWindowDimensions();
  const chartWidth = Math.max(240, windowWidth - 72);
  const chartColor = positive ? '#30D158' : '#FF453A';
  const fadeTop = positive ? 'rgba(48, 209, 88, 0.28)' : 'rgba(255, 69, 58, 0.28)';

  const geometry = useMemo(() => {
    if (points.length < 2) {
      return null;
    }

    const values = points.map((p) => p.value);
    const minVal = Math.min(...values);
    const maxVal = Math.max(...values);
    const span = maxVal - minVal || 1;
    const padY = 14;
    const usableH = CHART_HEIGHT - padY * 2;
    const lineCmds: string[] = [];
    const areaCmds: string[] = [];
    let firstX = 4;
    let lastX = chartWidth - 10;
    let lastY = CHART_HEIGHT / 2;

    for (let i = 0; i < points.length; i += 1) {
      const pt = points[i];

      if (pt === undefined) {
        continue;
      }

      const x = Number(((i / (points.length - 1)) * (chartWidth - 16) + 4).toFixed(2));
      const y = Number((padY + (1 - (pt.value - minVal) / span) * usableH).toFixed(2));

      if (i === 0) {
        firstX = x;
        lineCmds.push(`M ${x} ${y}`);
        areaCmds.push(`M ${x} ${CHART_HEIGHT}`);
        areaCmds.push(`L ${x} ${y}`);
      } else {
        lineCmds.push(`L ${x} ${y}`);
        areaCmds.push(`L ${x} ${y}`);
      }

      lastX = x;
      lastY = y;
    }

    areaCmds.push(`L ${lastX} ${CHART_HEIGHT}`);
    areaCmds.push(`L ${firstX} ${CHART_HEIGHT} Z`);

    return {
      linePath: lineCmds.join(' '),
      areaPath: areaCmds.join(' '),
      lastX,
      lastY,
    };
  }, [points, chartWidth]);

  if (geometry === null) {
    return null;
  }

  return (
    <View style={styles.chartSection}>
      <Canvas style={{ width: chartWidth, height: CHART_HEIGHT }}>
        <Path path={geometry.areaPath}>
          <LinearGradient start={vec(0, 0)} end={vec(0, CHART_HEIGHT)} colors={[fadeTop, 'rgba(22, 22, 22, 0)']} />
        </Path>
        <Path
          path={geometry.linePath}
          color={chartColor}
          style="stroke"
          strokeWidth={2}
          strokeCap="round"
          strokeJoin="round"
        />
        <Circle cx={geometry.lastX} cy={geometry.lastY} r={4} color={chartColor} />
      </Canvas>
    </View>
  );
});

/**
 * 1:1 visual parity with `otaku-mobile/components/chat/TokenInfoCard.tsx`
 * + `otaku-web/src/components/chat-cards/TokenOverviewCard.tsx` security badge.
 */
export const TokenOverviewChatCard = memo(function TokenOverviewChatCard({
  card,
}: {
  card: TokenOverviewCardData;
}) {
  const { formatPrice, formatCompact } = useCardCurrencyFormatters();

  const [isBookmarked, setIsBookmarked] = useState(() =>
    tokenBookmarksService.isBookmarked(card.mintAddress),
  );

  const badge = getSecurityBadgeMeta(card.securityLevel);
  const positive = (card.priceChange24h ?? 0) >= 0;

  const auditLabel =
    card.audit === 'pass'
      ? 'Pass'
      : card.audit === 'warn'
        ? 'Warn'
        : card.audit === 'fail'
          ? 'Fail'
          : 'N/A';

  const auditTone =
    card.audit === 'pass'
      ? ('positive' as const)
      : card.audit === 'fail'
        ? ('negative' as const)
        : card.audit === 'warn'
          ? ('warning' as const)
          : ('neutral' as const);

  const handleToggleBookmark = () => {
    const next = tokenBookmarksService.toggleBookmark({
      id: card.mintAddress,
      name: card.name,
      ticker: card.ticker,
      iconUri: safeHttpsUrl(card.logoUrl),
      priceUsd: card.priceUsd ?? 0,
      priceChangePercent: card.priceChange24h ?? 0,
      marketCap: card.marketCapUsd ?? 0,
    });

    setIsBookmarked(next);
    ToastAndroid.show(
      next ? `Saved ${card.ticker}` : `Removed ${card.ticker}`,
      ToastAndroid.SHORT,
    );
  };

  return (
    <ChatCardSurface>
      {/* 1. Chart Section (matches old mobile TokenInfoCard order) */}
      {card.chartData && card.chartData.length >= 2 ? (
        <TokenChartSection points={card.chartData} positive={positive} />
      ) : null}

      {/* 2. Token Header Info (tap opens full TokenDetailsScreen) */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Open ${card.name} details`}
        onPress={() => {
          router.push(`/(app)/token/${encodeURIComponent(card.mintAddress)}`);
        }}
        style={({ pressed }) => [styles.tokenInfoHeader, pressed && styles.pressed]}
      >
        <View style={styles.tokenInfoRow}>
          <TokenAvatar uri={card.logoUrl} label={card.ticker} size={32} />
          <View style={styles.nameWrap}>
            <View style={styles.nameLine}>
              <AppText style={styles.tokenName} numberOfLines={1}>
                {card.name}
              </AppText>
              {card.isVerified ? (
                <Ionicons name="checkmark-circle" size={13} color="#FFCC00" />
              ) : null}
            </View>
            <AppText style={styles.tokenTicker}>{card.ticker}</AppText>
          </View>
        </View>

        <View style={styles.priceContainer}>
          <AppText style={styles.priceText}>{formatPrice(card.priceUsd)}</AppText>
          <ChangeBadge value={card.priceChange24h} />
        </View>
      </Pressable>

      {/* Optional otaku-web SecurityBadge pill */}
      {badge !== null ? (
        <View style={styles.securityPill}>
          <Ionicons name={badge.icon} size={14} color={badge.color} />
          <AppText style={styles.securityLabel} numberOfLines={1}>
            {card.securityLabel ?? badge.defaultLabel}
          </AppText>
        </View>
      ) : null}

      {/* 3. Exact 3x3 Stats Grid matching old mobile TokenInfoCard */}
      <View style={styles.statsGrid}>
        <View style={styles.statsRow}>
          <StatPill label="Mcap" value={formatCompact(card.marketCapUsd)} />
          <StatPill label="Liq" value={formatCompact(card.liquidityUsd)} />
          <StatPill label="Vol" value={formatCompact(card.volume24hUsd)} />
        </View>

        <View style={styles.statsRow}>
          <StatPill label="Dex" value={card.dexPaid ?? 'N/A'} />
          <StatPill label="Insider" value={card.insidersPct ?? 'N/A'} />
          <StatPill label="Dev" value={card.devHoldingsPct ?? 'N/A'} />
        </View>

        <View style={styles.statsRow}>
          <StatPill label="Top 10" value={card.top10HoldersPct ?? 'N/A'} />
          <StatPill label="Holders" value={card.holderCount ?? 'N/A'} />
          <StatPill label="Audit" value={auditLabel} tone={auditTone} />
        </View>
      </View>

      {/* 4. Exact Actions Row matching old mobile TokenInfoCard */}
      <View style={styles.actionsRow}>
        {safeHttpsUrl(card.websiteUrl) ? (
          <Pressable
            accessibilityLabel="Open website"
            onPress={() => {
              void safeOpenHttpsUrl(card.websiteUrl);
            }}
            style={styles.actionBtn}
          >
            <Ionicons name="globe-outline" size={18} color="rgba(255, 255, 255, 0.65)" />
          </Pressable>
        ) : null}

        {safeHttpsUrl(card.telegramUrl) ? (
          <Pressable
            accessibilityLabel="Open Telegram"
            onPress={() => {
              void safeOpenHttpsUrl(card.telegramUrl);
            }}
            style={styles.actionBtn}
          >
            <Ionicons name="paper-plane-outline" size={18} color="rgba(255, 255, 255, 0.65)" />
          </Pressable>
        ) : null}

        {safeHttpsUrl(card.twitterUrl) ? (
          <Pressable
            accessibilityLabel="Open X profile"
            onPress={() => {
              void safeOpenHttpsUrl(card.twitterUrl);
            }}
            style={styles.actionBtn}
          >
            <Ionicons name="logo-twitter" size={18} color="rgba(255, 255, 255, 0.65)" />
          </Pressable>
        ) : null}

        <Pressable
          accessibilityLabel={isBookmarked ? 'Remove bookmark' : 'Bookmark token'}
          onPress={handleToggleBookmark}
          style={[styles.actionBtn, isBookmarked && styles.actionBtnSaved]}
        >
          <Ionicons
            name={isBookmarked ? 'bookmark' : 'bookmark-outline'}
            size={18}
            color={isBookmarked ? '#FF4B4B' : 'rgba(255, 255, 255, 0.65)'}
          />
        </Pressable>

        <Pressable
          accessibilityLabel={`Get ${card.ticker}`}
          onPress={() => {
            const isSol =
              card.mintAddress === 'So11111111111111111111111111111111111111112' ||
              card.ticker.replace(/^\$/u, '').toUpperCase() === 'SOL';

            router.push({
              pathname: '/(app)/swap',
              params: isSol
                ? { inputToken: 'SOL', outputToken: 'USDC' }
                : {
                    inputToken: 'SOL',
                    outputMint: card.mintAddress,
                    outputSymbol: card.ticker,
                    outputName: card.name,
                    outputIconUrl: card.logoUrl ?? '',
                    outputPriceUsd:
                      card.priceUsd !== null && card.priceUsd > 0 ? String(card.priceUsd) : '',
                  },
            } as never);
          }}
          style={({ pressed }) => [styles.actionBtnPrimary, pressed && styles.pressed]}
        >
          <Ionicons name="wallet-outline" size={17} color="#FFFFFF" />
          <AppText style={styles.actionBtnText}>Get</AppText>
        </Pressable>
      </View>
    </ChatCardSurface>
  );
});

const styles = StyleSheet.create({
  chartSection: {
    height: CHART_HEIGHT,
    borderRadius: 16,
    backgroundColor: '#161616',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tokenInfoHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 4,
    gap: 10,
  },
  tokenInfoRow: {
    flex: 1,
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    minWidth: 0,
  },
  nameWrap: {
    flex: 1,
    minWidth: 0,
  },
  nameLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  tokenName: {
    color: 'rgba(255, 255, 255, 0.72)',
    fontSize: 12.5,
    fontFamily: Fonts.regular,
    flexShrink: 1,
  },
  tokenTicker: {
    color: 'rgba(255, 255, 255, 0.45)',
    fontSize: 10.5,
    fontFamily: Fonts.regular,
  },
  priceContainer: {
    alignItems: 'flex-end',
  },
  priceText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontFamily: Fonts.medium,
  },
  securityPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderRadius: 100,
  },
  securityLabel: {
    color: '#FFFFFF',
    fontSize: 12,
    fontFamily: Fonts.regular,
  },
  statsGrid: {
    gap: 8,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  actionBtn: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: '#252525',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtnSaved: {
    backgroundColor: 'rgba(255, 75, 75, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(255, 75, 75, 0.35)',
  },
  actionBtnPrimary: {
    flex: 1,
    height: 40,
    borderRadius: 14,
    backgroundColor: '#FF4B4B',
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  actionBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontFamily: Fonts.medium,
  },
  pressed: {
    opacity: 0.78,
  },
});
