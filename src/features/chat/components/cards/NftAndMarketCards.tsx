import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { memo, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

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
import { NftLightboxModal, type NftLightboxEntry } from './NftLightboxModal';

type NftCollectionCardData = Extract<OtakuCard, { type: 'nft_collection' }>;

type NftItemCardData = Extract<OtakuCard, { type: 'nft_item' }>;

type NftGalleryCardData = Extract<OtakuCard, { type: 'nft_gallery' }>;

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
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const lightboxItems = useMemo<readonly NftLightboxEntry[]>(
    () => [
      {
        name: card.name,
        mintAddress: card.mintAddress,
        imageUrl: card.imageUrl,
        attributes: card.attributes,
      },
    ],
    [card.attributes, card.imageUrl, card.mintAddress, card.name],
  );

  const previewTraits = card.attributes?.slice(0, 3) ?? [];

  return (
    <ChatCardSurface>
      {safeImg ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`View ${card.name} full size`}
          onPress={() => setLightboxOpen(true)}
          style={({ pressed }) => [styles.nftArtFrame, pressed && styles.pressedScale]}
        >
          <Image
            source={{ uri: safeImg }}
            style={styles.nftArtImage}
            contentFit="contain"
            cachePolicy="memory-disk"
          />
          <View pointerEvents="none" style={styles.expandBadge}>
            <Ionicons name="expand-outline" size={14} color="#FFFFFF" />
          </View>
        </Pressable>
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

      {previewTraits.length > 0 ? (
        <View style={styles.traitChipRow}>
          {previewTraits.map((trait) => (
            <View key={`${trait.traitType}:${trait.value}`} style={styles.traitChip}>
              <AppText style={styles.traitChipText} numberOfLines={1}>
                {trait.value}
              </AppText>
            </View>
          ))}
        </View>
      ) : null}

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

      <NftLightboxModal
        visible={lightboxOpen}
        collectionName={card.collectionName}
        floorPriceSol={card.floorPriceSol}
        floorPriceUsd={card.floorPriceUsd}
        items={lightboxItems}
        initialIndex={0}
        onClose={() => setLightboxOpen(false)}
      />
    </ChatCardSurface>
  );
});

export const NftGalleryChatCard = memo(function NftGalleryChatCard({
  card,
}: {
  card: NftGalleryCardData;
}) {
  const { formatPrice } = useCardCurrencyFormatters();
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  return (
    <ChatCardSurface>
      <View style={styles.rowBetween}>
        <View style={styles.identity}>
          <TokenAvatar uri={card.collectionIconUrl} label={card.collectionName} size={32} />
          <View style={styles.flexCol}>
            <AppText style={styles.title} numberOfLines={1}>
              {card.collectionName}
            </AppText>
            <AppText style={styles.subtitle} numberOfLines={1}>
              {card.floorPriceSol !== null
                ? `Floor ${card.floorPriceSol.toFixed(2)} SOL${
                    card.floorPriceUsd !== null ? ` · ${formatPrice(card.floorPriceUsd)}` : ''
                  }`
                : 'Solana NFT Collection'}
            </AppText>
          </View>
        </View>

        <View style={styles.galleryCountPill}>
          <AppText style={styles.galleryCountText}>{card.items.length} NFTs</AppText>
        </View>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={GALLERY_TILE_WIDTH + GALLERY_TILE_GAP}
        decelerationRate="fast"
        contentContainerStyle={styles.galleryScrollContent}
      >
        {card.items.map((item, idx) => {
          const itemImg = safeHttpsUrl(item.imageUrl);
          const leadTrait = item.attributes[0];

          return (
            <Pressable
              key={item.mintAddress}
              accessibilityRole="button"
              accessibilityLabel={`View ${item.name} full size`}
              onPress={() => setLightboxIndex(idx)}
              style={({ pressed }) => [styles.galleryTile, pressed && styles.pressedScale]}
            >
              <View style={styles.galleryArtFrame}>
                {itemImg ? (
                  <Image
                    source={{ uri: itemImg }}
                    style={styles.nftArtImage}
                    contentFit="contain"
                    cachePolicy="memory-disk"
                  />
                ) : (
                  <Ionicons name="image-outline" size={28} color="rgba(255, 255, 255, 0.3)" />
                )}
                <View pointerEvents="none" style={styles.expandBadge}>
                  <Ionicons name="expand-outline" size={13} color="#FFFFFF" />
                </View>
              </View>

              <View style={styles.galleryTileMeta}>
                <AppText style={styles.galleryTileTitle} numberOfLines={1}>
                  {item.name}
                </AppText>
                <AppText style={styles.galleryTileSubtitle} numberOfLines={1}>
                  {leadTrait ? `${leadTrait.traitType}: ${leadTrait.value}` : 'Tap to inspect'}
                </AppText>
              </View>
            </Pressable>
          );
        })}
      </ScrollView>

      {card.collectionSlug ? (
        <PrimaryCardButton
          label="Open Collection on Magic Eden"
          tone="neutral"
          icon="open-outline"
          onPress={() => {
            void safeOpenHttpsUrl(
              `https://magiceden.io/marketplace/${encodeURIComponent(card.collectionSlug ?? '')}`,
            );
          }}
        />
      ) : null}

      <NftLightboxModal
        visible={lightboxIndex !== null}
        collectionName={card.collectionName}
        floorPriceSol={card.floorPriceSol}
        floorPriceUsd={card.floorPriceUsd}
        items={card.items}
        initialIndex={lightboxIndex ?? 0}
        onClose={() => setLightboxIndex(null)}
      />
    </ChatCardSurface>
  );
});

const SOL_MINT_FALLBACK = 'So11111111111111111111111111111111111111112';

const USDC_MINT_FALLBACK = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';

const SOL_ICON_FALLBACK =
  'https://raw.githubusercontent.com/solana-labs/token-list/main/assets/mainnet/So11111111111111111111111111111111111111112/logo.png';

const USDC_ICON_FALLBACK =
  'https://raw.githubusercontent.com/solana-labs/token-list/main/assets/mainnet/EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v/logo.png';

function resolveSwapLogoUri(logoUrl: string | null, mint: string, symbol: string): string | null {
  if (logoUrl && logoUrl.trim().length > 0) {
    return logoUrl.trim();
  }

  const upper = symbol.trim().toUpperCase();

  if (mint === SOL_MINT_FALLBACK || upper === 'SOL') {
    return SOL_ICON_FALLBACK;
  }

  if (mint === USDC_MINT_FALLBACK || upper === 'USDC') {
    return USDC_ICON_FALLBACK;
  }

  return null;
}

function formatHumanSwapAmount(raw: string, mint: string, symbol: string): string {
  const trimmed = raw.trim();
  const num = Number(trimmed);

  if (!Number.isFinite(num) || num <= 0) {
    return trimmed;
  }

  // Defensive guard for legacy cached cards that stored raw base units (e.g. 1000000000 lamports).
  const isIntegerString = /^\d+$/u.test(trimmed);
  let displayNum = num;

  if (isIntegerString && num >= 100_000) {
    const upper = symbol.trim().toUpperCase();

    const inferredDecimals =
      mint === SOL_MINT_FALLBACK || upper === 'SOL' ? 9 : 6;

    displayNum = num / 10 ** inferredDecimals;
  }

  if (displayNum >= 1_000) {
    return displayNum.toLocaleString('en-US', { maximumFractionDigits: 2 });
  }

  if (displayNum >= 1) {
    return Number(displayNum.toFixed(4)).toString();
  }

  if (displayNum >= 0.0001) {
    return Number(displayNum.toFixed(6)).toString();
  }

  return displayNum.toPrecision(3);
}

function isBrandFreeRateLabel(rateLabel: string | null): boolean {
  if (!rateLabel || rateLabel.trim().length === 0) {
    return false;
  }

  return !/\b(?:jupiter|jupiterz|raydium|orca|meteora|phoenix|iris|okx|dFlow)\b/iu.test(rateLabel);
}

export const SwapPreviewChatCard = memo(function SwapPreviewChatCard({
  card,
}: {
  card: SwapPreviewCardData;
}) {
  const inputLogo = resolveSwapLogoUri(card.inputLogoUrl, card.inputMint, card.inputSymbol);
  const outputLogo = resolveSwapLogoUri(card.outputLogoUrl, card.outputMint, card.outputSymbol);
  const displayIn = formatHumanSwapAmount(card.inputAmount, card.inputMint, card.inputSymbol);

  const displayOut = formatHumanSwapAmount(
    card.estimatedOutputAmount,
    card.outputMint,
    card.outputSymbol,
  );

  const computedRate = isBrandFreeRateLabel(card.rateLabel)
    ? card.rateLabel
    : (() => {
        const inN = Number(displayIn.replace(/,/gu, ''));
        const outN = Number(displayOut.replace(/,/gu, ''));

        if (!Number.isFinite(inN) || !Number.isFinite(outN) || inN <= 0 || outN <= 0) {
          return null;
        }

        const ratio = outN / inN;

        const fmt =
          ratio >= 1_000
            ? ratio.toLocaleString('en-US', { maximumFractionDigits: 2 })
            : ratio >= 1
              ? Number(ratio.toFixed(4)).toString()
              : Number(ratio.toFixed(6)).toString();

        return `1 ${card.inputSymbol} ≈ ${fmt} ${card.outputSymbol}`;
      })();

  return (
    <ChatCardSurface>
      <WebCardHeader
        title="Swap"
        pills={[{ label: `${card.inputSymbol} → ${card.outputSymbol}` }]}
      />

      <View style={styles.swapStack}>
        <View style={styles.swapLegBox}>
          <View style={styles.rowBetween}>
            <View style={styles.identity}>
              <View style={styles.swapLogoOutline}>
                <TokenAvatar uri={inputLogo} label={card.inputSymbol} size={32} />
              </View>
              <View style={styles.flexCol}>
                <AppText style={styles.swapLegLabel}>You pay</AppText>
                <AppText style={styles.swapLegSymbol}>{card.inputSymbol}</AppText>
              </View>
            </View>
            <AppText style={styles.swapAmountIn} numberOfLines={1}>
              {displayIn}
            </AppText>
          </View>
        </View>

        <View style={styles.swapArrowCircle}>
          <Ionicons name="arrow-down" size={14} color="#FFFFFF" />
        </View>

        <View style={styles.swapLegBox}>
          <View style={styles.rowBetween}>
            <View style={styles.identity}>
              <View style={styles.swapLogoOutline}>
                <TokenAvatar uri={outputLogo} label={card.outputSymbol} size={32} />
              </View>
              <View style={styles.flexCol}>
                <AppText style={styles.swapLegLabel}>You receive</AppText>
                <AppText style={styles.swapLegSymbol}>{card.outputSymbol}</AppText>
              </View>
            </View>
            <AppText style={styles.swapAmountOut} numberOfLines={1}>
              {displayOut}
            </AppText>
          </View>
        </View>
      </View>

      {computedRate ? (
        <View style={styles.swapRateBar}>
          <AppText style={styles.swapRateLabel}>Rate</AppText>
          <AppText style={styles.swapRateValue} numberOfLines={1}>
            {computedRate}
          </AppText>
        </View>
      ) : null}

      <PrimaryCardButton
        label="Confirm Swap"
        tone="green"
        icon="swap-horizontal"
        onPress={() => {
          // SAFETY: Expo Router typed routes register `/(app)/swap` with these query params.
          router.push({
            pathname: '/(app)/swap',
            params: {
              inputMint: card.inputMint,
              inputSymbol: card.inputSymbol,
              inputIconUrl: inputLogo ?? '',
              initialAmount: displayIn.replace(/,/gu, ''),
              outputMint: card.outputMint,
              outputSymbol: card.outputSymbol,
              outputIconUrl: outputLogo ?? '',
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
        title="Perpetuals"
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

const GALLERY_TILE_WIDTH = 212;

const GALLERY_TILE_GAP = 10;

const styles = StyleSheet.create({
  banner: {
    width: '100%',
    height: 82,
    borderRadius: 14,
    backgroundColor: '#252525',
  },
  // Full 1:1 uncropped artwork frame with better-ui pure-white 1px low-opacity outline
  nftArtFrame: {
    width: '100%',
    aspectRatio: 1,
    maxHeight: 300,
    borderRadius: 16,
    backgroundColor: '#141416',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  nftArtImage: {
    width: '100%',
    height: '100%',
  },
  expandBadge: {
    position: 'absolute',
    right: 10,
    bottom: 10,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(0, 0, 0, 0.58)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  traitChipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  traitChip: {
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    maxWidth: '48%',
  },
  traitChipText: {
    fontFamily: Fonts.regular,
    fontSize: 11.5,
    color: 'rgba(255, 255, 255, 0.72)',
  },
  galleryCountPill: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  galleryCountText: {
    fontFamily: Fonts.medium,
    fontSize: 11.5,
    color: 'rgba(255, 255, 255, 0.85)',
    fontVariant: ['tabular-nums'],
  },
  galleryScrollContent: {
    gap: GALLERY_TILE_GAP,
    paddingRight: 4,
  },
  // Concentric gallery tile: outer 16 = inner art frame 10 + padding 6
  galleryTile: {
    width: GALLERY_TILE_WIDTH,
    backgroundColor: '#222225',
    borderRadius: 16,
    padding: 6,
    gap: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  galleryArtFrame: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: 10,
    backgroundColor: '#141416',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  galleryTileMeta: {
    paddingHorizontal: 4,
    paddingBottom: 2,
    gap: 2,
  },
  galleryTileTitle: {
    fontFamily: Fonts.medium,
    fontSize: 13.5,
    color: '#FFFFFF',
  },
  galleryTileSubtitle: {
    fontFamily: Fonts.regular,
    fontSize: 11.5,
    color: 'rgba(255, 255, 255, 0.54)',
  },
  pressedScale: {
    opacity: 0.9,
    transform: [{ scale: 0.96 }],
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
    backgroundColor: '#252528',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  swapLogoOutline: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
    overflow: 'hidden',
  },
  swapLegLabel: {
    fontFamily: Fonts.regular,
    fontSize: 11.5,
    color: 'rgba(255, 255, 255, 0.50)',
  },
  swapLegSymbol: {
    fontFamily: Fonts.semibold,
    fontSize: 14.5,
    color: '#FFFFFF',
  },
  swapAmountIn: {
    fontFamily: Fonts.semibold,
    fontSize: 18,
    color: '#FFFFFF',
    fontVariant: ['tabular-nums'],
    flexShrink: 1,
    textAlign: 'right',
  },
  swapAmountOut: {
    fontFamily: Fonts.semibold,
    fontSize: 18,
    color: '#27C840',
    fontVariant: ['tabular-nums'],
    flexShrink: 1,
    textAlign: 'right',
  },
  swapArrowCircle: {
    alignSelf: 'center',
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#1B1B1E',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: -12,
    zIndex: 2,
  },
  swapRateBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    paddingVertical: 2,
  },
  swapRateLabel: {
    fontFamily: Fonts.regular,
    fontSize: 12.5,
    color: 'rgba(255, 255, 255, 0.48)',
  },
  swapRateValue: {
    fontFamily: Fonts.medium,
    fontSize: 12.5,
    color: 'rgba(255, 255, 255, 0.84)',
    fontVariant: ['tabular-nums'],
    flexShrink: 1,
    textAlign: 'right',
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
