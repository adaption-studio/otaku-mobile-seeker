import { BlurView } from 'expo-blur';
import { Image } from 'expo-image';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BAR_WIDTH } from '@/design/components/AppTabBar';
import { palette } from '@/design/foundations/colors';
import { Spacing } from '@/design/foundations/spacing';

const CHAT_ICON = require('@/assets/agent-screen/Chat-Bubble-Typing-Oval Icon.svg');

const DEPLOY_ICON = require('@/assets/agent-screen/Application-Add Icon.svg');

type AgentFloatersProps = {
  onPressChat: () => void;
  onPressDeploy: () => void;
};

export const AgentFloaters = memo(function AgentFloaters({
  onPressChat,
  onPressDeploy,
}: AgentFloatersProps) {
  const insets = useSafeAreaInsets();
  const bottomOffset = Math.max(insets.bottom, Spacing.three) + 76;

  return (
    <View
      pointerEvents="box-none"
      style={[styles.wrapper, { bottom: bottomOffset }]}
    >
      <View pointerEvents="box-none" style={styles.buttonColumn}>
        {/* New Chat Floater Button - Uses BlurView per explicit rule */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="New chat"
          onPress={onPressChat}
          style={({ pressed }) => [
            styles.floaterWrapper,
            pressed && styles.pressed,
          ]}
        >
          <BlurView intensity={45} tint="dark" style={styles.blurFloater}>
            <Image
              source={CHAT_ICON}
              style={styles.icon}
              contentFit="contain"
              tintColor={palette.white}
            />
          </BlurView>
        </Pressable>

        {/* Create Agent Floater Button */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Create agent"
          onPress={onPressDeploy}
          style={({ pressed }) => [
            styles.deployFloater,
            pressed && styles.pressed,
          ]}
        >
          <Image
            source={DEPLOY_ICON}
            style={styles.icon}
            contentFit="contain"
            tintColor={palette.white}
          />
        </Pressable>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    alignSelf: 'center',
    width: BAR_WIDTH,
    maxWidth: '94%',
    alignItems: 'flex-end',
    paddingRight: 14,
    zIndex: 10,
  },
  buttonColumn: {
    alignItems: 'center',
    gap: 12,
  },
  floaterWrapper: {
    width: 54,
    height: 54,
    borderRadius: 27,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  blurFloater: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  deployFloater: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#FF4245',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  icon: {
    width: 24,
    height: 24,
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.96 }],
  },
});

