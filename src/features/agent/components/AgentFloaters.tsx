import { BlurView } from "expo-blur";
import { Image } from "expo-image";
import { memo, useEffect } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BAR_WIDTH } from "@/design/components/AppTabBar";
import { AppText } from "@/design/components/AppText";
import { palette } from "@/design/foundations/colors";
import { Fonts } from "@/design/foundations/fonts";
import { Spacing } from "@/design/foundations/spacing";

const CHAT_ICON = require("@/assets/agent-screen/Chat-Bubble-Typing-Oval Icon.svg");

const DEPLOY_ICON = require("@/assets/agent-screen/Application-Add Icon.svg");

type AgentFloatersProps = {
  onPressChat: () => void;
  onPressDeploy: () => void;
};

const CHAT_LABEL_WIDTH = 86;

const DEPLOY_LABEL_WIDTH = 162;

export const AgentFloaters = memo(function AgentFloaters({
  onPressChat,
  onPressDeploy,
}: AgentFloatersProps) {
  const insets = useSafeAreaInsets();
  const bottomOffset = Math.max(insets.bottom, Spacing.three) + 76;

  const expandProgress = useSharedValue(1);

  useEffect(() => {
    // Show the full text initially, then draw back cleanly into circular buttons
    expandProgress.value = withDelay(
      2200,
      withTiming(0, {
        duration: 350,
        easing: Easing.out(Easing.cubic),
      }),
    );
  }, [expandProgress]);

  const chatLabelStyle = useAnimatedStyle(() => ({
    width: interpolate(expandProgress.value, [0, 1], [0, CHAT_LABEL_WIDTH]),
    opacity: interpolate(expandProgress.value, [0, 0.4, 1], [0, 0, 1]),
  }));

  const deployLabelStyle = useAnimatedStyle(() => ({
    width: interpolate(expandProgress.value, [0, 1], [0, DEPLOY_LABEL_WIDTH]),
    opacity: interpolate(expandProgress.value, [0, 0.4, 1], [0, 0, 1]),
  }));

  return (
    <View
      pointerEvents="box-none"
      style={[styles.wrapper, { bottom: bottomOffset }]}
    >
      <View pointerEvents="box-none" style={styles.buttonColumn}>
        {/* New Chat Floater Button - "Ask Chat" */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Ask Chat"
          onPress={onPressChat}
          style={({ pressed }) => [
            styles.floaterWrapper,
            pressed && styles.pressed,
          ]}
        >
          <BlurView
            intensity={45}
            tint="dark"
            style={styles.chatFloaterContent}
          >
            <View style={styles.iconContainer}>
              <Image
                source={CHAT_ICON}
                style={styles.icon}
                contentFit="contain"
                tintColor={palette.white}
              />
            </View>

            <Animated.View style={[styles.labelContainer, chatLabelStyle]}>
              <AppText style={styles.labelText} numberOfLines={1}>
                Ask Chat
              </AppText>
            </Animated.View>
          </BlurView>
        </Pressable>

        {/* Create / Deploy Agent Floater Button - "Deploy Agent Trader" */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Deploy Agent Trader"
          onPress={onPressDeploy}
          style={({ pressed }) => [
            styles.deployFloater,
            pressed && styles.pressed,
          ]}
        >
          <View style={styles.deployFloaterContent}>
            <View style={styles.iconContainer}>
              <Image
                source={DEPLOY_ICON}
                style={styles.icon}
                contentFit="contain"
                tintColor={palette.white}
              />
            </View>

            <Animated.View style={[styles.labelContainer, deployLabelStyle]}>
              <AppText style={styles.labelText} numberOfLines={1}>
                Deploy Agent
              </AppText>
            </Animated.View>
          </View>
        </Pressable>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  wrapper: {
    position: "absolute",
    alignSelf: "center",
    width: BAR_WIDTH,
    maxWidth: "94%",
    alignItems: "flex-end",
    paddingRight: 14,
    zIndex: 10,
  },
  buttonColumn: {
    alignItems: "flex-end",
    gap: 12,
  },
  floaterWrapper: {
    height: 54,
    borderRadius: 27,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.12)",
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  chatFloaterContent: {
    height: 54,
    borderRadius: 27,
    backgroundColor: "rgba(38, 38, 38, 0.90)",
    flexDirection: "row",
    alignItems: "center",
  },
  deployFloater: {
    height: 54,
    borderRadius: 27,
    backgroundColor: "#FF4245",
    overflow: "hidden",
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 6,
  },
  deployFloaterContent: {
    height: 54,
    borderRadius: 27,
    flexDirection: "row",
    alignItems: "center",
  },
  iconContainer: {
    width: 54,
    height: 54,
    alignItems: "center",
    justifyContent: "center",
  },
  icon: {
    width: 24,
    height: 24,
  },
  labelContainer: {
    overflow: "hidden",
    justifyContent: "center",
  },
  labelText: {
    fontFamily: Fonts.medium,
    fontSize: 15,
    lineHeight: 18,
    color: palette.white,
    paddingRight: 18,
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.96 }],
  },
});
