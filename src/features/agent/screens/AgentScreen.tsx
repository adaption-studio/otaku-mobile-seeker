import { LegendList } from '@legendapp/list/react-native';
import { useCallback } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppScreen } from '@/design/components/AppScreen';
import { AppListSkeleton } from '@/design/components/AppListSkeleton';
import { AppText } from '@/design/components/AppText';
import { palette } from '@/design/foundations/colors';
import { Fonts } from '@/design/foundations/fonts';
import { useSafeRouter } from '@/shared/hooks/useSafeRouter';
import { AgentCard } from '../components/AgentCard';
import { AgentFloaters } from '../components/AgentFloaters';
import { AgentHeader } from '../components/AgentHeader';
import { ChatRow } from '../components/ChatRow';
import type { AgentItem, ChatItem } from '../domain/agentTypes';
import { useAgentScreen } from '../hooks/useAgentScreen';

export function AgentScreen() {
  const insets = useSafeAreaInsets();

  const {
    activeTab,
    setActiveTab,
    agents,
    chats,
    filter,
    cycleFilter,
    searchQuery,
    setSearchQuery,
    isSearchActive,
    toggleSearch,
    togglePinChat,
    deleteChat,
    isLoading,
    error,
  } = useAgentScreen();

  const router = useSafeRouter();

  const handlePressAgent = useCallback(
    (agent: AgentItem) => {
      // SAFETY: Expo Router typegen will register dynamic agent detail route
      router.push(`/(app)/agent/${agent.id}` as any);
    },
    [router],
  );

  const handlePressChat = useCallback((chat: ChatItem) => {
    // SAFETY: Expo Router typegen will register dynamic chat detail route
    router.push(`/(app)/chat/${chat.id}` as any);
  }, [router]);

  const handleFloaterChat = useCallback(() => {
    // SAFETY: Expo Router typegen will register static chat route
    router.push('/(app)/chat' as any);
  }, [router]);

  const handleFloaterDeploy = useCallback(() => {
    router.push('/(app)/agent/deploy');
  }, [router]);

  const agentKeyExtractor = useCallback((item: AgentItem) => item.id, []);
  const chatKeyExtractor = useCallback((item: ChatItem) => item.id, []);

  const renderAgentItem = useCallback(
    ({ item }: { item: AgentItem }) => (
      <AgentCard agent={item} onPress={handlePressAgent} />
    ),
    [handlePressAgent],
  );

  const renderChatItem = useCallback(
    ({ item }: { item: ChatItem }) => (
      <ChatRow
        chat={item}
        onPress={handlePressChat}
        onTogglePin={togglePinChat}
        onDelete={deleteChat}
      />
    ),
    [handlePressChat, togglePinChat, deleteChat],
  );

  const renderAgentSeparator = useCallback(
    () => <View style={styles.agentSeparator} />,
    [],
  );

  const renderChatSeparator = useCallback(
    () => <View style={styles.chatSeparator} />,
    [],
  );

  const renderAgentsEmpty = useCallback(
    () => {
      if (isLoading) {
        return <AppListSkeleton rows={4} rowHeight={140} />;
      }

      return (
        <View style={styles.emptyState}>
          <AppText style={styles.emptyTitle}>
            {error !== null ? 'Could not load agents' : 'No agents yet'}
          </AppText>
          <AppText style={styles.emptySubtitle}>
            {error ?? 'Tap + to create your first trading agent.'}
          </AppText>
        </View>
      );
    },
    [isLoading, error],
  );

  const renderChatsEmpty = useCallback(
    () => {
      if (isLoading) {
        return <AppListSkeleton rows={6} rowHeight={64} />;
      }

      return (
        <View style={styles.emptyState}>
          <AppText style={styles.emptyTitle}>No chats yet</AppText>
          <AppText style={styles.emptySubtitle}>Start a new chat with Otaku AI.</AppText>
        </View>
      );
    },
    [isLoading],
  );

  return (
    <AppScreen edges={[]} style={[styles.screen, { paddingTop: insets.top }]}>
      {/* Top Header: Tab Switcher & Right Action Button */}
      <AgentHeader
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        filter={filter}
        onPressFilter={cycleFilter}
        isSearchActive={isSearchActive}
        onPressSearch={toggleSearch}
        searchQuery={searchQuery}
        onChangeSearchQuery={setSearchQuery}
      />

      {/* Agents List (Figma node 442:1832) */}
      {activeTab === 'agents' ? (
        <View style={styles.listWrapper}>
          <LegendList
            style={styles.list}
            data={agents}
            renderItem={renderAgentItem}
            keyExtractor={agentKeyExtractor}
            estimatedItemSize={153}
            recycleItems={true}
            ItemSeparatorComponent={renderAgentSeparator}
            ListEmptyComponent={renderAgentsEmpty}
            contentContainerStyle={styles.agentsListContent}
            showsVerticalScrollIndicator={false}
          />
        </View>
      ) : (
        /* Chats List (Figma node 442:1064) */
        <View style={styles.listWrapper}>
          <LegendList
            style={styles.list}
            data={chats}
            renderItem={renderChatItem}
            keyExtractor={chatKeyExtractor}
            estimatedItemSize={75}
            recycleItems={true}
            ItemSeparatorComponent={renderChatSeparator}
            ListEmptyComponent={renderChatsEmpty}
            contentContainerStyle={styles.chatsListContent}
            showsVerticalScrollIndicator={false}
          />
        </View>
      )}

      {/* Floating Action Buttons (New Chat & Create Agent) */}
      <AgentFloaters
        onPressChat={handleFloaterChat}
        onPressDeploy={handleFloaterDeploy}
      />
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#1A1A1A',
  },
  listWrapper: {
    flex: 1,
  },
  list: {
    flex: 1,
  },
  agentsListContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 170,
  },
  chatsListContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 170,
  },
  agentSeparator: {
    height: 16,
  },
  chatSeparator: {
    height: 8,
  },
  emptyState: {
    paddingTop: 64,
    alignItems: 'center',
    gap: 6,
  },
  emptyTitle: {
    color: palette.white,
    fontFamily: Fonts.displayMedium,
    fontSize: 16,
  },
  emptySubtitle: {
    color: 'rgba(255, 255, 255, 0.40)',
    fontFamily: Fonts.regular,
    fontSize: 13,
    textAlign: 'center',
    paddingHorizontal: 32,
  },
});
