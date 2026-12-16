import { memo, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { EaseView } from 'react-native-ease';

import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import { formatFullChange, formatPrice } from '../domain/tokenFormatters';

type TokenPriceSectionProps = {
  priceUsd: number;
  changePercent: number;
  changeAmountUsd: number;
};

type PriceSlot =
  | { readonly kind: 'digit'; readonly digit: number; readonly slotKey: string }
  | { readonly kind: 'char'; readonly char: string; readonly slotKey: string };

const DIGIT_ROWS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

const DIGIT_SPRING_TRANSITION = {
  type: 'spring' as const,
  damping: 24,
  stiffness: 280,
  mass: 0.65,
};

const CHANGE_TRANSITION = {
  opacity: { type: 'timing' as const, duration: 180, easing: 'easeOut' as const },
  transform: { type: 'spring' as const, damping: 22, stiffness: 260, mass: 0.7 },
};

function tokenizePrice(formatted: string): PriceSlot[] {
  const dotIndex = formatted.indexOf('.');
  const anchor = dotIndex === -1 ? formatted.length : dotIndex;
  const slots: PriceSlot[] = [];

  for (let i = 0; i < formatted.length; i += 1) {
    const ch = formatted[i] ?? '';
    const rel = i - anchor;
    const code = ch.charCodeAt(0);
    const isAsciiDigit = code >= 48 && code <= 57;

    if (isAsciiDigit) {
      slots.push({
        kind: 'digit',
        digit: code - 48,
        slotKey: `d-${rel}`,
      });
    } else {
      slots.push({
        kind: 'char',
        char: ch,
        slotKey: `c-${rel}-${ch}`,
      });
    }
  }

  return slots;
}

interface PriceTypographyMetrics {
  readonly fontSize: number;
  readonly lineHeight: number;
}

function resolvePriceMetrics(length: number): PriceTypographyMetrics {
  if (length <= 9) {
    return { fontSize: 48, lineHeight: 56 };
  }

  if (length <= 12) {
    return { fontSize: 40, lineHeight: 48 };
  }

  return { fontSize: 33, lineHeight: 40 };
}

const RollingDigitColumn = memo(function RollingDigitColumn({
  digit,
  fontSize,
  lineHeight,
}: {
  digit: number;
  fontSize: number;
  lineHeight: number;
}) {
  const digitWidth = Math.ceil(fontSize * 0.61);

  return (
    <View style={[styles.digitMask, { height: lineHeight, width: digitWidth }]}>
      <EaseView
        animate={{ translateY: -digit * lineHeight }}
        transition={DIGIT_SPRING_TRANSITION}
        style={{ height: lineHeight * DIGIT_ROWS.length }}
      >
        {DIGIT_ROWS.map((rowDigit) => (
          <AppText
            key={rowDigit}
            allowFontScaling={false}
            style={[
              styles.priceGlyph,
              { fontSize, lineHeight, height: lineHeight, width: digitWidth },
            ]}
          >
            {rowDigit}
          </AppText>
        ))}
      </EaseView>
    </View>
  );
});

export const TokenPriceSection = memo(function TokenPriceSection({
  priceUsd,
  changePercent,
  changeAmountUsd,
}: TokenPriceSectionProps) {
  const formattedPrice = useMemo(() => formatPrice(priceUsd), [priceUsd]);
  const slots = useMemo(() => tokenizePrice(formattedPrice), [formattedPrice]);

  const { fontSize, lineHeight } = useMemo(
    () => resolvePriceMetrics(formattedPrice.length),
    [formattedPrice.length],
  );

  const isPositive = changePercent >= 0;
  const changeColor = isPositive ? '#27C840' : '#FF4B4B';
  const formattedChange = formatFullChange(changePercent, changeAmountUsd);

  return (
    <View style={styles.container}>
      <View style={[styles.priceRow, { minHeight: lineHeight }]} accessibilityLabel={formattedPrice}>
        {slots.map((slot) =>
          slot.kind === 'digit' ? (
            <RollingDigitColumn
              key={slot.slotKey}
              digit={slot.digit}
              fontSize={fontSize}
              lineHeight={lineHeight}
            />
          ) : (
            <AppText
              key={slot.slotKey}
              allowFontScaling={false}
              style={[styles.priceGlyph, { fontSize, lineHeight }]}
            >
              {slot.char}
            </AppText>
          ),
        )}
      </View>

      <EaseView
        initialAnimate={{ opacity: 0.72, translateY: 2 }}
        animate={{ opacity: 1, translateY: 0 }}
        transition={CHANGE_TRANSITION}
      >
        <AppText style={[styles.changeText, { color: changeColor }]} numberOfLines={1}>
          {formattedChange}
        </AppText>
      </EaseView>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 22,
    marginTop: 10,
    marginBottom: 14,
    gap: 4,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'nowrap',
  },
  digitMask: {
    overflow: 'hidden',
  },
  priceGlyph: {
    fontFamily: Fonts.displayMedium,
    color: palette.white,
    letterSpacing: -0.5,
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
  },
  changeText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 15,
    lineHeight: 18,
  },
});
