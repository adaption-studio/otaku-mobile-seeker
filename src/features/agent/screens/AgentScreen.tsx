import { LegendList } from '@legendapp/list/react-native';
import { useCallback } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppScreen } from '@/design/components/AppScreen';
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

  const handlePressAgent = useCallback((_agent: AgentItem) => {}, []);

  const handlePressChat = useCallback((_chat: ChatItem) => {}, []);

  const handleFloaterChat = useCallback(() => {
    setActiveTab('chats');
  }, [setActiveTab]);

  const handleFloaterDeploy = useCallback(() => {}, []);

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
      <View
        style={[
          styles.listWrapper,
          activeTab !== 'agents' && styles.hiddenList,
        ]}
      >
        <LegendList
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

      {/* Chats List (Figma node 442:1064) */}
      <View
        style={[
          styles.listWrapper,
          activeTab !== 'chats' && styles.hiddenList,
        ]}
      >
        <LegendList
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
  hiddenList: {
    display: 'none',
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
