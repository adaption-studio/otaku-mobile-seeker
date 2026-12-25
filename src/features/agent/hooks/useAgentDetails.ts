import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Alert } from 'react-native';

import { useNotification } from '@/shared/providers/NotificationProvider';
import { agentRepository } from '../data/agentRepository';
import type {
  AgentCategoryTab,
  AgentDetailModel,
  AgentWorkspaceTab,
} from '../domain/agentTypes';

export interface AgentLocalMessage {
  readonly id: string;
  readonly role: 'user' | 'agent';
  readonly text: string;
  readonly timestamp: string;
  readonly typeLabel?: string;
}

const SOL_MINT_ADDRESS = 'So11111111111111111111111111111111111111112';

const WITHDRAW_FEE_BUFFER_SOL = 0.002;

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
  const router = useRouter();
  const { showSuccess, showError, showWarning } = useNotification();
  const [workspaceTab, setWorkspaceTab] = useState<AgentWorkspaceTab>('wallet');
  const [activeTab, setActiveTab] = useState<AgentCategoryTab>('assets');
  const [agent, setAgent] = useState<AgentDetailModel>(() => emptyAgent(agentId ?? ''));
  const [localMessages, setLocalMessages] = useState<AgentLocalMessage[]>([]);
  const [isSendingSignal, setIsSendingSignal] = useState(false);
  const [isLoading, setIsLoading] = useState(agentId !== undefined);
  const [isWithdrawing, setIsWithdrawing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isDeleteModalVisible, setIsDeleteModalVisible] = useState(false);

  const refreshDetail = useCallback(async () => {
    if (agentId === undefined) {
      return;
    }

    try {
      const detail = await agentRepository.getDetail(agentId);

      setAgent(detail);
      setError(null);
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : 'Failed to load this agent.');
    }
  }, [agentId]);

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
    const address = agent.walletAddress?.trim();

    if (address === undefined || address.length === 0) {
      showError('Wallet Pending', 'Agent wallet address is not available yet.');

      return;
    }

    router.push({
      pathname: '/(app)/send',
      params: { token: 'SOL', recipient: address },
    });
  }, [agent.walletAddress, router, showError]);

  const withdrawAgent = useCallback(() => {
    if (agentId === undefined || isWithdrawing) {
      return;
    }

    const solHolding = agent.holdings.find(
      (holding) => holding.id === SOL_MINT_ADDRESS || holding.symbol === '$SOL',
    );

    const solBalance = solHolding?.balance ?? 0;
    const withdrawable = Number(Math.max(0, solBalance - WITHDRAW_FEE_BUFFER_SOL).toFixed(6));

    if (withdrawable <= 0) {
      showWarning(
        'Insufficient SOL Balance',
        'Hold more than 0.002 SOL in this agent wallet to cover Solana network fees.',
      );

      return;
    }

    Alert.alert(
      'Withdraw to Your Wallet',
      `Withdraw ${withdrawable} SOL from ${agent.name || 'this agent'} back to your connected Seed Vault wallet?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Withdraw',
          onPress: () => {
            setIsWithdrawing(true);

            agentRepository
              .withdraw(agentId, { amountDecimal: withdrawable.toFixed(6) })
              .then(async (outcome) => {
                showSuccess(
                  'Withdrawal Sent',
                  `Sent ${outcome.amountDecimal} SOL (${outcome.txSignature.slice(0, 8)}…) to your wallet.`,
                );
                await refreshDetail();
              })
              .catch((cause: unknown) => {
                const msg =
                  cause instanceof Error ? cause.message : 'Could not withdraw agent funds.';

                showError('Withdrawal Failed', msg);
              })
              .finally(() => {
                setIsWithdrawing(false);
              });
          },
        },
      ],
    );
  }, [agent.holdings, agent.name, agentId, isWithdrawing, refreshDetail, showError, showWarning, showSuccess]);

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

  const sendAgentMessage = useCallback(
    async (rawText: string) => {
      const trimmed = rawText.trim();

      if (agentId === undefined || trimmed.length === 0 || isSendingSignal) {
        return;
      }

      const localEntry: AgentLocalMessage = {
        id: `user-${Date.now()}`,
        role: 'user',
        text: trimmed,
        timestamp: 'Just now',
      };

      setLocalMessages((prev) => [...prev, localEntry]);
      setIsSendingSignal(true);

      try {
        await agentRepository.signal(agentId, 'USER_MESSAGE', trimmed);
        await refreshDetail();
      } catch (cause: unknown) {
        showError(
          'Message Failed',
          cause instanceof Error ? cause.message : 'Could not send message to agent.',
        );
      } finally {
        setIsSendingSignal(false);
      }
    },
    [agentId, isSendingSignal, refreshDetail, showError],
  );

  const saveMemoryRule = useCallback(
    async (rawRule: string) => {
      const trimmed = rawRule.trim();

      if (agentId === undefined || trimmed.length === 0 || isSendingSignal) {
        return;
      }

      setIsSendingSignal(true);

      try {
        await agentRepository.signal(agentId, 'CORRECTION', trimmed);
        showSuccess('Memory Updated', 'Your rule was sent to this agent’s memory.');
        await refreshDetail();
      } catch (cause: unknown) {
        showError(
          'Update Failed',
          cause instanceof Error ? cause.message : 'Could not update agent memory.',
        );
      } finally {
        setIsSendingSignal(false);
      }
    },
    [agentId, isSendingSignal, refreshDetail, showError, showSuccess],
  );

  return {
    agent,
    setAgent,
    workspaceTab,
    setWorkspaceTab,
    activeTab,
    setActiveTab,
    localMessages,
    isSendingSignal,
    sendAgentMessage,
    saveMemoryRule,
    refreshDetail,
    fundAgent,
    withdrawAgent,
    isLoading,
    isWithdrawing,
    error,
    isDeleteModalVisible,
    openDeleteModal,
    closeDeleteModal,
    confirmDelete,
  };
}
