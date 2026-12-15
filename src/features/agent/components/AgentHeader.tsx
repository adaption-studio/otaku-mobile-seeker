import { Image } from 'expo-image';
import { memo, useEffect } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { AppSquircle } from '@/design/components/AppSquircle';
import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import { useTranslation } from '@/shared/hooks/useTranslation';
import type { AgentFilterType, AgentTabType } from '../domain/agentTypes';

const FILTER_ICON = require('@/assets/agent-screen/Filter.svg');

const SEARCH_ICON = require('@/assets/agent-screen/Magnifying Glass Icon.svg');

type AgentHeaderProps = {
  activeTab: AgentTabType;
  onSelectTab: (tab: AgentTabType) => void;
  filter: AgentFilterType;
  onPressFilter: () => void;
  isSearchActive: boolean;
  onPressSearch: () => void;
  searchQuery: string;
  onChangeSearchQuery: (text: string) => void;
};

const TAB_PILL_WIDTH = 92;

export const AgentHeader = memo(function AgentHeader({
  activeTab,
  onSelectTab,
  filter,
  onPressFilter,
  isSearchActive,
  onPressSearch,
  searchQuery,
  onChangeSearchQuery,
}: AgentHeaderProps) {
  const { t } = useTranslation();
  const isAgents = activeTab === 'agents';
  const pillOffset = useSharedValue(isAgents ? 0 : 1);

  useEffect(() => {
    pillOffset.value = withSpring(isAgents ? 0 : 1, {
      damping: 20,
      stiffness: 220,
      mass: 0.6,
    });
  }, [isAgents, pillOffset]);

  const animatedIndicatorStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: pillOffset.value * TAB_PILL_WIDTH }],
  }));

  return (
    <View style={styles.container}>
      <View style={styles.topRow}>
        {/* Tab Switcher: Agents | Chats (Figma node 442:1900) */}
        <View style={styles.tabSwitcher}>
          <Animated.View
            style={[styles.activePillBackground, animatedIndicatorStyle]}
          />

          <Pressable
            accessibilityRole="tab"
            accessibilityState={{ selected: isAgents }}
            accessibilityLabel={t('agentHeader.agentsTab')}
            onPress={() => onSelectTab('agents')}
            style={styles.tabButton}
          >
            <AppText
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.72}
              style={[
                styles.tabText,
                { color: isAgents ? palette.white : 'rgba(255, 255, 255, 0.40)' },
              ]}
            >
              {t('agentHeader.agentsTab')}
            </AppText>
          </Pressable>

          <Pressable
            accessibilityRole="tab"
            accessibilityState={{ selected: !isAgents }}
            accessibilityLabel={t('agentHeader.chatsTab')}
            onPress={() => onSelectTab('chats')}
            style={styles.tabButton}
          >
            <AppText
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.72}
              style={[
                styles.tabText,
                { color: !isAgents ? palette.white : 'rgba(255, 255, 255, 0.40)' },
              ]}
            >
              {t('agentHeader.chatsTab')}
            </AppText>
          </Pressable>
        </View>

        {/* Right Header Action Button (Filter or Search, Figma nodes 442:1885 / 442:1065) */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={isAgents ? `Filter agents (${filter})` : 'Search chats'}
          onPress={isAgents ? onPressFilter : onPressSearch}
          style={({ pressed }) => pressed && styles.pressed}
        >
          <AppSquircle
            borderRadius={16}
            borderSmoothing={1}
            backgroundColor="rgba(255, 255, 255, 0.05)"
            style={styles.actionButton}
          >
            {isAgents ? (
              <>
                <Image
                  source={FILTER_ICON}
                  style={styles.actionIcon}
                  contentFit="contain"
                  tintColor={filter !== 'all' ? '#27C840' : 'rgba(255, 255, 255, 0.80)'}
                />
                {filter !== 'all' ? <View style={styles.filterDot} /> : null}
              </>
            ) : (
              <Image
                source={SEARCH_ICON}
                style={styles.actionIcon}
                contentFit="contain"
                tintColor={isSearchActive ? '#27C840' : 'rgba(255, 255, 255, 0.80)'}
              />
            )}
          </AppSquircle>
        </Pressable>
      </View>

      {/* Expandable Search Input on Chats tab */}
      {!isAgents && isSearchActive ? (
        <View style={styles.searchContainer}>
          <TextInput
            placeholder={t('agentHeader.searchConversations')}
            placeholderTextColor="rgba(255, 255, 255, 0.40)"
            value={searchQuery}
            onChangeText={onChangeSearchQuery}
            autoFocus
            style={styles.searchInput}
          />
        </View>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  tabSwitcher: {
    width: TAB_PILL_WIDTH * 2 + 10,
    height: 47,
    borderRadius: 100,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    flexDirection: 'row',
    alignItems: 'center',
    padding: 5,
    position: 'relative',
  },
  activePillBackground: {
    position: 'absolute',
    left: 5,
    width: TAB_PILL_WIDTH,
    height: 37,
    borderRadius: 100,
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
  },
  tabButton: {
    width: TAB_PILL_WIDTH,
    height: 37,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  tabText: {
    fontFamily: Fonts.displayRegular,
    fontSize: 16,
    lineHeight: 20,
  },
  actionButton: {
    width: 47,
    height: 47,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  actionIcon: {
    width: 18,
    height: 18,
  },
  filterDot: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#27C840',
  },
  searchContainer: {
    marginTop: 12,
    marginBottom: 4,
    height: 58,
    backgroundColor: '#252525',
    borderRadius: 20,
    paddingHorizontal: 18,
    justifyContent: 'center',
  },
  searchInput: {
    color: palette.white,
    fontFamily: Fonts.regular,
    fontSize: 16,
    height: 58,
    paddingVertical: 0,
  },
  pressed: {
    opacity: 0.8,
  },
});
