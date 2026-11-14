import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import { Image } from "expo-image";
import { router } from "expo-router";
import { memo, useCallback, useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  ToastAndroid,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppText } from "@/design/components/AppText";
import { palette } from "@/design/foundations/colors";
import { Fonts } from "@/design/foundations/fonts";
import { Radius } from "@/design/foundations/radius";
import { Spacing } from "@/design/foundations/spacing";
import { MarkdownRenderer } from "@/features/chat/components/MarkdownRenderer";
import { VoiceAssistantService } from "@/services/assistant/voiceAssistant";
import {
  captureChatCameraImage,
  pickChatImage,
} from "@/services/chat/chatAttachments";
import { useAssistantOverlay } from "../hooks/useAssistantOverlay";

const SEND_ICON = require("@/assets/chatbot-screen/Arrow-Cursor-2--Streamline-Flex.svg");

type UploadTileKind = "screen" | "photos" | "camera" | "files";

const UPLOAD_TILES: ReadonlyArray<{
  kind: UploadTileKind;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}> = [
  { kind: "screen", label: "Screen", icon: "scan-outline" },
  { kind: "photos", label: "Photos", icon: "images-outline" },
  { kind: "camera", label: "Camera", icon: "camera-outline" },
  { kind: "files", label: "Files", icon: "document-text-outline" },
];

const CRYPTO_MENU_OPTIONS: ReadonlyArray<{
  title: string;
  subtitle: string;
  icon: keyof typeof Ionicons.glyphMap;
  prompt: string;
}> = [
  {
    title: "Prediction market",
    subtitle: "Trade live event odds on Panta",
    icon: "trending-up-outline",
    prompt: "Show me trending prediction markets on Panta",
  },
  {
    title: "Meme",
    subtitle: "Discover and trade hot Solana meme coins",
    icon: "flame-outline",
    prompt: "Show trending Solana meme coins",
  },
  {
    title: "Staking",
    subtitle: "Stake SOL and earn validator yield",
    icon: "layers-outline",
    prompt: "How can I stake my SOL for yield?",
  },
  {
    title: "Offramp",
    subtitle: "Cash out crypto to your local bank",
    icon: "card-outline",
    prompt: "Help me offramp USDC or SOL to my bank account",
  },
];

export const AssistantOverlay = memo(function AssistantOverlay() {
  const insets = useSafeAreaInsets();

  const {
    isOpen,
    isMinimized,
    userQuery,
    responseText,
    isGenerating,
    isFirstTimeUser,
    pendingAttachments,
    sentAttachments,
    addPendingAttachment,
    removePendingAttachment,
    closeAssistant,
    cancelGeneration,
    toggleMinimize,
    submitPrompt,
  } = useAssistantOverlay();

  const isLoadingBeforeResponse = isGenerating && responseText.length === 0;

  const [inputVal, setInputVal] = useState("");
  const [isActionMenuOpen, setIsActionMenuOpen] = useState(false);

  const shouldShowTopCard =
    !isLoadingBeforeResponse &&
    !isActionMenuOpen &&
    (Boolean(responseText) || isFirstTimeUser);

  const handleSend = useCallback(() => {
    const text = inputVal.trim();

    if (!text && pendingAttachments.length === 0) {
      return;
    }

    setInputVal("");
    setIsActionMenuOpen(false);
    submitPrompt(text);
  }, [inputVal, pendingAttachments.length, submitPrompt]);

  const toggleActionMenu = useCallback(() => {
    setIsActionMenuOpen((current) => !current);
  }, []);

  const handleUploadAction = useCallback(
    async (kind: UploadTileKind) => {
      setIsActionMenuOpen(false);

      if (kind === "screen") {
        const screenshot = await VoiceAssistantService.captureScreenshot();

        if (screenshot) {
          addPendingAttachment(screenshot);
          ToastAndroid.show("Uploaded screenshot to chat", ToastAndroid.SHORT);
        } else {
          ToastAndroid.show("Unable to capture screen", ToastAndroid.SHORT);
        }

        return;
      }

      if (kind === "photos") {
        try {
          const media = await pickChatImage();

          if (media) {
            addPendingAttachment({
              kind: "photos",
              name: media.name || "photo.jpg",
              mediaType: media.type || "image/jpeg",
              uri: media.uri,
              size: media.size,
              dataUrl: media.dataUrl,
            });
            ToastAndroid.show(
              `Uploaded ${media.name || "photo"} to chat`,
              ToastAndroid.SHORT,
            );
          }
        } catch {
          const fallback = await VoiceAssistantService.pickAttachment("photos");

          if (fallback) {
            addPendingAttachment(fallback);
            ToastAndroid.show(
              `Uploaded ${fallback.name} to chat`,
              ToastAndroid.SHORT,
            );
          } else {
            ToastAndroid.show("Unable to attach photo", ToastAndroid.SHORT);
          }
        }

        return;
      }

      if (kind === "camera") {
        try {
          const photo = await captureChatCameraImage();

          if (photo) {
            addPendingAttachment({
              kind: "camera",
              name: photo.name || "camera.jpg",
              mediaType: photo.type || "image/jpeg",
              uri: photo.uri,
              size: photo.size,
              dataUrl: photo.dataUrl,
            });
            ToastAndroid.show(
              `Uploaded ${photo.name || "camera photo"} to chat`,
              ToastAndroid.SHORT,
            );

            return;
          }
        } catch {
          // Fall back to the native camera picker activity if expo-image-picker fails
        }

        const nativePhoto = await VoiceAssistantService.pickAttachment("camera");

        if (nativePhoto) {
          addPendingAttachment(nativePhoto);
          ToastAndroid.show(
            `Uploaded ${nativePhoto.name} to chat`,
            ToastAndroid.SHORT,
          );
        }

        return;
      }

      const fileAttachment = await VoiceAssistantService.pickAttachment("files");

      if (fileAttachment) {
        addPendingAttachment(fileAttachment);
        ToastAndroid.show(
          `Uploaded ${fileAttachment.name} to chat`,
          ToastAndroid.SHORT,
        );
      }
    },
    [addPendingAttachment],
  );

  const handleCryptoOption = useCallback(
    (prompt: string) => {
      setIsActionMenuOpen(false);
      submitPrompt(prompt);
    },
    [submitPrompt],
  );

  const handleOpenSendAsset = useCallback(() => {
    closeAssistant();
    router.push("/(app)/send");
  }, [closeAssistant]);

  const handleCopy = useCallback(async () => {
    if (!responseText) {
      return;
    }

    await Clipboard.setStringAsync(responseText);
    ToastAndroid.show("Copied to clipboard", ToastAndroid.SHORT);
  }, [responseText]);

  const handleFeedback = useCallback((type: "up" | "down") => {
    ToastAndroid.show(
      type === "up" ? "Thanks for the feedback!" : "Feedback recorded",
      ToastAndroid.SHORT,
    );
  }, []);

  if (!isOpen) {
    return null;
  }

  if (isMinimized) {
    return (
      <Pressable
        accessibilityLabel="Expand Otaku Assistant"
        accessibilityRole="button"
        onPress={toggleMinimize}
        style={[styles.minimizedPill, { bottom: insets.bottom + 24 }]}
      >
        <Ionicons color={palette.brandRed} name="sparkles" size={16} />
        <AppText style={styles.minimizedText} variant="caption">
          Otaku Assistant
        </AppText>
        <Ionicons color="#FFFFFF" name="chevron-up" size={14} />
      </Pressable>
    );
  }

  return (
    <Modal
      animationType="slide"
      hardwareAccelerated
      navigationBarTranslucent
      onRequestClose={closeAssistant}
      statusBarTranslucent
      transparent
      visible={isOpen}
    >
      <View style={styles.backdrop}>
        <Pressable
          accessibilityLabel="Dismiss assistant"
          accessibilityRole="button"
          onPress={closeAssistant}
          style={styles.scrim}
        />

        <KeyboardAvoidingView
          style={[styles.sheetContainer, { paddingBottom: insets.bottom + 12 }]}
        >
          {/* Top Floating Card (shown for response or first-time intro only; hidden while consulting or when + action sheet is open) */}
          {shouldShowTopCard ? (
            <View style={styles.topAssistantCard}>
              {/* Header (hidden during response) */}
              {!userQuery ? (
                <View style={styles.headerRow}>
                  <View style={styles.headerLeft}>
                    <Ionicons
                      color={palette.brandRed}
                      name="sparkles"
                      size={20}
                    />
                    <AppText style={styles.headerTitle} variant="heading">
                      Otaku is your new AI assistant
                    </AppText>
                  </View>
                </View>
              ) : null}

              {/* Content area */}
              <ScrollView
                bounces={false}
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
                style={styles.scrollView}
              >
                {responseText ? (
                  <View style={styles.responseContainer}>
                    {sentAttachments.length > 0 ? (
                      <ScrollView
                        contentContainerStyle={styles.sentAttachmentsRow}
                        horizontal
                        showsHorizontalScrollIndicator={false}
                      >
                        {sentAttachments.map((att, idx) => {
                          const isImage =
                            att.mediaType.startsWith("image/") &&
                            Boolean(att.dataUrl || att.uri);

                          return (
                            <View
                              key={`${att.name ?? att.kind}-${idx}`}
                              style={styles.attachmentChip}
                            >
                              {isImage ? (
                                <Image
                                  contentFit="cover"
                                  source={{ uri: att.dataUrl || att.uri }}
                                  style={styles.attachmentThumb}
                                />
                              ) : (
                                <View style={styles.attachmentFileBadge}>
                                  <Ionicons
                                    color="#FFFFFF"
                                    name="document-text-outline"
                                    size={20}
                                  />
                                </View>
                              )}
                              <View style={styles.attachmentMeta}>
                                <AppText
                                  numberOfLines={1}
                                  style={styles.attachmentName}
                                >
                                  {att.name ?? att.kind}
                                </AppText>
                                <AppText
                                  numberOfLines={1}
                                  style={styles.attachmentKind}
                                >
                                  {att.kind === "screen"
                                    ? "Screenshot"
                                    : att.kind === "photos"
                                      ? "Photo"
                                      : att.kind === "camera"
                                        ? "Camera"
                                        : "File"}
                                </AppText>
                              </View>
                            </View>
                          );
                        })}
                      </ScrollView>
                    ) : null}

                    <MarkdownRenderer content={responseText} />

                    {/* Actions bar */}
                    <View style={styles.actionsBar}>
                      <Pressable
                        accessibilityLabel="Helpful"
                        accessibilityRole="button"
                        onPress={() => handleFeedback("up")}
                        style={styles.actionIconBtn}
                      >
                        <Ionicons
                          color="rgba(255, 255, 255, 0.65)"
                          name="thumbs-up-outline"
                          size={18}
                        />
                      </Pressable>

                      <Pressable
                        accessibilityLabel="Not helpful"
                        accessibilityRole="button"
                        onPress={() => handleFeedback("down")}
                        style={styles.actionIconBtn}
                      >
                        <Ionicons
                          color="rgba(255, 255, 255, 0.65)"
                          name="thumbs-down-outline"
                          size={18}
                        />
                      </Pressable>

                      <Pressable
                        accessibilityLabel="Copy response"
                        accessibilityRole="button"
                        onPress={handleCopy}
                        style={styles.actionIconBtn}
                      >
                        <Ionicons
                          color="rgba(255, 255, 255, 0.65)"
                          name="copy-outline"
                          size={18}
                        />
                      </Pressable>
                    </View>
                  </View>
                ) : (
                  <View style={styles.idleContainer}>
                    <AppText style={styles.descriptionText}>
                      Otaku is your agentic AI wallet assistant on Solana Seeker.
                      Get instant help with balances, token swaps, and trading
                      agent activities.
                    </AppText>
                  </View>
                )}
              </ScrollView>
            </View>
          ) : null}

          {/* Bottom Floating Input / Loading Capsule Card */}
          <View
            style={[
              styles.bottomInputCard,
              isLoadingBeforeResponse && styles.loadingCapsuleCard,
            ]}
          >
            {isLoadingBeforeResponse ? (
              <>
                <View style={styles.loadingRow}>
                  <AppText style={styles.loadingText}>
                    Consulting with toly...
                  </AppText>
                  <Pressable
                    accessibilityLabel="Stop"
                    accessibilityRole="button"
                    onPress={cancelGeneration}
                    style={styles.stopBtn}
                  >
                    <View style={styles.stopSquare} />
                  </Pressable>
                </View>
                <View style={styles.loadingGlowBar} />
              </>
            ) : (
              <>
                {/* Drag Handle Bar */}
                <View style={styles.handleBar} />

            {isActionMenuOpen ? (
              <View style={styles.actionMenuOverlay}>
                {/* Top Upload Row (Screen, Photos, Camera, Files — matching Google Gemini) */}
                <ScrollView
                  contentContainerStyle={styles.uploadTilesRow}
                  horizontal
                  showsHorizontalScrollIndicator={false}
                >
                  {UPLOAD_TILES.map((tile) => (
                    <Pressable
                      accessibilityLabel={tile.label}
                      accessibilityRole="button"
                      key={tile.kind}
                      onPress={() => void handleUploadAction(tile.kind)}
                      style={styles.uploadTile}
                    >
                      <Ionicons color="#FFFFFF" name={tile.icon} size={24} />
                      <AppText style={styles.uploadTileLabel}>
                        {tile.label}
                      </AppText>
                    </Pressable>
                  ))}
                </ScrollView>

                {/* Crypto Options List */}
                <View style={styles.cryptoOptionsList}>
                  {CRYPTO_MENU_OPTIONS.map((option) => (
                    <Pressable
                      accessibilityLabel={option.title}
                      accessibilityRole="button"
                      key={option.title}
                      onPress={() => handleCryptoOption(option.prompt)}
                      style={styles.actionMenuItem}
                    >
                      <View style={styles.actionMenuIconWrap}>
                        <Ionicons
                          color="#FFFFFF"
                          name={option.icon}
                          size={24}
                        />
                      </View>
                      <View style={styles.actionMenuCopy}>
                        <AppText style={styles.actionMenuTitle}>
                          {option.title}
                        </AppText>
                        <AppText style={styles.actionMenuSubtitle}>
                          {option.subtitle}
                        </AppText>
                      </View>
                    </Pressable>
                  ))}
                </View>
              </View>
            ) : null}

            {pendingAttachments.length > 0 ? (
              <ScrollView
                contentContainerStyle={styles.pendingAttachmentsRow}
                horizontal
                showsHorizontalScrollIndicator={false}
              >
                {pendingAttachments.map((att, idx) => {
                  const isImage =
                    att.mediaType.startsWith("image/") &&
                    Boolean(att.dataUrl || att.uri);

                  return (
                    <View
                      key={`${att.name ?? att.kind}-${idx}`}
                      style={styles.attachmentChip}
                    >
                      {isImage ? (
                        <Image
                          contentFit="cover"
                          source={{ uri: att.dataUrl || att.uri }}
                          style={styles.attachmentThumb}
                        />
                      ) : (
                        <View style={styles.attachmentFileBadge}>
                          <Ionicons
                            color="#FFFFFF"
                            name="document-text-outline"
                            size={20}
                          />
                        </View>
                      )}
                      <View style={styles.attachmentMeta}>
                        <AppText
                          numberOfLines={1}
                          style={styles.attachmentName}
                        >
                          {att.name ?? att.kind}
                        </AppText>
                        <AppText
                          numberOfLines={1}
                          style={styles.attachmentKind}
                        >
                          {att.kind === "screen"
                            ? "Screenshot"
                            : att.kind === "photos"
                              ? "Photo"
                              : att.kind === "camera"
                                ? "Camera"
                                : "File"}
                        </AppText>
                      </View>
                      <Pressable
                        accessibilityLabel={`Remove ${att.name}`}
                        accessibilityRole="button"
                        onPress={() => removePendingAttachment(idx)}
                        style={styles.attachmentRemoveBtn}
                      >
                        <Ionicons color="#FFFFFF" name="close" size={14} />
                      </Pressable>
                    </View>
                  );
                })}
              </ScrollView>
            ) : null}

            <TextInput
              onChangeText={setInputVal}
              onSubmitEditing={handleSend}
              placeholder="Ask anything..."
              placeholderTextColor="rgba(255, 255, 255, 0.4)"
              returnKeyType="send"
              style={styles.textInput}
              value={inputVal}
            />

            <View style={styles.inputActionRow}>
              <Pressable
                accessibilityLabel="Add context"
                accessibilityRole="button"
                onPress={toggleActionMenu}
                style={styles.plusBtn}
              >
                <Ionicons
                  color="rgba(255, 255, 255, 0.75)"
                  name={isActionMenuOpen ? "close" : "add"}
                  size={22}
                />
              </Pressable>

              <Pressable
                accessibilityLabel="Send asset"
                accessibilityRole="button"
                onPress={handleOpenSendAsset}
                style={styles.sendAssetPill}
              >
                <Image
                  source={SEND_ICON}
                  style={styles.pillIcon}
                  contentFit="contain"
                />
                <AppText style={styles.sendAssetText}>Send</AppText>
              </Pressable>

              <View style={styles.spacer} />

              <Pressable
                accessibilityLabel="Send"
                accessibilityRole="button"
                onPress={handleSend}
                style={styles.sendBtn}
              >
                <Image
                  source={SEND_ICON}
                  style={styles.sendIcon}
                  contentFit="contain"
                />
              </Pressable>
            </View>
              </>
            )}
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
});

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "transparent",
  },
  scrim: {
    ...StyleSheet.absoluteFill,
  },
  sheetContainer: {
    width: "100%",
    paddingHorizontal: 16,
    gap: 10,
  },
  topAssistantCard: {
    backgroundColor: "#1E1E1E",
    borderRadius: 28,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 20,
    maxHeight: 380,
    elevation: 12,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
  },
  bottomInputCard: {
    backgroundColor: "#1E1E1E",
    borderRadius: 28,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 14,
    elevation: 12,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
  },
  actionMenuOverlay: {
    paddingTop: 6,
    paddingBottom: 14,
    marginBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255, 255, 255, 0.08)",
    gap: 18,
  },
  uploadTilesRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingRight: 4,
  },
  uploadTile: {
    width: 92,
    height: 82,
    borderRadius: 22,
    backgroundColor: "#2A2A2E",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.06)",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  uploadTileLabel: {
    color: "#FFFFFF",
    fontFamily: Fonts.medium,
    fontSize: 13.5,
    lineHeight: 17,
  },
  cryptoOptionsList: {
    gap: 14,
    paddingHorizontal: 4,
  },
  actionMenuItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    minHeight: 52,
  },
  actionMenuIconWrap: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  actionMenuCopy: {
    flex: 1,
  },
  actionMenuTitle: {
    color: "#FFFFFF",
    fontFamily: Fonts.medium,
    fontSize: 17,
    lineHeight: 22,
  },
  actionMenuSubtitle: {
    color: "rgba(255, 255, 255, 0.62)",
    fontFamily: Fonts.regular,
    fontSize: 13.5,
    lineHeight: 18,
    marginTop: 2,
  },
  handleBar: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: "rgba(255, 255, 255, 0.25)",
    alignSelf: "center",
    marginBottom: 8,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: Spacing.two,
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flex: 1,
  },
  headerTitle: {
    color: "#FFFFFF",
    fontFamily: Fonts.semibold,
    fontSize: 16,
  },
  scrollView: {
    maxHeight: 280,
  },
  scrollContent: {
    paddingVertical: Spacing.one,
  },
  descriptionText: {
    color: "rgba(255, 255, 255, 0.75)",
    fontFamily: Fonts.regular,
    fontSize: 13.5,
    lineHeight: 19,
  },
  responseContainer: {
    paddingBottom: Spacing.two,
  },
  actionsBar: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: Spacing.three,
  },
  actionIconBtn: {
    padding: 6,
    marginRight: 6,
  },
  spacer: {
    flex: 1,
  },
  idleContainer: {
    paddingVertical: Spacing.one,
  },
  textInput: {
    fontSize: 16,
    color: "#FFFFFF",
    fontFamily: Fonts.regular,
    minHeight: 36,
    paddingVertical: 4,
    paddingHorizontal: 4,
  },
  inputActionRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 6,
    gap: 8,
  },
  plusBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(255, 255, 255, 0.08)",
    alignItems: "center",
    justifyContent: "center",
  },
  sendAssetPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(255, 255, 255, 0.08)",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radius.pill,
  },
  pillIcon: {
    width: 14,
    height: 14,
  },
  sendAssetText: {
    color: "#FFFFFF",
    fontFamily: Fonts.medium,
    fontSize: 13,
  },
  sendBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: palette.brandRedAlt,
    alignItems: "center",
    justifyContent: "center",
  },
  sendIcon: {
    width: 18,
    height: 18,
  },
  minimizedPill: {
    position: "absolute",
    right: Spacing.three,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: Spacing.three,
    paddingVertical: 10,
    borderRadius: Radius.pill,
    backgroundColor: "#1E1E1E",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
    elevation: 8,
  },
  minimizedText: {
    color: "#FFFFFF",
    fontFamily: Fonts.medium,
  },
  loadingCapsuleCard: {
    paddingHorizontal: 0,
    paddingTop: 0,
    paddingBottom: 0,
    overflow: "hidden",
  },
  loadingRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  loadingText: {
    flex: 1,
    color: "#FFFFFF",
    fontFamily: Fonts.regular,
    fontSize: 16,
  },
  stopBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#2C2C2E",
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 12,
  },
  stopSquare: {
    width: 13,
    height: 13,
    borderRadius: 3,
    backgroundColor: "#FFFFFF",
  },
  loadingGlowBar: {
    height: 3,
    width: "100%",
    backgroundColor: palette.brandRedAlt,
  },
  pendingAttachmentsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingBottom: 10,
  },
  sentAttachmentsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingBottom: 12,
  },
  attachmentChip: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#2C2C2E",
    borderRadius: 14,
    padding: 6,
    gap: 8,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
  },
  attachmentThumb: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: "#3A3A3C",
  },
  attachmentFileBadge: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: "#3A3A3C",
    alignItems: "center",
    justifyContent: "center",
  },
  attachmentMeta: {
    maxWidth: 120,
    paddingRight: 4,
  },
  attachmentName: {
    color: "#FFFFFF",
    fontFamily: Fonts.medium,
    fontSize: 12,
  },
  attachmentKind: {
    color: "#9EA0A5",
    fontFamily: Fonts.regular,
    fontSize: 11,
  },
  attachmentRemoveBtn: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: "#3A3A3C",
    alignItems: "center",
    justifyContent: "center",
  },
});
