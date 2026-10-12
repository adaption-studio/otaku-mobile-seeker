import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppSquircle } from '@/design/components/AppSquircle';
import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import type { DappSite } from '../domain/discoverTypes';
import { RankBadge } from './RankBadge';

type DappListItemProps = {
  dapp: DappSite;
  onPress: (dapp: DappSite) => void;
};

export const DappListItem = memo(function DappListItem({
  dapp,
  onPress,
}: DappListItemProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${dapp.name}, ${dapp.category}, rank ${dapp.rank}`}
      onPress={() => onPress(dapp)}
      style={({ pressed }) => [styles.container, pressed && styles.pressed]}
    >
      {/* Rank Badge Column */}
      <View style={styles.rankColumn}>
        <RankBadge rank={dapp.rank} />
      </View>

      {/* App Icon */}
      <AppSquircle
        borderRadius={14}
        borderSmoothing={1}
        backgroundColor={dapp.icon !== undefined ? 'rgba(255, 255, 255, 0.05)' : (dapp.iconBgColor ?? '#374151')}
        style={styles.iconContainer}
      >
        {dapp.icon !== undefined ? (
          <Image source={dapp.icon} style={styles.icon} contentFit="cover" />
        ) : (
          <AppText style={styles.iconLetter}>{dapp.iconLetter ?? dapp.name[0]}</AppText>
        )}
      </AppSquircle>

      {/* Name & Category Column */}
      <View style={styles.middleColumn}>
        <AppText style={styles.nameText} numberOfLines={1}>
          {dapp.name}
        </AppText>

        <AppText style={styles.categoryText} numberOfLines={1}>
          {dapp.category}
        </AppText>
      </View>

      {/* Action [ ↗ ] Button */}
      <AppSquircle
        borderRadius={12}
        borderSmoothing={1}
        backgroundColor="rgba(255, 255, 255, 0.08)"
        style={styles.actionBtn}
      >
        <Ionicons
          name="arrow-up"
          size={16}
          color="rgba(255, 255, 255, 0.85)"
          style={styles.arrowIcon}
        />
      </AppSquircle>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    gap: 12,
  },
  rankColumn: {
    width: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconContainer: {
    width: 44,
    height: 44,
    borderRadius: 14,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: {
    width: '100%',
    height: '100%',
  },
  iconLetter: {
    fontFamily: Fonts.bold,
    fontSize: 18,
    lineHeight: 22,
    color: palette.white,
  },
  middleColumn: {
    flex: 1,
    justifyContent: 'center',
    gap: 3,
    minWidth: 0,
  },
  nameText: {
    fontFamily: Fonts.medium,
    fontSize: 16,
    lineHeight: 20,
    color: palette.white,
  },
  categoryText: {
    fontFamily: Fonts.regular,
    fontSize: 13,
    lineHeight: 16,
    color: 'rgba(255, 255, 255, 0.40)',
  },
  actionBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowIcon: {
    transform: [{ rotate: '45deg' }],
  },
  pressed: {
    opacity: 0.75,
  },
});
