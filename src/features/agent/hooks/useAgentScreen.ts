import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';

import { agentRepository } from '../data/agentRepository';
import type {
  AgentFilterType,
  AgentItem,
  AgentTabType,
  ChatItem,
} from '../domain/agentTypes';

export function useAgentScreen() {
  const [activeTab, setActiveTab] = useState<AgentTabType>('agents');
  const [agents, setAgents] = useState<AgentItem[]>([]);
  const [chats, setChats] = useState<ChatItem[]>([]);
  const [filter, setFilter] = useState<AgentFilterType>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchActive, setIsSearchActive] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const hasLoadedRef = useRef(false);
  const requestRef = useRef(0);

  const refresh = useCallback(async () => {
    const requestId = ++requestRef.current;

    if (!hasLoadedRef.current) {
      setIsLoading(true);
    }

    try {
      const [nextAgents, nextChats] = await Promise.all([
        agentRepository.listAgents().catch(() => []),
        agentRepository.listChats(),
      ]);

      if (requestRef.current === requestId) {
        hasLoadedRef.current = true;
        setAgents(nextAgents);
        setChats(nextChats);
        setError(null);
      }
    } catch (cause: unknown) {
      if (requestRef.current === requestId) {
        hasLoadedRef.current = true;
        setError(cause instanceof Error ? cause.message : 'Failed to load your chats.');
      }
    } finally {
      if (requestRef.current === requestId) {
        setIsLoading(false);
      }
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );

  const cycleFilter = useCallback(() => {
    setFilter((prev) => {
      if (prev === 'all') return 'active';

      if (prev === 'active') return 'stopped';

      return 'all';
    });
  }, []);

  const toggleSearch = useCallback(() => {
    setIsSearchActive((prev) => {
      if (prev) {
        setSearchQuery('');
      }

      return !prev;
    });
  }, []);

  const togglePinChat = useCallback((chatId: string) => {
    setChats((prev) => prev.map((chat) => (chat.id === chatId ? { ...chat, isPinned: !chat.isPinned } : chat)));
  }, []);

  const deleteChat = useCallback((chatId: string) => {
    setChats((prev) => prev.filter((chat) => chat.id !== chatId));
    void agentRepository.deleteChat(chatId).catch((cause: unknown) => {
      console.warn('[useAgentScreen] Failed to delete chat on server:', cause);
    });
  }, []);

  const filteredAgents = useMemo(() => {
    if (filter === 'all') return agents;

    return agents.filter((agent) => agent.status === filter);
  }, [agents, filter]);

  const filteredChats = useMemo(() => {
    const list = searchQuery.trim()
      ? chats.filter((chat) => chat.title.toLowerCase().includes(searchQuery.toLowerCase().trim()))
      : chats;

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
    isLoading,
    error,
    refresh,
  };
}
