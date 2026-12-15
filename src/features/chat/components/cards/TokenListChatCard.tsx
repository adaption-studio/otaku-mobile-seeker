import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppSquircle } from '@/design/components/AppSquircle';
import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';
import type { AttachedToken } from '../../domain/chatTypes';
import { safeHttpsUrl, type OtakuCard } from '../../domain/structuredOutputSchema';
import {
  ChangeBadge,
  TokenAvatar,
  useCardCurrencyFormatters,
  WebCardHeader,
} from './CardPrimitives';

type TokenListCardData = Extract<OtakuCard, { type: 'token_list' }>;

/**
 * Matches `otaku-mobile/components/chat/TokenListCard.tsx` (bare list of squircle rows)
 * + `otaku-web/src/components/chat-cards/TokenListCard.tsx` (title, amber MCap, clean price/24h).
 */
export const TokenListChatCard = memo(function TokenListChatCard({
  card,
  onSelectToken,
}: {
  card: TokenListCardData;
  onSelectToken?: (token: AttachedToken) => void;
}) {
  const { formatPrice, formatCompact } = useCardCurrencyFormatters();

  return (
    <View style={styles.container}>
      <WebCardHeader
        title={card.title}
        pills={card.category ? [{ label: card.category.toUpperCase() }] : []}
      />

      <View style={styles.list}>
        {card.tokens.map((item) => {
          const shortName =
            item.name.length > 14 ? `${item.name.slice(0, 14)}...` : item.name;

          return (
            <AppSquircle
              key={`${item.mintAddress}-${item.ticker}`}
              borderRadius={24}
              borderSmoothing={1}
              backgroundColor="#1E1E1E"
              borderWidth={1}
              borderColor="rgba(255, 255, 255, 0.05)"
              style={styles.rowSquircle}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Open ${item.name} details`}
                onPress={() => {
                  router.push(`/(app)/token/${encodeURIComponent(item.mintAddress)}`);
                }}
                style={({ pressed }) => [styles.rowPress, pressed && styles.pressed]}
              >
                <TokenAvatar uri={item.logoUrl} label={item.ticker} size={42} />

                <View style={styles.leftCol}>
                  <View style={styles.nameRow}>
                    <AppText style={styles.name} numberOfLines={1}>
                      {shortName}
                    </AppText>
                    {item.isVerified ? (
                      <Ionicons name="checkmark-circle" size={13} color="#FFCC00" />
                    ) : null}
                  </View>

                  <View style={styles.subRow}>
                    <AppText style={styles.ticker}>{item.ticker}</AppText>
                    <AppText style={styles.mcapText}>
                      MCAP {formatCompact(item.marketCapUsd)}
                    </AppText>
                  </View>
                </View>

                <View style={styles.rightCol}>
                  <AppText style={styles.price}>{formatPrice(item.priceUsd)}</AppText>
                  <ChangeBadge value={item.priceChange24h} />
                </View>
              </Pressable>

              {onSelectToken ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Attach ${item.ticker} to chat`}
                  hitSlop={8}
                  onPress={() => {
                    onSelectToken({
                      address: item.mintAddress,
                      symbol: item.ticker,
                      name: item.name,
                      price: item.priceUsd ?? 0,
                      priceChange: item.priceChange24h ?? 0,
                      marketCap: formatCompact(item.marketCapUsd),
                      iconUrl: safeHttpsUrl(item.logoUrl),
                    });
                  }}
                  style={styles.askChip}
                >
                  <Ionicons name="arrow-up-outline" size={14} color="rgba(255, 255, 255, 0.72)" />
                </Pressable>
              ) : null}
            </AppSquircle>
          );
        })}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    width: '100%',
    gap: 10,
    marginTop: 4,
    marginBottom: 8,
  },
  list: {
    gap: 8,
  },
  rowSquircle: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E1E1E',
    borderRadius: 24,
    paddingHorizontal: 12,
    paddingVertical: 11,
    gap: 8,
  },
  rowPress: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minWidth: 0,
  },
  leftCol: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  name: {
    fontFamily: Fonts.medium,
    fontSize: 14,
    color: '#FFFFFF',
    flexShrink: 1,
  },
  subRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  ticker: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.5)',
  },
  mcapText: {
    fontFamily: Fonts.medium,
    fontSize: 11.5,
    color: '#FEBC2F',
  },
  rightCol: {
    alignItems: 'flex-end',
    gap: 2,
  },
  price: {
    fontFamily: Fonts.medium,
    fontSize: 14,
    color: '#FFFFFF',
  },
  askChip: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '45deg' }],
  },
  pressed: {
    opacity: 0.78,
  },
});
