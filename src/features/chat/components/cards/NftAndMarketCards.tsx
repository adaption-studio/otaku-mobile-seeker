import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';
import { safeHttpsUrl, type OtakuCard } from '../../domain/structuredOutputSchema';
import {
  ChangeBadge,
  ChatCardSurface,
  PrimaryCardButton,
  safeOpenHttpsUrl,
  StatPill,
  TokenAvatar,
  useCardCurrencyFormatters,
  WebCardHeader,
} from './CardPrimitives';

type NftCollectionCardData = Extract<OtakuCard, { type: 'nft_collection' }>;

type NftItemCardData = Extract<OtakuCard, { type: 'nft_item' }>;

type SwapPreviewCardData = Extract<OtakuCard, { type: 'swap_preview' }>;

type PredictionMarketCardData = Extract<OtakuCard, { type: 'prediction_market' }>;

type PerpMarketCardData = Extract<OtakuCard, { type: 'perp_market' }>;

export const NftCollectionChatCard = memo(function NftCollectionChatCard({
  card,
}: {
  card: NftCollectionCardData;
}) {
  const safeBanner = safeHttpsUrl(card.bannerUrl);
  const { formatPrice, formatCompact } = useCardCurrencyFormatters();

  return (
    <ChatCardSurface>
      {safeBanner ? (
        <Image source={{ uri: safeBanner }} style={styles.banner} contentFit="cover" cachePolicy="memory-disk" />
      ) : null}

      <View style={styles.rowBetween}>
        <View style={styles.identity}>
          <TokenAvatar uri={card.iconUrl} label={card.name} size={42} />
          <View style={styles.flexCol}>
            <AppText style={styles.title} numberOfLines={1}>
              {card.name}
            </AppText>
            <AppText style={styles.subtitle}>
              Floor {card.floorPriceSol !== null ? `${card.floorPriceSol.toFixed(2)} SOL` : 'N/A'}
            </AppText>
          </View>
        </View>
        <ChangeBadge value={card.floorChange24hPct} />
      </View>

      <View style={styles.statsRow}>
        <StatPill label="Floor" value={formatPrice(card.floorPriceUsd)} />
        <StatPill label="24h Vol" value={formatCompact(card.volume24hUsd)} />
        <StatPill label="Items" value={card.totalSupply !== null ? card.totalSupply.toLocaleString() : 'N/A'} />
      </View>

      {card.collectionSlug ? (
        <PrimaryCardButton
          label="Open on Magic Eden"
          tone="neutral"
          icon="open-outline"
          onPress={() => {
            void safeOpenHttpsUrl(
              `https://magiceden.io/marketplace/${encodeURIComponent(card.collectionSlug ?? '')}`,
            );
          }}
        />
      ) : null}
    </ChatCardSurface>
  );
});

export const NftItemChatCard = memo(function NftItemChatCard({
  card,
}: {
  card: NftItemCardData;
}) {
  const safeImg = safeHttpsUrl(card.imageUrl);
  const { formatPrice } = useCardCurrencyFormatters();

  return (
    <ChatCardSurface>
      {safeImg ? (
        <Image source={{ uri: safeImg }} style={styles.nftArt} contentFit="cover" cachePolicy="memory-disk" />
      ) : null}

      <View style={styles.rowBetween}>
        <View style={styles.identity}>
          <TokenAvatar uri={card.collectionIconUrl} label={card.collectionName} size={28} />
          <View style={styles.flexCol}>
            <AppText style={styles.title} numberOfLines={1}>
              {card.name}
            </AppText>
            <AppText style={styles.subtitle} numberOfLines={1}>
              {card.collectionName}
            </AppText>
          </View>
        </View>

        <View style={styles.alignEnd}>
          <AppText style={styles.title}>
            {card.floorPriceSol !== null ? `${card.floorPriceSol.toFixed(2)} SOL` : 'NFT'}
          </AppText>
          {card.floorPriceUsd !== null ? (
            <AppText style={styles.subtitle}>Floor {formatPrice(card.floorPriceUsd)}</AppText>
          ) : null}
        </View>
      </View>

      <PrimaryCardButton
        label="Open on Magic Eden"
        tone="neutral"
        icon="open-outline"
        onPress={() => {
          void safeOpenHttpsUrl(
            `https://magiceden.io/item-details/${encodeURIComponent(card.mintAddress)}`,
          );
        }}
      />
    </ChatCardSurface>
  );
});

/**
 * Matches `otaku-web/src/components/chat-cards/SwapPreviewCard.tsx`:
 * Title + pair pill + green Best Route pill, From/To boxes with circular arrow divider, details grid.
 */
export const SwapPreviewChatCard = memo(function SwapPreviewChatCard({
  card,
}: {
  card: SwapPreviewCardData;
}) {
  return (
    <ChatCardSurface>
      <WebCardHeader
        title="Swap Order Preview"
        pills={[
          { label: `$${card.inputSymbol} → $${card.outputSymbol}` },
          { label: `Best Route: ${card.routeLabel ?? 'Jupiter'}`, tone: 'green' },
        ]}
      />

      <View style={styles.swapStack}>
        <View style={styles.swapLegBox}>
          <View style={styles.rowBetween}>
            <View style={styles.identity}>
              <TokenAvatar uri={card.inputLogoUrl} label={card.inputSymbol} size={28} />
              <AppText style={styles.subtitle}>You pay</AppText>
            </View>
            <AppText style={styles.title}>
              {card.inputAmount} {card.inputSymbol}
            </AppText>
          </View>
        </View>

        <View style={styles.swapArrowCircle}>
          <Ionicons name="arrow-down" size={14} color="#FFFFFF" />
        </View>

        <View style={styles.swapLegBox}>
          <View style={styles.rowBetween}>
            <View style={styles.identity}>
              <TokenAvatar uri={card.outputLogoUrl} label={card.outputSymbol} size={28} />
              <AppText style={styles.subtitle}>You receive</AppText>
            </View>
            <AppText style={styles.greenAmount}>
              {card.estimatedOutputAmount} {card.outputSymbol}
            </AppText>
          </View>
        </View>
      </View>

      <View style={styles.statsRow}>
        <StatPill label="Rate" value={card.rateLabel ?? 'Market'} />
        <StatPill label="Slippage" value={`${(card.slippageBps / 100).toFixed(2)}%`} />
        <StatPill label="Fee" value={card.networkFeeLabel ?? 'Sponsored'} />
      </View>

      <PrimaryCardButton
        label="Confirm Swap"
        tone="green"
        icon="swap-horizontal"
        onPress={() => {
          router.push({
            pathname: '/(app)/swap',
            params: {
              inputMint: card.inputMint,
              inputSymbol: card.inputSymbol,
              inputIconUrl: card.inputLogoUrl ?? '',
              initialAmount: card.inputAmount,
              outputMint: card.outputMint,
              outputSymbol: card.outputSymbol,
              outputIconUrl: card.outputLogoUrl ?? '',
            },
          } as never);
        }}
      />
    </ChatCardSurface>
  );
});

function normalizeDisplayPercent(raw: number): number {
  if (!Number.isFinite(raw) || raw < 0) {
    return 0;
  }

  // Guard against legacy cached cards that stored micro-USD * 100 (e.g. 45000000 -> 45).
  const scaled = raw > 100 ? raw / 1_000_000 : raw;

  return Math.max(0, Math.min(100, Math.round(scaled)));
}

export const PredictionMarketChatCard = memo(function PredictionMarketChatCard({
  card,
}: {
  card: PredictionMarketCardData;
}) {
  return (
    <ChatCardSurface>
      <Pressable
        onPress={() => router.push(`/(app)/predict/${encodeURIComponent(card.eventId)}`)}
        style={styles.identity}
      >
        <TokenAvatar uri={card.imageUrl} label={card.title} size={42} />
        <View style={styles.flexCol}>
          <AppText style={styles.title} numberOfLines={2}>
            {card.title}
          </AppText>
          <AppText style={styles.subtitle}>
            {card.isLive ? 'LIVE • ' : ''}
            {card.category.toUpperCase()} • {card.volumeUsd} Vol
          </AppText>
        </View>
      </Pressable>

      <View style={styles.outcomeList}>
        {card.outcomes.slice(0, 4).map((outcome) => {
          const probPct = normalizeDisplayPercent(outcome.probabilityPct);
          const yesCents = normalizeDisplayPercent(outcome.yesCents);

          return (
            <Pressable
              key={outcome.marketId}
              onPress={() => router.push(`/(app)/predict/${encodeURIComponent(card.eventId)}`)}
              style={styles.outcomeRow}
            >
              <AppText style={styles.outcomeName} numberOfLines={1}>
                {outcome.name}
              </AppText>
              <View style={styles.outcomeOdds}>
                <AppText style={styles.probText}>{probPct}%</AppText>
                <View style={styles.yesPill}>
                  <AppText style={styles.yesText}>Yes {yesCents}¢</AppText>
                </View>
              </View>
            </Pressable>
          );
        })}
      </View>

      <PrimaryCardButton
        label="Open Market"
        tone="neutral"
        icon="trending-up-outline"
        onPress={() => {
          router.push(`/(app)/predict/${encodeURIComponent(card.eventId)}`);
        }}
      />
    </ChatCardSurface>
  );
});

export const PerpMarketChatCard = memo(function PerpMarketChatCard({
  card,
}: {
  card: PerpMarketCardData;
}) {
  const { formatPrice, formatCompact } = useCardCurrencyFormatters();

  return (
    <ChatCardSurface>
      <WebCardHeader
        title="Phoenix Perpetuals"
        pills={[{ label: card.maxLeverage !== null ? `${card.maxLeverage}x Max` : card.marketSymbol }]}
      />

      <View style={styles.rowBetween}>
        <View style={styles.identity}>
          <TokenAvatar uri={card.logoUrl} label={card.baseSymbol} size={34} />
          <View style={styles.flexCol}>
            <AppText style={styles.title}>{card.marketSymbol}</AppText>
            <AppText style={styles.subtitle}>{card.baseSymbol}-USDC Perp</AppText>
          </View>
        </View>

        <View style={styles.alignEnd}>
          <AppText style={styles.title}>{formatPrice(card.markPriceUsd)}</AppText>
          <ChangeBadge value={card.change24hPct} />
        </View>
      </View>

      <View style={styles.statsRow}>
        <StatPill
          label="Funding"
          value={card.fundingRatePct !== null ? `${card.fundingRatePct.toFixed(4)}%` : 'N/A'}
        />
        <StatPill label="Open Interest" value={formatCompact(card.openInterestUsd)} />
      </View>

      <View style={styles.ctaRow}>
        <PrimaryCardButton
          label={`Long ${card.baseSymbol}`}
          tone="green"
          onPress={() => {
            router.push(`/(app)/perp/${encodeURIComponent(card.marketSymbol)}`);
          }}
        />
        <PrimaryCardButton
          label={`Short ${card.baseSymbol}`}
          tone="red"
          onPress={() => {
            router.push(`/(app)/perp/${encodeURIComponent(card.marketSymbol)}`);
          }}
        />
      </View>
    </ChatCardSurface>
  );
});

const styles = StyleSheet.create({
  banner: {
    width: '100%',
    height: 82,
    borderRadius: 14,
    backgroundColor: '#252525',
  },
  nftArt: {
    width: '100%',
    height: 210,
    borderRadius: 16,
    backgroundColor: '#252525',
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  identity: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minWidth: 0,
  },
  flexCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  alignEnd: {
    alignItems: 'flex-end',
    gap: 2,
  },
  title: {
    fontFamily: Fonts.medium,
    fontSize: 14.5,
    color: '#FFFFFF',
  },
  subtitle: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.58)',
  },
  statsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  swapStack: {
    gap: 6,
    position: 'relative',
  },
  swapLegBox: {
    backgroundColor: '#252525',
    borderRadius: 14,
    padding: 12,
  },
  swapArrowCircle: {
    alignSelf: 'center',
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#1E1E1E',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: -11,
    zIndex: 2,
  },
  greenAmount: {
    fontFamily: Fonts.medium,
    fontSize: 14.5,
    color: '#27C840',
  },
  outcomeList: {
    gap: 6,
  },
  outcomeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#252525',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 8,
  },
  outcomeName: {
    flex: 1,
    fontFamily: Fonts.medium,
    fontSize: 13,
    color: '#FFFFFF',
  },
  outcomeOdds: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  probText: {
    fontFamily: Fonts.medium,
    fontSize: 13,
    color: '#FFFFFF',
  },
  yesPill: {
    backgroundColor: 'rgba(39, 200, 64, 0.16)',
    borderRadius: 100,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  yesText: {
    fontFamily: Fonts.medium,
    fontSize: 11.5,
    color: '#27C840',
  },
  ctaRow: {
    flexDirection: 'row',
    gap: 8,
  },
});
