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
import { deleteChatSession, listChats, type ChatSessionSummary } from '@/services/chat/chatApi';
import { fetchPortfolio, type PortfolioToken } from '@/services/portfolio/portfolioApi';
import type {
  AgentActivityItem,
  AgentDetailModel,
  AgentItem,
  AgentTokenHolding,
  ChatItem,
} from '../domain/agentTypes';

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
    isPinned: false,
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

  async listChats(): Promise<ChatItem[]> {
    return (await listChats()).chats.map(mapChat);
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

  signal(agentId: string, type: string): Promise<void> {
    return signalAgent(agentId, { type });
  },

  withdraw(agentId: string, input: WithdrawAgentInput): Promise<WithdrawAgentResult> {
    return withdrawAgent(agentId, input);
  },

  remove(agentId: string): Promise<void> {
    return deleteAgent(agentId);
  },
};
