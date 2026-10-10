import { Image as ExpoImage } from "expo-image";
import { memo } from "react";
import {
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import { LiquidGlassView } from "react-native-liquid-glassmorphism";

import { AppText } from "@/design/components/AppText";
import { palette } from "@/design/foundations/colors";
import { Fonts } from "@/design/foundations/fonts";
import type { CollectibleItem } from "@/features/portfolio/domain/portfolioTypes";

type CollectibleGridItemProps = {
  item: CollectibleItem;
  onPress?: (item: CollectibleItem) => void;
};

export const CollectibleGridItem = memo(function CollectibleGridItem({
  item,
  onPress,
}: CollectibleGridItemProps) {
  const { width: windowWidth } = useWindowDimensions();
  const cardSize = Math.floor((windowWidth - 44) / 2);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={item.name}
      onPress={() => onPress?.(item)}
      style={({ pressed }) => [
        styles.container,
        { width: cardSize, height: cardSize },
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.card}>
        <ExpoImage
          source={item.image}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          contentPosition="top"
          transition={200}
        />

        {/* Floating Liquid-Glassmorphism Name Badge */}
        <LiquidGlassView
          variant="clear"
          intensity={45}
          blurRadius={16}
          rim={false}
          specular={false}
          borderRadius={15}
          tintColor="rgba(255, 255, 255, 0.15)"
          style={styles.nameBadge}
        >
          <AppText style={styles.badgeText} numberOfLines={1}>
            {item.name}
          </AppText>
        </LiquidGlassView>
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  container: {
    marginBottom: 12,
  },
  card: {
    flex: 1,
    borderRadius: 24,
    overflow: "hidden",
    backgroundColor: "#222222",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
  },
  nameBadge: {
    position: "absolute",
    bottom: 12,
    right: 12,
    height: 30,
    maxWidth: "75%",
    paddingHorizontal: 12,
    borderRadius: 15,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.20)",
    backgroundColor: "rgba(255, 255, 255, 0.08)",
  },
  badgeText: {
    fontFamily: Fonts.displayMedium,
    fontSize: 12,
    lineHeight: 15,
    color: palette.white,
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.98 }],
  },
});
