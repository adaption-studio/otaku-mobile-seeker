import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { memo, useCallback, useEffect, useState, type ReactNode } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';

import { AppSquircle } from '@/design/components/AppSquircle';
import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';
import { useCurrency } from '@/shared/hooks/useCurrency';
import { safeHttpsUrl } from '../../domain/structuredOutputSchema';

/**
 * Matches `otaku-mobile` TokenInfoCard dark container (`#1E1E1E`, radius 24, padding 12).
 */
export function ChatCardSurface({ children }: { children: ReactNode }) {
  return (
    <AppSquircle
      borderRadius={24}
      borderSmoothing={1}
      backgroundColor="#1E1E1E"
      borderWidth={1}
      borderColor="rgba(255, 255, 255, 0.05)"
      style={styles.surface}
    >
      {children}
    </AppSquircle>
  );
}

/**
 * Matches `otaku-web` card header (`15.5px` white title + rounded-full subtle pill badges).
 */
export function WebCardHeader({
  title,
  pills = [],
}: {
  title: string;
  pills?: ReadonlyArray<{
    readonly label: string;
    readonly tone?: 'neutral' | 'green' | 'red' | 'amber';
  }>;
}) {
  return (
    <View style={styles.webHeaderWrap}>
      <AppText style={styles.webHeaderTitle} numberOfLines={2}>
        {title}
      </AppText>

      {pills.length > 0 ? (
        <View style={styles.webPillsRow}>
          {pills.map((pill, idx) => (
            <View key={`${pill.label}-${idx}`} style={styles.webPill}>
              {pill.tone && pill.tone !== 'neutral' ? (
                <View
                  style={[
                    styles.webPillDot,
                    {
                      backgroundColor:
                        pill.tone === 'green'
                          ? '#27C840'
                          : pill.tone === 'red'
                            ? '#FF4245'
                            : '#FEBC2F',
                    },
                  ]}
                />
              ) : null}
              <AppText style={styles.webPillText} numberOfLines={1}>
                {pill.label}
              </AppText>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

export const TokenAvatar = memo(function TokenAvatar({
  uri,
  label,
  size = 32,
}: {
  uri: string | null | undefined;
  label: string;
  size?: number;
}) {
  const [failed, setFailed] = useState(false);
  const safeUri = safeHttpsUrl(uri);

  useEffect(() => {
    setFailed(false);
  }, [safeUri]);

  if (safeUri !== undefined && !failed) {
    return (
      <Image
        source={{ uri: safeUri }}
        style={[styles.avatarImg, { width: size, height: size, borderRadius: size / 2 }]}
        contentFit="cover"
        cachePolicy="memory-disk"
        onError={() => setFailed(true)}
      />
    );
  }

  return (
    <View style={[styles.avatarFallback, { width: size, height: size, borderRadius: size / 2 }]}>
      <AppText style={styles.avatarInitial}>
        {(label.trim().slice(0, 1) || '?').toUpperCase()}
      </AppText>
    </View>
  );
});

export function ChangeBadge({ value }: { value: number | null }) {
  if (value === null || !Number.isFinite(value)) {
    return null;
  }

  const positive = value >= 0;

  return (
    <AppText style={positive ? styles.changePositiveText : styles.changeNegativeText}>
      {positive ? '+' : ''}
      {value.toFixed(2)}%
    </AppText>
  );
}

/**
 * Matches `otaku-mobile` `StatPill` (`#252525`, `borderRadius: 10`, centered `Label:` over `Value`).
 */
export function StatPill({
  label,
  value,
  tone = 'neutral',
}: {
  label: string;
  value: string;
  tone?: 'neutral' | 'positive' | 'negative' | 'warning';
}) {
  const valueStyle =
    tone === 'positive'
      ? styles.statValuePositive
      : tone === 'negative'
        ? styles.statValueNegative
        : tone === 'warning'
          ? styles.statValueWarning
          : styles.statValue;

  return (
    <View style={styles.statPill}>
      <AppText style={styles.statLabel} numberOfLines={1}>
        {label}:
      </AppText>
      <AppText style={valueStyle} numberOfLines={1}>
        {value}
      </AppText>
    </View>
  );
}

/**
 * Converts USD amounts and compact MCap/Volume/NetWorth figures into the user's selected
 * app currency (USD, NGN, EUR, GBP, SOL, etc.) using `useCurrency()`.
 */
export function useCardCurrencyFormatters() {
  const { formatAmount, formatMarketCap } = useCurrency();

  const formatPrice = useCallback(
    (usd: number | null): string => {
      if (usd === null || !Number.isFinite(usd)) {
        return 'N/A';
      }

      return formatAmount(usd);
    },
    [formatAmount],
  );

  const formatCompact = useCallback(
    (usd: number | null): string => {
      if (usd === null || !Number.isFinite(usd) || usd <= 0) {
        return 'N/A';
      }

      return formatMarketCap(usd);
    },
    [formatMarketCap],
  );

  return { formatPrice, formatCompact };
}

export async function safeOpenHttpsUrl(rawUrl: string | null | undefined): Promise<void> {
  const safeUrl = safeHttpsUrl(rawUrl);

  if (safeUrl === undefined) {
    console.warn('[ChatCard] Blocked or skipped non-HTTPS URL:', rawUrl);

    return;
  }

  try {
    await Linking.openURL(safeUrl);
  } catch (cause) {
    console.warn('[ChatCard] Failed to open external HTTPS URL:', cause);
  }
}

export function PrimaryCardButton({
  label,
  onPress,
  tone = 'red',
  icon,
}: {
  label: string;
  onPress: () => void;
  tone?: 'red' | 'green' | 'neutral';
  icon?: keyof typeof Ionicons.glyphMap;
}) {
  const bgStyle =
    tone === 'green' ? styles.btnGreen : tone === 'neutral' ? styles.btnNeutral : styles.btnRed;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.primaryBtn, bgStyle, pressed && styles.pressed]}
    >
      {icon ? <Ionicons name={icon} size={15} color="#FFFFFF" /> : null}
      <AppText style={styles.primaryBtnText} numberOfLines={1}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  surface: {
    width: '100%',
    backgroundColor: '#1E1E1E',
    borderRadius: 24,
    padding: 12,
    gap: 12,
    marginTop: 4,
    marginBottom: 8,
  },
  webHeaderWrap: {
    gap: 8,
  },
  webHeaderTitle: {
    fontFamily: Fonts.medium,
    fontSize: 15,
    color: '#FFFFFF',
  },
  webPillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  webPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 100,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
  },
  webPillDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  webPillText: {
    fontFamily: Fonts.regular,
    fontSize: 12.5,
    color: '#FFFFFF',
  },
  avatarImg: {
    backgroundColor: '#252525',
  },
  avatarFallback: {
    backgroundColor: '#2E2F36',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    fontFamily: Fonts.displayBold,
    fontSize: 12.5,
    color: '#FFFFFF',
  },
  changePositiveText: {
    fontFamily: Fonts.medium,
    fontSize: 11.5,
    color: '#30D158',
  },
  changeNegativeText: {
    fontFamily: Fonts.medium,
    fontSize: 11.5,
    color: '#FF453A',
  },
  statPill: {
    flex: 1,
    minWidth: 0,
    backgroundColor: '#252525',
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statLabel: {
    fontFamily: Fonts.medium,
    fontSize: 10,
    color: 'rgba(255, 255, 255, 0.6)',
    marginBottom: 2,
  },
  statValue: {
    fontFamily: Fonts.medium,
    fontSize: 11,
    color: '#FFFFFF',
  },
  statValuePositive: {
    fontFamily: Fonts.medium,
    fontSize: 11,
    color: '#30D158',
  },
  statValueNegative: {
    fontFamily: Fonts.medium,
    fontSize: 11,
    color: '#FF453A',
  },
  statValueWarning: {
    fontFamily: Fonts.medium,
    fontSize: 11,
    color: '#FEBC2F',
  },
  primaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 14,
    height: 40,
    paddingHorizontal: 14,
  },
  btnRed: {
    backgroundColor: '#FF4B4B',
  },
  btnGreen: {
    backgroundColor: '#27C840',
  },
  btnNeutral: {
    backgroundColor: '#252525',
  },
  primaryBtnText: {
    fontFamily: Fonts.medium,
    fontSize: 13.5,
    color: '#FFFFFF',
  },
  pressed: {
    opacity: 0.78,
  },
});
