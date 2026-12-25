import { Image } from 'expo-image';
import { memo, useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { AppSquircle } from '@/design/components/AppSquircle';
import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import type { ChatItem } from '../domain/agentTypes';

const PIN_ICON = require('@/assets/agent-screen/pin.svg');

const DELETE_ICON = require('@/assets/agent-screen/delete-icon.svg');

type ChatRowProps = {
  chat: ChatItem;
  onPress: (chat: ChatItem) => void;
  onTogglePin: (chatId: string) => void;
  onDelete: (chatId: string) => void;
};

const ACTION_WIDTH = 68;

const TRIGGER_THRESHOLD = 45;

const RIGID_SPRING = { damping: 28, stiffness: 320, mass: 0.6 };

export const ChatRow = memo(function ChatRow({
  chat,
  onPress,
  onTogglePin,
  onDelete,
}: ChatRowProps) {
  const translateX = useSharedValue(0);
  const startX = useSharedValue(0);
  const rowHeight = useSharedValue(67);
  const rowOpacity = useSharedValue(1);
  const isDeleting = useSharedValue(false);

  // Reset shared animation values whenever LegendList recycles this row for another chat.
  useEffect(() => {
    isDeleting.value = false;
    translateX.value = 0;
    rowHeight.value = 67;
    rowOpacity.value = 1;
  }, [chat.id, isDeleting, rowHeight, rowOpacity, translateX]);

  const triggerDeleteAnimation = () => {
    'worklet';
    isDeleting.value = true;
    translateX.value = withTiming(-500, { duration: 200 });
    rowOpacity.value = withTiming(0, { duration: 160 });
    rowHeight.value = withTiming(0, { duration: 220 }, (finished) => {
      if (finished) {
        runOnJS(onDelete)(chat.id);
      }
    });
  };

  const panGesture = Gesture.Pan()
    .activeOffsetX([-10, 10])
    .failOffsetY([-15, 15])
    .onStart(() => {
      if (isDeleting.value) return;

      startX.value = translateX.value;
    })
    .onUpdate((event) => {
      if (isDeleting.value) return;

      const rawX = startX.value + event.translationX;

      if (rawX > 0) {
        // Swiping right (Pin): apply rubber band resistance past ACTION_WIDTH
        if (rawX <= ACTION_WIDTH) {
          translateX.value = rawX;
        } else {
          translateX.value = ACTION_WIDTH + (rawX - ACTION_WIDTH) * 0.25;
        }
      } else {
        // Swiping left (Delete): apply rubber band resistance past -ACTION_WIDTH
        if (rawX >= -ACTION_WIDTH) {
          translateX.value = rawX;
        } else {
          translateX.value = -ACTION_WIDTH + (rawX + ACTION_WIDTH) * 0.25;
        }
      }
    })
    .onEnd((event) => {
      if (isDeleting.value) return;

      const currentX = translateX.value;
      const vX = event.velocityX;

      // Swiping left: a little swipe or flick triggers delete
      if (currentX < -TRIGGER_THRESHOLD || vX < -200) {
        triggerDeleteAnimation();

        return;
      }

      // Swiping right: a little swipe or flick triggers pin
      if (currentX > TRIGGER_THRESHOLD || vX > 200) {
        translateX.value = withSpring(0, RIGID_SPRING);
        runOnJS(onTogglePin)(chat.id);

        return;
      }

      // Otherwise cancel and snap back to closed
      translateX.value = withSpring(0, RIGID_SPRING);
    });

  const animatedContainerStyle = useAnimatedStyle(() => ({
    height: rowHeight.value,
    opacity: rowOpacity.value,
  }));

  const animatedContentStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  const pinAnimatedStyle = useAnimatedStyle(() => ({
    opacity: translateX.value > 0.5 ? 1 : 0,
  }));

  const deleteAnimatedStyle = useAnimatedStyle(() => ({
    opacity: translateX.value < -0.5 ? 1 : 0,
  }));

  const pinIconAnimatedStyle = useAnimatedStyle(() => ({
    transform: [
      {
        scale: translateX.value > TRIGGER_THRESHOLD ? 1.15 : 1,
      },
    ],
  }));

  const deleteIconAnimatedStyle = useAnimatedStyle(() => ({
    transform: [
      {
        scale: translateX.value < -TRIGGER_THRESHOLD ? 1.15 : 1,
      },
    ],
  }));

  const handlePressPin = () => {
    if (isDeleting.value) return;

    translateX.value = withSpring(0, RIGID_SPRING);
    onTogglePin(chat.id);
  };

  const handlePressDelete = () => {
    if (isDeleting.value) return;

    isDeleting.value = true;
    translateX.value = withTiming(-500, { duration: 200 });
    rowOpacity.value = withTiming(0, { duration: 160 });
    rowHeight.value = withTiming(0, { duration: 220 }, (finished) => {
      if (finished) {
        runOnJS(onDelete)(chat.id);
      }
    });
  };

  const handlePressRow = () => {
    if (isDeleting.value) return;

    if (Math.abs(translateX.value) > 5) {
      translateX.value = withSpring(0, RIGID_SPRING);
    } else {
      onPress(chat);
    }
  };

  return (
    <Animated.View style={[styles.container, animatedContainerStyle]}>
      {/* Left Action Background: Pin / Unpin (Figma node 522:2179) */}
      <Animated.View style={[styles.pinBackground, pinAnimatedStyle]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={chat.isPinned ? 'Unpin chat' : 'Pin chat'}
          onPress={handlePressPin}
          style={styles.pinPressable}
        >
          <Animated.View style={pinIconAnimatedStyle}>
            <Image
              source={PIN_ICON}
              style={styles.pinActionIcon}
              contentFit="contain"
              tintColor="rgba(255, 255, 255, 0.75)"
            />
          </Animated.View>
        </Pressable>
      </Animated.View>

      {/* Right Action Background: Delete (Figma node 522:2178) */}
      <Animated.View style={[styles.deleteBackground, deleteAnimatedStyle]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Delete chat"
          onPress={handlePressDelete}
          style={styles.deletePressable}
        >
          <Animated.View style={deleteIconAnimatedStyle}>
            <Image
              source={DELETE_ICON}
              style={styles.deleteActionIcon}
              contentFit="contain"
              tintColor="#7E0104"
            />
          </Animated.View>
        </Pressable>
      </Animated.View>

      {/* Front Content Card (Figma node 522:2175) */}
      <GestureDetector gesture={panGesture}>
        <Animated.View style={[styles.frontCardWrapper, animatedContentStyle]}>
          <AppSquircle
            borderRadius={20}
            borderSmoothing={1}
            backgroundColor="#252525"
            style={styles.frontCard}
          >
            <Pressable
              onPress={handlePressRow}
              style={({ pressed }) => [
                styles.cardPressable,
                pressed && styles.pressed,
              ]}
            >
              {/* Top row: Chat Title & Pinned Badge */}
              <View style={styles.topRow}>
                <AppText style={styles.title} numberOfLines={1}>
                  {chat.title}
                </AppText>

                {chat.isPinned ? (
                  <View style={styles.pinnedBadge}>
                    <AppText style={styles.pinnedText}>Pinned</AppText>
                    <Image
                      source={PIN_ICON}
                      style={styles.pinnedIcon}
                      contentFit="contain"
                      tintColor="rgba(255, 255, 255, 0.70)"
                    />
                  </View>
                ) : null}
              </View>

              {/* Bottom row: Timestamp */}
              <AppText style={styles.timestamp}>{chat.timestamp}</AppText>
            </Pressable>
          </AppSquircle>
        </Animated.View>
      </GestureDetector>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  container: {
    width: '100%',
    height: 67,
    borderRadius: 20,
    position: 'relative',
    overflow: 'hidden',
  },
  pinBackground: {
    ...StyleSheet.absoluteFill,
    backgroundColor: '#393939',
    borderRadius: 20,
  },
  pinPressable: {
    width: ACTION_WIDTH,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinActionIcon: {
    width: 18,
    height: 18,
  },
  deleteBackground: {
    ...StyleSheet.absoluteFill,
    backgroundColor: '#F74B4B',
    borderRadius: 20,
    alignItems: 'flex-end',
  },
  deletePressable: {
    width: ACTION_WIDTH,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteActionIcon: {
    width: 18,
    height: 18,
  },
  frontCardWrapper: {
    width: '100%',
    height: 67,
  },
  frontCard: {
    width: '100%',
    height: 67,
  },
  cardPressable: {
    flex: 1,
    paddingHorizontal: 16,
    paddingVertical: 12,
    justifyContent: 'space-between',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  title: {
    fontFamily: Fonts.displayRegular,
    fontSize: 15,
    lineHeight: 18,
    color: palette.white,
    flex: 1,
  },
  pinnedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 100,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  pinnedText: {
    fontFamily: Fonts.displayRegular,
    fontSize: 9,
    lineHeight: 11,
    color: palette.white,
  },
  pinnedIcon: {
    width: 9,
    height: 9,
  },
  timestamp: {
    fontFamily: Fonts.displayRegular,
    fontSize: 12,
    lineHeight: 14,
    color: 'rgba(255, 255, 255, 0.50)',
  },
  pressed: {
    opacity: 0.85,
  },
});
