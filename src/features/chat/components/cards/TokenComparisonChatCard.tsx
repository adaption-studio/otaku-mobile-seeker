import { router } from 'expo-router';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';
import type { OtakuCard } from '../../domain/structuredOutputSchema';
import {
  ChangeBadge,
  ChatCardSurface,
  PrimaryCardButton,
  TokenAvatar,
  useCardCurrencyFormatters,
  WebCardHeader,
} from './CardPrimitives';

type TokenComparisonCardData = Extract<OtakuCard, { type: 'token_comparison' }>;

/**
 * Matches `otaku-web/src/components/chat-cards/TokenComparisonCard.tsx`:
 * Title + vs pill + green Leader pill, 2-col hero cards, metrics table, Summary, dual Trade CTAs.
 */
export const TokenComparisonChatCard = memo(function TokenComparisonChatCard({
  card,
}: {
  card: TokenComparisonCardData;
}) {
  const { formatPrice, formatCompact } = useCardCurrencyFormatters();
  const tokens = [card.tokenA, card.tokenB] as const;

  const pills = [
    { label: `$${card.tokenA.ticker} vs $${card.tokenB.ticker}` },
    ...(card.winnerTicker
      ? [{ label: `Leader: $${card.winnerTicker}`, tone: 'green' as const }]
      : []),
  ];

  return (
    <ChatCardSurface>
      <WebCardHeader title="Token Comparison & Metrics" pills={pills} />

      <View style={styles.heroRow}>
        {tokens.map((tok) => (
          <Pressable
            key={tok.mintAddress}
            onPress={() => router.push(`/(app)/token/${encodeURIComponent(tok.mintAddress)}`)}
            style={({ pressed }) => [styles.heroCol, pressed && styles.pressed]}
          >
            <View style={styles.heroTop}>
              <TokenAvatar uri={tok.logoUrl} label={tok.ticker} size={28} />
              <AppText style={styles.heroTicker} numberOfLines={1}>
                ${tok.ticker}
              </AppText>
            </View>
            <AppText style={styles.heroPrice}>{formatPrice(tok.priceUsd)}</AppText>
            <ChangeBadge value={tok.priceChange24h} />
            <AppText style={styles.heroMcap}>MCap {formatCompact(tok.marketCapUsd)}</AppText>
          </Pressable>
        ))}
      </View>

      <View style={styles.tableBox}>
        <View style={styles.tableRow}>
          <AppText style={styles.tableLabel}>24h Volume</AppText>
          <AppText style={styles.tableVal}>{formatCompact(card.tokenA.volume24hUsd)}</AppText>
          <AppText style={styles.tableVal}>{formatCompact(card.tokenB.volume24hUsd)}</AppText>
        </View>
        <View style={styles.tableRow}>
          <AppText style={styles.tableLabel}>Liquidity</AppText>
          <AppText style={styles.tableVal}>{formatCompact(card.tokenA.liquidityUsd)}</AppText>
          <AppText style={styles.tableVal}>{formatCompact(card.tokenB.liquidityUsd)}</AppText>
        </View>
        <View style={styles.tableRow}>
          <AppText style={styles.tableLabel}>Holders</AppText>
          <AppText style={styles.tableVal}>{card.tokenA.holderCount ?? 'N/A'}</AppText>
          <AppText style={styles.tableVal}>{card.tokenB.holderCount ?? 'N/A'}</AppText>
        </View>
        <View style={styles.tableRow}>
          <AppText style={styles.tableLabel}>Audit</AppText>
          <AppText style={styles.tableVal}>{(card.tokenA.audit ?? 'N/A').toUpperCase()}</AppText>
          <AppText style={styles.tableVal}>{(card.tokenB.audit ?? 'N/A').toUpperCase()}</AppText>
        </View>
      </View>

      <View style={styles.verdictBox}>
        <AppText style={styles.verdictText}>Summary: {card.verdict}</AppText>
      </View>

      <View style={styles.ctaRow}>
        <PrimaryCardButton
          label={`Trade $${card.tokenA.ticker.replace(/^\$/u, '')}`}
          tone="neutral"
          onPress={() => {
            const isSol =
              card.tokenA.mintAddress === 'So11111111111111111111111111111111111111112' ||
              card.tokenA.ticker.replace(/^\$/u, '').toUpperCase() === 'SOL';

            router.push({
              pathname: '/(app)/swap',
              params: isSol
                ? { inputToken: 'SOL', outputToken: 'USDC' }
                : {
                    inputToken: 'SOL',
                    outputMint: card.tokenA.mintAddress,
                    outputSymbol: card.tokenA.ticker,
                    outputName: card.tokenA.name,
                    outputIconUrl: card.tokenA.logoUrl ?? '',
                    outputPriceUsd:
                      card.tokenA.priceUsd !== null && card.tokenA.priceUsd > 0
                        ? String(card.tokenA.priceUsd)
                        : '',
                  },
            } as never);
          }}
        />
        <PrimaryCardButton
          label={`Trade $${card.tokenB.ticker.replace(/^\$/u, '')}`}
          tone="red"
          onPress={() => {
            const isSol =
              card.tokenB.mintAddress === 'So11111111111111111111111111111111111111112' ||
              card.tokenB.ticker.replace(/^\$/u, '').toUpperCase() === 'SOL';

            router.push({
              pathname: '/(app)/swap',
              params: isSol
                ? { inputToken: 'SOL', outputToken: 'USDC' }
                : {
                    inputToken: 'SOL',
                    outputMint: card.tokenB.mintAddress,
                    outputSymbol: card.tokenB.ticker,
                    outputName: card.tokenB.name,
                    outputIconUrl: card.tokenB.logoUrl ?? '',
                    outputPriceUsd:
                      card.tokenB.priceUsd !== null && card.tokenB.priceUsd > 0
                        ? String(card.tokenB.priceUsd)
                        : '',
                  },
            } as never);
          }}
        />
      </View>
    </ChatCardSurface>
  );
});

const styles = StyleSheet.create({
  heroRow: {
    flexDirection: 'row',
    gap: 8,
  },
  heroCol: {
    flex: 1,
    backgroundColor: '#252525',
    borderRadius: 14,
    padding: 12,
    gap: 5,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  heroTicker: {
    fontFamily: Fonts.medium,
    fontSize: 14.5,
    color: '#FFFFFF',
  },
  heroPrice: {
    fontFamily: Fonts.medium,
    fontSize: 15,
    color: '#FFFFFF',
  },
  heroMcap: {
    fontFamily: Fonts.regular,
    fontSize: 11.5,
    color: 'rgba(255, 255, 255, 0.58)',
  },
  tableBox: {
    backgroundColor: '#252525',
    borderRadius: 14,
    padding: 10,
    gap: 8,
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  tableLabel: {
    flex: 1,
    fontFamily: Fonts.regular,
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.58)',
  },
  tableVal: {
    flex: 1,
    textAlign: 'right',
    fontFamily: Fonts.medium,
    fontSize: 12,
    color: '#FFFFFF',
  },
  verdictBox: {
    backgroundColor: '#252525',
    borderRadius: 14,
    padding: 10,
  },
  verdictText: {
    fontFamily: Fonts.regular,
    fontSize: 12.5,
    lineHeight: 18,
    color: 'rgba(255, 255, 255, 0.88)',
  },
  ctaRow: {
    flexDirection: 'row',
    gap: 8,
  },
  pressed: {
    opacity: 0.78,
  },
});
