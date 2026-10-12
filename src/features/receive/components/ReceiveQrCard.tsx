import { Canvas, Path } from '@shopify/react-native-skia';
import { Image } from 'expo-image';
import QRCode from 'qrcode';
import { memo, useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';
import { formatReceiveAddress } from '../domain/receiveHelpers';

const SOL_ICON = require('@/assets/swap-send-screen/sol_icon.png');

const OTAKU_MARK = require('@/assets/logo/otaku-mark.svg');

const COPY_ICON = require('@/assets/swap-send-screen/copy_icon.svg');

const CHECK_ICON = require('@/assets/swap-send-screen/check.svg');

interface ReceiveQrCardProps {
  walletAddress: string;
  onCopyAddress: () => void;
  isCopied: boolean;
}

export const ReceiveQrCard = memo(function ReceiveQrCard({
  walletAddress,
  onCopyAddress,
  isCopied,
}: ReceiveQrCardProps) {
  const [wrapperWidth, setWrapperWidth] = useState(270);
  const copyScale = useSharedValue(1);

  const qrCanvasSize = Math.max(180, wrapperWidth - 32);

  // Synchronously compute SVG path from QR module matrix with high error correction
  const svgPath = useMemo(() => {
    if (!walletAddress) return '';

    try {
      const qr = QRCode.create(walletAddress, { errorCorrectionLevel: 'H' });
      const size = qr.modules.size;
      const margin = 1;
      const totalModules = size + margin * 2;
      const cellSize = qrCanvasSize / totalModules;

      let d = '';

      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          if (qr.modules.get(r, c)) {
            const x = (c + margin) * cellSize;
            const y = (r + margin) * cellSize;
            d += `M${x.toFixed(2)},${y.toFixed(2)}h${cellSize.toFixed(2)}v${cellSize.toFixed(2)}h-${cellSize.toFixed(2)}z `;
          }
        }
      }

      return d;
    } catch (err: unknown) {
      console.error(
        '[ReceiveQrCard] Failed to generate QR code SVG path:',
        err instanceof Error ? err.message : String(err)
      );

      return '';
    }
  }, [walletAddress, qrCanvasSize]);

  // Copy button bounce animation
  useEffect(() => {
    if (isCopied) {
      copyScale.value = withSequence(
        withTiming(0.75, { duration: 90 }),
        withTiming(1.15, { duration: 110 }),
        withTiming(1, { duration: 100 }),
      );
    }
  }, [copyScale, isCopied]);

  const copyAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: copyScale.value }],
  }));

  const formattedAddress = formatReceiveAddress(walletAddress);

  return (
    <View style={styles.cardContainer}>
      {/* White QR Code Container (Figma node 447:2473) */}
      <View
        style={styles.qrCodeWrapper}
        onLayout={(e) => {
          const w = e.nativeEvent.layout.width;

          if (w > 0) setWrapperWidth(w);
        }}
      >
        {svgPath ? (
          <Canvas style={{ width: qrCanvasSize, height: qrCanvasSize }}>
            <Path path={svgPath} color="#000000" style="fill" />
          </Canvas>
        ) : null}

        {/* Center Logo Badge */}
        <View style={styles.centerLogoBadge}>
          <Image
            source={OTAKU_MARK}
            style={styles.centerLogoImage}
            contentFit="contain"
          />
        </View>
      </View>

      {/* Address Pill (Figma node 447:2474) */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Copy wallet address"
        onPress={onCopyAddress}
        style={({ pressed }) => [styles.addressPill, pressed && styles.addressPillPressed]}
      >
        <View style={styles.addressLeft}>
          <Image source={SOL_ICON} style={styles.solIcon} contentFit="cover" />
          <AppText style={styles.addressText} numberOfLines={1}>
            {formattedAddress}
          </AppText>
        </View>

        <Animated.View style={[styles.copyButton, copyAnimatedStyle]}>
          {isCopied ? (
            <Animated.View entering={FadeIn.duration(120)} exiting={FadeOut.duration(100)}>
              <Image source={CHECK_ICON} style={styles.copyIcon} contentFit="contain" />
            </Animated.View>
          ) : (
            <Animated.View entering={FadeIn.duration(120)} exiting={FadeOut.duration(100)}>
              <Image source={COPY_ICON} style={styles.copyIcon} contentFit="contain" />
            </Animated.View>
          )}
        </Animated.View>
      </Pressable>
    </View>
  );
});

const styles = StyleSheet.create({
  cardContainer: {
    width: '100%',
    backgroundColor: '#202020',
    borderRadius: 36,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    padding: 16,
    alignItems: 'center',
    gap: 16,
  },
  qrCodeWrapper: {
    width: '100%',
    aspectRatio: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    overflow: 'hidden',
  },
  centerLogoBadge: {
    position: 'absolute',
    width: 84,
    height: 84,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#EFEFEF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 4,
  },
  centerLogoImage: {
    width: 54,
    height: 62,
  },
  addressPill: {
    width: '100%',
    height: 58,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 100,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  addressPillPressed: {
    opacity: 0.8,
  },
  addressLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    marginRight: 8,
  },
  solIcon: {
    width: 24,
    height: 24,
    borderRadius: 12,
  },
  addressText: {
    color: '#FFFFFF',
    fontFamily: Fonts.displayRegular,
    fontSize: 16,
    lineHeight: 20,
    flex: 1,
  },
  copyButton: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copyIcon: {
    width: 20,
    height: 20,
  },
});
