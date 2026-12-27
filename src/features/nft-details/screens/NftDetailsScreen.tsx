import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { memo, useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { LiquidGlassView } from 'react-native-liquid-glassmorphism';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppScreen } from '@/design/components/AppScreen';
import { AppSquircle } from '@/design/components/AppSquircle';
import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import { NftLightboxModal } from '@/features/chat/components/cards/NftLightboxModal';
import { TokenDescriptionCard } from '@/features/token-details/components/TokenDescriptionCard';
import type { PortfolioCollectible } from '@/services/portfolio/portfolioApi';
import { useCurrency } from '@/shared/hooks/useCurrency';
import { usePreferencesContext } from '@/shared/providers/PreferencesProvider';
import { nftRepository } from '../data/nftRepository';

type NftDetailsScreenProps = {
  readonly nftId: string;
};

function shortenMint(mint: string): string {
  if (mint.length <= 14) {
    return mint;
  }

  return `${mint.slice(0, 6)}…${mint.slice(-6)}`;
}

function safeHttpsImageUrl(raw: string | undefined): string | null {
  if (raw === undefined || raw.trim().length === 0) {
    return null;
  }

  const trimmed = raw.trim();

  if (trimmed.startsWith('https://')) {
    return trimmed;
  }

  return null;
}

export const NftDetailsScreen = memo(function NftDetailsScreen({
  nftId,
}: NftDetailsScreenProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const { formatAmount, formatMarketCap } = useCurrency();
  const { solPriceUsd } = usePreferencesContext();

  const [nft, setNft] = useState<PortfolioCollectible | null>(
    () => nftRepository.getCached(nftId) ?? null,
  );

  const [isLoading, setIsLoading] = useState<boolean>(
    () => nftRepository.getCached(nftId) === undefined,
  );

  const [error, setError] = useState<string | null>(null);
  const [copiedMint, setCopiedMint] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const loadNft = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const found = await nftRepository.loadById(nftId);
      setNft(found);

      if (found === null) {
        setError('Collectible not found in your wallet.');
      }
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : 'Unable to load collectible details.');
    } finally {
      setIsLoading(false);
    }
  }, [nftId]);

  useEffect(() => {
    const cached = nftRepository.getCached(nftId);

    if (cached !== undefined) {
      setNft(cached);
      setIsLoading(false);
      setError(null);

      return;
    }

    void loadNft();
  }, [nftId, loadNft]);

  const handleGoBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(app)/(tabs)/portfolio');
    }
  }, [router]);

  const handleCopyMint = useCallback(async () => {
    if (nft === null) {
      return;
    }

    try {
      await Clipboard.setStringAsync(nft.id);
      setCopiedMint(true);
      setTimeout(() => setCopiedMint(false), 1_500);
    } catch {
      // Ignore clipboard failures gracefully
    }
  }, [nft]);

  const handleShare = useCallback(async () => {
    if (nft === null) {
      return;
    }

    const url = `https://magiceden.io/item-details/${encodeURIComponent(nft.id)}`;

    try {
      await Share.share({
        message: `${nft.name} on Solana\n${url}`,
        url,
        title: nft.name,
      });
    } catch {
      // User dismissed share sheet
    }
  }, [nft]);

  const handleOpenMarketplace = useCallback(() => {
    if (nft === null) {
      return;
    }

    // SAFETY: Expo Router typegen will register the browser route params
    router.push({
      pathname: '/(app)/browser',
      params: {
        url: `https://magiceden.io/item-details/${encodeURIComponent(nft.id)}`,
      },
    } as never);
  }, [nft, router]);

  const handleOpenSolscan = useCallback(() => {
    if (nft === null) {
      return;
    }

    // SAFETY: Expo Router typegen will register the browser route params
    router.push({
      pathname: '/(app)/browser',
      params: {
        url: `https://solscan.io/token/${encodeURIComponent(nft.id)}`,
      },
    } as never);
  }, [nft, router]);

  const handleAskAi = useCallback(() => {
    if (nft === null) {
      return;
    }

    const floorLabel =
      nft.floorPriceUsd !== undefined && nft.floorPriceUsd > 0
        ? formatAmount(nft.floorPriceUsd)
        : 'Solana NFT';

    // SAFETY: Expo Router typegen will register the chat route params
    router.push({
      pathname: '/(app)/chat',
      params: {
        tokenAddress: nft.id,
        tokenSymbol: nft.symbol || nft.collectionName || 'NFT',
        tokenName: nft.name,
        tokenPrice: floorLabel,
        tokenPriceChange: '',
        tokenIconUrl: nft.image,
      },
    } as never);
  }, [formatAmount, nft, router]);

  const imageUri = safeHttpsImageUrl(nft?.image);
  const collectionLabel = nft?.collectionName?.trim() || nft?.symbol?.trim() || 'Solana Collectible';
  const floorUsd = nft?.floorPriceUsd !== undefined && nft.floorPriceUsd > 0 ? nft.floorPriceUsd : null;

  const floorSol =
    floorUsd !== null && solPriceUsd !== null && solPriceUsd > 0
      ? floorUsd / solPriceUsd
      : null;

  const volume24hUsd =
    nft?.volume24hUsd !== undefined && nft.volume24hUsd > 0 ? nft.volume24hUsd : null;

  const artworkSize = Math.min(windowWidth - 38, 400);

  return (
    <AppScreen edges={[]} style={[styles.screen, { paddingTop: insets.top + 8 }]}>
      {/* Top Header — mirrors TokenDetailsHeader */}
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          onPress={handleGoBack}
          style={({ pressed }) => [styles.circleBtn, pressed && styles.pressedScale]}
        >
          <Ionicons name="chevron-back" size={20} color={palette.white} />
        </Pressable>

        <View style={styles.titlePill}>
          {imageUri !== null ? (
            <View style={styles.pillThumbWrap}>
              <Image source={{ uri: imageUri }} style={styles.pillThumb} contentFit="cover" />
            </View>
          ) : null}
          <AppText style={styles.pillTitle} numberOfLines={1} ellipsizeMode="tail">
            {nft?.name ?? 'Collectible'}
          </AppText>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Share collectible"
          onPress={() => {
            void handleShare();
          }}
          disabled={nft === null}
          style={({ pressed }) => [
            styles.circleBtn,
            nft === null && styles.disabledBtn,
            pressed && styles.pressedScale,
          ]}
        >
          <Ionicons name="share-outline" size={20} color={palette.white} />
        </Pressable>
      </View>

      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator color={palette.white} />
        </View>
      ) : error !== null || nft === null ? (
        <View style={styles.center}>
          <AppSquircle
            borderRadius={24}
            borderSmoothing={1}
            backgroundColor="#202020"
            borderWidth={1}
            borderColor="rgba(255, 255, 255, 0.06)"
            style={styles.errorCard}
          >
            <Ionicons name="image-outline" size={28} color="rgba(255, 255, 255, 0.45)" />
            <AppText style={styles.errorText}>{error ?? 'Collectible unavailable.'}</AppText>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                void loadNft();
              }}
              style={({ pressed }) => [styles.retryBtn, pressed && styles.pressedScale]}
            >
              <AppText style={styles.retryBtnText}>Retry</AppText>
            </Pressable>
          </AppSquircle>
        </View>
      ) : (
        <>
          <ScrollView
            style={styles.scrollView}
            contentContainerStyle={[
              styles.scrollContent,
              { paddingBottom: insets.bottom + 96 },
            ]}
            showsVerticalScrollIndicator={false}
          >
            {/* Uncropped 1:1 Hero Artwork Stage */}
            <View style={styles.artworkSection}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Open full screen artwork"
                onPress={() => setLightboxOpen(true)}
                style={({ pressed }) => [
                  styles.artworkFrame,
                  { width: artworkSize, height: artworkSize },
                  pressed && styles.pressedScale,
                ]}
              >
                {imageUri !== null ? (
                  <Image
                    source={{ uri: imageUri }}
                    style={styles.artworkImage}
                    contentFit="contain"
                    transition={200}
                    cachePolicy="memory-disk"
                  />
                ) : (
                  <View style={styles.artworkFallback}>
                    <Ionicons
                      name="image-outline"
                      size={48}
                      color="rgba(255, 255, 255, 0.30)"
                    />
                  </View>
                )}

                <View style={styles.expandBadge}>
                  <Ionicons name="expand-outline" size={16} color={palette.white} />
                </View>
              </Pressable>
            </View>

            {/* Headline & Floor Price Section — mirrors TokenPriceSection */}
            <View style={styles.headlineSection}>
              <AppText style={styles.collectionEyebrow} numberOfLines={1}>
                {collectionLabel}
              </AppText>
              <AppText style={styles.nftTitle}>{nft.name}</AppText>

              {floorUsd !== null ? (
                <View style={styles.floorRow}>
                  <AppText style={styles.floorPrimary}>{formatAmount(floorUsd)}</AppText>
                  {floorSol !== null ? (
                    <View style={styles.floorPill}>
                      <AppText style={styles.floorPillText}>
                        Floor {floorSol.toFixed(2)} SOL
                      </AppText>
                    </View>
                  ) : (
                    <View style={styles.floorPill}>
                      <AppText style={styles.floorPillText}>Est. Floor</AppText>
                    </View>
                  )}
                </View>
              ) : (
                <View style={styles.floorRow}>
                  <View style={styles.floorPill}>
                    <AppText style={styles.floorPillText}>Solana Collectible</AppText>
                  </View>
                </View>
              )}
            </View>

            {/* Section Header — matches TokenDetailsScreen */}
            <View style={styles.sectionHeader}>
              <AppText style={styles.sectionTitle}>Basic info</AppText>
            </View>

            {/* Expandable Description Card */}
            {nft.description.trim().length > 0 ? (
              <TokenDescriptionCard description={nft.description} />
            ) : null}

            {/* Metrics & On-Chain Details Grid Card — mirrors TokenStatsGridCard */}
            <AppSquircle
              borderRadius={24}
              borderSmoothing={1}
              backgroundColor="#202020"
              borderWidth={1}
              borderColor="rgba(255, 255, 255, 0.06)"
              style={styles.statsCard}
            >
              <View style={styles.statsGrid}>
                <View style={styles.statsRow}>
                  <View style={styles.statsCell}>
                    <AppText style={styles.statLabel}>Collection</AppText>
                    <AppText style={styles.statValue} numberOfLines={1}>
                      {collectionLabel}
                    </AppText>
                  </View>
                  <View style={styles.statsCell}>
                    <AppText style={styles.statLabel}>Symbol</AppText>
                    <AppText style={styles.statValue} numberOfLines={1}>
                      {nft.symbol.trim().length > 0 ? nft.symbol : '—'}
                    </AppText>
                  </View>
                </View>

                <View style={styles.statsRow}>
                  <View style={styles.statsCell}>
                    <AppText style={styles.statLabel}>Floor Price</AppText>
                    <AppText style={styles.statValue} numberOfLines={1}>
                      {floorUsd !== null ? formatAmount(floorUsd) : '—'}
                    </AppText>
                  </View>
                  <View style={styles.statsCell}>
                    <AppText style={styles.statLabel}>24h Volume</AppText>
                    <AppText style={styles.statValue} numberOfLines={1}>
                      {volume24hUsd !== null ? formatMarketCap(volume24hUsd) : '—'}
                    </AppText>
                  </View>
                </View>

                <View style={styles.statsRow}>
                  <View style={styles.statsCell}>
                    <AppText style={styles.statLabel}>Network</AppText>
                    <AppText style={styles.statValue}>Solana</AppText>
                  </View>
                  <View style={styles.statsCell}>
                    <AppText style={styles.statLabel}>Standard</AppText>
                    <AppText style={styles.statValue}>SPL NFT</AppText>
                  </View>
                </View>

                {/* Copyable Mint Address Row */}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Copy NFT mint address"
                  onPress={() => {
                    void handleCopyMint();
                  }}
                  style={({ pressed }) => [styles.mintRow, pressed && styles.pressedScale]}
                >
                  <View style={styles.mintTextCol}>
                    <AppText style={styles.statLabel}>Mint Address</AppText>
                    <AppText style={styles.statValue} numberOfLines={1}>
                      {copiedMint ? 'Copied to clipboard' : shortenMint(nft.id)}
                    </AppText>
                  </View>
                  <View style={styles.copyChip}>
                    <Ionicons
                      name={copiedMint ? 'checkmark' : 'copy-outline'}
                      size={16}
                      color={copiedMint ? '#4ADE80' : palette.white}
                    />
                  </View>
                </Pressable>
              </View>
            </AppSquircle>

            {/* Explorer / Marketplace Quick Links Row — mirrors TokenSocialLinks */}
            <View style={styles.linksRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="View on Solscan"
                onPress={handleOpenSolscan}
                style={({ pressed }) => [styles.linkPill, pressed && styles.pressedScale]}
              >
                <Ionicons name="globe-outline" size={16} color={palette.white} />
                <AppText style={styles.linkPillText}>Solscan</AppText>
                <Ionicons name="open-outline" size={14} color="rgba(255, 255, 255, 0.55)" />
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Open on Magic Eden"
                onPress={handleOpenMarketplace}
                style={({ pressed }) => [styles.linkPill, pressed && styles.pressedScale]}
              >
                <Ionicons name="storefront-outline" size={16} color={palette.white} />
                <AppText style={styles.linkPillText}>Magic Eden</AppText>
                <Ionicons name="open-outline" size={14} color="rgba(255, 255, 255, 0.55)" />
              </Pressable>
            </View>
          </ScrollView>

          {/* Bottom Floating Action Bar — mirrors TokenActionButtons */}
          <View style={[styles.bottomBar, { bottom: Math.max(insets.bottom, 16) }]}>
            <View style={styles.actionRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Ask AI about collectible"
                onPress={handleAskAi}
                style={({ pressed }) => [styles.askAiButton, pressed && styles.pressedScale]}
              >
                <LiquidGlassView
                  variant="clear"
                  intensity={40}
                  blurRadius={14}
                  thickness={0}
                  refraction={false}
                  edgeReflectionStrength={0}
                  rim={false}
                  specular={false}
                  borderRadius={33}
                  tintColor="rgba(255, 255, 255, 0.10)"
                  style={styles.askAiGlass}
                >
                  <AppText
                    style={styles.actionText}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.7}
                  >
                    Ask AI
                  </AppText>
                </LiquidGlassView>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Open collectible on marketplace"
                onPress={handleOpenMarketplace}
                style={({ pressed }) => [styles.primaryButton, pressed && styles.pressedScale]}
              >
                <AppText
                  style={styles.actionText}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.7}
                >
                  Marketplace
                </AppText>
              </Pressable>
            </View>
          </View>

          <NftLightboxModal
            visible={lightboxOpen}
            collectionName={collectionLabel}
            floorPriceSol={floorSol}
            floorPriceUsd={floorUsd}
            items={[
              {
                name: nft.name,
                mintAddress: nft.id,
                imageUrl: imageUri,
              },
            ]}
            initialIndex={0}
            onClose={() => setLightboxOpen(false)}
          />
        </>
      )}
    </AppScreen>
  );
});

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#1A1A1A',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 19,
    paddingVertical: 12,
  },
  circleBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#252525',
    justifyContent: 'center',
    alignItems: 'center',
    flexShrink: 0,
  },
  disabledBtn: {
    opacity: 0.4,
  },
  titlePill: {
    height: 48,
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderRadius: 100,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    gap: 10,
    flexShrink: 1,
    overflow: 'hidden',
  },
  pillThumbWrap: {
    width: 24,
    height: 24,
    borderRadius: 8,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
    flexShrink: 0,
  },
  pillThumb: {
    width: '100%',
    height: '100%',
  },
  pillTitle: {
    fontFamily: Fonts.displayMedium,
    fontSize: 16,
    lineHeight: 20,
    color: palette.white,
    flexShrink: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingTop: 6,
  },
  artworkSection: {
    alignItems: 'center',
    paddingHorizontal: 19,
    marginBottom: 20,
  },
  artworkFrame: {
    borderRadius: 24,
    backgroundColor: '#202020',
    overflow: 'hidden',
    // better-ui Principle 8: pure-white 1px low-opacity image outline in dark mode
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  artworkImage: {
    width: '100%',
    height: '100%',
  },
  artworkFallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  expandBadge: {
    position: 'absolute',
    right: 12,
    bottom: 12,
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: 'rgba(20, 20, 22, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headlineSection: {
    paddingHorizontal: 22,
    marginBottom: 22,
    gap: 4,
  },
  collectionEyebrow: {
    fontFamily: Fonts.medium,
    fontSize: 13.5,
    color: 'rgba(255, 255, 255, 0.56)',
  },
  nftTitle: {
    fontFamily: Fonts.displayBold,
    fontSize: 28,
    lineHeight: 34,
    color: palette.white,
  },
  floorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 6,
  },
  floorPrimary: {
    fontFamily: Fonts.displayMedium,
    fontSize: 22,
    lineHeight: 28,
    color: palette.white,
    fontVariant: ['tabular-nums'],
  },
  floorPill: {
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 100,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  floorPillText: {
    fontFamily: Fonts.medium,
    fontSize: 12.5,
    color: 'rgba(255, 255, 255, 0.78)',
    fontVariant: ['tabular-nums'],
  },
  sectionHeader: {
    paddingHorizontal: 25,
    marginBottom: 10,
  },
  sectionTitle: {
    fontFamily: Fonts.displayMedium,
    fontSize: 15,
    lineHeight: 18,
    color: palette.white,
  },
  statsCard: {
    marginHorizontal: 19,
    marginBottom: 14,
    borderRadius: 24,
  },
  statsGrid: {
    paddingVertical: 8,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 62,
  },
  statsCell: {
    flex: 1,
    paddingHorizontal: 22,
    paddingVertical: 10,
    gap: 3,
  },
  statLabel: {
    fontFamily: Fonts.regular,
    fontSize: 12.5,
    color: 'rgba(255, 255, 255, 0.48)',
  },
  statValue: {
    fontFamily: Fonts.displayMedium,
    fontSize: 15.5,
    lineHeight: 20,
    color: palette.white,
    fontVariant: ['tabular-nums'],
  },
  mintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 22,
    paddingVertical: 14,
    marginTop: 4,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
    gap: 12,
  },
  mintTextCol: {
    flex: 1,
    gap: 3,
  },
  copyChip: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  linksRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 19,
    marginBottom: 24,
  },
  linkPill: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.07)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  linkPillText: {
    fontFamily: Fonts.medium,
    fontSize: 13.5,
    color: palette.white,
  },
  bottomBar: {
    position: 'absolute',
    left: 0,
    right: 0,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 19,
  },
  askAiButton: {
    flex: 1,
    height: 66,
  },
  askAiGlass: {
    width: '100%',
    height: 66,
    borderRadius: 33,
    paddingHorizontal: 14,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.20)',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  primaryButton: {
    flex: 1,
    height: 66,
    borderRadius: 33,
    paddingHorizontal: 14,
    backgroundColor: '#FF4245',
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 20,
    lineHeight: 26,
    color: palette.white,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  errorCard: {
    width: '100%',
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    gap: 12,
  },
  errorText: {
    color: 'rgba(255, 255, 255, 0.72)',
    fontFamily: Fonts.regular,
    fontSize: 14.5,
    textAlign: 'center',
  },
  retryBtn: {
    minHeight: 44,
    paddingHorizontal: 24,
    borderRadius: 100,
    backgroundColor: '#2B2B2B',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  retryBtnText: {
    color: palette.white,
    fontFamily: Fonts.medium,
    fontSize: 14,
  },
  pressedScale: {
    opacity: 0.88,
    transform: [{ scale: 0.96 }],
  },
});
