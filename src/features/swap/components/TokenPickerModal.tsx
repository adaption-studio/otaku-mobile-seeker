import { Ionicons } from '@expo/vector-icons';
import { LegendList } from '@legendapp/list/react-native';
import { Image } from 'expo-image';
import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppSquircle } from '@/design/components/AppSquircle';
import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import { MOCK_SWAP_TOKENS } from '../data/mockSwapTokens';
import { formatDollarAmount } from '../domain/swapHelpers';
import type { SwapToken } from '../domain/swapTypes';

const CANCEL_ICON = require('@/assets/swap-send-screen/Cancel.svg');

function isSol(token: SwapToken): boolean {
  return (
    token.id.toLowerCase() === 'sol' ||
    token.ticker.toUpperCase() === '$SOL' ||
    (token.mint ?? '').toUpperCase().startsWith('SO1111')
  );
}

interface TokenPickerModalProps {
  visible: boolean;
  onClose: () => void;
  onSelectToken: (token: SwapToken) => void;
  /** Tokens to display. Defaults to the bundled list when omitted. */
  tokens?: SwapToken[];
  mode?: 'input' | 'output';
}

export const TokenPickerModal = memo(function TokenPickerModal({
  visible,
  onClose,
  onSelectToken,
  tokens = MOCK_SWAP_TOKENS,
  mode = 'output',
}: TokenPickerModalProps) {
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!visible) {
      setQuery('');
    }
  }, [visible]);

  const visibleTokens = useMemo(() => {
    let base = tokens;

    if (mode === 'input') {
      const held = tokens.filter((token) => token.balance > 0);
      base = held.length > 0 ? held : tokens.filter(isSol);
    }

    const q = query.trim().toLowerCase();

    if (q.length === 0) {
      return base;
    }

    return base.filter(
      (token) =>
        token.ticker.toLowerCase().includes(q) ||
        token.name.toLowerCase().includes(q) ||
        (token.mint ?? '').toLowerCase().includes(q)
    );
  }, [tokens, mode, query]);

  const handleSelect = useCallback(
    (token: SwapToken) => {
      onSelectToken(token);
      onClose();
    },
    [onSelectToken, onClose]
  );

  const renderItem = useCallback(
    ({ item }: { item: SwapToken }) => (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${item.name} ${item.ticker}`}
        onPress={() => handleSelect(item)}
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      >
        <AppSquircle
          borderRadius={14}
          borderSmoothing={1}
          backgroundColor="rgba(255, 255, 255, 0.05)"
          style={styles.iconContainer}
        >
          <Image source={item.icon} style={styles.icon} contentFit="cover" />
        </AppSquircle>

        <View style={styles.middleColumn}>
          <View style={styles.titleRow}>
            <AppText style={styles.tokenName} numberOfLines={1}>
              {item.name}
            </AppText>
            <AppText style={styles.ticker} numberOfLines={1}>
              {item.ticker}
            </AppText>
          </View>

          <View style={styles.metaRow}>
            <AppText style={styles.metaText}>{formatDollarAmount(item.priceUsd)}</AppText>
          </View>
        </View>

        <View style={styles.rightColumn}>
          <AppText style={styles.balanceText} numberOfLines={1}>
            {formatDollarAmount(item.balance * item.priceUsd)}
          </AppText>
          <View style={styles.mcapRow}>
            <AppText style={styles.mcapLabel}>BAL</AppText>
            <AppText style={styles.mcapValue}>{item.balance}</AppText>
          </View>
        </View>
      </Pressable>
    ),
    [handleSelect]
  );

  const keyExtractor = useCallback((item: SwapToken) => item.id, []);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <View style={[styles.screen, { paddingTop: insets.top + 8 }]}>
        <View style={styles.header}>
          <View style={styles.titlePill}>
            <AppText style={styles.titleText}>Select Token</AppText>
          </View>

          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Close token selector"
            style={({ pressed }) => [styles.closeButton, pressed && styles.pressed]}
          >
            <Image source={CANCEL_ICON} style={styles.closeIcon} contentFit="contain" />
          </Pressable>
        </View>

        <View style={styles.searchContainer}>
          <View style={styles.searchInputContainer}>
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search token name or symbol"
              placeholderTextColor="rgba(255, 255, 255, 0.35)"
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="search"
              style={styles.searchInput}
            />
            {query.length > 0 ? (
              <Pressable onPress={() => setQuery('')} hitSlop={8} accessibilityLabel="Clear search" style={styles.clearButton}>
                <Ionicons name="close-circle" size={18} color="rgba(255, 255, 255, 0.45)" />
              </Pressable>
            ) : null}
          </View>
        </View>

        <LegendList
          style={styles.list}
          data={visibleTokens}
          renderItem={renderItem}
          keyExtractor={keyExtractor}
          getFixedItemSize={() => 64}
          estimatedItemSize={64}
          recycleItems={true}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.listContent, { paddingBottom: insets.bottom + 24 }]}
          ListEmptyComponent={
            <View style={styles.empty}>
              <AppText style={styles.emptyText}>No tokens found</AppText>
            </View>
          }
        />
      </View>
    </Modal>
  );
});

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#1A1A1A',
  },
  header: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  titlePill: {
    height: 45,
    paddingHorizontal: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderRadius: 100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleText: {
    color: '#FFFFFF',
    fontFamily: Fonts.displayRegular,
    fontSize: 18,
    lineHeight: 21,
  },
  closeButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeIcon: {
    width: 18,
    height: 18,
  },
  searchContainer: {
    paddingHorizontal: 16,
    marginBottom: 8,
  },
  searchInputContainer: {
    height: 47,
    borderRadius: 100,
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
  },
  searchInput: {
    flex: 1,
    height: '100%',
    paddingVertical: 0,
    fontFamily: Fonts.displayRegular,
    fontSize: 18,
    color: '#FFFFFF',
  },
  clearButton: {
    paddingLeft: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 4,
  },
  // Row mirrors the portfolio `TokenListItem` design.
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    gap: 10,
  },
  pressed: {
    opacity: 0.75,
  },
  iconContainer: {
    width: 44,
    height: 44,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  icon: {
    width: '100%',
    height: '100%',
  },
  middleColumn: {
    flex: 1,
    justifyContent: 'center',
    gap: 5,
    minWidth: 0,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
    flexShrink: 1,
  },
  tokenName: {
    fontFamily: Fonts.displayRegular,
    fontSize: 16,
    lineHeight: 19,
    color: palette.white,
    flexShrink: 1,
  },
  ticker: {
    fontFamily: Fonts.displayRegular,
    fontSize: 16,
    lineHeight: 19,
    color: 'rgba(255, 255, 255, 0.40)',
    flexShrink: 0,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metaText: {
    fontFamily: Fonts.displayRegular,
    fontSize: 12,
    lineHeight: 14,
    color: palette.white,
  },
  rightColumn: {
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 5,
    flexShrink: 0,
  },
  balanceText: {
    fontFamily: Fonts.displayRegular,
    fontSize: 16,
    lineHeight: 19,
    color: palette.white,
  },
  mcapRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  mcapLabel: {
    fontFamily: Fonts.displayRegular,
    fontSize: 12,
    lineHeight: 14,
    color: '#FEBC2F',
  },
  mcapValue: {
    fontFamily: Fonts.displayRegular,
    fontSize: 12,
    lineHeight: 14,
    color: '#FEBC2F',
  },
  empty: {
    paddingTop: 48,
    alignItems: 'center',
  },
  emptyText: {
    color: 'rgba(255, 255, 255, 0.4)',
    fontFamily: Fonts.regular,
    fontSize: 14,
  },
});
