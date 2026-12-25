export type AgentStatus = 'active' | 'stopped';

export type AgentItem = {
  id: string;
  name: string;
  status: AgentStatus;
  walletAddress?: string;
  deploymentLabel?: string;
  createdAt?: string;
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

export type AgentCategoryTab = 'assets' | 'activity';

export type AgentWorkspaceTab = 'wallet' | 'chat' | 'memory';

export type AgentActionSummary = {
  id: string;
  type: string;
  message: string;
  timestamp: string;
  txSignature?: string;
};

export type AgentTokenHolding = {
  id: string;
  name: string;
  symbol: string;
  avatar: any;
  change1hPercent: number;
  priceUsd: number;
  marketCapUsd: string;
  balance?: number;
};

export type AgentActivityItem = {
  id: string;
  type: 'swap' | 'buy' | 'sell' | 'rebalance';
  description: string;
  timestamp: string;
  amountUsd: string;
  status: 'confirmed' | 'pending';
};

export type AgentDetailModel = AgentItem & {
  systemInstruction?: string;
  watchWallets?: readonly string[];
  watchTwitter?: readonly string[];
  rawActions?: readonly AgentActionSummary[];
  holdings: AgentTokenHolding[];
  activities: AgentActivityItem[];
};
