import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';

import { ApiError } from '@/services/api/apiError';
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
  const [chats, setChats] = useState<ChatItem[]>(() => agentRepository.getCachedChats());
  const [filter, setFilter] = useState<AgentFilterType>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchActive, setIsSearchActive] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const hasLoadedRef = useRef(false);
  const requestRef = useRef(0);
  const pendingDeletesRef = useRef<Set<string>>(new Set());
  const pendingPinsRef = useRef<Map<string, boolean>>(new Map());
  const chatsRef = useRef<ChatItem[]>(chats);
  chatsRef.current = chats;

  const updateChats = useCallback((updater: (prev: ChatItem[]) => ChatItem[]) => {
    setChats((prev) => {
      const next = updater(prev);
      agentRepository.saveCachedChats(next);

      return next;
    });
  }, []);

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

        const reconciledChats: ChatItem[] = [];

        for (const chat of nextChats) {
          if (pendingDeletesRef.current.has(chat.id)) {
            continue;
          }

          const pendingPin = pendingPinsRef.current.get(chat.id);

          reconciledChats.push(
            pendingPin === undefined ? chat : { ...chat, isPinned: pendingPin },
          );
        }

        updateChats(() => reconciledChats);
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
    const current = chatsRef.current.find((chat) => chat.id === chatId);

    if (current === undefined) {
      return;
    }

    const previousPinned = current.isPinned;
    const nextPinned = !previousPinned;

    pendingPinsRef.current.set(chatId, nextPinned);
    updateChats((prev) =>
      prev.map((chat) => (chat.id === chatId ? { ...chat, isPinned: nextPinned } : chat)),
    );

    void agentRepository
      .setChatPinned(chatId, nextPinned)
      .then((updated) => {
        if (pendingPinsRef.current.get(chatId) === nextPinned) {
          pendingPinsRef.current.delete(chatId);
          updateChats((prev) =>
            prev.map((chat) =>
              chat.id === chatId ? { ...chat, isPinned: updated.isPinned } : chat,
            ),
          );
        }
      })
      .catch((cause: unknown) => {
        console.warn('[useAgentScreen] Failed to sync chat pin on server:', cause);

        if (pendingPinsRef.current.get(chatId) === nextPinned) {
          pendingPinsRef.current.delete(chatId);
          updateChats((prev) =>
            prev.map((chat) =>
              chat.id === chatId ? { ...chat, isPinned: previousPinned } : chat,
            ),
          );
        }
      });
  }, [updateChats]);

  const deleteChat = useCallback((chatId: string) => {
    const removed = chatsRef.current.find((chat) => chat.id === chatId);

    pendingDeletesRef.current.add(chatId);
    updateChats((prev) => prev.filter((chat) => chat.id !== chatId));

    void agentRepository
      .deleteChat(chatId)
      .then(() => {
        pendingDeletesRef.current.delete(chatId);
      })
      .catch((cause: unknown) => {
        pendingDeletesRef.current.delete(chatId);

        // 404 means the session was already deleted/tombstoned server-side.
        if (cause instanceof ApiError && cause.status === 404) {
          return;
        }

        console.warn('[useAgentScreen] Failed to delete chat on server:', cause);

        if (removed !== undefined) {
          updateChats((prev) =>
            prev.some((chat) => chat.id === chatId) ? prev : [removed, ...prev],
          );
        }
      });
  }, [updateChats]);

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
