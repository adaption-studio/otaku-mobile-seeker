import { z } from 'zod';

import {
  createAgent,
  deleteAgent,
  getAgentActions,
  getAgentConfig,
  listAgents,
  signalAgent,
  withdrawAgent,
  type AgentAction,
  type AgentSummary,
  type CreateAgentInput,
  type WithdrawAgentInput,
  type WithdrawAgentResult,
} from '@/services/agent/agentApi';
import {
  deleteChatSession,
  listChats,
  updateChatPin,
  type ChatSessionSummary,
} from '@/services/chat/chatApi';
import { fetchPortfolio, type PortfolioToken } from '@/services/portfolio/portfolioApi';
import { StorageKeys } from '@/services/storage/keys';
import { nonSecretStorage } from '@/services/storage/nonSecretStorage';
import { walletAccountService } from '@/services/wallet/walletAccountService';
import type {
  AgentActivityItem,
  AgentDetailModel,
  AgentItem,
  AgentTokenHolding,
  ChatItem,
} from '../domain/agentTypes';

const cachedChatItemSchema = z.object({
  id: z.string(),
  title: z.string(),
  timestamp: z.string(),
  isPinned: z.boolean(),
});

const cachedChatsEnvelopeSchema = z.object({
  walletAddress: z.string(),
  chats: z.array(cachedChatItemSchema),
});

function readCachedChats(): ChatItem[] {
  const activeAddress = walletAccountService.getActiveAddress();

  if (activeAddress === null || activeAddress.length === 0) {
    return [];
  }

  const raw = nonSecretStorage.getString(StorageKeys.chatSessionsCache);

  if (raw === undefined || raw.length === 0) {
    return [];
  }

  try {
    const parsed = cachedChatsEnvelopeSchema.safeParse(JSON.parse(raw));

    if (!parsed.success || parsed.data.walletAddress !== activeAddress) {
      return [];
    }

    return parsed.data.chats;
  } catch {
    return [];
  }
}

function writeCachedChats(chats: readonly ChatItem[]): void {
  const activeAddress = walletAccountService.getActiveAddress();

  if (activeAddress === null || activeAddress.length === 0) {
    return;
  }

  nonSecretStorage.setString(
    StorageKeys.chatSessionsCache,
    JSON.stringify({
      walletAddress: activeAddress,
      chats: [...chats],
    }),
  );
}

function formatRelative(iso: string): string {
  const time = Date.parse(iso);

  if (Number.isNaN(time)) {
    return '';
  }

  const minutes = Math.floor((Date.now() - time) / 60000);

  if (minutes < 1) return 'Just now';

  if (minutes < 60) return `${minutes}m ago`;

  const hours = Math.floor(minutes / 60);

  if (hours < 24) return `${hours}h ago`;

  return `${Math.floor(hours / 24)}d ago`;
}

function toActivityType(raw: string): AgentActivityItem['type'] {
  const type = raw.toLowerCase();

  if (type.includes('buy')) return 'buy';

  if (type.includes('sell') || type.includes('take_profit')) return 'sell';

  if (type.includes('rebalance') || type.includes('alloc')) return 'rebalance';

  return 'swap';
}

function mapAgent(summary: AgentSummary): AgentItem {
  return {
    id: summary.id,
    name: summary.name,
    status: summary.status === 'active' ? 'active' : 'stopped',
    walletAddress: summary.walletAddress,
    deploymentLabel: summary.deploymentLabel,
    createdAt: summary.createdAt,
    balanceUsd: 0,
    balanceHistory: [],
    uptimeDays: 0,
    change24hUsd: 0,
    change24hPercent: 0,
  };
}

function mapChat(chat: ChatSessionSummary): ChatItem {
  return {
    id: chat.id,
    title: chat.title.length > 0 ? chat.title : 'Untitled Chat',
    timestamp: formatRelative(chat.updatedAt),
    isPinned: chat.isPinned,
  };
}

function mapAction(action: AgentAction): AgentActivityItem {
  return {
    id: action.id,
    type: toActivityType(action.type),
    description: action.message ?? action.type,
    timestamp: formatRelative(action.timestamp),
    amountUsd: '',
    status: 'confirmed',
  };
}

function formatMarketCap(value: number): string {
  if (!Number.isFinite(value) || value <= 0) {
    return '—';
  }

  if (value >= 1_000_000_000) return `$${(value / 1_000_000_000).toFixed(1)}B`;

  if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(1)}M`;

  if (value >= 1_000) return `$${(value / 1_000).toFixed(1)}K`;

  return `$${value.toFixed(2)}`;
}

function mapHolding(token: PortfolioToken): AgentTokenHolding {
  return {
    id: token.mintAddress.length > 0 ? token.mintAddress : token.symbol,
    name: token.name,
    symbol: `$${token.symbol.toUpperCase()}`,
    avatar: token.icon.length > 0 ? { uri: token.icon } : undefined,
    change1hPercent: token.change,
    priceUsd: token.price,
    marketCapUsd: formatMarketCap(token.marketCap),
    balance: token.balance,
  };
}

/** Agent data layer — backend-backed, no mock data. */
export const agentRepository = {
  async listAgents(): Promise<AgentItem[]> {
    return (await listAgents()).map(mapAgent);
  },

  getCachedChats(): ChatItem[] {
    return readCachedChats();
  },

  saveCachedChats(chats: readonly ChatItem[]): void {
    writeCachedChats(chats);
  },

  async listChats(): Promise<ChatItem[]> {
    const mapped = (await listChats()).chats.map(mapChat);
    writeCachedChats(mapped);

    return mapped;
  },

  async setChatPinned(chatId: string, isPinned: boolean): Promise<ChatItem> {
    return mapChat(await updateChatPin(chatId, isPinned));
  },

  async deleteChat(chatId: string): Promise<void> {
    await deleteChatSession(chatId);
  },

  async getDetail(agentId: string): Promise<AgentDetailModel> {
    const [config, actions, portfolio] = await Promise.all([
      getAgentConfig(agentId),
      getAgentActions(agentId).catch(() => []),
      fetchPortfolio({ agentId, noCache: true }).catch(() => null),
    ]);

    const activities = actions.map(mapAction);
    const holdings = portfolio?.items.map(mapHolding) ?? [];

    return {
      id: config.agentId,
      name: config.agentName,
      status: config.deploymentStatus === 'active' ? 'active' : 'stopped',
      walletAddress: config.walletAddress,
      deploymentLabel: config.deploymentLabel,
      systemInstruction: config.systemInstruction,
      watchWallets: config.watchWallets,
      watchTwitter: config.watchTwitter,
      rawActions: actions
        .filter((action) => (action.message ?? '').trim().length > 0)
        .map((action) => ({
          id: action.id,
          type: action.type,
          message: action.message ?? action.type,
          timestamp: formatRelative(action.timestamp),
          txSignature: action.txSignature,
        })),
      createdAt: new Date().toISOString(),
      balanceUsd: portfolio?.totalBalance ?? 0,
      balanceHistory: [],
      uptimeDays: 0,
      change24hUsd: portfolio?.totalChange.value ?? 0,
      change24hPercent: portfolio?.totalChange.percentage ?? 0,
      holdings,
      activities,
    };
  },

  create(input: CreateAgentInput): Promise<AgentSummary> {
    return createAgent(input);
  },

  signal(agentId: string, type: string, message?: string): Promise<void> {
    if (message !== undefined && message.trim().length > 0) {
      return signalAgent(agentId, { type, message: message.trim() });
    }

    return signalAgent(agentId, { type });
  },

  withdraw(agentId: string, input: WithdrawAgentInput): Promise<WithdrawAgentResult> {
    return withdrawAgent(agentId, input);
  },

  remove(agentId: string): Promise<void> {
    return deleteAgent(agentId);
  },
};
