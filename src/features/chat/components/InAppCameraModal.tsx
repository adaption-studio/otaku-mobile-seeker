import { Ionicons } from '@expo/vector-icons';
import { CameraView, type CameraType, type FlashMode } from 'expo-camera';
import { LinearGradient } from 'expo-linear-gradient';
import { memo, useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';
import {
  type InAppCameraCaptureOutcome,
  resolveInAppCameraCapture,
  useInAppCameraState,
} from '@/services/chat/inAppCameraStore';

const FLASH_CYCLE: ReadonlyArray<FlashMode> = ['off', 'auto', 'on'];

function nextFlashMode(current: FlashMode): FlashMode {
  const idx = FLASH_CYCLE.indexOf(current);

  return FLASH_CYCLE[(idx + 1) % FLASH_CYCLE.length] ?? 'off';
}

function formatFlashLabel(mode: FlashMode): string {
  if (mode === 'auto') {
    return 'Flash: Auto';
  }

  if (mode === 'on') {
    return 'Flash: On';
  }

  return 'Flash: Off';
}

function resolveFlashIcon(mode: FlashMode): keyof typeof Ionicons.glyphMap {
  if (mode === 'off') {
    return 'flash-off-outline';
  }

  return 'flash-outline';
}

const InAppCameraSheetContent = memo(function InAppCameraSheetContent({
  onRequestCloseWithOutcome,
}: {
  onRequestCloseWithOutcome: (outcome: InAppCameraCaptureOutcome) => void;
}) {
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();

  const cameraRef = useRef<CameraView | null>(null);
  const isClosingRef = useRef(false);

  const [facing, setFacing] = useState<CameraType>('back');
  const [flash, setFlash] = useState<FlashMode>('off');
  const [isCameraReady, setIsCameraReady] = useState(false);
  const [isCapturing, setIsCapturing] = useState(false);
  const [isOptionsOpen, setIsOptionsOpen] = useState(false);
  const [mountError, setMountError] = useState<string | null>(null);

  const backdropOpacity = useSharedValue(0);
  const cardTranslateY = useSharedValue(32);
  const cardOpacity = useSharedValue(0);
  const shutterFlashOpacity = useSharedValue(0);

  useEffect(() => {
    isClosingRef.current = false;
    backdropOpacity.value = withTiming(1, {
      duration: 220,
      easing: Easing.out(Easing.cubic),
    });
    cardOpacity.value = withTiming(1, {
      duration: 220,
      easing: Easing.out(Easing.cubic),
    });
    cardTranslateY.value = withTiming(0, {
      duration: 250,
      easing: Easing.out(Easing.cubic),
    });
  }, [backdropOpacity, cardOpacity, cardTranslateY]);

  const animateClose = useCallback(
    (outcome: InAppCameraCaptureOutcome) => {
      if (isClosingRef.current) {
        return;
      }

      isClosingRef.current = true;
      setIsOptionsOpen(false);

      backdropOpacity.value = withTiming(0, {
        duration: 160,
        easing: Easing.in(Easing.quad),
      });
      cardTranslateY.value = withTiming(22, {
        duration: 170,
        easing: Easing.in(Easing.quad),
      });
      cardOpacity.value = withTiming(
        0,
        {
          duration: 170,
          easing: Easing.in(Easing.quad),
        },
        (finished) => {
          if (finished) {
            runOnJS(onRequestCloseWithOutcome)(outcome);
          }
        },
      );
    },
    [backdropOpacity, cardOpacity, cardTranslateY, onRequestCloseWithOutcome],
  );

  const handleCancel = useCallback(() => {
    animateClose({ status: 'cancelled' });
  }, [animateClose]);

  const handleFlipCamera = useCallback(() => {
    setIsOptionsOpen(false);
    setFacing((prev) => (prev === 'back' ? 'front' : 'back'));
  }, []);

  const handleCycleFlash = useCallback(() => {
    setFlash((prev) => nextFlashMode(prev));
  }, []);

  const handleOpenGallery = useCallback(() => {
    animateClose({ status: 'pick_gallery' });
  }, [animateClose]);

  const handleShutterPress = useCallback(async () => {
    if (!cameraRef.current || !isCameraReady || isCapturing || isClosingRef.current) {
      return;
    }

    setIsOptionsOpen(false);
    setIsCapturing(true);
    shutterFlashOpacity.value = withSequence(
      withTiming(0.58, { duration: 55 }),
      withTiming(0, { duration: 140 }),
    );

    try {
      const captured = await cameraRef.current.takePictureAsync({
        quality: 0.8,
        base64: true,
        exif: false,
        shutterSound: false,
      });

      if (!captured?.base64) {
        setMountError('Could not capture photo. Try again.');
        setIsCapturing(false);

        return;
      }

      animateClose({
        status: 'captured',
        uri: captured.uri,
        base64: captured.base64,
        width: captured.width,
        height: captured.height,
      });
    } catch (cause) {
      console.warn('[InAppCameraModal] takePictureAsync failed:', cause);
      setMountError('Unable to capture photo right now.');
      setIsCapturing(false);
    }
  }, [animateClose, isCameraReady, isCapturing, shutterFlashOpacity]);

  const backdropAnimatedStyle = useAnimatedStyle(() => ({
    opacity: backdropOpacity.value,
  }));

  const cardAnimatedStyle = useAnimatedStyle(() => ({
    opacity: cardOpacity.value,
    transform: [{ translateY: cardTranslateY.value }],
  }));

  const shutterFlashAnimatedStyle = useAnimatedStyle(() => ({
    opacity: shutterFlashOpacity.value,
  }));

  const cardHeight = Math.min(Math.max(380, Math.round(windowHeight * 0.64)), 580);
  const bottomOffset = Math.max(insets.bottom, 10) + 6;

  return (
    <View pointerEvents="box-none" style={styles.overlayRoot}>
      <Animated.View style={[styles.backdropScrim, backdropAnimatedStyle]}>
        <Pressable
          accessibilityLabel="Close camera"
          accessibilityRole="button"
          onPress={handleCancel}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>

      <Animated.View
        style={[
          styles.cameraCardShell,
          {
            height: cardHeight,
            marginBottom: bottomOffset,
          },
          cardAnimatedStyle,
        ]}
      >
        <View style={styles.cameraClipSurface}>
          <CameraView
            ref={cameraRef}
            animateShutter={false}
            facing={facing}
            flash={flash}
            mirror={facing === 'front'}
            mode="picture"
            onCameraReady={() => {
              setIsCameraReady(true);
              setMountError(null);
            }}
            onMountError={(event) => {
              setMountError(event.message || 'Camera unavailable on this device.');
            }}
            style={StyleSheet.absoluteFill}
          />

          {/* Top subtle grabber indicator & flash badge */}
          <View pointerEvents="box-none" style={styles.topOverlayBar}>
            <View style={styles.grabberPill} />
            {flash !== 'off' ? (
              <Pressable
                accessibilityLabel={formatFlashLabel(flash)}
                accessibilityRole="button"
                hitSlop={10}
                onPress={handleCycleFlash}
                style={({ pressed }) => [
                  styles.flashBadgePill,
                  pressed && styles.pressedScale,
                ]}
              >
                <Ionicons color="#FFD54F" name="flash" size={13} />
                <AppText style={styles.flashBadgeText}>
                  {flash === 'auto' ? 'Auto' : 'On'}
                </AppText>
              </Pressable>
            ) : null}
          </View>

          {/* Loading / error state overlay */}
          {!isCameraReady || mountError !== null ? (
            <View pointerEvents="none" style={styles.centerStatusOverlay}>
              {mountError !== null ? (
                <AppText style={styles.errorText}>{mountError}</AppText>
              ) : (
                <ActivityIndicator color="#FFFFFF" size="small" />
              )}
            </View>
          ) : null}

          {/* Dismiss options popover when tapping the live preview */}
          {isOptionsOpen ? (
            <Pressable
              accessibilityLabel="Dismiss camera options"
              onPress={() => setIsOptionsOpen(false)}
              style={StyleSheet.absoluteFill}
            />
          ) : null}

          {/* Concentric floating options popover above the bottom-right ⋮ button */}
          {isOptionsOpen ? (
            <View style={styles.optionsPopover}>
              <Pressable
                accessibilityLabel="Switch front or back camera"
                accessibilityRole="button"
                onPress={handleFlipCamera}
                style={({ pressed }) => [
                  styles.optionItem,
                  pressed && styles.optionItemPressed,
                ]}
              >
                <Ionicons color="#FFFFFF" name="camera-reverse-outline" size={19} />
                <AppText style={styles.optionLabel}>
                  {facing === 'back' ? 'Front camera' : 'Back camera'}
                </AppText>
              </Pressable>

              <Pressable
                accessibilityLabel="Toggle camera flash"
                accessibilityRole="button"
                onPress={handleCycleFlash}
                style={({ pressed }) => [
                  styles.optionItem,
                  pressed && styles.optionItemPressed,
                ]}
              >
                <Ionicons
                  color={flash === 'off' ? '#FFFFFF' : '#FFD54F'}
                  name={resolveFlashIcon(flash)}
                  size={19}
                />
                <AppText style={styles.optionLabel}>{formatFlashLabel(flash)}</AppText>
              </Pressable>

              <Pressable
                accessibilityLabel="Choose from photos"
                accessibilityRole="button"
                onPress={handleOpenGallery}
                style={({ pressed }) => [
                  styles.optionItem,
                  pressed && styles.optionItemPressed,
                ]}
              >
                <Ionicons color="#FFFFFF" name="images-outline" size={19} />
                <AppText style={styles.optionLabel}>Photos library</AppText>
              </Pressable>
            </View>
          ) : null}

          {/* Bottom soft legibility gradient + 3-button dock (< , Shutter , ⋮) */}
          <LinearGradient
            colors={['rgba(0, 0, 0, 0)', 'rgba(0, 0, 0, 0.56)']}
            pointerEvents="box-none"
            style={styles.bottomDockGradient}
          >
            <View style={styles.bottomDockRow}>
              <Pressable
                accessibilityLabel="Back to chat"
                accessibilityRole="button"
                hitSlop={8}
                onPress={handleCancel}
                style={({ pressed }) => [
                  styles.sideCircleBtn,
                  pressed && styles.pressedScale,
                ]}
              >
                <Ionicons
                  color="#FFFFFF"
                  name="chevron-back"
                  size={22}
                  style={styles.backIconOpticalOffset}
                />
              </Pressable>

              <Pressable
                accessibilityLabel="Take photo"
                accessibilityRole="button"
                disabled={!isCameraReady || isCapturing}
                hitSlop={8}
                onPress={() => {
                  void handleShutterPress();
                }}
                style={({ pressed }) => [
                  styles.shutterOuterRing,
                  (!isCameraReady || isCapturing) && styles.shutterDisabled,
                  pressed && styles.pressedScale,
                ]}
              >
                <View style={styles.shutterInnerDisc} />
              </Pressable>

              <Pressable
                accessibilityLabel="Camera options"
                accessibilityRole="button"
                hitSlop={8}
                onPress={() => setIsOptionsOpen((prev) => !prev)}
                style={({ pressed }) => [
                  styles.sideCircleBtn,
                  isOptionsOpen && styles.sideCircleBtnActive,
                  pressed && styles.pressedScale,
                ]}
              >
                <Ionicons color="#FFFFFF" name="ellipsis-vertical" size={20} />
              </Pressable>
            </View>
          </LinearGradient>

          {/* Subtle white shutter flash */}
          <Animated.View
            pointerEvents="none"
            style={[styles.shutterFlashLayer, shutterFlashAnimatedStyle]}
          />

          {/* 1px pure-white 10% hairline inner outline for crisp dark-mode depth (better-ui #8) */}
          <View pointerEvents="none" style={styles.innerHairlineOutline} />
        </View>
      </Animated.View>
    </View>
  );
});

/**
 * Rendered inside `AssistantOverlay`'s `<Modal>` so opening Camera from the
 * Assistant Overlay never creates competing sibling modals.
 */
export const InAppCameraInlineOverlay = memo(function InAppCameraInlineOverlay() {
  const { isOpen, inlineHostActive } = useInAppCameraState();

  if (!isOpen || !inlineHostActive) {
    return null;
  }

  return <InAppCameraSheetContent onRequestCloseWithOutcome={resolveInAppCameraCapture} />;
});

/**
 * Mounted once at the root `_layout.tsx` so calling `captureChatCameraImage()`
 * from Chat (or any screen) opens the inline floating camera card without
 * leaving the app or triggering the wallet passcode lock.
 */
export const InAppCameraModal = memo(function InAppCameraModal() {
  const { isOpen, inlineHostActive } = useInAppCameraState();
  const visible = isOpen && !inlineHostActive;

  if (!visible) {
    return null;
  }

  return (
    <Modal
      animationType="none"
      hardwareAccelerated
      navigationBarTranslucent
      onRequestClose={() => resolveInAppCameraCapture({ status: 'cancelled' })}
      statusBarTranslucent
      transparent
      visible={visible}
    >
      <InAppCameraSheetContent onRequestCloseWithOutcome={resolveInAppCameraCapture} />
    </Modal>
  );
});

const styles = StyleSheet.create({
  overlayRoot: {
    ...StyleSheet.absoluteFill,
    zIndex: 90,
    justifyContent: 'flex-end',
  },
  backdropScrim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0, 0, 0, 0.36)',
  },
  cameraCardShell: {
    marginHorizontal: 10,
    borderRadius: 32,
    backgroundColor: '#101013',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.44,
    shadowRadius: 26,
    elevation: 18,
  },
  cameraClipSurface: {
    flex: 1,
    borderRadius: 32,
    overflow: 'hidden',
    backgroundColor: '#101013',
  },
  innerHairlineOutline: {
    ...StyleSheet.absoluteFill,
    borderRadius: 32,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  topOverlayBar: {
    position: 'absolute',
    top: 12,
    left: 16,
    right: 16,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 6,
  },
  grabberPill: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.44)',
  },
  flashBadgePill: {
    position: 'absolute',
    right: 0,
    top: -4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    backgroundColor: 'rgba(18, 18, 22, 0.68)',
    borderWidth: 1,
    borderColor: 'rgba(255, 213, 79, 0.35)',
  },
  flashBadgeText: {
    color: '#FFD54F',
    fontFamily: Fonts.medium,
    fontSize: 12,
  },
  centerStatusOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    backgroundColor: 'rgba(12, 12, 15, 0.45)',
  },
  errorText: {
    color: 'rgba(255, 255, 255, 0.85)',
    fontFamily: Fonts.medium,
    fontSize: 14,
    textAlign: 'center',
  },
  // Concentric radii: outerRadius 20 = innerRadius 12 + padding 8 (better-ui #1)
  optionsPopover: {
    position: 'absolute',
    right: 18,
    bottom: 96,
    zIndex: 12,
    minWidth: 178,
    padding: 8,
    borderRadius: 20,
    backgroundColor: 'rgba(22, 22, 26, 0.92)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.36,
    shadowRadius: 16,
    elevation: 12,
    gap: 2,
  },
  optionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
  optionItemPressed: {
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
    transform: [{ scale: 0.96 }],
  },
  optionLabel: {
    color: '#FFFFFF',
    fontFamily: Fonts.medium,
    fontSize: 13.5,
  },
  bottomDockGradient: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 118,
    justifyContent: 'flex-end',
    paddingBottom: 20,
    paddingHorizontal: 24,
  },
  bottomDockRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sideCircleBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(18, 18, 22, 0.64)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sideCircleBtnActive: {
    backgroundColor: 'rgba(38, 38, 44, 0.86)',
    borderColor: 'rgba(255, 255, 255, 0.28)',
  },
  // Optical centering for left-pointing chevron inside a circle (better-ui #2)
  backIconOpticalOffset: {
    marginLeft: -1.5,
  },
  // Concentric shutter rings: outerRadius 37 = innerRadius 31 + padding 6 (better-ui #1)
  shutterOuterRing: {
    width: 74,
    height: 74,
    borderRadius: 37,
    padding: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.26)',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.48)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterInnerDisc: {
    width: '100%',
    height: '100%',
    borderRadius: 31,
    backgroundColor: '#FFFFFF',
  },
  shutterDisabled: {
    opacity: 0.55,
  },
  // Exact tactile press scale 0.96 (better-ui #9)
  pressedScale: {
    transform: [{ scale: 0.96 }],
  },
  shutterFlashLayer: {
    ...StyleSheet.absoluteFill,
    backgroundColor: '#FFFFFF',
  },
});
