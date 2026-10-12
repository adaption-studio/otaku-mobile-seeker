import { useCallback, useEffect, useState } from 'react';
import { Alert } from 'react-native';

import { agentRepository } from '../data/agentRepository';
import type { AgentCategoryTab, AgentDetailModel } from '../domain/agentTypes';

function emptyAgent(id: string): AgentDetailModel {
  return {
    id,
    name: '',
    status: 'stopped',
    balanceUsd: 0,
    balanceHistory: [],
    uptimeDays: 0,
    change24hUsd: 0,
    change24hPercent: 0,
    holdings: [],
    activities: [],
  };
}

export function useAgentDetails(agentId?: string) {
  const [activeTab, setActiveTab] = useState<AgentCategoryTab>('assets');
  const [agent, setAgent] = useState<AgentDetailModel>(() => emptyAgent(agentId ?? ''));
  const [isLoading, setIsLoading] = useState(agentId !== undefined);
  const [error, setError] = useState<string | null>(null);
  const [isDeleteModalVisible, setIsDeleteModalVisible] = useState(false);

  useEffect(() => {
    if (agentId === undefined) {
      return;
    }

    let isMounted = true;
    setIsLoading(true);

    agentRepository
      .getDetail(agentId)
      .then((detail) => {
        if (isMounted) {
          setAgent(detail);
          setError(null);
        }
      })
      .catch((cause: unknown) => {
        if (isMounted) {
          setError(cause instanceof Error ? cause.message : 'Failed to load this agent.');
        }
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [agentId]);

  const fundAgent = useCallback(() => {
    Alert.alert('Fund Agent', `Deposit funds to ${agent.name || 'this agent'}.`);
  }, [agent.name]);

  const withdrawAgent = useCallback(() => {
    Alert.alert('Withdraw Funds', `Withdraw available funds from ${agent.name || 'this agent'}.`);
  }, [agent.name]);

  const openDeleteModal = useCallback(() => setIsDeleteModalVisible(true), []);
  const closeDeleteModal = useCallback(() => setIsDeleteModalVisible(false), []);

  const confirmDelete = useCallback(async () => {
    if (agentId === undefined) {
      setIsDeleteModalVisible(false);

      return;
    }

    try {
      await agentRepository.remove(agentId);
      setIsDeleteModalVisible(false);
    } catch (cause: unknown) {
      console.error('[useAgentDetails] Failed to delete agent:', cause);
      Alert.alert('Delete Failed', cause instanceof Error ? cause.message : 'Could not delete this agent.');
    }
  }, [agentId]);

  return {
    agent,
    setAgent,
    activeTab,
    setActiveTab,
    fundAgent,
    withdrawAgent,
    isLoading,
    error,
    isDeleteModalVisible,
    openDeleteModal,
    closeDeleteModal,
    confirmDelete,
  };
}
