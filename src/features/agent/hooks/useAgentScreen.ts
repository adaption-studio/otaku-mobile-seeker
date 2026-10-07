import { useCallback, useMemo, useState } from 'react';

import { MOCK_AGENTS, MOCK_CHATS } from '../data/agentRepository';
import type {
  AgentFilterType,
  AgentItem,
  AgentTabType,
  ChatItem,
} from '../domain/agentTypes';

export function useAgentScreen() {
  const [activeTab, setActiveTab] = useState<AgentTabType>('agents');
  const [agents] = useState<AgentItem[]>(MOCK_AGENTS);
  const [chats, setChats] = useState<ChatItem[]>(MOCK_CHATS);
  const [filter, setFilter] = useState<AgentFilterType>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchActive, setIsSearchActive] = useState(false);

  const cycleFilter = useCallback(() => {
    setFilter((prev) => {
      if (prev === 'all') return 'active';

      if (prev === 'active') return 'stopped';

      return 'all';
    });
  }, []);

  const toggleSearch = useCallback(() => {
    setIsSearchActive((prev) => !prev);

    if (isSearchActive) {
      setSearchQuery('');
    }
  }, [isSearchActive]);

  const togglePinChat = useCallback((chatId: string) => {
    setChats((prev) =>
      prev.map((chat) =>
        chat.id === chatId ? { ...chat, isPinned: !chat.isPinned } : chat,
      ),
    );
  }, []);

  const deleteChat = useCallback((chatId: string) => {
    setChats((prev) => prev.filter((chat) => chat.id !== chatId));
  }, []);

  const filteredAgents = useMemo(() => {
    if (filter === 'all') return agents;

    return agents.filter((agent) => agent.status === filter);
  }, [agents, filter]);

  const filteredChats = useMemo(() => {
    const list = searchQuery.trim()
      ? chats.filter((c) =>
          c.title.toLowerCase().includes(searchQuery.toLowerCase().trim()),
        )
      : chats;

    // Pinned chats appear first, preserving order within each group
    return [...list].sort((a, b) => {
      if (a.isPinned === b.isPinned) return 0;

      return a.isPinned ? -1 : 1;
    });
  }, [chats, searchQuery]);

  return {
    activeTab,
    setActiveTab,
    agents: filteredAgents,
    chats: filteredChats,
    filter,
    cycleFilter,
    searchQuery,
    setSearchQuery,
    isSearchActive,
    toggleSearch,
    togglePinChat,
    deleteChat,
  };
}
