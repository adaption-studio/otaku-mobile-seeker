import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { Image } from 'expo-image';
import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppSquircle } from '@/design/components/AppSquircle';
import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import { computeQuickFillAmount, sanitizeDecimalInput } from '@/features/swap/domain/swapHelpers';
import { formatPrice } from '@/features/token-details/domain/tokenFormatters';
import { authenticate } from '@/services/auth/deviceAuth';
import {
  isPerpTraderRegistered,
  prepareOpenPerpOrder,
  preparePerpStopLossOrder,
  prepareRegisterPerpTraderTx,
  submitRegisterPerpTraderTx,
} from '@/services/perps/perpsApi';
import { signSerializedTransaction } from '@/services/solana/transaction';
import { submitSwapTransaction } from '@/services/token/tokenSwapApi';
import { getPrimaryPublicKey } from '@/services/wallet/signingService';
import { walletAccountService } from '@/services/wallet/walletAccountService';
import { useNotification } from '@/shared/providers/NotificationProvider';
import type {
  PerpAutoCloseConfig,
  PerpMarketDetail,
  PerpOrderType,
  PerpSide,
} from '../domain/perpTypes';
import { PerpAutoCloseSheet } from './PerpAutoCloseSheet';
import { PerpLeverageSlider } from './PerpLeverageSlider';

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

const PRESET_HIT_SLOP = { top: 8, bottom: 8, left: 6, right: 6 } as const;

export const PerpOrderModal = memo(function PerpOrderModal({
  visible,
  side,
  market,
  availableUsdc,
  onClose,
}: PerpOrderModalProps) {
  const insets = useSafeAreaInsets();
  const { showSuccess, showError } = useNotification();
  const [amountStr, setAmountStr] = useState('0');
  const [orderType, setOrderType] = useState<PerpOrderType>('market');
  const [limitPriceStr, setLimitPriceState] = useState('');
  const [leverage, setLeverage] = useState(() => Math.min(5, market.maxLeverage));
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showOrderTypeSheet, setShowOrderTypeSheet] = useState(false);
  const [showAutoCloseSheet, setShowAutoCloseSheet] = useState(false);

  useEffect(() => {
    setLeverage((prev) => Math.max(1, Math.min(prev, Math.max(1, Math.round(market.maxLeverage)))));
  }, [market.symbol, market.maxLeverage]);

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

  const handleSubmitOrder = useCallback(async () => {
    if (amountNum <= 0 || isInsufficient || isSubmitting) {
      return;
    }

    if (entryPrice <= 0) {
      showError('Price Unavailable', 'Wait for live market price or enter a valid limit price.');

      return;
    }

    if (orderType === 'limit' && (!limitPriceStr || Number(limitPriceStr) <= 0)) {
      showError('Invalid Limit Price', 'Enter a positive limit price in USD.');

      return;
    }

    const baseQuantity = notionalUsd / entryPrice;
    const sizeStr = baseQuantity >= 1 ? baseQuantity.toFixed(4) : baseQuantity.toFixed(5);

    if (Number(sizeStr) <= 0) {
      showError('Order Too Small', 'Increase collateral or leverage to meet minimum contract size.');

      return;
    }

    setIsSubmitting(true);

    try {
      if (!walletAccountService.isSeekerConnectMode()) {
        const approved = await authenticate(`Confirm ${sideLabel} ${market.symbol}`);

        if (!approved) {
          showError('Authentication Required', 'Confirm with biometrics or PIN to place order.');

          return;
        }
      }

      const publicKey = await getPrimaryPublicKey();

      if (publicKey === null) {
        throw new Error('Unlock your wallet to trade perpetuals.');
      }

      // 1-time Phoenix Trader PDA onboarding if uninitialized
      const registered = await isPerpTraderRegistered();

      if (!registered) {
        const regTx = await prepareRegisterPerpTraderTx();
        const signedReg = await signSerializedTransaction(regTx.transactionBase64, publicKey);

        await submitRegisterPerpTraderTx(signedReg.signedTransactionBase64);
      }

      const prepared = await prepareOpenPerpOrder({
        symbol: market.symbol,
        side: isLong ? 'buy' : 'sell',
        orderType,
        size: sizeStr,
        price: orderType === 'limit' ? limitPriceStr.trim() : undefined,
        leverage,
        collateralUsdc: amountNum.toFixed(6),
      });

      const signedOrder = await signSerializedTransaction(prepared.transactionBase64, publicKey);

      const txSignature = await submitSwapTransaction({
        signedTransaction: signedOrder.signedTransactionBase64,
      });

      if (autoClose.stopLossPrice !== null && autoClose.stopLossPrice > 0) {
        try {
          const slPrepared = await preparePerpStopLossOrder({
            symbol: market.symbol,
            side: isLong ? 'sell' : 'buy',
            triggerPrice: autoClose.stopLossPrice.toFixed(4),
            size: sizeStr,
          });

          const signedSl = await signSerializedTransaction(slPrepared.transactionBase64, publicKey);

          await submitSwapTransaction({
            signedTransaction: signedSl.signedTransactionBase64,
          });
        } catch (slErr) {
          console.warn('[PerpOrderModal] Stop-loss attachment failed:', slErr);
        }
      }

      showSuccess(
        `${sideLabel} ${market.symbol} Executed`,
        `${orderType === 'market' ? 'Market' : 'Limit'} ${sideLabel.toLowerCase()} $${amountNum.toFixed(2)} at ${leverage}x ($${notionalUsd.toFixed(2)} size) · ${txSignature.slice(0, 8)}…`,
      );
      setAmountStr('0');
      onClose();
    } catch (err) {
      showError(
        'Perp Order Failed',
        err instanceof Error ? err.message : 'Unable to execute perpetual order.',
      );
    } finally {
      setIsSubmitting(false);
    }
  }, [
    amountNum,
    autoClose.stopLossPrice,
    entryPrice,
    isInsufficient,
    isLong,
    isSubmitting,
    leverage,
    limitPriceStr,
    market.symbol,
    notionalUsd,
    onClose,
    orderType,
    showError,
    showSuccess,
    sideLabel,
  ]);

  const hasAutoClose = autoClose.takeProfitPct !== null || autoClose.stopLossPct !== null;

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>
      <GestureHandlerRootView
        style={[styles.screen, { paddingTop: Math.max(insets.top + 8, 20), paddingBottom: Math.max(insets.bottom + 12, 20) }]}
      >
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

        {/* Balance + Inline Leverage Slider + Auto-Close */}
        <View style={styles.controlsSection}>
          <View style={styles.balanceRow}>
            <View style={styles.balanceGroup}>
              <AppText style={styles.balanceLabel}>
                USDC • ${availableUsdc.toFixed(2)}
              </AppText>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Use 50 percent of available USDC"
                hitSlop={PRESET_HIT_SLOP}
                onPress={() =>
                  setAmountStr(
                    computeQuickFillAmount({ balance: availableUsdc, fraction: 0.5, decimals: 2 }),
                  )
                }
                style={({ pressed }) => [styles.quickFillPill, pressed && styles.scalePressed]}
              >
                <AppText style={styles.maxText}>50%</AppText>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Use max available USDC"
                hitSlop={PRESET_HIT_SLOP}
                onPress={() =>
                  setAmountStr(
                    computeQuickFillAmount({ balance: availableUsdc, fraction: 1, decimals: 2 }),
                  )
                }
                style={({ pressed }) => [styles.quickFillPill, pressed && styles.scalePressed]}
              >
                <AppText style={styles.maxText}>MAX</AppText>
              </Pressable>
            </View>

            <Pressable
              accessibilityRole="button"
              onPress={() => setShowAutoCloseSheet(true)}
              style={[styles.autoCloseBtn, hasAutoClose && styles.controlPillActive]}
            >
              <AppText style={styles.autoCloseText}>
                {hasAutoClose
                  ? `TP ${autoClose.takeProfitPct ?? '-'}% / SL ${autoClose.stopLossPct ?? '-'}%`
                  : 'Auto-Close'}
              </AppText>
              <Ionicons
                name={hasAutoClose ? 'checkmark-circle' : 'add'}
                size={15}
                color={hasAutoClose ? '#27C840' : palette.white}
              />
            </Pressable>
          </View>

          <PerpLeverageSlider
            value={leverage}
            min={1}
            max={Math.max(2, market.maxLeverage)}
            accentColor={isLong ? '#27C840' : '#FF4B4B'}
            onChange={setLeverage}
          />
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
            disabled={amountNum <= 0 || isInsufficient || isSubmitting}
            onPress={() => {
              void handleSubmitOrder();
            }}
            style={({ pressed }) => [
              styles.submitBtn,
              isLong ? styles.longBtn : styles.shortBtn,
              (amountNum <= 0 || isInsufficient || isSubmitting) && styles.submitDisabled,
              pressed && amountNum > 0 && !isInsufficient && !isSubmitting && styles.scalePressed,
            ]}
          >
            {isSubmitting ? (
              <ActivityIndicator color="#0D0D0E" />
            ) : (
              <AppText style={styles.submitText}>
                {isInsufficient ? 'Insufficient USDC' : `${sideLabel} ${market.symbol}`}
              </AppText>
            )}
          </Pressable>

          <AppText style={styles.feeNote}>
            {market.takerFeePct.toFixed(3)}% taker fee • Executed on-chain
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
      </GestureHandlerRootView>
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
    paddingHorizontal: 2,
  },
  balanceGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  balanceLabel: {
    fontFamily: Fonts.displayMedium,
    fontSize: 13.5,
    color: 'rgba(255, 255, 255, 0.65)',
    fontVariant: ['tabular-nums'],
  },
  quickFillPill: {
    paddingHorizontal: 10,
    height: 28,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  maxText: {
    fontFamily: Fonts.displayBold,
    fontSize: 12,
    color: palette.white,
  },
  autoCloseBtn: {
    height: 32,
    borderRadius: 16,
    backgroundColor: '#252525',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 12,
  },
  autoCloseText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 12.5,
    color: palette.white,
  },
  controlPillActive: {
    borderWidth: 1,
    borderColor: 'rgba(39, 200, 64, 0.4)',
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
  scalePressed: {
    opacity: 0.88,
    transform: [{ scale: 0.96 }],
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
});
