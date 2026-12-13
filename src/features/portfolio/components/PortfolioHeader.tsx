import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppSquircle } from '@/design/components/AppSquircle';
import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import type { PortfolioSummary } from '@/features/portfolio/domain/portfolioTypes';

const COPY_ICON = require('@/assets/home-screen/copy.svg');

const CHECK_ICON = require('@/assets/swap-send-screen/check.svg');

const HISTORY_ICON = require('@/assets/home-screen/history.svg');

type PortfolioHeaderProps = {
  summary: PortfolioSummary;
  onCopyAddress: () => void;
  onPressHistory?: () => void;
  onPressScan?: () => void;
};

export const PortfolioHeader = memo(function PortfolioHeader({
  summary,
  onCopyAddress,
  onPressHistory,
  onPressScan,
}: PortfolioHeaderProps) {
  const [isCopied, setIsCopied] = useState(false);
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (resetTimerRef.current) {
        clearTimeout(resetTimerRef.current);
      }
    };
  }, []);

  const handleCopyAddress = useCallback(() => {
    onCopyAddress();
    setIsCopied(true);

    if (resetTimerRef.current) {
      clearTimeout(resetTimerRef.current);
    }

    resetTimerRef.current = setTimeout(() => setIsCopied(false), 2000);
  }, [onCopyAddress]);

  return (
    <View style={styles.container}>
      <View style={styles.leftGroup}>
        {/* User Profile Pill (Figma node 442:1397) */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="User profile"
          style={({ pressed }) => pressed && styles.pressed}>
          <AppSquircle
            borderRadius={24}
            borderSmoothing={1}
            backgroundColor="rgba(255, 255, 255, 0.03)"
            borderWidth={1}
            borderColor="rgba(255, 255, 255, 0.05)"
            style={styles.profilePill}>
            <Image
              source={summary.avatarSource}
              style={styles.avatar}
              contentFit="cover"
            />
            <AppText style={styles.username} numberOfLines={1}>
              {summary.username}
            </AppText>
          </AppSquircle>
        </Pressable>

        {/* Copy Address Button (Figma node 442:1412) */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Copy wallet address"
          onPress={handleCopyAddress}
          style={({ pressed }) => pressed && styles.pressed}>
          <AppSquircle
            borderRadius={16}
            borderSmoothing={1}
            backgroundColor="rgba(255, 255, 255, 0.03)"
            borderWidth={1}
            borderColor="rgba(255, 255, 255, 0.05)"
            style={styles.iconButton}>
            <Image
              source={isCopied ? CHECK_ICON : COPY_ICON}
              style={styles.icon}
              contentFit="contain"
            />
          </AppSquircle>
        </Pressable>
      </View>

      <View style={styles.rightGroup}>
        {onPressScan ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Scan WalletConnect QR code"
            onPress={onPressScan}
            style={({ pressed }) => pressed && styles.pressed}>
            <AppSquircle
              borderRadius={16}
              borderSmoothing={1}
              backgroundColor="rgba(255, 255, 255, 0.03)"
              borderWidth={1}
              borderColor="rgba(255, 255, 255, 0.05)"
              style={styles.iconButton}>
              <Ionicons name="qr-code-outline" size={20} color={palette.white} />
            </AppSquircle>
          </Pressable>
        ) : null}

        {/* History Button (Figma node 442:1394) */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Transaction history"
          onPress={onPressHistory}
          style={({ pressed }) => pressed && styles.pressed}>
          <AppSquircle
            borderRadius={16}
            borderSmoothing={1}
            backgroundColor="rgba(255, 255, 255, 0.03)"
            borderWidth={1}
            borderColor="rgba(255, 255, 255, 0.05)"
            style={styles.iconButton}>
            <Image
              source={HISTORY_ICON}
              style={styles.icon}
              contentFit="contain"
            />
          </AppSquircle>
        </Pressable>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 0,
    paddingTop: 12,
    paddingBottom: 16,
  },
  leftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  rightGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  profilePill: {
    height: 47,
    paddingLeft: 7,
    paddingRight: 13,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  avatar: {
    width: 30,
    height: 30,
    borderRadius: 100,
  },
  username: {
    fontFamily: Fonts.displayRegular,
    fontSize: 18,
    lineHeight: 21,
    color: palette.white,
  },
  iconButton: {
    width: 47,
    height: 47,
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: {
    width: 21,
    height: 21,
  },
  pressed: {
    opacity: 0.75,
    transform: [{ scale: 0.96 }],
  },
});
