import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
} from 'react-native-gesture-handler';
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';

export type PickerItemOption = {
  value: string;
  title: string;
  subtitle?: string;
  badge?: string;
};

type PreferencePickerModalProps = {
  visible: boolean;
  title: string;
  options: readonly PickerItemOption[];
  selectedValue: string;
  onSelect: (value: string) => void;
  onClose: () => void;
};

const OPEN_DURATION_MS = 185;

const CLOSE_DURATION_MS = 135;

const DISMISS_DRAG_THRESHOLD = 72;

const DISMISS_VELOCITY_THRESHOLD = 550;

/** Fast UI-thread bottom sheet preference picker with open borderless rows. */
export const PreferencePickerModal = memo(function PreferencePickerModal({
  visible,
  title,
  options,
  selectedValue,
  onSelect,
  onClose,
}: PreferencePickerModalProps) {
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const offscreenY = Math.ceil(windowHeight * 0.75);

  const [mounted, setMounted] = useState(visible);
  const closingRef = useRef(false);

  const translateY = useSharedValue(offscreenY);
  const progress = useSharedValue(0);

  const finishClose = useCallback(() => {
    closingRef.current = false;
    setMounted(false);
    onClose();
  }, [onClose]);

  const animateClose = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;

    progress.value = withTiming(0, {
      duration: CLOSE_DURATION_MS,
      easing: Easing.in(Easing.cubic),
    });
    translateY.value = withTiming(
      offscreenY,
      { duration: CLOSE_DURATION_MS, easing: Easing.in(Easing.cubic) },
      (finished) => {
        if (finished) {
          scheduleOnRN(finishClose);
        }
      },
    );
  }, [finishClose, offscreenY, progress, translateY]);

  useEffect(() => {
    if (visible) {
      closingRef.current = false;
      setMounted(true);
      translateY.value = offscreenY;
      progress.value = 0;

      progress.value = withTiming(1, {
        duration: OPEN_DURATION_MS,
        easing: Easing.out(Easing.cubic),
      });
      translateY.value = withTiming(0, {
        duration: OPEN_DURATION_MS,
        easing: Easing.out(Easing.cubic),
      });
    } else if (mounted && !closingRef.current) {
      animateClose();
    }
  }, [animateClose, mounted, offscreenY, progress, translateY, visible]);

  const handleSelectOption = useCallback(
    (value: string) => {
      onSelect(value);
      animateClose();
    },
    [animateClose, onSelect],
  );

  const panGesture = useMemo(
    () =>
      Gesture.Pan()
        .onUpdate((event) => {
          const clampedY = Math.max(0, event.translationY);
          translateY.value = clampedY;
          progress.value = interpolate(
            clampedY,
            [0, offscreenY],
            [1, 0],
            Extrapolation.CLAMP,
          );
        })
        .onEnd((event) => {
          if (
            event.translationY > DISMISS_DRAG_THRESHOLD ||
            event.velocityY > DISMISS_VELOCITY_THRESHOLD
          ) {
            scheduleOnRN(animateClose);
          } else {
            progress.value = withTiming(1, {
              duration: 150,
              easing: Easing.out(Easing.cubic),
            });
            translateY.value = withTiming(0, {
              duration: 150,
              easing: Easing.out(Easing.cubic),
            });
          }
        }),
    [animateClose, offscreenY, progress, translateY],
  );

  const backdropAnimatedStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
  }));

  const sheetAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  if (!mounted) {
    return null;
  }

  return (
    <Modal
      visible={mounted}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={animateClose}
    >
      <GestureHandlerRootView style={styles.modalRoot}>
        <Animated.View style={[StyleSheet.absoluteFill, backdropAnimatedStyle]}>
          <BlurView
            intensity={45}
            tint="default"
            experimentalBlurMethod="dimezisBlurView"
            style={StyleSheet.absoluteFill}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Dismiss ${title}`}
            style={styles.backdropPressable}
            onPress={animateClose}
          />
        </Animated.View>

        <Animated.View
          style={[
            styles.sheet,
            sheetAnimatedStyle,
            { paddingBottom: Math.max(insets.bottom, 16) + 12 },
          ]}
        >
          <GestureDetector gesture={panGesture}>
            <View style={styles.dragZone}>
              <View style={styles.handle} />
              <View style={styles.header}>
                <AppText style={styles.headerTitle}>{title}</AppText>
              </View>
            </View>
          </GestureDetector>

          <ScrollView
            style={styles.listScroll}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          >
            {options.map((option, index) => {
              const isSelected = option.value === selectedValue;
              const isLast = index === options.length - 1;

              return (
                <Pressable
                  key={option.value}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: isSelected }}
                  accessibilityLabel={`${option.title} ${option.subtitle ?? ''}`}
                  onPress={() => handleSelectOption(option.value)}
                  style={({ pressed }) => [
                    styles.optionRow,
                    !isLast && styles.rowDivider,
                    pressed && styles.rowPressed,
                  ]}
                >
                  <View style={styles.leftContent}>
                    {option.badge ? (
                      <View style={styles.badgeCircle}>
                        <AppText style={styles.badgeText}>{option.badge}</AppText>
                      </View>
                    ) : null}

                    <View style={styles.labelsColumn}>
                      <AppText style={styles.optionTitle} numberOfLines={1}>
                        {option.title}
                      </AppText>
                      {option.subtitle ? (
                        <AppText style={styles.optionSubtitle} numberOfLines={1}>
                          {option.subtitle}
                        </AppText>
                      ) : null}
                    </View>
                  </View>

                  {isSelected ? (
                    <Ionicons name="checkmark-circle" size={22} color="#4ADE80" />
                  ) : null}
                </Pressable>
              );
            })}
          </ScrollView>
        </Animated.View>
      </GestureHandlerRootView>
    </Modal>
  );
});

const styles = StyleSheet.create({
  modalRoot: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdropPressable: {
    flex: 1,
  },
  sheet: {
    backgroundColor: '#1E1E1E',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 20,
    paddingTop: 12,
    maxHeight: '72%',
  },
  dragZone: {
    paddingBottom: 6,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.24)',
    alignSelf: 'center',
    marginBottom: 14,
  },
  header: {
    paddingBottom: 8,
  },
  headerTitle: {
    fontFamily: Fonts.displayBold,
    fontSize: 19,
    lineHeight: 24,
    color: palette.white,
  },
  listScroll: {
    width: '100%',
  },
  listContent: {
    paddingBottom: 8,
  },
  optionRow: {
    minHeight: 54,
    paddingVertical: 12,
    paddingHorizontal: 6,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  rowDivider: {
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.05)',
  },
  leftContent: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minWidth: 0,
  },
  badgeCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255, 255, 255, 0.07)',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  badgeText: {
    fontFamily: Fonts.displayBold,
    fontSize: 13.5,
    color: palette.white,
  },
  labelsColumn: {
    flex: 1,
    gap: 2,
    minWidth: 0,
  },
  optionTitle: {
    fontFamily: Fonts.displayMedium,
    fontSize: 15.5,
    lineHeight: 20,
    color: palette.white,
  },
  optionSubtitle: {
    fontFamily: Fonts.regular,
    fontSize: 12.5,
    lineHeight: 16,
    color: 'rgba(255, 255, 255, 0.45)',
  },
  rowPressed: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
});
