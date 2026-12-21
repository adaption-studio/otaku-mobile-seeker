import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import {
  type ComponentRef,
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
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

import { AppSquircle } from '@/design/components/AppSquircle';
import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import type { CandleData, ChartMode } from '@/features/token-details/domain/tokenTypes';
import {
  fetchPerpMarketDetail,
  getCachedPerpMarketDetail,
} from '@/services/perps/perpsApi';
import {
  type AutoCloseInputUnit,
  type AutoCloseTimeframe,
  clampTargetPriceForSide,
  computeAutoClosePnl,
  formatAutoClosePrice,
  formatPriceInputRaw,
  formatSignedPercent,
  parseTargetDraftNumber,
  pctToTargetPrice,
  sanitizeTargetDraftText,
  targetMovesUp,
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
  const [timeframe, setTimeframe] = useState<AutoCloseTimeframe>('15m');
  const [chartMode, setChartMode] = useState<ChartMode>('candles');
  const [unit, setUnit] = useState<AutoCloseInputUnit>('price');
  const [showHint, setShowHint] = useState(false);

  const [seriesPrices, setSeriesPrices] = useState<readonly number[]>(market.prices);
  const [seriesCandles, setSeriesCandles] = useState<readonly CandleData[]>(market.candles);
  const [isLoadingSeries, setIsLoadingSeries] = useState(false);
  const fetchIdRef = useRef(0);
  const wasVisibleRef = useRef(false);
  const tpInputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const slInputRef = useRef<ComponentRef<typeof TextInput>>(null);

  // Snapshot the entry price at the moment the sheet opens so realtime WebSocket mark-price ticks
  // never wipe or auto-reset the user's dragged lines or typed $90k input while the sheet is open.
  const [referenceEntry, setReferenceEntry] = useState<number>(() =>
    entryPrice > 0 ? entryPrice : market.markPrice,
  );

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

  useEffect(() => {
    if (!visible) {
      wasVisibleRef.current = false;

      return;
    }

    if (wasVisibleRef.current) {
      return;
    }

    wasVisibleRef.current = true;
    const baseEntry = entryPrice > 0 ? entryPrice : market.markPrice;
    setReferenceEntry(baseEntry);
    setEditingField(null);
    setDraftText('');
    setShowHint(false);

    const nextTp =
      initialConfig.takeProfitPrice ??
      pctToTargetPrice(baseEntry, initialConfig.takeProfitPct ?? DEFAULT_TP_PCT, side, 'tp');

    const nextSl =
      initialConfig.stopLossPrice ??
      pctToTargetPrice(baseEntry, initialConfig.stopLossPct ?? DEFAULT_SL_PCT, side, 'sl');

    setTpPrice(nextTp);
    setSlPrice(nextSl);
  }, [
    visible,
    entryPrice,
    market.markPrice,
    side,
    initialConfig.takeProfitPct,
    initialConfig.stopLossPct,
    initialConfig.takeProfitPrice,
    initialConfig.stopLossPrice,
  ]);

  // Sync historical chart series ONLY when timeframe or symbol changes (not on every live tick).
  useEffect(() => {
    if (!visible) {
      return;
    }

    const cached = getCachedPerpMarketDetail(market.symbol, timeframe);

    if (cached !== undefined && cached.detail.prices.length >= 2) {
      setSeriesPrices(cached.detail.prices);
      setSeriesCandles(cached.detail.candles);
      setIsLoadingSeries(false);

      return;
    }

    if (timeframe === '15m' && market.prices.length >= 2) {
      setSeriesPrices(market.prices);
      setSeriesCandles(market.candles);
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
    // Intentionally omit market.prices/candles live tick references so streaming ticks don't thrash timeframe views.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, timeframe, market.symbol]);

  const tpPct = useMemo(
    () => (tpPrice !== null ? targetPriceToPct(referenceEntry, tpPrice, side, 'tp') : null),
    [tpPrice, referenceEntry, side],
  );

  const slPct = useMemo(
    () => (slPrice !== null ? targetPriceToPct(referenceEntry, slPrice, side, 'sl') : null),
    [slPrice, referenceEntry, side],
  );

  const potentialProfitUsd = useMemo(
    () =>
      computeAutoClosePnl({
        notionalUsd,
        entryPrice: referenceEntry,
        targetPrice: tpPrice,
        side,
        kind: 'tp',
      }),
    [notionalUsd, referenceEntry, tpPrice, side],
  );

  const potentialLossUsd = useMemo(
    () =>
      computeAutoClosePnl({
        notionalUsd,
        entryPrice: referenceEntry,
        targetPrice: slPrice,
        side,
        kind: 'sl',
      }),
    [notionalUsd, referenceEntry, slPrice, side],
  );

  const handleToggleChartMode = useCallback(() => {
    setChartMode((prev) => (prev === 'line' ? 'candles' : 'line'));
  }, []);

  const handleAddDefaultTp = useCallback(() => {
    setTpPrice(pctToTargetPrice(referenceEntry, DEFAULT_TP_PCT, side, 'tp'));
  }, [referenceEntry, side]);

  const handleAddDefaultSl = useCallback(() => {
    setSlPrice(pctToTargetPrice(referenceEntry, DEFAULT_SL_PCT, side, 'sl'));
  }, [referenceEntry, side]);

  const handleFocusField = useCallback(
    (field: 'tp' | 'sl', forceUnit?: AutoCloseInputUnit) => {
      const effectiveUnit = forceUnit ?? unit;

      if (forceUnit && forceUnit !== unit) {
        setUnit(forceUnit);
      }

      setEditingField(field);
      const activePrice = field === 'tp' ? tpPrice : slPrice;
      const activePct = field === 'tp' ? tpPct : slPct;

      if (effectiveUnit === 'percent') {
        setDraftText(activePct !== null ? activePct.toFixed(1) : '');
      } else {
        setDraftText(activePrice !== null ? formatPriceInputRaw(activePrice) : '');
      }
    },
    [tpPrice, slPrice, tpPct, slPct, unit],
  );

  const handlePressTpPricePill = useCallback(() => {
    handleFocusField('tp', 'price');
    setTimeout(() => tpInputRef.current?.focus(), 40);
  }, [handleFocusField]);

  const handlePressSlPricePill = useCallback(() => {
    handleFocusField('sl', 'price');
    setTimeout(() => slInputRef.current?.focus(), 40);
  }, [handleFocusField]);

  const commitDraftField = useCallback(
    (field: 'tp' | 'sl', rawText: string) => {
      const cleaned = sanitizeTargetDraftText(rawText, unit);

      if (cleaned.length === 0) {
        if (field === 'tp') {
          setTpPrice(null);
        } else {
          setSlPrice(null);
        }

        return;
      }

      const num = parseTargetDraftNumber(cleaned);

      if (num === null) {
        return;
      }

      if (unit === 'percent') {
        const target = pctToTargetPrice(referenceEntry, num, side, field);

        if (field === 'tp') {
          setTpPrice(target);
        } else {
          setSlPrice(target);
        }
      } else {
        const clampedTarget = clampTargetPriceForSide(referenceEntry, num, side, field);

        if (field === 'tp') {
          setTpPrice(clampedTarget);
        } else {
          setSlPrice(clampedTarget);
        }
      }
    },
    [unit, referenceEntry, side],
  );

  const handleChangeDraft = useCallback(
    (text: string) => {
      const cleaned = sanitizeTargetDraftText(text, unit);
      setDraftText(cleaned);

      if (editingField === null || cleaned.length === 0) {
        return;
      }

      const num = parseTargetDraftNumber(cleaned);

      if (num === null) {
        return;
      }

      if (unit === 'percent') {
        const nextTarget = pctToTargetPrice(referenceEntry, num, side, editingField);

        if (editingField === 'tp') {
          setTpPrice(nextTarget);
        } else {
          setSlPrice(nextTarget);
        }
      } else {
        const movesUp = targetMovesUp(side, editingField);
        const isValidSide = movesUp ? num > referenceEntry : num < referenceEntry;

        if (isValidSide) {
          const clampedTarget = clampTargetPriceForSide(referenceEntry, num, side, editingField);

          if (editingField === 'tp') {
            setTpPrice(clampedTarget);
          } else {
            setSlPrice(clampedTarget);
          }
        }
      }
    },
    [editingField, unit, referenceEntry, side],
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

  const tpSecondaryLabel = useMemo(() => {
    if (tpPrice === null || tpPct === null) {
      return null;
    }

    return unit === 'price' ? formatSignedPercent(tpPct, 'tp') : formatAutoClosePrice(tpPrice);
  }, [tpPct, tpPrice, unit]);

  const slSecondaryLabel = useMemo(() => {
    if (slPrice === null || slPct === null) {
      return null;
    }

    return unit === 'price' ? formatSignedPercent(slPct, 'sl') : formatAutoClosePrice(slPrice);
  }, [slPct, slPrice, unit]);

  const handleSave = useCallback(() => {
    if (editingField !== null) {
      commitDraftField(editingField, draftText);
      setEditingField(null);
    }

    const finalTp =
      editingField === 'tp' && draftText.length > 0
        ? (() => {
            const parsed = parseTargetDraftNumber(draftText);

            if (parsed === null) return tpPrice;

            return unit === 'percent'
              ? pctToTargetPrice(referenceEntry, parsed, side, 'tp')
              : clampTargetPriceForSide(referenceEntry, parsed, side, 'tp');
          })()
        : tpPrice;

    const finalSl =
      editingField === 'sl' && draftText.length > 0
        ? (() => {
            const parsed = parseTargetDraftNumber(draftText);

            if (parsed === null) return slPrice;

            return unit === 'percent'
              ? pctToTargetPrice(referenceEntry, parsed, side, 'sl')
              : clampTargetPriceForSide(referenceEntry, parsed, side, 'sl');
          })()
        : slPrice;

    const finalTpPct =
      finalTp !== null ? Number(targetPriceToPct(referenceEntry, finalTp, side, 'tp').toFixed(2)) : null;

    const finalSlPct =
      finalSl !== null ? Number(targetPriceToPct(referenceEntry, finalSl, side, 'sl').toFixed(2)) : null;

    onSave({
      takeProfitPct: finalTpPct,
      stopLossPct: finalSlPct,
      takeProfitPrice: finalTp,
      stopLossPrice: finalSl,
    });
  }, [commitDraftField, draftText, editingField, onSave, referenceEntry, side, slPrice, tpPrice, unit]);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <GestureHandlerRootView style={styles.modalRoot}>
        <BlurView
          intensity={30}
          tint="dark"
          experimentalBlurMethod="dimezisBlurView"
          style={StyleSheet.absoluteFill}
        />
        <KeyboardAvoidingView
          behavior="padding"
          style={[styles.backdrop, { paddingTop: Math.max(insets.top + 40, 56) }]}
        >
          {/* Tap outside sheet to dismiss */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close Auto-Close sheet"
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

            {/* Otaku Pill Header + Close Button */}
            <View style={styles.headerBar}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="About Auto-Close"
                onPress={() => setShowHint((prev) => !prev)}
                style={styles.titlePill}
              >
                <AppText style={styles.sheetTitle}>Auto-Close</AppText>
                <Ionicons
                  name="information-circle-outline"
                  size={16}
                  color="rgba(255, 255, 255, 0.5)"
                />
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close Auto-Close"
                onPress={onClose}
                style={({ pressed }) => [styles.closeBtn, pressed && styles.btnPressed]}
              >
                <Ionicons name="close" size={19} color={palette.white} />
              </Pressable>
            </View>

            <AppText style={styles.sheetSub}>
              {showHint
                ? 'Drag the lines toward the chart edge to expand range, or type a price (e.g. 90000 or 90k)'
                : 'Close position automatically when price hits your target'}
            </AppText>

            {/* Potential Profit / Loss Otaku Squircle Summary */}
            <View style={styles.pnlSection}>
              <AppSquircle
                borderRadius={20}
                borderSmoothing={1}
                backgroundColor="rgba(255, 255, 255, 0.03)"
                style={styles.pnlCard}
              >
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
              </AppSquircle>
            </View>

            {/* Interactive Skia Draggable TP / SL Chart */}
            <PerpAutoCloseChart
              prices={seriesPrices}
              candles={seriesCandles}
              entryPrice={referenceEntry}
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
              onPressTpPricePill={handlePressTpPricePill}
              onPressSlPricePill={handlePressSlPricePill}
            />

            {/* Bottom Otaku Squircle Input Card with Centered $ / % Pill Toggle */}
            <View style={styles.inputsSection}>
              <AppSquircle
                borderRadius={22}
                borderSmoothing={1}
                backgroundColor="rgba(255, 255, 255, 0.04)"
                style={styles.inputsCard}
              >
                {/* Take Profit Row */}
                <View style={styles.inputRow}>
                  <View style={styles.inputLabelGroup}>
                    <AppText style={styles.inputLabel}>Take Profit</AppText>
                    {tpSecondaryLabel !== null ? (
                      <AppText style={styles.tpSecondaryBadge}>{tpSecondaryLabel}</AppText>
                    ) : null}
                  </View>

                  <TextInput
                    ref={tpInputRef}
                    value={tpDisplayValue}
                    onFocus={() => handleFocusField('tp')}
                    onChangeText={handleChangeDraft}
                    onBlur={handleBlurField}
                    keyboardType={unit === 'percent' ? 'decimal-pad' : 'default'}
                    autoCapitalize="none"
                    autoCorrect={false}
                    returnKeyType="done"
                    placeholder={
                      unit === 'percent'
                        ? '+5.0%'
                        : formatAutoClosePrice(
                            pctToTargetPrice(referenceEntry, DEFAULT_TP_PCT, side, 'tp'),
                          )
                    }
                    placeholderTextColor="rgba(255, 255, 255, 0.30)"
                    selectionColor="#27C840"
                    style={styles.targetInput}
                  />
                </View>

                {/* Divider with Centered $ | % Unit Toggle */}
                <View style={styles.dividerWrapper}>
                  <View style={styles.horizontalDivider} />

                  <View style={styles.unitToggleTrack}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Dollar price mode"
                      accessibilityState={{ selected: unit === 'price' }}
                      hitSlop={6}
                      onPress={() => {
                        if (editingField !== null) {
                          commitDraftField(editingField, draftText);
                          setEditingField(null);
                        }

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

                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Percentage mode"
                      accessibilityState={{ selected: unit === 'percent' }}
                      hitSlop={6}
                      onPress={() => {
                        if (editingField !== null) {
                          commitDraftField(editingField, draftText);
                          setEditingField(null);
                        }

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
                  </View>
                </View>

                {/* Stop Loss Row */}
                <View style={styles.inputRow}>
                  <View style={styles.inputLabelGroup}>
                    <AppText style={styles.inputLabel}>Stop Loss</AppText>
                    {slSecondaryLabel !== null ? (
                      <AppText style={styles.slSecondaryBadge}>{slSecondaryLabel}</AppText>
                    ) : null}
                  </View>

                  <TextInput
                    ref={slInputRef}
                    value={slDisplayValue}
                    onFocus={() => handleFocusField('sl')}
                    onChangeText={handleChangeDraft}
                    onBlur={handleBlurField}
                    keyboardType={unit === 'percent' ? 'decimal-pad' : 'default'}
                    autoCapitalize="none"
                    autoCorrect={false}
                    returnKeyType="done"
                    placeholder={
                      unit === 'percent'
                        ? '-2.0%'
                        : formatAutoClosePrice(
                            pctToTargetPrice(referenceEntry, DEFAULT_SL_PCT, side, 'sl'),
                          )
                    }
                    placeholderTextColor="rgba(255, 255, 255, 0.30)"
                    selectionColor={palette.brandRedAlt}
                    style={styles.targetInput}
                  />
                </View>
              </AppSquircle>

              {/* Reset & Brand-Red Save Pill Action Buttons */}
              <View style={styles.actionsRow}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Reset Auto-Close"
                  onPress={onReset}
                  style={({ pressed }) => [styles.resetBtn, pressed && styles.btnPressed]}
                >
                  <AppText style={styles.resetBtnText}>Reset</AppText>
                </Pressable>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Save Auto-Close"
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
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
  },
  sheetCard: {
    backgroundColor: palette.ink,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingTop: 10,
    borderTopWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  sheetHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    alignSelf: 'center',
    marginBottom: 10,
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    marginBottom: 6,
  },
  titlePill: {
    height: 40,
    paddingHorizontal: 16,
    borderRadius: 100,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sheetTitle: {
    fontFamily: Fonts.displayMedium,
    fontSize: 17,
    lineHeight: 21,
    color: palette.white,
  },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetSub: {
    fontFamily: Fonts.regular,
    fontSize: 12.5,
    lineHeight: 17,
    color: 'rgba(255, 255, 255, 0.45)',
    paddingHorizontal: 22,
    marginBottom: 12,
  },
  pnlSection: {
    paddingHorizontal: 20,
    marginBottom: 8,
  },
  pnlCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
  },
  pnlCol: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  pnlDivider: {
    width: 1,
    height: 34,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  profitAmount: {
    fontFamily: Fonts.displayBold,
    fontSize: 23,
    lineHeight: 28,
    color: '#27C840',
    fontVariant: ['tabular-nums'],
  },
  lossAmount: {
    fontFamily: Fonts.displayBold,
    fontSize: 23,
    lineHeight: 28,
    color: palette.brandRedAlt,
    fontVariant: ['tabular-nums'],
  },
  pnlCaption: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    lineHeight: 16,
    color: 'rgba(255, 255, 255, 0.42)',
  },
  inputsSection: {
    paddingHorizontal: 20,
    gap: 14,
  },
  inputsCard: {
    borderRadius: 22,
    paddingHorizontal: 18,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
  },
  inputRow: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  inputLabelGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  inputLabel: {
    fontFamily: Fonts.regular,
    fontSize: 15,
    lineHeight: 20,
    color: 'rgba(255, 255, 255, 0.65)',
  },
  tpSecondaryBadge: {
    fontFamily: Fonts.displayMedium,
    fontSize: 12,
    lineHeight: 16,
    color: '#27C840',
    fontVariant: ['tabular-nums'],
  },
  slSecondaryBadge: {
    fontFamily: Fonts.displayMedium,
    fontSize: 12,
    lineHeight: 16,
    color: palette.brandRedAlt,
    fontVariant: ['tabular-nums'],
  },
  targetInput: {
    flex: 1,
    minWidth: 120,
    textAlign: 'right',
    fontFamily: Fonts.displaySemibold,
    fontSize: 16,
    color: palette.white,
    paddingVertical: 6,
    fontVariant: ['tabular-nums'],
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
    backgroundColor: palette.ink,
    borderRadius: 100,
    padding: 3,
    gap: 2,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  unitBtn: {
    width: 30,
    height: 22,
    borderRadius: 100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unitBtnActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
  },
  unitBtnText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 12,
    lineHeight: 15,
    color: 'rgba(255, 255, 255, 0.42)',
  },
  unitBtnTextActive: {
    color: palette.white,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  resetBtn: {
    flex: 1,
    height: 54,
    borderRadius: 100,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  resetBtnText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 16,
    lineHeight: 20,
    color: palette.white,
  },
  saveBtn: {
    flex: 1,
    height: 54,
    borderRadius: 100,
    backgroundColor: palette.brandRedAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 16,
    lineHeight: 20,
    color: palette.white,
  },
  btnPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.96 }],
  },
});
