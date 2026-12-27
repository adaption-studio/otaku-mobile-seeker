import { Ionicons, MaterialIcons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { type ComponentRef, memo, useCallback, useEffect, useRef, useState } from "react";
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
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppText } from "@/design/components/AppText";
import { palette } from "@/design/foundations/colors";
import { Fonts } from "@/design/foundations/fonts";
import { Radius } from "@/design/foundations/radius";
import { Spacing } from "@/design/foundations/spacing";
import { MarkdownRenderer } from "@/features/chat/components/MarkdownRenderer";
import { InAppCameraInlineOverlay } from "@/features/chat/components/InAppCameraModal";
import { ChatCardRenderer } from "@/features/chat/components/cards/ChatCardRenderer";
import { ChatCardSkeleton } from "@/features/chat/components/cards/ChatCardSkeleton";
import { VoiceAssistantService } from "@/services/assistant/voiceAssistant";
import {
  captureChatCameraImage,
  ChatAttachmentError,
  pickChatDocument,
  pickChatImage,
} from "@/services/chat/chatAttachments";
import { setInAppCameraInlineHostActive } from "@/services/chat/inAppCameraStore";
import { useTranslation } from "@/shared/hooks/useTranslation";
import { useAssistantOverlay } from "../hooks/useAssistantOverlay";
import { AssistantTxApprovalModal } from "./AssistantTxApprovalModal";
import { FluidOrb } from "./FluidOrb";
import { RainbowRippleOverlay } from "./RainbowRippleOverlay";

const SEND_ICON = require("@/assets/chatbot-screen/Arrow-Cursor-2--Streamline-Flex.svg");

type UploadTileKind = "photos" | "camera" | "files";

const UPLOAD_TILES: ReadonlyArray<{
  kind: UploadTileKind;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}> = [
  { kind: "photos", label: "Photos", icon: "images-outline" },
  { kind: "camera", label: "Camera", icon: "camera-outline" },
  { kind: "files", label: "Files", icon: "attach-outline" },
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
    prompt: "Show top Solana staking and earn yields",
  },
  {
    title: "Offramp",
    subtitle: "Cash out crypto to your local bank",
    icon: "card-outline",
    prompt: "Help me offramp USDC or SOL to my bank account",
  },
];

export const AssistantOverlay = memo(function AssistantOverlay() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  const {
    isOpen,
    isMinimized,
    isVoiceMode,
    voiceEnergy,
    voiceBass,
    voiceMid,
    voiceTreble,
    isSpeakerMuted,
    activeToolLabel,
    voiceError,
    userQuery,
    responseText,
    responseCard,
    cardLoading,
    isGenerating,
    isFirstTimeUser,
    pendingAttachments,
    sentAttachments,
    pendingTxProposal,
    approvalSummary,
    isPreparingApproval,
    isApprovingTx,
    approvalError,
    addPendingAttachment,
    removePendingAttachment,
    closeAssistant,
    cancelGeneration,
    toggleMinimize,
    toggleSpeakerMute,
    startVoiceMode,
    stopVoiceMode,
    submitPrompt,
    launchTokenFromCard,
    prepareCleanupFromCard,
    closePredictionFromCard,
    claimPredictionFromCard,
    closePerpFromCard,
    claimStudioFeesFromCard,
    createLimitOrderFromCard,
    cancelLimitOrderFromCard,
    createDcaOrderFromCard,
    cancelDcaOrderFromCard,
    connectTriggerSession,
    enterYieldFromCard,
    exitYieldFromCard,
    manageYieldFromCard,
    reviewPendingProposal,
    approvePendingTx,
    dismissTxApproval,
  } = useAssistantOverlay();

  const hasVisibleCard =
    responseCard !== undefined && responseCard.type !== "conversation";

  const isCardLoading =
    cardLoading !== undefined &&
    cardLoading.status === "loading" &&
    !hasVisibleCard;

  const isLoadingBeforeResponse =
    isGenerating &&
    responseText.length === 0 &&
    !hasVisibleCard &&
    !isCardLoading;

  const [inputVal, setInputVal] = useState("");

  useEffect(() => {
    setInAppCameraInlineHostActive(isOpen && !isMinimized);

    return () => {
      setInAppCameraInlineHostActive(false);
    };
  }, [isMinimized, isOpen]);
  const [isActionMenuOpen, setIsActionMenuOpen] = useState(false);
  const [rippleTriggerKey, setRippleTriggerKey] = useState(0);
  const prevIsOpenRef = useRef(false);
  const edgeGlowOpacity = useSharedValue(0);
  const textInputRef = useRef<ComponentRef<typeof TextInput> | null>(null);
  const shouldFocusInputRef = useRef(false);

  useEffect(() => {
    if (isOpen && !prevIsOpenRef.current) {
      setRippleTriggerKey((prev) => prev + 1);
      edgeGlowOpacity.value = 0;
      edgeGlowOpacity.value = withDelay(
        220,
        withTiming(1, {
          duration: 420,
          easing: Easing.out(Easing.cubic),
        }),
      );
    } else if (!isOpen) {
      edgeGlowOpacity.value = 0;
    }

    prevIsOpenRef.current = isOpen;
  }, [edgeGlowOpacity, isOpen]);

  const edgeGlowAnimatedStyle = useAnimatedStyle(() => ({
    opacity: edgeGlowOpacity.value,
  }));

  useEffect(() => {
    if (!isVoiceMode && isOpen && shouldFocusInputRef.current) {
      shouldFocusInputRef.current = false;

      const frame = requestAnimationFrame(() => {
        textInputRef.current?.focus();
      });

      return () => {
        cancelAnimationFrame(frame);
      };
    }

    return undefined;
  }, [isOpen, isVoiceMode]);

  const handleSwitchToTyping = useCallback(() => {
    setIsActionMenuOpen(false);
    shouldFocusInputRef.current = true;
    stopVoiceMode();
  }, [stopVoiceMode]);

  const hasTypedInput = inputVal.trim().length > 0 || pendingAttachments.length > 0;

  const shouldShowTopCard =
    !isVoiceMode &&
    !isActionMenuOpen &&
    (isCardLoading || hasVisibleCard || Boolean(responseText) || isFirstTimeUser);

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
        } catch (cause) {
          console.warn('[AssistantOverlay] expo-image-picker failed, trying native picker:', cause);
          const fallback = await VoiceAssistantService.pickAttachment("photos");

          if (fallback) {
            addPendingAttachment(fallback);
            ToastAndroid.show(
              `Uploaded ${fallback.name} to chat`,
              ToastAndroid.SHORT,
            );
          } else {
            ToastAndroid.show(t("assistantUi.unableToAttachPhoto"), ToastAndroid.SHORT);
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
          }
        } catch (cause) {
          const message =
            cause instanceof ChatAttachmentError
              ? cause.message
              : "Unable to open camera right now.";

          ToastAndroid.show(message, ToastAndroid.SHORT);
        }

        return;
      }

      try {
        const doc = await pickChatDocument();

        if (doc) {
          addPendingAttachment({
            kind: doc.kind === "image" ? "photos" : "files",
            name: doc.name || "document",
            mediaType: doc.type || "application/octet-stream",
            uri: doc.uri,
            size: doc.size,
            dataUrl: doc.dataUrl,
          });
          ToastAndroid.show(
            `Uploaded ${doc.name || "document"} to chat`,
            ToastAndroid.SHORT,
          );
        }
      } catch (cause) {
        const message =
          cause instanceof ChatAttachmentError
            ? cause.message
            : "Unable to attach file.";

        ToastAndroid.show(message, ToastAndroid.SHORT);
      }
    },
    [addPendingAttachment, t],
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
    ToastAndroid.show(t("assistantUi.copied"), ToastAndroid.SHORT);
  }, [responseText, t]);

  const handleFeedback = useCallback(
    (type: "up" | "down") => {
      ToastAndroid.show(
        type === "up"
          ? t("assistantUi.thanksFeedback")
          : t("assistantUi.feedbackRecorded"),
        ToastAndroid.SHORT,
      );
    },
    [t],
  );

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
        {/* Trigger rainbow ripple sweep across the screen */}
        <RainbowRippleOverlay triggerKey={rippleTriggerKey} />

        {/* Ambient red edge glow around the phone screen (both Type-to-Chat and Voice modes) */}
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, edgeGlowAnimatedStyle]}
        >
          <LinearGradient
            colors={["rgba(255, 66, 69, 0.34)", "rgba(255, 66, 69, 0.0)"]}
            style={styles.topEdgeGlow}
          />
          <LinearGradient
            colors={["rgba(255, 66, 69, 0.0)", "rgba(255, 66, 69, 0.42)"]}
            style={styles.bottomEdgeGlow}
          />
          <LinearGradient
            colors={["rgba(255, 66, 69, 0.26)", "rgba(255, 66, 69, 0.0)"]}
            end={{ x: 1, y: 0.5 }}
            start={{ x: 0, y: 0.5 }}
            style={styles.leftEdgeGlow}
          />
          <LinearGradient
            colors={["rgba(255, 66, 69, 0.26)", "rgba(255, 66, 69, 0.0)"]}
            end={{ x: 0, y: 0.5 }}
            start={{ x: 1, y: 0.5 }}
            style={styles.rightEdgeGlow}
          />
        </Animated.View>

        {/* Top-right floating speaker mute toggle during Live Speak mode (no screen share icon) */}
        {isVoiceMode ? (
          <View style={[styles.voiceTopControls, { top: insets.top + 12 }]}>
            <Pressable
              accessibilityLabel={isSpeakerMuted ? "Unmute speaker" : "Mute speaker"}
              accessibilityRole="button"
              onPress={toggleSpeakerMute}
              style={styles.voiceCircleBtn}
            >
              <Ionicons
                color="#FFFFFF"
                name={isSpeakerMuted ? "volume-mute-outline" : "volume-high-outline"}
                size={22}
              />
            </Pressable>
          </View>
        ) : null}

        <Pressable
          accessibilityLabel="Dismiss assistant"
          accessibilityRole="button"
          onPress={closeAssistant}
          style={styles.scrim}
        />

        <KeyboardAvoidingView
          style={[styles.sheetContainer, { paddingBottom: insets.bottom + 24 }]}
        >
          {pendingTxProposal !== null ? (
            <Pressable
              accessibilityLabel="Review transaction"
              accessibilityRole="button"
              disabled={isPreparingApproval}
              onPress={() => {
                void reviewPendingProposal();
              }}
              style={({ pressed }) => [
                styles.txProposalBanner,
                pressed && styles.txProposalBannerPressed,
              ]}
            >
              <Ionicons color="#35E066" name="shield-checkmark" size={18} />
              <AppText style={styles.txProposalText}>
                {isPreparingApproval
                  ? "Verifying transaction on-chain…"
                  : "Review & Approve Transaction"}
              </AppText>
              <Ionicons color="rgba(255, 255, 255, 0.7)" name="chevron-forward" size={16} />
            </Pressable>
          ) : null}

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
                {responseText || hasVisibleCard || isCardLoading ? (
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

                    {hasVisibleCard ? (
                      <ChatCardRenderer
                        card={responseCard}
                        onLaunchToken={(draft) => {
                          void launchTokenFromCard(draft);
                        }}
                        onReviewLaunch={() => {
                          void reviewPendingProposal();
                        }}
                        onPrepareCleanup={(selection) => {
                          void prepareCleanupFromCard(selection);
                        }}
                        onReviewCleanup={() => {
                          void reviewPendingProposal();
                        }}
                        onClosePredictionPosition={(item) => {
                          void closePredictionFromCard(item);
                        }}
                        onClaimPredictionPosition={(item) => {
                          void claimPredictionFromCard(item);
                        }}
                        onClosePerpPosition={(item) => {
                          void closePerpFromCard(item);
                        }}
                        onClaimStudioFees={(feesCard) => {
                          void claimStudioFeesFromCard(feesCard);
                        }}
                        onCreateLimitOrder={(limitCard) => {
                          void createLimitOrderFromCard(limitCard);
                        }}
                        onCancelLimitOrder={(item) => {
                          void cancelLimitOrderFromCard(item);
                        }}
                        onCreateDcaOrder={(dcaCard) => {
                          void createDcaOrderFromCard(dcaCard);
                        }}
                        onCancelDcaOrder={(item) => {
                          void cancelDcaOrderFromCard(item);
                        }}
                        onConnectTrigger={() => {
                          void connectTriggerSession();
                        }}
                        onEnterYield={(input) => {
                          void enterYieldFromCard(input);
                        }}
                        onExitYield={(input) => {
                          void exitYieldFromCard(input);
                        }}
                        onManageYield={(input) => {
                          void manageYieldFromCard(input);
                        }}
                        onReviewPendingProposal={() => {
                          void reviewPendingProposal();
                        }}
                      />
                    ) : isCardLoading && cardLoading ? (
                      <ChatCardSkeleton
                        cardType={cardLoading.cardType}
                        label={cardLoading.label}
                      />
                    ) : null}

                    {responseText ? <MarkdownRenderer content={responseText} /> : null}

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

          {/* Bottom Floating Live Speak Mode OR Input Capsule Card */}
          {isVoiceMode ? (
            <View style={styles.voiceModeContainer}>
              {/* Live caption / tool activity / error card */}
              {voiceError || activeToolLabel || responseText || userQuery ? (
                <View style={styles.voiceCaptionCard}>
                  {voiceError ? (
                    <AppText style={styles.voiceErrorText}>{voiceError}</AppText>
                  ) : activeToolLabel ? (
                    <View style={styles.voiceToolRow}>
                      <Ionicons color="#5CA4FF" name="sparkles" size={14} />
                      <AppText style={styles.voiceToolText}>{activeToolLabel}</AppText>
                    </View>
                  ) : responseText ? (
                    <AppText numberOfLines={4} style={styles.voiceCaptionText}>
                      {responseText}
                    </AppText>
                  ) : (
                    <AppText numberOfLines={2} style={styles.voiceUserCaptionText}>
                      “{userQuery}”
                    </AppText>
                  )}
                </View>
              ) : null}

              {/* Attachment picker sheet when '+' is tapped in live voice mode */}
              {isActionMenuOpen ? (
                <View style={styles.voiceAttachmentSheet}>
                  <View style={styles.handleBar} />
                  <View style={styles.voiceAttachmentGrid}>
                    {UPLOAD_TILES.map((tile) => (
                      <Pressable
                        accessibilityLabel={tile.label}
                        accessibilityRole="button"
                        key={tile.kind}
                        onPress={() => {
                          void handleUploadAction(tile.kind);
                        }}
                        style={styles.voiceUploadTile}
                      >
                        <Ionicons color="#FFFFFF" name={tile.icon} size={26} />
                        <AppText style={styles.voiceUploadTileLabel}>{tile.label}</AppText>
                      </Pressable>
                    ))}
                  </View>
                </View>
              ) : null}

              {/* Floating attached image/file preview pill above FluidOrb */}
              {pendingAttachments.length > 0 ? (
                <View style={styles.voiceAttachmentPreviewWrap}>
                  {pendingAttachments.slice(-1).map((att, idx) => {
                    const isImage =
                      att.mediaType.startsWith("image/") &&
                      Boolean(att.dataUrl || att.uri);

                    return (
                      <View
                        key={`voice-att-${att.name ?? att.kind}-${idx}`}
                        style={styles.voiceAttachmentPreviewPill}
                      >
                        {isImage ? (
                          <Image
                            contentFit="cover"
                            source={{ uri: att.dataUrl || att.uri }}
                            style={styles.voiceAttachmentPreviewImage}
                          />
                        ) : (
                          <View style={styles.voiceAttachmentPreviewFile}>
                            <Ionicons color="#FFFFFF" name="document-text-outline" size={20} />
                            <AppText numberOfLines={1} style={styles.voiceAttachmentFileName}>
                              {att.name ?? "File"}
                            </AppText>
                          </View>
                        )}
                        <Pressable
                          accessibilityLabel="Remove attachment"
                          accessibilityRole="button"
                          onPress={() => removePendingAttachment(pendingAttachments.length - 1)}
                          style={styles.voiceAttachmentRemoveBtn}
                        >
                          <Ionicons color="#111111" name="close" size={14} />
                        </Pressable>
                      </View>
                    );
                  })}
                </View>
              ) : null}

              {/* Clean Live Voice Dock: [ + ]  [ FluidOrb ]  [ Keyboard ] [ x ] */}
              <View style={styles.voiceDockRow}>
                <Pressable
                  accessibilityLabel="Add image or file"
                  accessibilityRole="button"
                  onPress={toggleActionMenu}
                  style={styles.voiceCircleBtn}
                >
                  <Ionicons
                    color="#FFFFFF"
                    name={isActionMenuOpen ? "close" : "add"}
                    size={24}
                  />
                </Pressable>

                <FluidOrb
                  active={isVoiceMode}
                  bass={voiceBass}
                  borderRadius={27}
                  color="#FF4245"
                  energy={voiceEnergy}
                  height={54}
                  mid={voiceMid}
                  treble={voiceTreble}
                  width={142}
                />

                <Pressable
                  accessibilityLabel="Switch to typing"
                  accessibilityRole="button"
                  onPress={handleSwitchToTyping}
                  style={styles.voiceCircleBtn}
                >
                  <MaterialIcons color="#FFFFFF" name="keyboard" size={22} />
                </Pressable>

                <Pressable
                  accessibilityLabel="Close assistant"
                  accessibilityRole="button"
                  onPress={closeAssistant}
                  style={styles.voiceCircleBtn}
                >
                  <Ionicons color="#FFFFFF" name="close" size={24} />
                </Pressable>
              </View>
            </View>
          ) : (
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
              ref={textInputRef}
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

              {hasTypedInput ? (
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
              ) : (
                <Pressable
                  accessibilityLabel="Start live voice"
                  accessibilityRole="button"
                  onPress={() => {
                    setIsActionMenuOpen(false);
                    void startVoiceMode();
                  }}
                  style={styles.voiceTriggerBtn}
                >
                  <View style={styles.voiceBarsRow}>
                    <View style={[styles.voiceBar, styles.voiceBarShort]} />
                    <View style={[styles.voiceBar, styles.voiceBarTall]} />
                    <View style={[styles.voiceBar, styles.voiceBarMid]} />
                    <View style={[styles.voiceBar, styles.voiceBarShort]} />
                  </View>
                </Pressable>
              )}
            </View>
              </>
            )}
          </View>
          )}
        </KeyboardAvoidingView>
      </View>

      <InAppCameraInlineOverlay />

      <AssistantTxApprovalModal
        visible={approvalSummary !== null}
        summary={approvalSummary}
        isApproving={isApprovingTx}
        errorMessage={approvalError}
        onApprove={(pinOverride) => {
          void approvePendingTx(pinOverride);
        }}
        onDismiss={dismissTxApproval}
      />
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
  txProposalBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#1D211F",
    borderWidth: 1,
    borderColor: "rgba(53, 224, 102, 0.35)",
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  txProposalBannerPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.98 }],
  },
  txProposalText: {
    flex: 1,
    fontFamily: Fonts.semibold,
    fontSize: 14,
    color: "#FFFFFF",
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
  voiceTriggerBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#2A2A2E",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.12)",
    alignItems: "center",
    justifyContent: "center",
  },
  voiceBarsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2.5,
  },
  voiceBar: {
    width: 2.5,
    borderRadius: 2,
    backgroundColor: "#FFFFFF",
  },
  voiceBarShort: {
    height: 7,
  },
  voiceBarMid: {
    height: 12,
  },
  voiceBarTall: {
    height: 17,
  },
  topEdgeGlow: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 120,
  },
  bottomEdgeGlow: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: 200,
  },
  leftEdgeGlow: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    width: 30,
  },
  rightEdgeGlow: {
    position: "absolute",
    top: 0,
    bottom: 0,
    right: 0,
    width: 30,
  },
  voiceTopControls: {
    position: "absolute",
    right: 18,
    zIndex: 20,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  voiceModeContainer: {
    width: "100%",
    alignItems: "center",
    gap: 14,
    paddingBottom: 6,
    overflow: "visible",
  },
  voiceCaptionCard: {
    width: "100%",
    backgroundColor: "rgba(26, 26, 28, 0.88)",
    borderRadius: 22,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  voiceCaptionText: {
    color: "#FFFFFF",
    fontFamily: Fonts.regular,
    fontSize: 14.5,
    lineHeight: 20,
  },
  voiceUserCaptionText: {
    color: "rgba(255, 255, 255, 0.72)",
    fontFamily: Fonts.regular,
    fontSize: 14,
    lineHeight: 19,
  },
  voiceToolRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  voiceToolText: {
    color: "#9CC5FF",
    fontFamily: Fonts.medium,
    fontSize: 13.5,
  },
  voiceErrorText: {
    color: "#FF6B6B",
    fontFamily: Fonts.medium,
    fontSize: 13.5,
  },
  voiceAttachmentSheet: {
    width: "100%",
    backgroundColor: "#1E1E20",
    borderRadius: 26,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 16,
  },
  voiceAttachmentGrid: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    marginTop: 6,
  },
  voiceUploadTile: {
    flex: 1,
    height: 86,
    borderRadius: 22,
    backgroundColor: "#2A2A2E",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.06)",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  voiceUploadTileLabel: {
    color: "#FFFFFF",
    fontFamily: Fonts.medium,
    fontSize: 13.5,
  },
  voiceAttachmentPreviewWrap: {
    alignItems: "center",
    justifyContent: "center",
  },
  voiceAttachmentPreviewPill: {
    width: 144,
    height: 68,
    borderRadius: 34,
    overflow: "hidden",
    backgroundColor: "#121214",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.14)",
    alignItems: "center",
    justifyContent: "center",
  },
  voiceAttachmentPreviewImage: {
    width: "100%",
    height: "100%",
  },
  voiceAttachmentPreviewFile: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
  },
  voiceAttachmentFileName: {
    color: "#FFFFFF",
    fontFamily: Fonts.medium,
    fontSize: 12,
    maxWidth: 74,
  },
  voiceAttachmentRemoveBtn: {
    position: "absolute",
    right: 10,
    top: 10,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  voiceDockRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    paddingVertical: 4,
    overflow: "visible",
  },
  voiceCircleBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "rgba(30, 30, 34, 0.92)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.14)",
    alignItems: "center",
    justifyContent: "center",
    elevation: 4,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
  },
});
