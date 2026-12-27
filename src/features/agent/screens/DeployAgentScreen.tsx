import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { memo, useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import {
  KeyboardAwareScrollView,
  KeyboardGestureArea,
} from 'react-native-keyboard-controller';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeInRight,
  FadeOutLeft,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppScreen } from '@/design/components/AppScreen';
import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';
import { useChatKeyboardAnimation } from '@/features/chat/hooks/useChatKeyboardAnimation';
import type { AgentSummary } from '@/services/agent/agentApi';
import { useTranslation } from '@/shared/hooks/useTranslation';
import { useNotification } from '@/shared/providers/NotificationProvider';
import { RaccoonAvatar } from '../components/RaccoonAvatar';
import { saveAgentAvatarAppearance } from '../data/agentAvatarStore';
import { agentRepository } from '../data/agentRepository';
import {
  AGENT_CREATE_TEMPLATES,
  AGENT_MARK_COLORS,
  DEFAULT_AGENT_COLOR,
  DEFAULT_AGENT_FORM,
  RACCOON_FORMS,
  randomAgentStrategy,
  type RaccoonExpression,
  type RaccoonForm,
} from '../data/agentStrategies';

const BACK_ICON = require('@/assets/chatbot-screen/Icon Container.svg');

const SEND_ICON = require('@/assets/chatbot-screen/Arrow-Cursor-2--Streamline-Flex.svg');

type CreateStep = 0 | 1 | 2;

const STEP_LABELS = ['Identity', 'Strategy', 'Launch'] as const;

export const DeployAgentScreen = memo(function DeployAgentScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const { showSuccess, showError } = useNotification();

  useChatKeyboardAnimation();

  const [step, setStep] = useState<CreateStep>(0);
  const [agentName, setAgentName] = useState('');
  const [avatarForm, setAvatarForm] = useState<RaccoonForm>(DEFAULT_AGENT_FORM);
  const [avatarColor, setAvatarColor] = useState<string>(DEFAULT_AGENT_COLOR);
  const [previewExpr, setPreviewExpr] = useState<RaccoonExpression>('idle');

  const [instruction, setInstruction] = useState('');
  const [watchesOpen, setWatchesOpen] = useState(false);
  const [xAccounts, setXAccounts] = useState<string[]>(['']);
  const [walletAddresses, setWalletAddresses] = useState<string[]>(['']);

  const [isDeploying, setIsDeploying] = useState(false);
  const [createdAgent, setCreatedAgent] = useState<AgentSummary | null>(null);
  const [copiedWallet, setCopiedWallet] = useState(false);

  const exprTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const avatarPopScale = useSharedValue(1);

  useEffect(() => {
    return () => {
      if (exprTimerRef.current !== null) {
        clearTimeout(exprTimerRef.current);
      }
    };
  }, []);

  const flashExpression = useCallback(
    (expr: RaccoonExpression, durationMs = 1100) => {
      setPreviewExpr(expr);
      avatarPopScale.value = withSequence(
        withSpring(0.94, { damping: 14, stiffness: 420 }),
        withSpring(1.04, { damping: 12, stiffness: 300 }),
        withSpring(1, { damping: 18, stiffness: 260 }),
      );

      if (exprTimerRef.current !== null) {
        clearTimeout(exprTimerRef.current);
      }

      exprTimerRef.current = setTimeout(() => {
        setPreviewExpr('idle');
        exprTimerRef.current = null;
      }, durationMs);
    },
    [avatarPopScale],
  );

  const avatarPopStyle = useAnimatedStyle(() => ({
    transform: [{ scale: avatarPopScale.value }],
  }));

  const handleBack = useCallback(() => {
    if (createdAgent !== null) {
      // SAFETY: dynamic agent route pending Expo Router typegen
      router.replace(`/(app)/agent/${createdAgent.id}` as never);

      return;
    }

    if (step > 0) {
      setStep((prev) => (prev === 2 ? 1 : 0));

      return;
    }

    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(app)/(tabs)/ai');
    }
  }, [createdAgent, router, step]);

  const handleSelectColor = useCallback(
    (hex: string) => {
      setAvatarColor(hex);
      flashExpression('happy', 1000);
    },
    [flashExpression],
  );

  const handleSelectForm = useCallback(
    (form: RaccoonForm) => {
      setAvatarForm(form);
      flashExpression('sparkles', 1000);
    },
    [flashExpression],
  );

  const handleContinueFromName = useCallback(() => {
    if (!agentName.trim()) {
      showError(t('agentDeployUi.validationTitle'), t('agentDeployUi.validationName'));

      return;
    }

    setStep(1);
  }, [agentName, showError, t]);

  const handleContinueFromStrategy = useCallback(() => {
    if (!instruction.trim()) {
      showError(t('agentDeployUi.validationTitle'), t('agentDeployUi.validationInstruction'));

      return;
    }

    setStep(2);
  }, [instruction, showError, t]);

  const handleRandomStrategy = useCallback(() => {
    const preset = randomAgentStrategy();
    setInstruction(preset.instructions);

    if (preset.xHandles.length > 0) {
      setXAccounts([...preset.xHandles, '']);
    }

    if (preset.wallets.length > 0) {
      setWalletAddresses([...preset.wallets, '']);
    }

    flashExpression('wink', 1100);
  }, [flashExpression]);

  const handleUpdateList = useCallback(
    (
      index: number,
      value: string,
      setter: React.Dispatch<React.SetStateAction<string[]>>,
    ) => {
      setter((prev) => {
        const next = [...prev];
        next[index] = value;

        if (!next.includes('') && next.length < 5) {
          next.push('');
        }

        return next;
      });
    },
    [],
  );

  const handleDeploy = useCallback(async () => {
    const trimmedName = agentName.trim();
    const trimmedInstruction = instruction.trim();

    if (!trimmedName || !trimmedInstruction) {
      showError(t('agentDeployUi.validationTitle'), t('agentDeployUi.validationInstruction'));

      return;
    }

    setIsDeploying(true);

    try {
      const watchWallets = walletAddresses
        .map((v) => v.trim())
        .filter((v) => v.length > 0);

      const watchTwitter = xAccounts
        .map((v) => v.trim().replace(/^@+/u, ''))
        .filter((v) => v.length > 0);

      const agent = await agentRepository.create({
        agentName: trimmedName,
        systemInstruction: trimmedInstruction,
        watchWallets,
        watchTwitter,
        taskConfig: {
          avatarForm,
          avatarColor,
        },
      });

      saveAgentAvatarAppearance(agent.id, { form: avatarForm, color: avatarColor });
      setCreatedAgent(agent);
      flashExpression('sparkles', 2200);
      showSuccess(
        'Agent Deployed',
        `"${agent.name}" is ready. Fund its Solana wallet or open its workspace.`,
      );
    } catch (err: unknown) {
      console.error(
        '[DeployAgent] Agent deployment error:',
        err instanceof Error ? err.message : String(err),
      );
      showError(
        t('agentDeployUi.deployFailed'),
        err instanceof Error ? err.message : 'Could not deploy agent.',
      );
    } finally {
      setIsDeploying(false);
    }
  }, [
    agentName,
    avatarColor,
    avatarForm,
    flashExpression,
    instruction,
    showError,
    showSuccess,
    t,
    walletAddresses,
    xAccounts,
  ]);

  const handleCopyWallet = useCallback(async () => {
    const address = createdAgent?.walletAddress?.trim();

    if (!address) return;

    await Clipboard.setStringAsync(address);
    setCopiedWallet(true);
    showSuccess('Address Copied', 'Agent Solana deposit address copied.');
    setTimeout(() => setCopiedWallet(false), 1800);
  }, [createdAgent?.walletAddress, showSuccess]);

  const handleFundFromWallet = useCallback(() => {
    const address = createdAgent?.walletAddress?.trim();

    if (!address) return;

    router.push({
      pathname: '/(app)/send',
      params: { token: 'SOL', recipient: address },
    });
  }, [createdAgent?.walletAddress, router]);

  const handleOpenWorkspace = useCallback(() => {
    if (createdAgent === null) return;

    // SAFETY: dynamic agent route pending Expo Router typegen
    router.replace(`/(app)/agent/${createdAgent.id}` as never);
  }, [createdAgent, router]);

  const canContinueStep0 = agentName.trim().length > 0;
  const canContinueStep1 = instruction.trim().length > 0;

  return (
    <AppScreen edges={[]} style={[styles.screen, { paddingTop: insets.top }]}>
      {/* Top Header + Step Progress */}
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          hitSlop={6}
          onPress={handleBack}
          style={({ pressed }) => [styles.backButton, pressed && styles.pressedScale]}
        >
          <Image source={BACK_ICON} style={styles.backImage} contentFit="contain" />
        </Pressable>

        <View style={styles.stepIndicatorRow}>
          {STEP_LABELS.map((label, idx) => {
            const active = idx === step;
            const completed = idx < step || createdAgent !== null;

            return (
              <View key={label} style={styles.stepPillItem}>
                <View
                  style={[
                    styles.stepDot,
                    active && { backgroundColor: avatarColor },
                    completed && styles.stepDotCompleted,
                  ]}
                />
                {active ? (
                  <AppText style={styles.stepActiveLabel}>{label}</AppText>
                ) : null}
              </View>
            );
          })}
        </View>

        <View style={styles.headerSpacer} />
      </View>

      <KeyboardGestureArea interpolator="ios" style={styles.keyboardContainer}>
        <KeyboardAwareScrollView
          style={styles.scrollView}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: Math.max(insets.bottom, 20) + 32 },
          ]}
          bottomOffset={32}
          extraKeyboardSpace={18}
          showsVerticalScrollIndicator={false}
          keyboardDismissMode="interactive"
          keyboardShouldPersistTaps="handled"
        >
          {/* STEP 1: Identity — Cute Animated Raccoon + Form + Color + Name */}
          {step === 0 ? (
            <Animated.View
              key="step-identity"
              entering={FadeIn.duration(220)}
              exiting={FadeOutLeft.duration(150)}
              style={styles.stepContainer}
            >
              <Animated.View style={[styles.heroAvatarWrap, avatarPopStyle]}>
                <RaccoonAvatar
                  form={avatarForm}
                  color={avatarColor}
                  expression={previewExpr}
                  size={176}
                  interactive={true}
                />
              </Animated.View>

              <AppText style={styles.tapHint}>Tap your agent to say hi</AppText>

              {/* Shape / Form Selector */}
              <View style={styles.formSelectorRow}>
                {RACCOON_FORMS.map((entry) => {
                  const selected = entry.id === avatarForm;

                  return (
                    <Pressable
                      key={entry.id}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      onPress={() => handleSelectForm(entry.id)}
                      style={({ pressed }) => [
                        styles.formChip,
                        selected && styles.formChipSelected,
                        pressed && styles.pressedScale,
                      ]}
                    >
                      <AppText
                        style={[
                          styles.formChipLabel,
                          selected && styles.formChipLabelSelected,
                        ]}
                      >
                        {entry.label}
                      </AppText>
                    </Pressable>
                  );
                })}
              </View>

              {/* Color Swatches */}
              <View style={styles.swatchRow}>
                {AGENT_MARK_COLORS.map((swatch) => {
                  const selected = swatch.value === avatarColor;

                  return (
                    <Pressable
                      key={swatch.id}
                      accessibilityRole="button"
                      accessibilityLabel={`${swatch.label} agent color`}
                      accessibilityState={{ selected }}
                      hitSlop={4}
                      onPress={() => handleSelectColor(swatch.value)}
                      style={({ pressed }) => [
                        styles.swatchButton,
                        selected && styles.swatchButtonSelected,
                        { backgroundColor: swatch.value },
                        pressed && styles.pressedScale,
                      ]}
                    />
                  );
                })}
              </View>

              {/* Name Glass Input Pill */}
              <View style={styles.nameGlassPill}>
                <TextInput
                  value={agentName}
                  onChangeText={setAgentName}
                  placeholder="Name your agent"
                  placeholderTextColor="rgba(255, 255, 255, 0.4)"
                  maxLength={48}
                  returnKeyType="next"
                  onSubmitEditing={handleContinueFromName}
                  style={styles.nameInput}
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Continue to strategy"
                  disabled={!canContinueStep0}
                  onPress={handleContinueFromName}
                  style={({ pressed }) => [
                    styles.redCircleButton,
                    !canContinueStep0 && styles.redCircleDisabled,
                    pressed && canContinueStep0 && styles.pressedScale,
                  ]}
                >
                  <Image source={SEND_ICON} style={styles.sendArrowIcon} contentFit="contain" />
                </Pressable>
              </View>
            </Animated.View>
          ) : null}

          {/* STEP 2: Strategy, Watchlists & Presets */}
          {step === 1 ? (
            <Animated.View
              key="step-strategy"
              entering={FadeInRight.duration(220)}
              exiting={FadeOutLeft.duration(150)}
              style={styles.stepContainer}
            >
              {/* Compact Agent Name Pill */}
              <View style={styles.agentNamePill}>
                <RaccoonAvatar
                  form={avatarForm}
                  color={avatarColor}
                  expression={instruction.trim().length > 0 ? 'thinking' : 'idle'}
                  size={48}
                  interactive={true}
                />
                <AppText numberOfLines={1} style={styles.agentNamePillText}>
                  {agentName.trim()}
                </AppText>
              </View>

              {/* Strategy Glass Composer */}
              <View style={styles.strategyGlassCard}>
                <TextInput
                  value={instruction}
                  onChangeText={setInstruction}
                  placeholder="Write the first instructions for your agent to follow..."
                  placeholderTextColor="rgba(255, 255, 255, 0.38)"
                  multiline={true}
                  maxLength={4000}
                  style={styles.strategyInput}
                />

                <View style={styles.strategyToolbar}>
                  <View style={styles.strategyToolbarLeft}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Toggle X accounts and wallet watches"
                      accessibilityState={{ expanded: watchesOpen }}
                      hitSlop={4}
                      onPress={() => setWatchesOpen((prev) => !prev)}
                      style={({ pressed }) => [
                        styles.toolbarCircleBtn,
                        watchesOpen && styles.toolbarCircleBtnActive,
                        pressed && styles.pressedScale,
                      ]}
                    >
                      <Ionicons
                        name={watchesOpen ? 'close' : 'add'}
                        size={19}
                        color="#FFFFFF"
                      />
                    </Pressable>

                    <Pressable
                      accessibilityRole="button"
                      onPress={handleRandomStrategy}
                      style={({ pressed }) => [
                        styles.randomPillBtn,
                        pressed && styles.pressedScale,
                      ]}
                    >
                      <Ionicons name="sparkles-outline" size={14} color="rgba(255,255,255,0.85)" />
                      <AppText style={styles.randomPillText}>Try something random</AppText>
                    </Pressable>
                  </View>

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Continue to launch"
                    disabled={!canContinueStep1}
                    onPress={handleContinueFromStrategy}
                    style={({ pressed }) => [
                      styles.redCircleButton,
                      !canContinueStep1 && styles.redCircleDisabled,
                      pressed && canContinueStep1 && styles.pressedScale,
                    ]}
                  >
                    <Image source={SEND_ICON} style={styles.sendArrowIcon} contentFit="contain" />
                  </Pressable>
                </View>
              </View>

              {/* Expandable Watch Accounts & Wallets */}
              {watchesOpen ? (
                <Animated.View entering={FadeInDown.duration(180)} style={styles.watchesCard}>
                  <AppText style={styles.watchSectionLabel}>Follow accounts on X</AppText>
                  {xAccounts.map((acc, idx) => (
                    <TextInput
                      key={`x-${idx}`}
                      value={acc}
                      onChangeText={(val) => handleUpdateList(idx, val, setXAccounts)}
                      placeholder="@solana"
                      placeholderTextColor="rgba(255,255,255,0.35)"
                      autoCapitalize="none"
                      autoCorrect={false}
                      style={styles.watchInput}
                    />
                  ))}

                  <AppText style={[styles.watchSectionLabel, styles.watchSectionGap]}>
                    Follow Solana wallets
                  </AppText>
                  {walletAddresses.map((addr, idx) => (
                    <TextInput
                      key={`w-${idx}`}
                      value={addr}
                      onChangeText={(val) => handleUpdateList(idx, val, setWalletAddresses)}
                      placeholder="Solana wallet address"
                      placeholderTextColor="rgba(255,255,255,0.35)"
                      autoCapitalize="none"
                      autoCorrect={false}
                      style={styles.watchInput}
                    />
                  ))}
                </Animated.View>
              ) : null}

              {/* Strategy Preset Cards */}
              <View style={styles.templatesGrid}>
                {AGENT_CREATE_TEMPLATES.map((template) => {
                  const selected = instruction === template.instructions;

                  return (
                    <Pressable
                      key={template.id}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      onPress={() => {
                        setInstruction(template.instructions);
                        flashExpression('happy', 900);
                      }}
                      style={({ pressed }) => [
                        styles.templateCard,
                        selected && styles.templateCardSelected,
                        pressed && styles.pressedScale,
                      ]}
                    >
                      <AppText style={styles.templateTitle}>{template.title}</AppText>
                      <AppText numberOfLines={2} style={styles.templateBlurb}>
                        {template.blurb}
                      </AppText>
                    </Pressable>
                  );
                })}
              </View>
            </Animated.View>
          ) : null}

          {/* STEP 3: Review, Deploy & Fund */}
          {step === 2 ? (
            <Animated.View
              key="step-launch"
              entering={FadeInRight.duration(220)}
              style={styles.stepContainer}
            >
              <View style={styles.agentNamePill}>
                <RaccoonAvatar
                  form={avatarForm}
                  color={avatarColor}
                  expression={
                    createdAgent !== null ? 'sparkles' : isDeploying ? 'thinking' : 'happy'
                  }
                  size={56}
                  interactive={true}
                />
                <AppText numberOfLines={1} style={styles.agentNamePillText}>
                  {agentName.trim()}
                </AppText>
              </View>

              <View style={styles.reviewCard}>
                <AppText style={styles.reviewLabel}>Mission & Strategy</AppText>
                <AppText style={styles.reviewBody}>{instruction.trim()}</AppText>
              </View>

              {createdAgent === null ? (
                <Pressable
                  accessibilityRole="button"
                  disabled={isDeploying}
                  onPress={() => {
                    void handleDeploy();
                  }}
                  style={({ pressed }) => [
                    styles.deployPrimaryBtn,
                    isDeploying && styles.deployPrimaryDisabled,
                    pressed && !isDeploying && styles.pressedScale,
                  ]}
                >
                  {isDeploying ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Ionicons name="rocket-outline" size={20} color="#FFFFFF" />
                  )}
                  <AppText style={styles.deployPrimaryText}>
                    {isDeploying ? 'Deploying Agent…' : 'Deploy & Create Wallet'}
                  </AppText>
                </Pressable>
              ) : (
                <Animated.View entering={FadeInDown.duration(220)} style={styles.fundedCard}>
                  <View style={styles.fundedHeader}>
                    <Ionicons name="checkmark-circle" size={20} color="#34C759" />
                    <AppText style={styles.fundedTitle}>Agent Wallet Provisioned</AppText>
                  </View>

                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      void handleCopyWallet();
                    }}
                    style={({ pressed }) => [
                      styles.addressCopyRow,
                      pressed && styles.pressedScale,
                    ]}
                  >
                    <AppText numberOfLines={1} style={styles.addressText}>
                      {createdAgent.walletAddress}
                    </AppText>
                    <Ionicons
                      name={copiedWallet ? 'checkmark' : 'copy-outline'}
                      size={16}
                      color="rgba(255,255,255,0.75)"
                    />
                  </Pressable>

                  <View style={styles.fundedActions}>
                    <Pressable
                      accessibilityRole="button"
                      onPress={handleFundFromWallet}
                      style={({ pressed }) => [
                        styles.fundBtn,
                        pressed && styles.pressedScale,
                      ]}
                    >
                      <AppText style={styles.fundBtnText}>Fund with SOL</AppText>
                    </Pressable>

                    <Pressable
                      accessibilityRole="button"
                      onPress={handleOpenWorkspace}
                      style={({ pressed }) => [
                        styles.openWorkspaceBtn,
                        pressed && styles.pressedScale,
                      ]}
                    >
                      <AppText style={styles.openWorkspaceText}>Open Workspace</AppText>
                    </Pressable>
                  </View>
                </Animated.View>
              )}
            </Animated.View>
          ) : null}
        </KeyboardAwareScrollView>
      </KeyboardGestureArea>
    </AppScreen>
  );
});

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#161618',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  backImage: {
    width: 18,
    height: 18,
  },
  stepIndicatorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 100,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  stepPillItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  stepDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
  },
  stepDotCompleted: {
    backgroundColor: '#34C759',
  },
  stepActiveLabel: {
    color: '#FFFFFF',
    fontFamily: Fonts.displayMedium,
    fontSize: 13,
    lineHeight: 16,
  },
  headerSpacer: {
    width: 44,
  },
  keyboardContainer: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 12,
    flexGrow: 1,
  },
  stepContainer: {
    alignItems: 'center',
    gap: 20,
    width: '100%',
  },
  heroAvatarWrap: {
    marginTop: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tapHint: {
    marginTop: -12,
    color: 'rgba(255, 255, 255, 0.42)',
    fontFamily: Fonts.displayRegular,
    fontSize: 12,
  },
  formSelectorRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
  },
  formChip: {
    minHeight: 36,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 100,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    justifyContent: 'center',
  },
  formChipSelected: {
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderColor: 'rgba(255, 255, 255, 0.32)',
  },
  formChipLabel: {
    color: 'rgba(255, 255, 255, 0.6)',
    fontFamily: Fonts.displayMedium,
    fontSize: 13,
  },
  formChipLabelSelected: {
    color: '#FFFFFF',
  },
  swatchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingVertical: 4,
  },
  swatchButton: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  swatchButtonSelected: {
    width: 42,
    height: 42,
    borderRadius: 12,
    borderColor: '#FFFFFF',
  },
  nameGlassPill: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 28,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginTop: 8,
  },
  nameInput: {
    flex: 1,
    color: '#FFFFFF',
    fontFamily: Fonts.displayMedium,
    fontSize: 18,
    paddingHorizontal: 6,
    paddingVertical: 6,
  },
  redCircleButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#FF4245',
    alignItems: 'center',
    justifyContent: 'center',
  },
  redCircleDisabled: {
    opacity: 0.45,
  },
  sendArrowIcon: {
    width: 19,
    height: 19,
    transform: [{ translateX: -0.5 }, { translateY: 0.5 }],
  },
  agentNamePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingLeft: 12,
    paddingRight: 20,
    paddingVertical: 8,
    borderRadius: 100,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    maxWidth: '90%',
  },
  agentNamePillText: {
    color: '#FFFFFF',
    fontFamily: Fonts.displayMedium,
    fontSize: 20,
    flexShrink: 1,
  },
  strategyGlassCard: {
    width: '100%',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 26,
    padding: 16,
    gap: 12,
  },
  strategyInput: {
    color: '#FFFFFF',
    fontFamily: Fonts.displayRegular,
    fontSize: 16,
    lineHeight: 22,
    minHeight: 84,
    maxHeight: 160,
    textAlignVertical: 'top',
  },
  strategyToolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  strategyToolbarLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  toolbarCircleBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255, 255, 255, 0.07)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  toolbarCircleBtnActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
  },
  randomPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 38,
    paddingHorizontal: 14,
    borderRadius: 19,
    backgroundColor: 'rgba(255, 255, 255, 0.07)',
  },
  randomPillText: {
    color: '#FFFFFF',
    fontFamily: Fonts.displayMedium,
    fontSize: 13,
  },
  watchesCard: {
    width: '100%',
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderRadius: 22,
    padding: 14,
    gap: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.09)',
  },
  watchSectionLabel: {
    color: 'rgba(255, 255, 255, 0.55)',
    fontFamily: Fonts.displayMedium,
    fontSize: 12,
  },
  watchSectionGap: {
    marginTop: 6,
  },
  watchInput: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
    color: '#FFFFFF',
    fontFamily: Fonts.displayRegular,
    fontSize: 14,
  },
  templatesGrid: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  templateCard: {
    width: '48.3%',
    backgroundColor: 'rgba(255, 255, 255, 0.045)',
    borderRadius: 20,
    padding: 16,
    gap: 6,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.07)',
  },
  templateCardSelected: {
    borderColor: 'rgba(255, 255, 255, 0.35)',
    backgroundColor: 'rgba(255, 255, 255, 0.09)',
  },
  templateTitle: {
    color: '#FFFFFF',
    fontFamily: Fonts.displayMedium,
    fontSize: 15,
  },
  templateBlurb: {
    color: 'rgba(255, 255, 255, 0.48)',
    fontFamily: Fonts.displayRegular,
    fontSize: 12,
    lineHeight: 16,
  },
  reviewCard: {
    width: '100%',
    backgroundColor: 'rgba(255, 255, 255, 0.045)',
    borderRadius: 24,
    padding: 18,
    gap: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  reviewLabel: {
    color: 'rgba(255, 255, 255, 0.45)',
    fontFamily: Fonts.displayMedium,
    fontSize: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  reviewBody: {
    color: 'rgba(255, 255, 255, 0.85)',
    fontFamily: Fonts.displayRegular,
    fontSize: 15,
    lineHeight: 22,
  },
  deployPrimaryBtn: {
    width: '100%',
    minHeight: 54,
    borderRadius: 27,
    backgroundColor: '#FF4245',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  deployPrimaryDisabled: {
    opacity: 0.6,
  },
  deployPrimaryText: {
    color: '#FFFFFF',
    fontFamily: Fonts.displayMedium,
    fontSize: 16,
  },
  fundedCard: {
    width: '100%',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 24,
    padding: 18,
    gap: 14,
    borderWidth: 1,
    borderColor: 'rgba(52, 199, 89, 0.25)',
  },
  fundedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  fundedTitle: {
    color: '#FFFFFF',
    fontFamily: Fonts.displayMedium,
    fontSize: 16,
  },
  addressCopyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  addressText: {
    flex: 1,
    color: 'rgba(255, 255, 255, 0.78)',
    fontFamily: Fonts.displayRegular,
    fontSize: 13,
  },
  fundedActions: {
    flexDirection: 'row',
    gap: 10,
  },
  fundBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 24,
    backgroundColor: '#FF4245',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fundBtnText: {
    color: '#FFFFFF',
    fontFamily: Fonts.displayMedium,
    fontSize: 15,
  },
  openWorkspaceBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  openWorkspaceText: {
    color: '#FFFFFF',
    fontFamily: Fonts.displayMedium,
    fontSize: 15,
  },
  pressedScale: {
    opacity: 0.88,
    transform: [{ scale: 0.96 }],
  },
});
