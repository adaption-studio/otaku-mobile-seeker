import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { Image } from 'expo-image';
import { memo, useCallback, useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';
import { safeHttpsUrl } from '../../domain/structuredOutputSchema';
import {
  PrimaryCardButton,
  safeOpenHttpsUrl,
  useCardCurrencyFormatters,
} from './CardPrimitives';

export interface NftLightboxAttribute {
  readonly traitType: string;
  readonly value: string;
}

export interface NftLightboxEntry {
  readonly name: string;
  readonly mintAddress: string;
  readonly imageUrl: string | null;
  readonly attributes?: readonly NftLightboxAttribute[];
}

interface NftLightboxModalProps {
  readonly visible: boolean;
  readonly collectionName: string;
  readonly floorPriceSol: number | null;
  readonly floorPriceUsd: number | null;
  readonly items: readonly NftLightboxEntry[];
  readonly initialIndex: number;
  readonly onClose: () => void;
}

function shortenMintAddress(mint: string): string {
  if (mint.length <= 12) {
    return mint;
  }

  return `${mint.slice(0, 6)}…${mint.slice(-4)}`;
}

/**
 * Full-screen NFT Lightbox Viewer.
 *
 * Applies `better-ui` principles:
 * - Uncropped 1:1 `contentFit="contain"` artwork with pure-white 1px `rgba(255, 255, 255, 0.10)` outline
 * - Concentric border radii (outer 20 -> inner 12/14)
 * - >= 44x44px touch targets on Close, Prev/Next, and Copy controls
 * - Tactile `scale(0.96)` press feedback on every interactive element
 */
export const NftLightboxModal = memo(function NftLightboxModal({
  visible,
  collectionName,
  floorPriceSol,
  floorPriceUsd,
  items,
  initialIndex,
  onClose,
}: NftLightboxModalProps) {
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const { formatPrice } = useCardCurrencyFormatters();
  const [activeIndex, setActiveIndex] = useState(initialIndex);
  const [copiedMint, setCopiedMint] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      const clamped = Math.max(0, Math.min(items.length - 1, initialIndex));
      setActiveIndex(clamped);
      setCopiedMint(null);
    }
  }, [visible, initialIndex, items.length]);

  const current = items[activeIndex];
  const hasMultiple = items.length > 1;
  const artDimension = Math.min(windowWidth - 32, 392);

  const handlePrev = useCallback(() => {
    setActiveIndex((prev) => (prev > 0 ? prev - 1 : items.length - 1));
  }, [items.length]);

  const handleNext = useCallback(() => {
    setActiveIndex((prev) => (prev < items.length - 1 ? prev + 1 : 0));
  }, [items.length]);

  const handleCopyMint = useCallback(async (mint: string) => {
    try {
      await Clipboard.setStringAsync(mint);
      setCopiedMint(mint);
    } catch {
      // Ignore clipboard permission failures gracefully
    }
  }, []);

  if (!visible || current === undefined) {
    return null;
  }

  const safeImg = safeHttpsUrl(current.imageUrl);
  const traits = current.attributes ?? [];

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View
        style={[
          styles.backdrop,
          {
            paddingTop: Math.max(insets.top, 16) + 8,
            paddingBottom: Math.max(insets.bottom, 16) + 8,
          },
        ]}
      >
        {/* Top Bar */}
        <View style={styles.topBar}>
          <View style={styles.topMeta}>
            <AppText style={styles.collectionLabel} numberOfLines={1}>
              {collectionName}
            </AppText>
            {hasMultiple ? (
              <View style={styles.counterPill}>
                <AppText style={styles.counterText}>
                  {activeIndex + 1} / {items.length}
                </AppText>
              </View>
            ) : null}
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close full NFT view"
            hitSlop={4}
            onPress={onClose}
            style={({ pressed }) => [styles.iconCircleBtn, pressed && styles.pressedScale]}
          >
            <Ionicons name="close" size={22} color="#FFFFFF" />
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollBody}
          showsVerticalScrollIndicator={false}
        >
          {/* Full Uncropped 1:1 Artwork Stage */}
          <View style={styles.artStage}>
            <View
              style={[
                styles.artFrame,
                { width: artDimension, height: artDimension },
              ]}
            >
              {safeImg ? (
                <Image
                  source={{ uri: safeImg }}
                  style={styles.artImage}
                  contentFit="contain"
                  cachePolicy="memory-disk"
                />
              ) : (
                <View style={styles.artFallback}>
                  <Ionicons name="image-outline" size={44} color="rgba(255, 255, 255, 0.35)" />
                </View>
              )}
            </View>

            {hasMultiple ? (
              <View style={styles.navRow}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Previous NFT"
                  onPress={handlePrev}
                  style={({ pressed }) => [styles.navButton, pressed && styles.pressedScale]}
                >
                  <Ionicons name="chevron-back" size={18} color="#FFFFFF" />
                  <AppText style={styles.navLabel}>Prev</AppText>
                </Pressable>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Next NFT"
                  onPress={handleNext}
                  style={({ pressed }) => [styles.navButton, pressed && styles.pressedScale]}
                >
                  <AppText style={styles.navLabel}>Next</AppText>
                  <Ionicons name="chevron-forward" size={18} color="#FFFFFF" />
                </Pressable>
              </View>
            ) : null}
          </View>

          {/* Thumbnail Switcher Strip when viewing a multi-NFT batch */}
          {hasMultiple ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.thumbStrip}
            >
              {items.map((entry, idx) => {
                const thumbUrl = safeHttpsUrl(entry.imageUrl);
                const isActive = idx === activeIndex;

                return (
                  <Pressable
                    key={entry.mintAddress}
                    accessibilityRole="button"
                    accessibilityLabel={`View ${entry.name}`}
                    onPress={() => setActiveIndex(idx)}
                    style={({ pressed }) => [
                      styles.thumbCard,
                      isActive && styles.thumbCardActive,
                      pressed && styles.pressedScale,
                    ]}
                  >
                    {thumbUrl ? (
                      <Image
                        source={{ uri: thumbUrl }}
                        style={styles.thumbImage}
                        contentFit="contain"
                        cachePolicy="memory-disk"
                      />
                    ) : (
                      <Ionicons name="image-outline" size={18} color="rgba(255, 255, 255, 0.4)" />
                    )}
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}

          {/* Details Card */}
          <View style={styles.detailsCard}>
            <View style={styles.detailsHeader}>
              <View style={styles.detailsTitleCol}>
                <AppText style={styles.nftName}>{current.name}</AppText>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Copy NFT mint address"
                  hitSlop={8}
                  onPress={() => {
                    void handleCopyMint(current.mintAddress);
                  }}
                  style={({ pressed }) => [styles.mintRow, pressed && styles.pressedScale]}
                >
                  <AppText style={styles.mintText}>
                    {copiedMint === current.mintAddress
                      ? 'Mint copied'
                      : shortenMintAddress(current.mintAddress)}
                  </AppText>
                  <Ionicons
                    name={copiedMint === current.mintAddress ? 'checkmark' : 'copy-outline'}
                    size={13}
                    color={
                      copiedMint === current.mintAddress
                        ? '#3DD68C'
                        : 'rgba(255, 255, 255, 0.55)'
                    }
                  />
                </Pressable>
              </View>

              <View style={styles.priceCol}>
                <AppText style={styles.pricePrimary}>
                  {floorPriceSol !== null ? `${floorPriceSol.toFixed(2)} SOL` : 'Solana NFT'}
                </AppText>
                {floorPriceUsd !== null ? (
                  <AppText style={styles.priceSecondary}>
                    Floor {formatPrice(floorPriceUsd)}
                  </AppText>
                ) : null}
              </View>
            </View>

            {traits.length > 0 ? (
              <View style={styles.traitsGrid}>
                {traits.slice(0, 8).map((trait) => (
                  <View
                    key={`${trait.traitType}:${trait.value}`}
                    style={styles.traitPill}
                  >
                    <AppText style={styles.traitType} numberOfLines={1}>
                      {trait.traitType}
                    </AppText>
                    <AppText style={styles.traitValue} numberOfLines={1}>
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
                  `https://magiceden.io/item-details/${encodeURIComponent(current.mintAddress)}`,
                );
              }}
            />
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
});

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(10, 10, 12, 0.96)',
    paddingHorizontal: 16,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
    gap: 12,
  },
  topMeta: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minWidth: 0,
  },
  collectionLabel: {
    fontFamily: Fonts.displayMedium,
    fontSize: 15,
    color: 'rgba(255, 255, 255, 0.85)',
    flexShrink: 1,
  },
  counterPill: {
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  counterText: {
    fontFamily: Fonts.medium,
    fontSize: 12,
    color: '#FFFFFF',
    fontVariant: ['tabular-nums'],
  },
  // >= 44x44px hit target
  iconCircleBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollBody: {
    gap: 14,
    paddingBottom: 12,
  },
  artStage: {
    alignItems: 'center',
    gap: 12,
  },
  artFrame: {
    borderRadius: 20,
    backgroundColor: '#141416',
    overflow: 'hidden',
    // better-ui Principle 8: pure-white 1px low-opacity image outline in dark mode
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  artImage: {
    width: '100%',
    height: '100%',
  },
  artFallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  navRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  navButton: {
    minHeight: 44,
    minWidth: 96,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  navLabel: {
    fontFamily: Fonts.medium,
    fontSize: 14,
    color: '#FFFFFF',
  },
  thumbStrip: {
    gap: 8,
    paddingVertical: 2,
  },
  thumbCard: {
    width: 56,
    height: 56,
    borderRadius: 12,
    backgroundColor: '#18181B',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbCardActive: {
    borderColor: '#FFFFFF',
    borderWidth: 2,
  },
  thumbImage: {
    width: '100%',
    height: '100%',
  },
  // Concentric details panel (radius 20, padding 14)
  detailsCard: {
    backgroundColor: '#1B1B1E',
    borderRadius: 20,
    padding: 14,
    gap: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  detailsHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  detailsTitleCol: {
    flex: 1,
    gap: 4,
    minWidth: 0,
  },
  nftName: {
    fontFamily: Fonts.displayBold,
    fontSize: 18,
    color: '#FFFFFF',
  },
  mintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingVertical: 2,
  },
  mintText: {
    fontFamily: Fonts.regular,
    fontSize: 12.5,
    color: 'rgba(255, 255, 255, 0.56)',
  },
  priceCol: {
    alignItems: 'flex-end',
    gap: 2,
  },
  pricePrimary: {
    fontFamily: Fonts.displayMedium,
    fontSize: 16,
    color: '#FFFFFF',
    fontVariant: ['tabular-nums'],
  },
  priceSecondary: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.55)',
    fontVariant: ['tabular-nums'],
  },
  traitsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  traitPill: {
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    gap: 1,
    maxWidth: '48%',
  },
  traitType: {
    fontFamily: Fonts.regular,
    fontSize: 10.5,
    color: 'rgba(255, 255, 255, 0.48)',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  traitValue: {
    fontFamily: Fonts.medium,
    fontSize: 12.5,
    color: '#FFFFFF',
  },
  pressedScale: {
    opacity: 0.88,
    transform: [{ scale: 0.96 }],
  },
});
