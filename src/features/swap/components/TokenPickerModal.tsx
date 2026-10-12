import { Image } from 'expo-image';
import { memo, useCallback } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';

import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';
import { MOCK_SWAP_TOKENS } from '../data/mockSwapTokens';
import { formatDollarAmount } from '../domain/swapHelpers';
import type { SwapToken } from '../domain/swapTypes';

interface TokenPickerModalProps {
  visible: boolean;
  onClose: () => void;
  onSelectToken: (token: SwapToken) => void;
  selectedTokenId?: string;
  /** Tokens to display. Defaults to the bundled list when omitted. */
  tokens?: SwapToken[];
}

export const TokenPickerModal = memo(function TokenPickerModal({
  visible,
  onClose,
  onSelectToken,
  selectedTokenId,
  tokens = MOCK_SWAP_TOKENS,
}: TokenPickerModalProps) {
  const handleSelect = useCallback(
    (token: SwapToken) => {
      onSelectToken(token);
      onClose();
    },
    [onSelectToken, onClose],
  );

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.modalCard} onPress={(e) => e.stopPropagation()}>
          <View style={styles.headerRow}>
            <AppText style={styles.title}>Select Token</AppText>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <AppText style={styles.closeText}>✕</AppText>
            </Pressable>
          </View>

          <View style={styles.tokenList}>
            {tokens.map((token) => {
              const isSelected = token.id === selectedTokenId;

              return (
                <Pressable
                  key={token.id}
                  onPress={() => handleSelect(token)}
                  style={({ pressed }) => [
                    styles.tokenRow,
                    isSelected && styles.tokenRowSelected,
                    pressed && styles.pressed,
                  ]}
                >
                  <View style={styles.tokenLeft}>
                    <Image
                      source={token.icon}
                      style={styles.tokenIcon}
                      contentFit="cover"
                    />
                    <View style={styles.tokenTextCol}>
                      <AppText style={styles.tokenTicker}>{token.ticker}</AppText>
                      <AppText style={styles.tokenName}>{token.name}</AppText>
                    </View>
                  </View>

                  <View style={styles.tokenRight}>
                    <AppText style={styles.tokenPrice}>
                      {formatDollarAmount(token.priceUsd)}
                    </AppText>
                    <AppText style={styles.tokenBalance}>
                      Bal: {token.balance}
                    </AppText>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
});

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#222222',
    borderRadius: 28,
    padding: 20,
    borderWidth: 1,
    borderColor: '#333333',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  title: {
    color: '#FFFFFF',
    fontFamily: Fonts.displayMedium,
    fontSize: 18,
  },
  closeBtn: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  closeText: {
    color: '#FFFFFF',
    fontSize: 14,
  },
  tokenList: {
    gap: 8,
  },
  tokenRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
  },
  tokenRowSelected: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  tokenLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  tokenIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
  },
  tokenTextCol: {
    gap: 2,
  },
  tokenTicker: {
    color: '#FFFFFF',
    fontFamily: Fonts.displayMedium,
    fontSize: 16,
  },
  tokenName: {
    color: '#939393',
    fontFamily: Fonts.regular,
    fontSize: 12,
  },
  tokenRight: {
    alignItems: 'flex-end',
    gap: 2,
  },
  tokenPrice: {
    color: '#FFFFFF',
    fontFamily: Fonts.displayRegular,
    fontSize: 15,
  },
  tokenBalance: {
    color: '#939393',
    fontFamily: Fonts.regular,
    fontSize: 12,
  },
  pressed: {
    opacity: 0.7,
  },
});
