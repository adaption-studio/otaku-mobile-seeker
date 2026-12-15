import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';
import { sanitizeDecimalInput } from '@/features/swap/domain/swapHelpers';
import type { CandleData, ChartMode } from '@/features/token-details/domain/tokenTypes';
import {
  fetchPerpMarketDetail,
  getCachedPerpMarketDetail,
} from '@/services/perps/perpsApi';
import {
  type AutoCloseInputUnit,
  type AutoCloseTimeframe,
  computeAutoClosePnl,
  formatAutoClosePrice,
  formatPriceInputRaw,
  formatSignedPercent,
  pctToTargetPrice,
  targetPriceToPct,
} from '../domain/autoCloseMath';
import type { PerpAutoCloseConfig, PerpMarketDetail, PerpSide } from '../domain/perpTypes';
import { PerpAutoCloseChart } from './PerpAutoCloseChart';

const DEFAULT_TP_PCT = 5;

const DEFAULT_SL_PCT = 2;

type PerpAutoCloseSheetProps = {
  visible: boolean;
  side: PerpSide;
  market: PerpMarketDetail;
  entryPrice: number;
  notionalUsd: number;
  initialConfig: PerpAutoCloseConfig;
  onSave: (config: PerpAutoCloseConfig) => void;
  onReset: () => void;
  onClose: () => void;
};

export const PerpAutoCloseSheet = memo(function PerpAutoCloseSheet({
  visible,
  side,
  market,
  entryPrice,
  notionalUsd,
  initialConfig,
  onSave,
  onReset,
  onClose,
}: PerpAutoCloseSheetProps) {
  const insets = useSafeAreaInsets();
  const [timeframe, setTimeframe] = useState<AutoCloseTimeframe>('1D');
  const [chartMode, setChartMode] = useState<ChartMode>('line');
  const [unit, setUnit] = useState<AutoCloseInputUnit>('percent');
  const [showHint, setShowHint] = useState(false);

  const [seriesPrices, setSeriesPrices] = useState<readonly number[]>(market.prices);
  const [seriesCandles, setSeriesCandles] = useState<readonly CandleData[]>(market.candles);
  const [isLoadingSeries, setIsLoadingSeries] = useState(false);
  const fetchIdRef = useRef(0);

  const [tpPrice, setTpPrice] = useState<number | null>(() =>
    initialConfig.takeProfitPrice ??
    pctToTargetPrice(entryPrice, initialConfig.takeProfitPct ?? DEFAULT_TP_PCT, side, 'tp'),
  );

  const [slPrice, setSlPrice] = useState<number | null>(() =>
    initialConfig.stopLossPrice ??
    pctToTargetPrice(entryPrice, initialConfig.stopLossPct ?? DEFAULT_SL_PCT, side, 'sl'),
  );

  const [editingField, setEditingField] = useState<'tp' | 'sl' | null>(null);
  const [draftText, setDraftText] = useState('');

  // Re-initialize targets cleanly each time the sheet opens
  useEffect(() => {
    if (!visible) {
      return;
    }

    setEditingField(null);
    setDraftText('');
    setShowHint(false);

    const nextTp =
      initialConfig.takeProfitPrice ??
      pctToTargetPrice(entryPrice, initialConfig.takeProfitPct ?? DEFAULT_TP_PCT, side, 'tp');

    const nextSl =
      initialConfig.stopLossPrice ??
      pctToTargetPrice(entryPrice, initialConfig.stopLossPct ?? DEFAULT_SL_PCT, side, 'sl');

    setTpPrice(nextTp);
    setSlPrice(nextSl);
  }, [
    visible,
    entryPrice,
    side,
    initialConfig.takeProfitPct,
    initialConfig.stopLossPct,
    initialConfig.takeProfitPrice,
    initialConfig.stopLossPrice,
  ]);

  // Sync chart series for the selected timeframe
  useEffect(() => {
    if (!visible) {
      return;
    }

    if (timeframe === '1D' && market.prices.length >= 2) {
      setSeriesPrices(market.prices);
      setSeriesCandles(market.candles);
      setIsLoadingSeries(false);

      return;
    }

    const cached = getCachedPerpMarketDetail(market.symbol, timeframe);

    if (cached !== undefined && cached.detail.prices.length >= 2) {
      setSeriesPrices(cached.detail.prices);
      setSeriesCandles(cached.detail.candles);
      setIsLoadingSeries(false);

      return;
    }

    const reqId = ++fetchIdRef.current;
    setIsLoadingSeries(true);

    void fetchPerpMarketDetail(market.symbol, timeframe)
      .then((res) => {
        if (fetchIdRef.current === reqId && res.detail.prices.length >= 2) {
          setSeriesPrices(res.detail.prices);
          setSeriesCandles(res.detail.candles);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (fetchIdRef.current === reqId) {
          setIsLoadingSeries(false);
        }
      });
  }, [visible, timeframe, market.symbol, market.prices, market.candles]);

  const tpPct = useMemo(
    () => (tpPrice !== null ? targetPriceToPct(entryPrice, tpPrice, side, 'tp') : null),
    [tpPrice, entryPrice, side],
  );

  const slPct = useMemo(
    () => (slPrice !== null ? targetPriceToPct(entryPrice, slPrice, side, 'sl') : null),
    [slPrice, entryPrice, side],
  );

  const potentialProfitUsd = useMemo(
    () =>
      computeAutoClosePnl({
        notionalUsd,
        entryPrice,
        targetPrice: tpPrice,
        side,
        kind: 'tp',
      }),
    [notionalUsd, entryPrice, tpPrice, side],
  );

  const potentialLossUsd = useMemo(
    () =>
      computeAutoClosePnl({
        notionalUsd,
        entryPrice,
        targetPrice: slPrice,
        side,
        kind: 'sl',
      }),
    [notionalUsd, entryPrice, slPrice, side],
  );

  const handleToggleChartMode = useCallback(() => {
    setChartMode((prev) => (prev === 'line' ? 'candles' : 'line'));
  }, []);

  const handleAddDefaultTp = useCallback(() => {
    setTpPrice(pctToTargetPrice(entryPrice, DEFAULT_TP_PCT, side, 'tp'));
  }, [entryPrice, side]);

  const handleAddDefaultSl = useCallback(() => {
    setSlPrice(pctToTargetPrice(entryPrice, DEFAULT_SL_PCT, side, 'sl'));
  }, [entryPrice, side]);

  const handleFocusField = useCallback(
    (field: 'tp' | 'sl') => {
      setEditingField(field);
      const activePrice = field === 'tp' ? tpPrice : slPrice;
      const activePct = field === 'tp' ? tpPct : slPct;

      if (unit === 'percent') {
        setDraftText(activePct !== null ? activePct.toFixed(1) : '');
      } else {
        setDraftText(activePrice !== null ? formatPriceInputRaw(activePrice) : '');
      }
    },
    [tpPrice, slPrice, tpPct, slPct, unit],
  );

  const commitDraftField = useCallback(
    (field: 'tp' | 'sl', rawText: string) => {
      const cleaned = sanitizeDecimalInput(rawText, unit === 'percent' ? 2 : 6);

      if (cleaned.length === 0) {
        if (field === 'tp') {
          setTpPrice(null);
        } else {
          setSlPrice(null);
        }

        return;
      }

      const num = Number(cleaned);

      if (!Number.isFinite(num) || num <= 0) {
        return;
      }

      if (unit === 'percent') {
        const target = pctToTargetPrice(entryPrice, num, side, field);

        if (field === 'tp') {
          setTpPrice(target);
        } else {
          setSlPrice(target);
        }
      } else {
        const pct = targetPriceToPct(entryPrice, num, side, field);
        const clampedTarget = pctToTargetPrice(entryPrice, pct, side, field);

        if (field === 'tp') {
          setTpPrice(clampedTarget);
        } else {
          setSlPrice(clampedTarget);
        }
      }
    },
    [unit, entryPrice, side],
  );

  const handleChangeDraft = useCallback(
    (text: string) => {
      const cleaned = sanitizeDecimalInput(text, unit === 'percent' ? 2 : 6);
      setDraftText(cleaned);

      if (editingField !== null && cleaned.length > 0) {
        const num = Number(cleaned);

        if (Number.isFinite(num) && num > 0) {
          if (unit === 'percent') {
            const nextTarget = pctToTargetPrice(entryPrice, num, side, editingField);

            if (editingField === 'tp') {
              setTpPrice(nextTarget);
            } else {
              setSlPrice(nextTarget);
            }
          } else {
            const isValidSide =
              editingField === 'tp'
                ? side === 'long'
                  ? num > entryPrice
                  : num < entryPrice
                : side === 'long'
                  ? num < entryPrice
                  : num > entryPrice;

            if (isValidSide) {
              if (editingField === 'tp') {
                setTpPrice(num);
              } else {
                setSlPrice(num);
              }
            }
          }
        }
      }
    },
    [editingField, unit, entryPrice, side],
  );

  const handleBlurField = useCallback(() => {
    if (editingField !== null) {
      commitDraftField(editingField, draftText);
      setEditingField(null);
    }
  }, [editingField, draftText, commitDraftField]);

  const tpDisplayValue = useMemo(() => {
    if (editingField === 'tp') {
      return draftText;
    }

    if (tpPrice === null || tpPct === null) {
      return '';
    }

    return unit === 'percent' ? formatSignedPercent(tpPct, 'tp') : formatAutoClosePrice(tpPrice);
  }, [editingField, draftText, tpPrice, tpPct, unit]);

  const slDisplayValue = useMemo(() => {
    if (editingField === 'sl') {
      return draftText;
    }

    if (slPrice === null || slPct === null) {
      return '';
    }

    return unit === 'percent' ? formatSignedPercent(slPct, 'sl') : formatAutoClosePrice(slPrice);
  }, [editingField, draftText, slPrice, slPct, unit]);

  const handleSave = useCallback(() => {
    onSave({
      takeProfitPct: tpPct !== null ? Number(tpPct.toFixed(2)) : null,
      stopLossPct: slPct !== null ? Number(slPct.toFixed(2)) : null,
      takeProfitPrice: tpPrice,
      stopLossPrice: slPrice,
    });
  }, [onSave, tpPct, slPct, tpPrice, slPrice]);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <GestureHandlerRootView style={styles.modalRoot}>
        <BlurView
          intensity={25}
          tint="default"
          experimentalBlurMethod="dimezisBlurView"
          style={StyleSheet.absoluteFill}
        />
        <KeyboardAvoidingView
          behavior="padding"
          style={[styles.backdrop, { paddingTop: Math.max(insets.top + 56, 72) }]}
        >
          {/* Tap outside sheet to dismiss automatically */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close Auto Close sheet"
            onPress={onClose}
            style={StyleSheet.absoluteFill}
          />

          <View
            style={[
              styles.sheetCard,
              { paddingBottom: Math.max(insets.bottom + 14, 22) },
            ]}
          >
            {/* Top Drag Handle */}
            <View style={styles.sheetHandle} />

            {/* Title + Info Button */}
            <View style={styles.titleRow}>
              <AppText style={styles.sheetTitle}>Auto Close</AppText>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="About Auto Close"
                hitSlop={10}
                onPress={() => setShowHint((prev) => !prev)}
              >
                <Ionicons
                  name="information-circle-outline"
                  size={17}
                  color="rgba(255, 255, 255, 0.55)"
                />
              </Pressable>
            </View>

            <AppText style={styles.sheetSub}>
              {showHint
                ? 'Drag the lines on the chart or enter an exact target below'
                : 'Close position when it hits your price target'}
            </AppText>

            {/* Potential Profit / Potential Loss Split Row */}
            <View style={styles.pnlRow}>
              <View style={styles.pnlCol}>
                <AppText style={styles.profitAmount} numberOfLines={1} adjustsFontSizeToFit>
                  +${potentialProfitUsd.toFixed(2)}
                </AppText>
                <AppText style={styles.pnlCaption}>Potential profit</AppText>
              </View>

              <View style={styles.pnlDivider} />

              <View style={styles.pnlCol}>
                <AppText style={styles.lossAmount} numberOfLines={1} adjustsFontSizeToFit>
                  -${potentialLossUsd.toFixed(2)}
                </AppText>
                <AppText style={styles.pnlCaption}>Potential loss</AppText>
              </View>
            </View>

            {/* Interactive Skia Draggable TP / SL Chart */}
            <PerpAutoCloseChart
              prices={seriesPrices}
              candles={seriesCandles}
              entryPrice={entryPrice}
              side={side}
              tpPrice={tpPrice}
              slPrice={slPrice}
              timeframe={timeframe}
              chartMode={chartMode}
              isLoading={isLoadingSeries}
              onSelectTimeframe={setTimeframe}
              onToggleChartMode={handleToggleChartMode}
              onChangeTpPrice={setTpPrice}
              onChangeSlPrice={setSlPrice}
              onAddDefaultTp={handleAddDefaultTp}
              onAddDefaultSl={handleAddDefaultSl}
            />

            {/* Bottom Input Card with Centered % / $ Pill Toggle */}
            <View style={styles.inputsSection}>
              <View style={styles.inputsCard}>
                {/* Take Profit Row */}
                <View style={styles.inputRow}>
                  <View style={styles.inputLabelGroup}>
                    <AppText style={styles.inputLabel}>Take Profit</AppText>
                    <Ionicons
                      name="information-circle-outline"
                      size={14}
                      color="rgba(255, 255, 255, 0.35)"
                    />
                  </View>

                  <TextInput
                    value={tpDisplayValue}
                    onFocus={() => handleFocusField('tp')}
                    onChangeText={handleChangeDraft}
                    onBlur={handleBlurField}
                    keyboardType="decimal-pad"
                    placeholder={unit === 'percent' ? '+5.0%' : formatAutoClosePrice(entryPrice)}
                    placeholderTextColor="rgba(255, 255, 255, 0.28)"
                    selectionColor="#35E066"
                    style={styles.targetInput}
                  />
                </View>

                {/* Divider with Centered % | $ Unit Toggle */}
                <View style={styles.dividerWrapper}>
                  <View style={styles.horizontalDivider} />

                  <View style={styles.unitToggleTrack}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Percentage mode"
                      accessibilityState={{ selected: unit === 'percent' }}
                      hitSlop={6}
                      onPress={() => {
                        setEditingField(null);
                        setUnit('percent');
                      }}
                      style={[
                        styles.unitBtn,
                        unit === 'percent' && styles.unitBtnActive,
                      ]}
                    >
                      <AppText
                        style={[
                          styles.unitBtnText,
                          unit === 'percent' && styles.unitBtnTextActive,
                        ]}
                      >
                        %
                      </AppText>
                    </Pressable>

                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Dollar price mode"
                      accessibilityState={{ selected: unit === 'price' }}
                      hitSlop={6}
                      onPress={() => {
                        setEditingField(null);
                        setUnit('price');
                      }}
                      style={[
                        styles.unitBtn,
                        unit === 'price' && styles.unitBtnActive,
                      ]}
                    >
                      <AppText
                        style={[
                          styles.unitBtnText,
                          unit === 'price' && styles.unitBtnTextActive,
                        ]}
                      >
                        $
                      </AppText>
                    </Pressable>
                  </View>
                </View>

                {/* Stop Loss Row */}
                <View style={styles.inputRow}>
                  <View style={styles.inputLabelGroup}>
                    <AppText style={styles.inputLabel}>Stop Loss</AppText>
                    <Ionicons
                      name="information-circle-outline"
                      size={14}
                      color="rgba(255, 255, 255, 0.35)"
                    />
                  </View>

                  <TextInput
                    value={slDisplayValue}
                    onFocus={() => handleFocusField('sl')}
                    onChangeText={handleChangeDraft}
                    onBlur={handleBlurField}
                    keyboardType="decimal-pad"
                    placeholder={unit === 'percent' ? '-2.0%' : formatAutoClosePrice(entryPrice)}
                    placeholderTextColor="rgba(255, 255, 255, 0.28)"
                    selectionColor="#FF2D4B"
                    style={styles.targetInput}
                  />
                </View>
              </View>

              {/* Reset & Save Action Buttons */}
              <View style={styles.actionsRow}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Reset Auto Close"
                  onPress={onReset}
                  style={({ pressed }) => [styles.resetBtn, pressed && styles.btnPressed]}
                >
                  <AppText style={styles.resetBtnText}>Reset</AppText>
                </Pressable>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Save Auto Close"
                  onPress={handleSave}
                  style={({ pressed }) => [styles.saveBtn, pressed && styles.btnPressed]}
                >
                  <AppText style={styles.saveBtnText}>Save</AppText>
                </Pressable>
              </View>
            </View>
          </View>
        </KeyboardAvoidingView>
      </GestureHandlerRootView>
    </Modal>
  );
});

const styles = StyleSheet.create({
  modalRoot: {
    flex: 1,
  },
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheetCard: {
    backgroundColor: '#131416',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingTop: 10,
    borderTopWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.07)',
  },
  sheetHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.28)',
    alignSelf: 'center',
    marginBottom: 12,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  sheetTitle: {
    fontFamily: Fonts.semibold,
    fontSize: 18,
    lineHeight: 23,
    color: '#FFFFFF',
  },
  sheetSub: {
    fontFamily: Fonts.regular,
    fontSize: 13,
    lineHeight: 18,
    color: 'rgba(255, 255, 255, 0.48)',
    textAlign: 'center',
    marginTop: 3,
    marginBottom: 16,
    paddingHorizontal: 24,
  },
  pnlRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 24,
    marginBottom: 10,
  },
  pnlCol: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
  },
  pnlDivider: {
    width: 1,
    height: 38,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  profitAmount: {
    fontFamily: Fonts.displayBold,
    fontSize: 25,
    lineHeight: 30,
    color: '#35E066',
  },
  lossAmount: {
    fontFamily: Fonts.displayBold,
    fontSize: 25,
    lineHeight: 30,
    color: '#FF2D4B',
  },
  pnlCaption: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    lineHeight: 16,
    color: 'rgba(255, 255, 255, 0.44)',
  },
  inputsSection: {
    paddingHorizontal: 20,
    gap: 14,
  },
  inputsCard: {
    backgroundColor: '#1B1C20',
    borderRadius: 20,
    paddingHorizontal: 18,
  },
  inputRow: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  inputLabelGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  inputLabel: {
    fontFamily: Fonts.medium,
    fontSize: 15,
    lineHeight: 20,
    color: 'rgba(255, 255, 255, 0.56)',
  },
  targetInput: {
    minWidth: 110,
    textAlign: 'right',
    fontFamily: Fonts.displaySemibold,
    fontSize: 16,
    color: '#FFFFFF',
    paddingVertical: 6,
  },
  dividerWrapper: {
    height: 26,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  horizontalDivider: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.07)',
  },
  unitToggleTrack: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#121316',
    borderRadius: 14,
    padding: 3,
    gap: 2,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
  },
  unitBtn: {
    width: 28,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unitBtnActive: {
    backgroundColor: '#2A2C32',
  },
  unitBtnText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 12,
    lineHeight: 15,
    color: 'rgba(255, 255, 255, 0.42)',
  },
  unitBtnTextActive: {
    color: '#FFFFFF',
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  resetBtn: {
    flex: 1,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#222327',
    alignItems: 'center',
    justifyContent: 'center',
  },
  resetBtnText: {
    fontFamily: Fonts.semibold,
    fontSize: 16,
    lineHeight: 20,
    color: '#FFFFFF',
  },
  saveBtn: {
    flex: 1,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: {
    fontFamily: Fonts.semibold,
    fontSize: 16,
    lineHeight: 20,
    color: '#0A0A0B',
  },
  btnPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.96 }],
  },
});
