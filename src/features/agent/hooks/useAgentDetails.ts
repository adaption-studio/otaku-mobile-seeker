import { useCallback, useState } from 'react';
import { Alert } from 'react-native';

import { getAgentDetail } from '../data/agentRepository';
import type { AgentCategoryTab, AgentDetailModel } from '../domain/agentTypes';

export function useAgentDetails(agentId?: string) {
  const [activeTab, setActiveTab] = useState<AgentCategoryTab>('assets');

  const [agent, setAgent] = useState<AgentDetailModel>(() =>
    getAgentDetail(agentId ?? 'agent-1'),
  );

  const [isDeleteModalVisible, setIsDeleteModalVisible] = useState(false);

  const fundAgent = useCallback(() => {
    Alert.alert('Fund Agent', `Deposit funds to ${agent.name} trading balance.`);
  }, [agent.name]);

  const withdrawAgent = useCallback(() => {
    Alert.alert(
      'Withdraw Funds',
      `Withdraw available funds from ${agent.name} to main wallet.`,
    );
  }, [agent.name]);

  const openDeleteModal = useCallback(() => {
    setIsDeleteModalVisible(true);
  }, []);

  const closeDeleteModal = useCallback(() => {
    setIsDeleteModalVisible(false);
  }, []);

  return {
    agent,
    setAgent,
    activeTab,
    setActiveTab,
    fundAgent,
    withdrawAgent,
    isDeleteModalVisible,
    openDeleteModal,
    closeDeleteModal,
  };
}
