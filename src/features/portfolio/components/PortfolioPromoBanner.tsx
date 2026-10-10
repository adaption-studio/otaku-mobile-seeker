import { Image } from "expo-image";
import { memo } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { AppSquircle } from "@/design/components/AppSquircle";
import { AppText } from "@/design/components/AppText";
import { palette } from "@/design/foundations/colors";
import { Fonts } from "@/design/foundations/fonts";
import type { PromoBannerItem } from "@/features/portfolio/domain/portfolioTypes";

type PortfolioPromoBannerProps = {
  banner: PromoBannerItem;
  onDismiss: () => void;
  onPress?: () => void;
};

export const PortfolioPromoBanner = memo(function PortfolioPromoBanner({
  banner,
  onDismiss,
  onPress,
}: PortfolioPromoBannerProps) {
  return (
    <View style={styles.container}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={banner.title}
        onPress={onPress}
        style={({ pressed }) => [
          styles.bannerPressable,
          pressed && styles.pressed,
        ]}
      >
        <AppSquircle
          borderRadius={18}
          borderSmoothing={1}
          style={styles.squircleContainer}
        >
          <Image
            source={banner.image}
            style={styles.bannerImage}
            contentFit="cover"
          />
          {/* Dismiss Button (Figma node 442:1521) */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Dismiss banner"
            hitSlop={12}
            onPress={onDismiss}
            style={styles.closeButton}
          >
            <AppText style={styles.closeIcon}>✕</AppText>
          </Pressable>
        </AppSquircle>
      </Pressable>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 0,
    marginTop: 18,
    alignItems: "center",
  },
  bannerPressable: {
    width: "100%",
    height: 96,
  },
  squircleContainer: {
    width: "100%",
    height: "100%",
    overflow: "hidden",
    position: "relative",
  },
  bannerImage: {
    width: "100%",
    height: "100%",
  },
  closeButton: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "rgba(0, 0, 0, 0.45)",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 2,
  },
  closeIcon: {
    fontFamily: Fonts.displayMedium,
    fontSize: 12,
    lineHeight: 14,
    color: palette.white,
    opacity: 0.85,
  },
  pressed: {
    opacity: 0.92,
  },
});
