import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { Image } from 'expo-image';
import { memo, useCallback, useMemo, useState } from 'react';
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
import { sanitizeDecimalInput } from '@/features/swap/domain/swapHelpers';
import { formatPrice } from '@/features/token-details/domain/tokenFormatters';
import { useNotification } from '@/shared/providers/NotificationProvider';
import type {
  PerpAutoCloseConfig,
  PerpMarketDetail,
  PerpOrderType,
  PerpSide,
} from '../domain/perpTypes';
import { PerpAutoCloseSheet } from './PerpAutoCloseSheet';

type PerpOrderModalProps = {
  visible: boolean;
  side: PerpSide;
  market: PerpMarketDetail;
  availableUsdc: number;
  onClose: () => void;
};

const KEYPAD_ROWS: readonly (readonly string[])[] = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  ['.', '0', 'back'],
];

const LEVERAGE_PRESETS = [1, 2, 5, 10, 20];

export const PerpOrderModal = memo(function PerpOrderModal({
  visible,
  side,
  market,
  availableUsdc,
  onClose,
}: PerpOrderModalProps) {
  const insets = useSafeAreaInsets();
  const { showSuccess } = useNotification();
  const [amountStr, setAmountStr] = useState('0');
  const [orderType, setOrderType] = useState<PerpOrderType>('market');
  const [limitPriceStr, setLimitPriceState] = useState('');
  const [leverage, setLeverage] = useState(() => Math.min(5, market.maxLeverage));
  const [showOrderTypeSheet, setShowOrderTypeSheet] = useState(false);
  const [showLeverageSheet, setShowLeverageSheet] = useState(false);
  const [showAutoCloseSheet, setShowAutoCloseSheet] = useState(false);

  const handleChangeLimitPrice = useCallback((text: string) => {
    setLimitPriceState(sanitizeDecimalInput(text, 6));
  }, []);

  const [autoClose, setAutoClose] = useState<PerpAutoCloseConfig>({
    takeProfitPct: null,
    stopLossPct: null,
    takeProfitPrice: null,
    stopLossPrice: null,
  });

  const amountNum = useMemo(() => {
    const parsed = Number(amountStr);

    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  }, [amountStr]);

  const entryPrice = useMemo(() => {
    if (orderType === 'limit') {
      const parsed = Number(limitPriceStr);

      if (Number.isFinite(parsed) && parsed > 0) {
        return parsed;
      }
    }

    return market.markPrice;
  }, [orderType, limitPriceStr, market.markPrice]);

  const notionalUsd = amountNum * leverage;
  const isInsufficient = amountNum > availableUsdc;
  const isLong = side === 'long';
  const sideLabel = isLong ? 'Long' : 'Short';

  const handleKeyPress = useCallback((key: string) => {
    setAmountStr((prev) => {
      if (key === 'back') {
        const next = prev.slice(0, -1);

        return next.length === 0 ? '0' : next;
      }

      if (key === '.') {
        if (prev.includes('.')) return prev;

        return `${prev}.`;
      }

      if (prev === '0') {
        return key;
      }

      if (prev.length >= 10) {
        return prev;
      }

      return `${prev}${key}`;
    });
  }, []);

  const handleSaveAutoClose = useCallback((nextConfig: PerpAutoCloseConfig) => {
    setAutoClose(nextConfig);
    setShowAutoCloseSheet(false);
  }, []);

  const handleResetAutoClose = useCallback(() => {
    setAutoClose({
      takeProfitPct: null,
      stopLossPct: null,
      takeProfitPrice: null,
      stopLossPrice: null,
    });
    setShowAutoCloseSheet(false);
  }, []);

  const handleSubmitOrder = useCallback(() => {
    if (amountNum <= 0 || isInsufficient) {
      return;
    }

    showSuccess(
      `${sideLabel} ${market.symbol}`,
      `${orderType === 'market' ? 'Market' : 'Limit'} ${sideLabel.toLowerCase()} $${amountNum.toFixed(2)} at ${leverage}x ($${notionalUsd.toFixed(2)} size) prepared for Phoenix Trade.`,
    );
    onClose();
  }, [
    amountNum,
    isInsufficient,
    sideLabel,
    market.symbol,
    orderType,
    leverage,
    notionalUsd,
    showSuccess,
    onClose,
  ]);

  const allowedLeverages = useMemo(
    () => LEVERAGE_PRESETS.filter((lv) => lv <= Math.max(1, market.maxLeverage)),
    [market.maxLeverage],
  );

  const hasAutoClose = autoClose.takeProfitPct !== null || autoClose.stopLossPct !== null;

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>
      <View style={[styles.screen, { paddingTop: Math.max(insets.top + 8, 20), paddingBottom: Math.max(insets.bottom + 12, 20) }]}>
        {/* Header */}
        <View style={styles.headerRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close order screen"
            onPress={onClose}
            style={styles.closeBtn}
          >
            <Ionicons name="close" size={20} color={palette.white} />
          </Pressable>

          <View style={styles.headerCenter}>
            <View style={styles.headerTitleRow}>
              <AppText style={styles.headerTitle}>{sideLabel}</AppText>
              {market.logoUri ? (
                <Image source={{ uri: market.logoUri }} style={styles.marketBadgeImg} contentFit="cover" />
              ) : (
                <View style={styles.marketBadgeFallback}>
                  <AppText style={styles.marketBadgeText}>{market.symbol.slice(0, 3)}</AppText>
                </View>
              )}
              <AppText style={styles.headerTitle}>{market.symbol}</AppText>
            </View>
            <AppText style={styles.headerSub}>Price {formatPrice(market.markPrice)}</AppText>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Select order type"
            onPress={() => setShowOrderTypeSheet(true)}
            style={styles.orderTypeBtn}
          >
            <AppText style={styles.orderTypeText}>
              {orderType === 'market' ? 'Market' : 'Limit'}
            </AppText>
            <Ionicons name="chevron-down" size={14} color="rgba(255, 255, 255, 0.75)" />
          </Pressable>
        </View>

        {/* Big Amount Display */}
        <View style={styles.amountBlock}>
          <AppText style={styles.amountText} numberOfLines={1} adjustsFontSizeToFit>
            ${amountStr}
          </AppText>

          {isInsufficient ? (
            <AppText style={styles.insufficientText}>Insufficient Funds</AppText>
          ) : amountNum > 0 ? (
            <AppText style={styles.notionalText}>
              Position size ${notionalUsd.toFixed(2)} ({leverage}x)
            </AppText>
          ) : (
            <AppText style={styles.notionalText}>Enter collateral in USDC</AppText>
          )}

          {orderType === 'limit' ? (
            <View style={styles.limitRow}>
              <AppText style={styles.limitLabel}>Limit Price</AppText>
              <TextInput
                value={limitPriceStr}
                onChangeText={handleChangeLimitPrice}
                keyboardType="decimal-pad"
                inputMode="decimal"
                autoCorrect={false}
                autoCapitalize="none"
                spellCheck={false}
                maxLength={16}
                placeholder={market.markPrice > 0 ? market.markPrice.toFixed(2) : '0.00'}
                placeholderTextColor="rgba(255, 255, 255, 0.35)"
                style={styles.limitInput}
              />
            </View>
          ) : null}
        </View>

        {/* Balance + Controls */}
        <View style={styles.controlsSection}>
          <View style={styles.balanceRow}>
            <AppText style={styles.balanceLabel}>
              USDC • ${availableUsdc.toFixed(2)}
            </AppText>
            <Pressable
              accessibilityRole="button"
              onPress={() => setAmountStr(availableUsdc > 0 ? availableUsdc.toFixed(2) : '0')}
            >
              <AppText style={styles.maxText}>MAX</AppText>
            </Pressable>
          </View>

          <View style={styles.pillRow}>
            <Pressable
              accessibilityRole="button"
              onPress={() => setShowLeverageSheet(true)}
              style={styles.controlPill}
            >
              <Ionicons name="speedometer-outline" size={16} color={palette.white} />
              <AppText style={styles.controlPillText}>{leverage}x Leverage</AppText>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              onPress={() => setShowAutoCloseSheet(true)}
              style={[styles.controlPill, hasAutoClose && styles.controlPillActive]}
            >
              <AppText style={styles.controlPillText}>
                {hasAutoClose
                  ? `TP ${autoClose.takeProfitPct ?? '-'}% / SL ${autoClose.stopLossPct ?? '-'}%`
                  : 'Auto-Close'}
              </AppText>
              <Ionicons
                name={hasAutoClose ? 'checkmark-circle' : 'add'}
                size={16}
                color={hasAutoClose ? '#27C840' : palette.white}
              />
            </Pressable>
          </View>
        </View>

        {/* Numeric Keypad */}
        <View style={styles.keypad}>
          {KEYPAD_ROWS.map((row, rowIdx) => (
            <View key={`row-${rowIdx}`} style={styles.keypadRow}>
              {row.map((key) => (
                <Pressable
                  key={key}
                  accessibilityRole="button"
                  accessibilityLabel={key === 'back' ? 'Delete digit' : `Digit ${key}`}
                  onPress={() => handleKeyPress(key)}
                  style={({ pressed }) => [styles.keyBtn, pressed && styles.keyPressed]}
                >
                  {key === 'back' ? (
                    <Ionicons name="chevron-back" size={22} color={palette.white} />
                  ) : (
                    <AppText style={styles.keyText}>{key}</AppText>
                  )}
                </Pressable>
              ))}
            </View>
          ))}
        </View>

        {/* Submit CTA */}
        <View style={styles.footer}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Confirm ${sideLabel} ${market.symbol}`}
            disabled={amountNum <= 0 || isInsufficient}
            onPress={handleSubmitOrder}
            style={({ pressed }) => [
              styles.submitBtn,
              isLong ? styles.longBtn : styles.shortBtn,
              (amountNum <= 0 || isInsufficient) && styles.submitDisabled,
              pressed && styles.pressed,
            ]}
          >
            <AppText style={styles.submitText}>
              {sideLabel} {market.symbol}
            </AppText>
          </Pressable>

          <AppText style={styles.feeNote}>
            {market.takerFeePct.toFixed(3)}% taker fee • Executed on Phoenix Trade
          </AppText>
        </View>

        {/* Order Type Bottom Sheet */}
        <Modal
          visible={showOrderTypeSheet}
          transparent
          animationType="fade"
          onRequestClose={() => setShowOrderTypeSheet(false)}
        >
          <Pressable style={styles.sheetBackdrop} onPress={() => setShowOrderTypeSheet(false)}>
            <BlurView
              intensity={45}
              tint="default"
              experimentalBlurMethod="dimezisBlurView"
              style={StyleSheet.absoluteFill}
            />
            <View style={[styles.sheetCard, { paddingBottom: Math.max(insets.bottom + 14, 24) }]}>
              <View style={styles.sheetHandle} />
              <AppText style={styles.sheetTitle}>Order Type</AppText>

              <AppSquircle borderRadius={18} borderSmoothing={1} backgroundColor="#202020" style={styles.sheetOptions}>
                <Pressable
                  style={styles.sheetOptionRow}
                  onPress={() => {
                    setOrderType('market');
                    setShowOrderTypeSheet(false);
                  }}
                >
                  <Ionicons
                    name={orderType === 'market' ? 'checkmark' : 'ellipse-outline'}
                    size={18}
                    color={orderType === 'market' ? '#27C840' : 'rgba(255,255,255,0.3)'}
                  />
                  <View style={styles.sheetOptionTextCol}>
                    <AppText style={styles.sheetOptionTitle}>Market Order</AppText>
                    <AppText style={styles.sheetOptionSub}>Trade at the best available price.</AppText>
                  </View>
                </Pressable>

                <View style={styles.sheetDivider} />

                <Pressable
                  style={styles.sheetOptionRow}
                  onPress={() => {
                    setOrderType('limit');
                    setShowOrderTypeSheet(false);
                  }}
                >
                  <Ionicons
                    name={orderType === 'limit' ? 'checkmark' : 'ellipse-outline'}
                    size={18}
                    color={orderType === 'limit' ? '#27C840' : 'rgba(255,255,255,0.3)'}
                  />
                  <View style={styles.sheetOptionTextCol}>
                    <AppText style={styles.sheetOptionTitle}>Limit Order</AppText>
                    <AppText style={styles.sheetOptionSub}>Trade at a specific price you set.</AppText>
                  </View>
                </Pressable>
              </AppSquircle>
            </View>
          </Pressable>
        </Modal>

        {/* Leverage Selector Sheet */}
        <Modal
          visible={showLeverageSheet}
          transparent
          animationType="fade"
          onRequestClose={() => setShowLeverageSheet(false)}
        >
          <Pressable style={styles.sheetBackdrop} onPress={() => setShowLeverageSheet(false)}>
            <BlurView
              intensity={45}
              tint="default"
              experimentalBlurMethod="dimezisBlurView"
              style={StyleSheet.absoluteFill}
            />
            <View style={[styles.sheetCard, { paddingBottom: Math.max(insets.bottom + 14, 24) }]}>
              <View style={styles.sheetHandle} />
              <AppText style={styles.sheetTitle}>Select Leverage (Max {market.maxLeverage}x)</AppText>
              <View style={styles.leverageGrid}>
                {allowedLeverages.map((lv) => (
                  <Pressable
                    key={lv}
                    onPress={() => {
                      setLeverage(lv);
                      setShowLeverageSheet(false);
                    }}
                    style={[styles.leverageChip, leverage === lv && styles.leverageChipActive]}
                  >
                    <AppText style={[styles.leverageChipText, leverage === lv && styles.leverageChipTextActive]}>
                      {lv}x
                    </AppText>
                  </Pressable>
                ))}
              </View>
            </View>
          </Pressable>
        </Modal>

        {/* Interactive Draggable Auto-Close (TP / SL) Sheet */}
        <PerpAutoCloseSheet
          visible={showAutoCloseSheet}
          side={side}
          market={market}
          entryPrice={entryPrice}
          notionalUsd={notionalUsd}
          initialConfig={autoClose}
          onSave={handleSaveAutoClose}
          onReset={handleResetAutoClose}
          onClose={() => setShowAutoCloseSheet(false)}
        />
      </View>
    </Modal>
  );
});

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#1A1A1A',
    paddingHorizontal: 18,
    justifyContent: 'space-between',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  closeBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#252525',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCenter: {
    flex: 1,
    gap: 2,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  marketBadgeImg: {
    width: 20,
    height: 20,
    borderRadius: 10,
  },
  marketBadgeFallback: {
    height: 20,
    minWidth: 20,
    paddingHorizontal: 4,
    borderRadius: 10,
    backgroundColor: '#253147',
    alignItems: 'center',
    justifyContent: 'center',
  },
  marketBadgeText: {
    fontFamily: Fonts.displayBold,
    fontSize: 8,
    lineHeight: 11,
    color: '#A5C0F7',
  },
  headerTitle: {
    fontFamily: Fonts.displayBold,
    fontSize: 17,
    color: palette.white,
  },
  headerSub: {
    fontFamily: Fonts.regular,
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.55)',
  },
  orderTypeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#252525',
    paddingHorizontal: 14,
    height: 38,
    borderRadius: 19,
  },
  orderTypeText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 14,
    color: palette.white,
  },
  amountBlock: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: 14,
  },
  amountText: {
    fontFamily: Fonts.displayBold,
    fontSize: 56,
    lineHeight: 64,
    color: palette.white,
    fontVariant: ['tabular-nums'],
  },
  insufficientText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 14,
    color: '#FF4B4B',
  },
  notionalText: {
    fontFamily: Fonts.regular,
    fontSize: 13.5,
    color: 'rgba(255, 255, 255, 0.5)',
  },
  limitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#202020',
    paddingHorizontal: 14,
    height: 42,
    borderRadius: 14,
    marginTop: 6,
  },
  limitLabel: {
    fontFamily: Fonts.regular,
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.6)',
  },
  limitInput: {
    fontFamily: Fonts.displayMedium,
    fontSize: 15,
    color: palette.white,
    minWidth: 90,
    textAlign: 'right',
  },
  controlsSection: {
    gap: 12,
  },
  balanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  balanceLabel: {
    fontFamily: Fonts.displayMedium,
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.65)',
  },
  maxText: {
    fontFamily: Fonts.displayBold,
    fontSize: 13,
    color: palette.white,
  },
  pillRow: {
    flexDirection: 'row',
    gap: 10,
  },
  controlPill: {
    flex: 1,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#252525',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 12,
  },
  controlPillActive: {
    borderWidth: 1,
    borderColor: 'rgba(39, 200, 64, 0.4)',
  },
  controlPillText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 13.5,
    color: palette.white,
  },
  keypad: {
    gap: 6,
  },
  keypadRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  keyBtn: {
    flex: 1,
    height: 54,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
  },
  keyPressed: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  keyText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 24,
    color: palette.white,
  },
  footer: {
    gap: 10,
  },
  submitBtn: {
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
  },
  longBtn: {
    backgroundColor: '#27C840',
  },
  shortBtn: {
    backgroundColor: '#FF4B4B',
  },
  submitDisabled: {
    opacity: 0.35,
  },
  pressed: {
    opacity: 0.8,
  },
  submitText: {
    fontFamily: Fonts.displayBold,
    fontSize: 16,
    color: '#0D0D0E',
  },
  feeNote: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.45)',
    textAlign: 'center',
  },
  sheetBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheetCard: {
    backgroundColor: '#161618',
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingHorizontal: 20,
    paddingTop: 12,
    gap: 14,
    borderTopWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  sheetHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    alignSelf: 'center',
  },
  sheetTitle: {
    fontFamily: Fonts.displayBold,
    fontSize: 18,
    color: palette.white,
    textAlign: 'center',
  },
  sheetSub: {
    fontFamily: Fonts.regular,
    fontSize: 13.5,
    color: 'rgba(255, 255, 255, 0.55)',
    textAlign: 'center',
    marginTop: -6,
  },
  sheetOptions: {
    backgroundColor: '#202020',
    borderRadius: 18,
    paddingHorizontal: 16,
  },
  sheetOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 16,
  },
  sheetOptionTextCol: {
    flex: 1,
    gap: 2,
  },
  sheetOptionTitle: {
    fontFamily: Fonts.displayMedium,
    fontSize: 15,
    color: palette.white,
  },
  sheetOptionSub: {
    fontFamily: Fonts.regular,
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.55)',
  },
  sheetDivider: {
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  leverageGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  leverageChip: {
    flex: 1,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#252525',
    alignItems: 'center',
    justifyContent: 'center',
  },
  leverageChipActive: {
    backgroundColor: palette.white,
  },
  leverageChipText: {
    fontFamily: Fonts.displayBold,
    fontSize: 14,
    color: palette.white,
  },
  leverageChipTextActive: {
    color: '#0D0D0E',
  },
});
