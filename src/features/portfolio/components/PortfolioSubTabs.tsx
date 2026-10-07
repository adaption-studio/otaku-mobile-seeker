import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import type { PortfolioTab } from '@/features/portfolio/domain/portfolioTypes';

type PortfolioSubTabsProps = {
  activeTab: PortfolioTab;
  onSelectTab: (tab: PortfolioTab) => void;
};

export const PortfolioSubTabs = memo(function PortfolioSubTabs({
  activeTab,
  onSelectTab,
}: PortfolioSubTabsProps) {
  const isTokens = activeTab === 'tokens';
  const isCollectibles = activeTab === 'collectibles';

  return (
    <View style={styles.container}>
      {/* Tokens Tab (Figma node 442:1408) */}
      <Pressable
        accessibilityRole="tab"
        accessibilityState={{ selected: isTokens }}
        onPress={() => onSelectTab('tokens')}
        hitSlop={8}
        style={styles.tabItem}>
        <AppText style={[styles.tabLabel, isTokens ? styles.activeLabel : styles.inactiveLabel]}>
          Tokens
        </AppText>
      </Pressable>

      {/* Collectables Tab (Figma node 442:1409) */}
      <Pressable
        accessibilityRole="tab"
        accessibilityState={{ selected: isCollectibles }}
        onPress={() => onSelectTab('collectibles')}
        hitSlop={8}
        style={styles.tabItem}>
        <AppText
          style={[styles.tabLabel, isCollectibles ? styles.activeLabel : styles.inactiveLabel]}>
          Collectables
        </AppText>
      </Pressable>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    paddingHorizontal: 0,
    marginTop: 22,
    marginBottom: 14,
  },
  tabItem: {
    paddingVertical: 4,
  },
  tabLabel: {
    fontFamily: Fonts.displayRegular,
    fontSize: 15,
    lineHeight: 18,
  },
  activeLabel: {
    color: palette.white,
  },
  inactiveLabel: {
    color: 'rgba(255, 255, 255, 0.40)',
  },
});
