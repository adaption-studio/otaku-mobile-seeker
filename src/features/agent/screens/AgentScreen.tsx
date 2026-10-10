import { LegendList } from '@legendapp/list/react-native';
import { useCallback } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppScreen } from '@/design/components/AppScreen';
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
});
