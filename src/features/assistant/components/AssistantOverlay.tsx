import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { memo, useCallback, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  ToastAndroid,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import { Radius } from '@/design/foundations/radius';
import { Spacing } from '@/design/foundations/spacing';
import { MarkdownRenderer } from '@/features/chat/components/MarkdownRenderer';
import { useAssistantOverlay } from '../hooks/useAssistantOverlay';

const SEND_ICON = require('@/assets/chatbot-screen/Arrow-Cursor-2--Streamline-Flex.svg');

export const AssistantOverlay = memo(function AssistantOverlay() {
  const insets = useSafeAreaInsets();

  const {
    isOpen,
    isMinimized,
    userQuery,
    responseText,
    closeAssistant,
    toggleMinimize,
    submitPrompt,
  } = useAssistantOverlay();

  const [inputVal, setInputVal] = useState('');
  const [isActionMenuOpen, setIsActionMenuOpen] = useState(false);

  const handleSend = useCallback(() => {
    const text = inputVal.trim();

    if (!text) {
      return;
    }

    setInputVal('');
    setIsActionMenuOpen(false);
    submitPrompt(text);
  }, [inputVal, submitPrompt]);

  const toggleActionMenu = useCallback(() => {
    setIsActionMenuOpen((current) => !current);
  }, []);

  const handleMenuAction = useCallback((label: string) => {
    setIsActionMenuOpen(false);
    ToastAndroid.show(`${label} coming soon`, ToastAndroid.SHORT);
  }, []);

  const handleOpenSendAsset = useCallback(() => {
    closeAssistant();
    router.push('/(app)/send');
  }, [closeAssistant]);

  const handleCopy = useCallback(async () => {
    if (!responseText) {
      return;
    }

    await Clipboard.setStringAsync(responseText);
    ToastAndroid.show('Copied to clipboard', ToastAndroid.SHORT);
  }, [responseText]);

  const handleFeedback = useCallback((type: 'up' | 'down') => {
    ToastAndroid.show(
      type === 'up' ? 'Thanks for the feedback!' : 'Feedback recorded',
      ToastAndroid.SHORT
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
          style={[styles.sheetContainer, { paddingBottom: insets.bottom + 36 }]}
        >
          {/* Top Floating Card */}
          <View style={styles.topAssistantCard}>
            {/* Header */}
            <View style={styles.headerRow}>
              <View style={styles.headerLeft}>
                <Ionicons color={palette.brandRed} name="sparkles" size={20} />
                <AppText style={styles.headerTitle} variant="heading">
                  {userQuery ? 'Otaku Assistant' : 'Otaku is your new AI assistant'}
                </AppText>
              </View>

              <Pressable
                accessibilityLabel="Close"
                accessibilityRole="button"
                hitSlop={8}
                onPress={closeAssistant}
                style={styles.closeBtn}
              >
                <Ionicons color="rgba(255, 255, 255, 0.7)" name="close" size={22} />
              </Pressable>
            </View>

            {/* Content area */}
            <ScrollView
              bounces={false}
              contentContainerStyle={styles.scrollContent}
              showsVerticalScrollIndicator={false}
              style={styles.scrollView}
            >
              {responseText ? (
                <View style={styles.responseContainer}>
                  <MarkdownRenderer content={responseText} />

                  {/* Actions bar */}
                  <View style={styles.actionsBar}>
                    <Pressable
                      accessibilityLabel="Helpful"
                      accessibilityRole="button"
                      onPress={() => handleFeedback('up')}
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
                      onPress={() => handleFeedback('down')}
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
                    Otaku is your agentic AI wallet assistant on Solana Seeker. Get instant help with balances, token swaps, and trading agent activities.
                  </AppText>

                  <AppText style={styles.disclaimerText}>
                    Seed Vault custody stays locked on your hardware. Chats and prompts remain private.
                  </AppText>
                </View>
              )}
            </ScrollView>
          </View>

          {/* Bottom Floating Input Capsule Card */}
          <View style={styles.bottomInputCard}>
            {/* Drag Handle Bar */}
            <View style={styles.handleBar} />

            {isActionMenuOpen ? (
              <View style={styles.actionMenuOverlay}>
                <Pressable
                  accessibilityLabel="Create images"
                  accessibilityRole="button"
                  onPress={() => handleMenuAction('Images')}
                  style={styles.actionMenuItem}
                >
                  <Ionicons color="#17191C" name="images-outline" size={28} />
                  <View style={styles.actionMenuCopy}>
                    <AppText style={styles.actionMenuTitle}>Images</AppText>
                    <AppText style={styles.actionMenuSubtitle}>Create and edit</AppText>
                  </View>
                </Pressable>

                <Pressable
                  accessibilityLabel="Create videos"
                  accessibilityRole="button"
                  onPress={() => handleMenuAction('Videos')}
                  style={styles.actionMenuItem}
                >
                  <Ionicons color="#17191C" name="videocam-outline" size={28} />
                  <View style={styles.actionMenuCopy}>
                    <AppText style={styles.actionMenuTitle}>Videos</AppText>
                    <AppText style={styles.actionMenuSubtitle}>Bring ideas to life</AppText>
                  </View>
                </Pressable>

                <Pressable
                  accessibilityLabel="Create music"
                  accessibilityRole="button"
                  onPress={() => handleMenuAction('Music')}
                  style={styles.actionMenuItem}
                >
                  <Ionicons color="#17191C" name="musical-notes-outline" size={28} />
                  <View style={styles.actionMenuCopy}>
                    <AppText style={styles.actionMenuTitle}>Music</AppText>
                    <AppText style={styles.actionMenuSubtitle}>Make audio tracks</AppText>
                  </View>
                </Pressable>

                <Pressable
                  accessibilityLabel="Open canvas"
                  accessibilityRole="button"
                  onPress={() => handleMenuAction('Canvas')}
                  style={styles.actionMenuItem}
                >
                  <Ionicons color="#17191C" name="documents-outline" size={28} />
                  <View style={styles.actionMenuCopy}>
                    <AppText style={styles.actionMenuTitle}>Canvas</AppText>
                    <AppText style={styles.actionMenuSubtitle}>Code, write, or make slides</AppText>
                  </View>
                </Pressable>

                <Pressable
                  accessibilityLabel="Start guided learning"
                  accessibilityRole="button"
                  onPress={() => handleMenuAction('Guided learning')}
                  style={styles.actionMenuItem}
                >
                  <Ionicons color="#17191C" name="book-outline" size={28} />
                  <View style={styles.actionMenuCopy}>
                    <AppText style={styles.actionMenuTitle}>Guided learning</AppText>
                    <AppText style={styles.actionMenuSubtitle}>Get step-by-step help</AppText>
                  </View>
                </Pressable>
              </View>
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
                  name={isActionMenuOpen ? 'close' : 'add'}
                  size={22}
                />
              </Pressable>

              <Pressable
                accessibilityLabel="Send asset"
                accessibilityRole="button"
                onPress={handleOpenSendAsset}
                style={styles.sendAssetPill}
              >
                <Image source={SEND_ICON} style={styles.pillIcon} contentFit="contain" />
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
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
});

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
  },
  scrim: {
    ...StyleSheet.absoluteFill,
  },
  sheetContainer: {
    width: '100%',
    paddingHorizontal: 16,
    gap: 10,
  },
  topAssistantCard: {
    backgroundColor: '#1E1E1E',
    borderRadius: 28,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 20,
    maxHeight: 380,
    elevation: 12,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
  },
  bottomInputCard: {
    backgroundColor: '#1E1E1E',
    borderRadius: 28,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 14,
    elevation: 12,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
  },
  actionMenuOverlay: {
    backgroundColor: '#F2F4FA',
    borderRadius: 30,
    marginBottom: 14,
    paddingHorizontal: 20,
    paddingVertical: 18,
    gap: 18,
  },
  actionMenuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
    minHeight: 56,
  },
  actionMenuCopy: {
    flex: 1,
  },
  actionMenuTitle: {
    color: '#15171A',
    fontFamily: Fonts.regular,
    fontSize: 20,
    lineHeight: 25,
  },
  actionMenuSubtitle: {
    color: 'rgba(21, 23, 26, 0.7)',
    fontFamily: Fonts.regular,
    fontSize: 15,
    lineHeight: 20,
    marginTop: 2,
  },
  handleBar: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    alignSelf: 'center',
    marginBottom: 8,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.two,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  headerTitle: {
    color: '#FFFFFF',
    fontFamily: Fonts.semibold,
    fontSize: 16,
  },
  closeBtn: {
    padding: 4,
  },
  scrollView: {
    maxHeight: 280,
  },
  scrollContent: {
    paddingVertical: Spacing.one,
  },
  descriptionText: {
    color: 'rgba(255, 255, 255, 0.75)',
    fontFamily: Fonts.regular,
    fontSize: 13.5,
    lineHeight: 19,
    marginBottom: 10,
  },
  disclaimerText: {
    color: 'rgba(255, 255, 255, 0.45)',
    fontFamily: Fonts.regular,
    fontSize: 12,
    lineHeight: 17,
  },
  responseContainer: {
    paddingBottom: Spacing.two,
  },
  actionsBar: {
    flexDirection: 'row',
    alignItems: 'center',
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
    color: '#FFFFFF',
    fontFamily: Fonts.regular,
    minHeight: 36,
    paddingVertical: 4,
    paddingHorizontal: 4,
  },
  inputActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
    gap: 8,
  },
  plusBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendAssetPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radius.pill,
  },
  pillIcon: {
    width: 14,
    height: 14,
  },
  sendAssetText: {
    color: '#FFFFFF',
    fontFamily: Fonts.medium,
    fontSize: 13,
  },
  sendBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: palette.brandRedAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendIcon: {
    width: 18,
    height: 18,
  },
  minimizedPill: {
    position: 'absolute',
    right: Spacing.three,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: Spacing.three,
    paddingVertical: 10,
    borderRadius: Radius.pill,
    backgroundColor: '#1E1E1E',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    elevation: 8,
  },
  minimizedText: {
    color: '#FFFFFF',
    fontFamily: Fonts.medium,
  },
});
