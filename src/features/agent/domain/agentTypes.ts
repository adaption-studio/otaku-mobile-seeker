export type AgentStatus = 'active' | 'stopped';

export type AgentItem = {
  id: string;
  name: string;
  status: AgentStatus;
  balanceUsd: number;
  balanceHistory: number[];
  uptimeDays: number;
  change24hUsd: number;
  change24hPercent: number;
};

export type ChatItem = {
  id: string;
  title: string;
  timestamp: string;
  isPinned: boolean;
  lastMessage?: string;
};

export type AgentTabType = 'agents' | 'chats';

export type AgentFilterType = 'all' | 'active' | 'stopped';
