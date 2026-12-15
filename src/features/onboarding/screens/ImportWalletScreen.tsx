import { Ionicons } from "@expo/vector-icons";
import bs58 from "bs58";
import * as Clipboard from "expo-clipboard";
import { router } from "expo-router";
import { memo, useCallback, useRef, useState } from "react";
import {
  Keyboard,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import Animated, { FadeIn, FadeOut, Layout } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppScreen } from "@/design/components/AppScreen";
import { Fonts } from "@/design/foundations/fonts";
import { validateBip39Mnemonic } from "@/services/wallet/solanaKeyDerivation";
import { useSecureScreen } from "@/shared/hooks/useSecureScreen";
import { onboardingSession } from "../data/onboardingSession";
import { useOnboardingCopy } from "../hooks/useOnboardingCopy";

function FeatureItem({ text }: { text: string }) {
  return (
    <View style={styles.featureItem}>
      <Text style={styles.featureText}>{text}</Text>
    </View>
  );
}

export const ImportWalletScreen = memo(function ImportWalletScreen() {
  useSecureScreen(true);

  const copy = useOnboardingCopy();
  const insets = useSafeAreaInsets();
  const scrollViewRef = useRef<ScrollView>(null);
  const pastedClipboardRef = useRef(false);
  const [seedPhrase, setSeedPhrase] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handlePaste = useCallback(async () => {
    try {
      const text = await Clipboard.getStringAsync();

      if (text) {
        pastedClipboardRef.current = true;
        setSeedPhrase(text.trim());
        setErrorMessage(null);
      }
    } catch (err: unknown) {
      console.error(
        "[ImportWallet] Failed to read from clipboard:",
        err instanceof Error ? err.message : String(err),
      );
    }
  }, []);

  const handleContinue = useCallback(() => {
    const rawInput = seedPhrase.trim();

    if (!rawInput) {
      setErrorMessage("Please enter your recovery phrase or private key.");

      return;
    }

    // 1. Check if it's a Private Key (Base58 or Hex Single String)
    if (!rawInput.includes(" ")) {
      let isValidKey = false;

      try {
        const decoded = bs58.decode(rawInput);

        if (decoded.length === 64) {
          isValidKey = true;
        }
      } catch (err: unknown) {
        console.warn(
          "[ImportWallet] Input is not a valid Base58 private key, evaluating Hex format next:",
          err instanceof Error ? err.message : String(err),
        );
      }

      if (!isValidKey) {
        try {
          const hex = rawInput.startsWith("0x") ? rawInput.slice(2) : rawInput;

          if (hex.length === 128 && /^[0-9a-fA-F]+$/.test(hex)) {
            isValidKey = true;
          }
        } catch (err: unknown) {
          console.warn(
            "[ImportWallet] Input is not a valid Hex private key:",
            err instanceof Error ? err.message : String(err),
          );
        }
      }

      if (isValidKey) {
        if (pastedClipboardRef.current) {
          pastedClipboardRef.current = false;
          void Clipboard.setStringAsync("");
        }

        onboardingSession.setPendingKeyring({
          type: 'Simple Key Pair',
          data: {
            numberOfAccounts: 1,
            privateKeys: [rawInput],
          },
        });
        setErrorMessage(null);
        router.push("/(auth)/referral");

        return;
      }
    }

    // 2. Check if it's a Mnemonic (Separated by spaces/commas)
    const mnemonic = rawInput
      .replace(/['"]/g, "")
      .replace(/[\n,.]/g, " ")
      .replace(/\s+/g, " ")
      .trim();

    if (validateBip39Mnemonic(mnemonic)) {
      if (pastedClipboardRef.current) {
        pastedClipboardRef.current = false;
        void Clipboard.setStringAsync("");
      }

      onboardingSession.setPendingKeyring({
        type: 'HD Key Tree',
        data: {
          mnemonic,
          numberOfAccounts: 1,
          hdPath: "m/44'/501'/0'/0'",
        },
      });
      setErrorMessage(null);
      router.push("/(auth)/referral");

      return;
    }

    setErrorMessage(
      "Invalid recovery phrase or private key. Please check your input.",
    );
  }, [seedPhrase]);

  return (
    <AppScreen
      style={[
        styles.container,
        { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 16 },
      ]}
    >
      <KeyboardAvoidingView behavior="padding" style={styles.flex}>
        <Pressable
          style={styles.flex}
          onPress={() => {
            Keyboard.dismiss();
            scrollViewRef.current?.scrollTo({ y: 0, animated: true });
          }}
        >
          <ScrollView
            ref={scrollViewRef}
            style={styles.flex}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* Header Section */}
            <Animated.View
              layout={Layout.duration(300)}
              style={styles.headerContainer}
            >
              <View style={styles.titleContainer}>
                <Text style={styles.title}>
                  {copy.importWallet.title}
                </Text>
              </View>

              <View style={styles.featuresList}>
                <View style={styles.featureContainer}>
                  {copy.importWallet.features.map((text) => (
                    <FeatureItem key={text} text={text} />
                  ))}
                </View>
              </View>
            </Animated.View>

            {/* Bottom Section - Input & Actions */}
            <Animated.View
              layout={Layout.duration(300)}
              style={styles.bottomSection}
            >
              <Animated.View
                entering={FadeIn}
                exiting={FadeOut}
                style={styles.seedContainer}
              >
                <View style={styles.inputContainer}>
                  <TextInput
                    style={styles.seedInput}
                    multiline
                    autoCapitalize="none"
                    autoCorrect={false}
                    placeholder={copy.importWallet.placeholder}
                    placeholderTextColor="#888888"
                    value={seedPhrase}
                    onChangeText={(text) => {
                      setSeedPhrase(text);

                      if (errorMessage) {
                        setErrorMessage(null);
                      }
                    }}
                    textAlignVertical="top"
                  />
                </View>

                {errorMessage ? (
                  <View style={styles.errorContainer}>
                    <Ionicons
                      name="alert-circle-outline"
                      size={16}
                      color="#EF4444"
                    />
                    <Text style={styles.errorText}>{errorMessage}</Text>
                  </View>
                ) : null}

                <View style={styles.pasteButtonRing}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Paste from clipboard"
                    style={styles.pasteButton}
                    onPress={handlePaste}
                  >
                    <Ionicons
                      name="clipboard-outline"
                      size={16}
                      color="#EDDEC7"
                    />
                    <Text style={styles.pasteText}>
                      {copy.importWallet.paste}
                    </Text>
                  </Pressable>
                </View>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={copy.importWallet.action}
                  style={styles.redButton}
                  onPress={handleContinue}
                >
                  <Text style={styles.redButtonText}>
                    {copy.importWallet.action}
                  </Text>
                </Pressable>
              </Animated.View>
            </Animated.View>
          </ScrollView>
        </Pressable>
      </KeyboardAvoidingView>
    </AppScreen>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#1A1A1A",
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "space-between",
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 20,
  },
  headerContainer: {
    gap: 32,
  },
  titleContainer: {
    minHeight: 80,
    justifyContent: "center",
  },
  title: {
    color: "#EDDEC7",
    fontFamily: Fonts.medium,
    fontSize: 30,
    lineHeight: 38,
    textAlign: "left",
  },
  featuresList: {
    width: "100%",
  },
  featureContainer: {
    gap: 12,
    width: "100%",
    alignItems: "flex-start",
  },
  featureItem: {
    paddingVertical: 15,
    paddingHorizontal: 24,
    borderRadius: 24,
    backgroundColor: "#fffaf20d",
    alignItems: "center",
  },
  featureText: {
    color: "#EDDEC7",
    fontFamily: Fonts.regular,
    fontSize: 16,
  },
  bottomSection: {
    marginTop: 24,
  },
  seedContainer: {
    width: "100%",
    gap: 16,
  },
  inputContainer: {
    backgroundColor: "#f2f2f205",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#333333",
    height: 120,
    padding: 16,
  },
  seedInput: {
    flex: 1,
    color: "#FFFFFF",
    fontFamily: Fonts.medium,
    fontSize: 14,
    textAlignVertical: "top",
  },
  errorContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 4,
  },
  errorText: {
    color: "#EF4444",
    fontFamily: Fonts.regular,
    fontSize: 13,
  },
  pasteButtonRing: {
    padding: 1.25,
    borderRadius: 13,
    backgroundColor: "#383838",
    alignSelf: "flex-start",
  },
  pasteButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 11,
    backgroundColor: "#2A2A2A",
    borderRadius: 11.75,
    overflow: "hidden",
  },
  pasteText: {
    color: "#EDDEC7",
    fontFamily: Fonts.medium,
    fontSize: 14,
  },
  redButton: {
    backgroundColor: "#FF4245",
    height: 56,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
  },
  redButtonText: {
    color: "#FFFFFF",
    fontFamily: Fonts.medium,
    fontSize: 16,
  },
});
