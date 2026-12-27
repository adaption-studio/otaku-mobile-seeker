import { Ionicons } from '@expo/vector-icons';
import { LegendList } from '@legendapp/list/react-native';
import * as Clipboard from 'expo-clipboard';
import { memo, useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import {
  KeyboardAwareScrollView,
  KeyboardGestureArea,
} from 'react-native-keyboard-controller';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppScreen } from '@/design/components/AppScreen';
import { AppText } from '@/design/components/AppText';
import { TabContentFade } from '@/design/components/TabContentFade';
import { TokenListSkeleton } from '@/design/components/TokenListSkeleton';
import { Fonts } from '@/design/foundations/fonts';
import { useChatKeyboardAnimation } from '@/features/chat/hooks/useChatKeyboardAnimation';
import { useSafeRouter } from '@/shared/hooks/useSafeRouter';
import { useNotification } from '@/shared/providers/NotificationProvider';
import { AgentActionButtons } from '../components/AgentActionButtons';
import { AgentActivityRow } from '../components/AgentActivityRow';
import { AgentAssetRow } from '../components/AgentAssetRow';
import { AgentDetailsHeader } from '../components/AgentDetailsHeader';
import { AgentHeroBalance } from '../components/AgentHeroBalance';
import { AgentTabs } from '../components/AgentTabs';
import { AgentWaveChart } from '../components/AgentWaveChart';
import { DeleteAgentModal } from '../components/DeleteAgentModal';
import { RaccoonAvatar } from '../components/RaccoonAvatar';
import { getAgentAvatarAppearance } from '../data/agentAvatarStore';
import type {
  AgentActivityItem,
  AgentTokenHolding,
} from '../domain/agentTypes';
import { useAgentDetails, type AgentLocalMessage } from '../hooks/useAgentDetails';

type AgentDetailsScreenProps = {
  agentId?: string;
};

export const AgentDetailsScreen = memo(function AgentDetailsScreen({
  agentId,
}: AgentDetailsScreenProps) {
  const router = useSafeRouter();
  const insets = useSafeAreaInsets();
  const { showSuccess } = useNotification();
  const { height: keyboardHeight } = useChatKeyboardAnimation();

  const keyboardSpacerStyle = useAnimatedStyle(() => ({
    height: Math.max(0, Math.abs(keyboardHeight.value)),
  }));

  const {
    agent,
    workspaceTab,
    setWorkspaceTab,
    activeTab,
    setActiveTab,
    localMessages,
    isSendingSignal,
    sendAgentMessage,
    saveMemoryRule,
    isLoading,
    fundAgent,
    withdrawAgent,
    isDeleteModalVisible,
    openDeleteModal,
    closeDeleteModal,
    confirmDelete,
  } = useAgentDetails(agentId);

  const [chatDraft, setChatDraft] = useState('');
  const [memoryDraft, setMemoryDraft] = useState('');
  const [copiedAddr, setCopiedAddr] = useState(false);

  const avatarAppearance = useMemo(
    () => getAgentAvatarAppearance(agent.id || agentId || 'otaku-agent'),
    [agent.id, agentId],
  );

  const handleBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      // SAFETY: Expo Router dynamic typegen tab route
      router.replace('/(app)/(tabs)/ai' as never);
    }
  }, [router]);

  const handleConfirmDelete = useCallback(() => {
    void confirmDelete().then(() => handleBack());
  }, [confirmDelete, handleBack]);

  const handlePressThought = useCallback(() => {
    setWorkspaceTab('chat');
  }, [setWorkspaceTab]);

  const handleCopyAddress = useCallback(async () => {
    const addr = agent.walletAddress?.trim();

    if (!addr) return;

    await Clipboard.setStringAsync(addr);
    setCopiedAddr(true);
    showSuccess('Copied', 'Agent Solana address copied to clipboard.');
    setTimeout(() => setCopiedAddr(false), 1600);
  }, [agent.walletAddress, showSuccess]);

  const handleSendChat = useCallback(() => {
    const text = chatDraft.trim();

    if (!text) return;

    setChatDraft('');
    void sendAgentMessage(text);
  }, [chatDraft, sendAgentMessage]);

  const handleSaveMemory = useCallback(() => {
    const rule = memoryDraft.trim();

    if (!rule) return;

    setMemoryDraft('');
    void saveMemoryRule(rule);
  }, [memoryDraft, saveMemoryRule]);

  const chatFeed = useMemo<AgentLocalMessage[]>(() => {
    const remote: AgentLocalMessage[] = (agent.rawActions ?? []).map((act) => ({
      id: act.id,
      role: 'agent',
      text: act.message,
      timestamp: act.timestamp,
      typeLabel: act.type,
    }));

    return [...remote, ...localMessages];
  }, [agent.rawActions, localMessages]);

  const renderWalletHeader = useCallback(
    () => (
      <View style={styles.headerSection}>
        <AgentHeroBalance
          balanceUsd={agent.balanceUsd}
          change24hUsd={agent.change24hUsd}
          change24hPercent={agent.change24hPercent}
          onPressThought={handlePressThought}
        />

        {agent.walletAddress ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              void handleCopyAddress();
            }}
            style={({ pressed }) => [styles.walletAddressPill, pressed && styles.pressedScale]}
          >
            <AppText numberOfLines={1} style={styles.walletAddressText}>
              {agent.walletAddress.slice(0, 8)}…{agent.walletAddress.slice(-6)}
            </AppText>
            <Ionicons
              name={copiedAddr ? 'checkmark' : 'copy-outline'}
              size={14}
              color="rgba(255,255,255,0.65)"
            />
          </Pressable>
        ) : null}

        <AgentWaveChart data={agent.balanceHistory} />

        <AgentActionButtons
          onFund={fundAgent}
          onWithdraw={withdrawAgent}
          onDelete={openDeleteModal}
        />

        <AgentTabs activeTab={activeTab} onSelectTab={setActiveTab} />
      </View>
    ),
    [
      agent.balanceUsd,
      agent.change24hUsd,
      agent.change24hPercent,
      agent.balanceHistory,
      agent.walletAddress,
      copiedAddr,
      handleCopyAddress,
      handlePressThought,
      fundAgent,
      withdrawAgent,
      openDeleteModal,
      activeTab,
      setActiveTab,
    ],
  );

  const renderAssetItem = useCallback(
    ({ item }: { item: AgentTokenHolding }) => <AgentAssetRow item={item} />,
    [],
  );

  const renderActivityItem = useCallback(
    ({ item }: { item: AgentActivityItem }) => <AgentActivityRow item={item} />,
    [],
  );

  const assetKeyExtractor = useCallback((item: AgentTokenHolding) => item.id, []);
  const activityKeyExtractor = useCallback((item: AgentActivityItem) => item.id, []);

  return (
    <AppScreen edges={[]} style={[styles.screen, { paddingTop: insets.top }]}>
      <AgentDetailsHeader
        name={agent.name}
        status={agent.status}
        activeTab={workspaceTab}
        onSelectTab={setWorkspaceTab}
        avatarForm={avatarAppearance.form}
        avatarColor={avatarAppearance.color}
        avatarExpression={
          isSendingSignal ? 'thinking' : agent.status === 'active' ? 'idle' : 'sleepy'
        }
        onBack={handleBack}
      />

      {/* TAB 1: WALLET */}
      {workspaceTab === 'wallet' ? (
        <TabContentFade key="agent-ws:wallet" style={styles.listContainer}>
          {activeTab === 'assets' ? (
            <LegendList
              key="agent-detail:assets"
              data={agent.holdings}
              keyExtractor={assetKeyExtractor}
              renderItem={renderAssetItem}
              recycleItems={true}
              estimatedItemSize={64}
              ListHeaderComponent={renderWalletHeader}
              ListEmptyComponent={isLoading ? <TokenListSkeleton rows={4} /> : null}
              contentContainerStyle={[
                styles.listContent,
                { paddingBottom: Math.max(insets.bottom, 24) },
              ]}
              showsVerticalScrollIndicator={false}
            />
          ) : (
            <LegendList
              key="agent-detail-list:activity"
              data={agent.activities}
              keyExtractor={activityKeyExtractor}
              renderItem={renderActivityItem}
              recycleItems={true}
              estimatedItemSize={64}
              ListHeaderComponent={renderWalletHeader}
              ListEmptyComponent={isLoading ? <TokenListSkeleton rows={4} /> : null}
              contentContainerStyle={[
                styles.listContent,
                { paddingBottom: Math.max(insets.bottom, 24) },
              ]}
              showsVerticalScrollIndicator={false}
            />
          )}
        </TabContentFade>
      ) : null}

      {/* TAB 2: CHAT */}
      {workspaceTab === 'chat' ? (
        <TabContentFade key="agent-ws:chat" style={styles.listContainer}>
          <KeyboardGestureArea interpolator="ios" style={styles.listContainer}>
            <ScrollView
              style={styles.chatScroll}
              contentContainerStyle={styles.chatScrollContent}
              showsVerticalScrollIndicator={false}
              keyboardDismissMode="interactive"
              keyboardShouldPersistTaps="handled"
            >
              {chatFeed.length === 0 ? (
                <View style={styles.emptyChatState}>
                  <RaccoonAvatar
                    form={avatarAppearance.form}
                    color={avatarAppearance.color}
                    expression="happy"
                    size={96}
                    interactive={true}
                  />
                  <AppText style={styles.emptyTitle}>
                    Chat with {agent.name || 'your agent'}
                  </AppText>
                  <AppText style={styles.emptySubtitle}>
                    Send live instructions, ask for status updates, or steer its next move.
                  </AppText>
                </View>
              ) : (
                chatFeed.map((msg) => (
                  <View
                    key={msg.id}
                    style={[
                      styles.chatBubble,
                      msg.role === 'user' ? styles.userBubble : styles.agentBubble,
                    ]}
                  >
                    {msg.typeLabel ? (
                      <AppText style={styles.bubbleMeta}>{msg.typeLabel}</AppText>
                    ) : null}
                    <AppText style={styles.bubbleText}>{msg.text}</AppText>
                    <AppText style={styles.bubbleTime}>{msg.timestamp}</AppText>
                  </View>
                ))
              )}

              {isSendingSignal ? (
                <View style={styles.thinkingRow}>
                  <RaccoonAvatar
                    form={avatarAppearance.form}
                    color={avatarAppearance.color}
                    expression="thinking"
                    size={36}
                  />
                  <AppText style={styles.thinkingText}>Agent is thinking…</AppText>
                </View>
              ) : null}
            </ScrollView>

            <View
              style={[
                styles.composerBar,
                { paddingBottom: Math.max(insets.bottom, 14) },
              ]}
            >
              <TextInput
                value={chatDraft}
                onChangeText={setChatDraft}
                placeholder={`Message ${agent.name || 'agent'}...`}
                placeholderTextColor="rgba(255,255,255,0.4)"
                multiline={true}
                maxLength={2000}
                style={styles.composerInput}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Send message to agent"
                disabled={isSendingSignal || chatDraft.trim().length === 0}
                onPress={handleSendChat}
                style={({ pressed }) => [
                  styles.composerSendBtn,
                  (isSendingSignal || chatDraft.trim().length === 0) && styles.disabledBtn,
                  pressed && styles.pressedScale,
                ]}
              >
                {isSendingSignal ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Ionicons name="arrow-up" size={18} color="#FFFFFF" />
                )}
              </Pressable>
            </View>
            <Animated.View style={keyboardSpacerStyle} />
          </KeyboardGestureArea>
        </TabContentFade>
      ) : null}

      {/* TAB 3: MEMORY */}
      {workspaceTab === 'memory' ? (
        <TabContentFade key="agent-ws:memory" style={styles.listContainer}>
          <KeyboardGestureArea interpolator="ios" style={styles.listContainer}>
            <KeyboardAwareScrollView
              style={styles.memoryScroll}
              contentContainerStyle={[
                styles.memoryContent,
                { paddingBottom: Math.max(insets.bottom, 24) + 24 },
              ]}
              bottomOffset={32}
              extraKeyboardSpace={18}
              showsVerticalScrollIndicator={false}
              keyboardDismissMode="interactive"
              keyboardShouldPersistTaps="handled"
            >
            <View style={styles.memoryHeroRow}>
              <RaccoonAvatar
                form={avatarAppearance.form}
                color={avatarAppearance.color}
                expression="sparkles"
                size={68}
                interactive={true}
              />
              <View style={styles.memoryHeroCopy}>
                <AppText style={styles.memoryHeroTitle}>Agent Memory & Rules</AppText>
                <AppText style={styles.memoryHeroSub}>
                  Persistent strategy, watched sources, and learned rules for {agent.name || 'this agent'}.
                </AppText>
              </View>
            </View>

            {/* Core Mission / Strategy */}
            <View style={styles.memoryCard}>
              <AppText style={styles.memorySectionLabel}>Core Mission</AppText>
              <AppText style={styles.memoryBodyText}>
                {agent.systemInstruction?.trim() || 'No mission instruction recorded yet.'}
              </AppText>
            </View>

            {/* Teach / Save a New Rule */}
            <View style={styles.memoryCard}>
              <AppText style={styles.memorySectionLabel}>Teach New Rule</AppText>
              <TextInput
                value={memoryDraft}
                onChangeText={setMemoryDraft}
                placeholder="e.g. Never buy tokens with < $50k liquidity..."
                placeholderTextColor="rgba(255,255,255,0.38)"
                multiline={true}
                maxLength={1000}
                style={styles.memoryRuleInput}
              />
              <Pressable
                accessibilityRole="button"
                disabled={isSendingSignal || memoryDraft.trim().length === 0}
                onPress={handleSaveMemory}
                style={({ pressed }) => [
                  styles.saveRuleBtn,
                  (isSendingSignal || memoryDraft.trim().length === 0) && styles.disabledBtn,
                  pressed && styles.pressedScale,
                ]}
              >
                <AppText style={styles.saveRuleBtnText}>
                  {isSendingSignal ? 'Saving…' : 'Save to Agent Memory'}
                </AppText>
              </Pressable>
            </View>

            {/* Watched X Accounts & Wallets */}
            <View style={styles.memoryCard}>
              <AppText style={styles.memorySectionLabel}>Watched X Accounts</AppText>
              {(agent.watchTwitter ?? []).length > 0 ? (
                <View style={styles.watchChipsWrap}>
                  {(agent.watchTwitter ?? []).map((handle) => (
                    <View key={handle} style={styles.watchChip}>
                      <AppText style={styles.watchChipText}>
                        @{handle.replace(/^@+/u, '')}
                      </AppText>
                    </View>
                  ))}
                </View>
              ) : (
                <AppText style={styles.memoryEmptyHint}>No X accounts watched yet.</AppText>
              )}

              <AppText style={[styles.memorySectionLabel, styles.memorySectionSpacer]}>
                Watched Solana Wallets
              </AppText>
              {(agent.watchWallets ?? []).length > 0 ? (
                <View style={styles.watchChipsWrap}>
                  {(agent.watchWallets ?? []).map((wallet) => (
                    <View key={wallet} style={styles.watchChip}>
                      <AppText style={styles.watchChipText}>
                        {wallet.slice(0, 6)}…{wallet.slice(-4)}
                      </AppText>
                    </View>
                  ))}
                </View>
              ) : (
                <AppText style={styles.memoryEmptyHint}>No wallets watched yet.</AppText>
              )}
            </View>
            </KeyboardAwareScrollView>
          </KeyboardGestureArea>
        </TabContentFade>
      ) : null}

      <DeleteAgentModal
        visible={isDeleteModalVisible}
        agentName={agent.name}
        onCancel={closeDeleteModal}
        onConfirmDelete={handleConfirmDelete}
      />
    </AppScreen>
  );
});

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#1A1A1A',
  },
  listContainer: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: 20,
    flexGrow: 1,
  },
  headerSection: {
    marginBottom: 8,
  },
  walletAddressPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 100,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    marginBottom: 8,
  },
  walletAddressText: {
    color: 'rgba(255, 255, 255, 0.72)',
    fontFamily: Fonts.displayRegular,
    fontSize: 12,
  },
  chatScroll: {
    flex: 1,
  },
  chatScrollContent: {
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 16,
    gap: 10,
    flexGrow: 1,
  },
  emptyChatState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    gap: 10,
  },
  emptyTitle: {
    color: '#FFFFFF',
    fontFamily: Fonts.displayMedium,
    fontSize: 18,
  },
  emptySubtitle: {
    color: 'rgba(255, 255, 255, 0.5)',
    fontFamily: Fonts.displayRegular,
    fontSize: 14,
    textAlign: 'center',
    maxWidth: 280,
    lineHeight: 20,
  },
  chatBubble: {
    maxWidth: '86%',
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 11,
    gap: 4,
  },
  userBubble: {
    alignSelf: 'flex-end',
    backgroundColor: '#FF4245',
  },
  agentBubble: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255, 255, 255, 0.07)',
  },
  bubbleMeta: {
    color: 'rgba(255, 255, 255, 0.5)',
    fontFamily: Fonts.displayMedium,
    fontSize: 11,
    textTransform: 'uppercase',
  },
  bubbleText: {
    color: '#FFFFFF',
    fontFamily: Fonts.displayRegular,
    fontSize: 14,
    lineHeight: 20,
  },
  bubbleTime: {
    color: 'rgba(255, 255, 255, 0.45)',
    fontFamily: Fonts.displayRegular,
    fontSize: 11,
    alignSelf: 'flex-end',
  },
  thinkingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 4,
  },
  thinkingText: {
    color: 'rgba(255, 255, 255, 0.6)',
    fontFamily: Fonts.displayRegular,
    fontSize: 13,
  },
  composerBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
    paddingHorizontal: 14,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
    backgroundColor: '#1A1A1A',
  },
  composerInput: {
    flex: 1,
    minHeight: 42,
    maxHeight: 104,
    borderRadius: 21,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    paddingHorizontal: 16,
    paddingVertical: 10,
    color: '#FFFFFF',
    fontFamily: Fonts.displayRegular,
    fontSize: 15,
  },
  composerSendBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#FF4245',
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabledBtn: {
    opacity: 0.45,
  },
  memoryScroll: {
    flex: 1,
  },
  memoryContent: {
    paddingHorizontal: 18,
    paddingTop: 12,
    gap: 14,
  },
  memoryHeroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  memoryHeroCopy: {
    flex: 1,
    gap: 4,
  },
  memoryHeroTitle: {
    color: '#FFFFFF',
    fontFamily: Fonts.displayMedium,
    fontSize: 17,
  },
  memoryHeroSub: {
    color: 'rgba(255, 255, 255, 0.5)',
    fontFamily: Fonts.displayRegular,
    fontSize: 13,
    lineHeight: 18,
  },
  memoryCard: {
    borderRadius: 22,
    padding: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.045)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    gap: 10,
  },
  memorySectionLabel: {
    color: 'rgba(255, 255, 255, 0.48)',
    fontFamily: Fonts.displayMedium,
    fontSize: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  memorySectionSpacer: {
    marginTop: 8,
  },
  memoryBodyText: {
    color: 'rgba(255, 255, 255, 0.88)',
    fontFamily: Fonts.displayRegular,
    fontSize: 14,
    lineHeight: 21,
  },
  memoryRuleInput: {
    minHeight: 72,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: '#FFFFFF',
    fontFamily: Fonts.displayRegular,
    fontSize: 14,
    textAlignVertical: 'top',
  },
  saveRuleBtn: {
    minHeight: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveRuleBtnText: {
    color: '#FFFFFF',
    fontFamily: Fonts.displayMedium,
    fontSize: 14,
  },
  watchChipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  watchChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 100,
    backgroundColor: 'rgba(255, 255, 255, 0.07)',
  },
  watchChipText: {
    color: 'rgba(255, 255, 255, 0.82)',
    fontFamily: Fonts.displayMedium,
    fontSize: 12,
  },
  memoryEmptyHint: {
    color: 'rgba(255, 255, 255, 0.42)',
    fontFamily: Fonts.displayRegular,
    fontSize: 13,
  },
  pressedScale: {
    opacity: 0.88,
    transform: [{ scale: 0.96 }],
  },
});
