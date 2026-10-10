import type {
  AgentActivityItem,
  AgentDetailModel,
  AgentItem,
  AgentTokenHolding,
  ChatItem,
} from '../domain/agentTypes';

const SOL_ICON = require('@/assets/home-screen/token/solana.png');

const USDC_ICON = require('@/assets/home-screen/token/usdc-token.png');

const OTAKU_ICON = require('@/assets/home-screen/token/otaku-token.png');

const JUP_ICON = require('@/assets/home-screen/token/jup-token.jpg');

const MICHI_ICON = require('@/assets/home-screen/token/random-token.png');

const FROGGY_ICON = require('@/assets/home-screen/token/froggy-token.jpg');

export const MOCK_AGENTS: AgentItem[] = [
  {
    id: 'agent-1',
    name: 'Agent 1',
    status: 'active',
    balanceUsd: 270.3,
    balanceHistory: [
      210.0, 205.0, 225.0, 218.0, 245.0, 230.0, 215.0, 220.0, 212.0, 238.0,
      225.0, 210.0, 228.0, 220.0, 235.0, 228.0, 242.0, 260.0, 255.0, 270.3,
    ],
    uptimeDays: 11,
    change24hUsd: 28.09,
    change24hPercent: 12.06,
  },
  {
    id: 'agent-2',
    name: 'Agents Name',
    status: 'active',
    balanceUsd: 20.3,
    balanceHistory: [
      22.0, 21.0, 21.5, 20.0, 21.8, 20.5, 21.0, 19.5, 20.5, 18.5, 21.5, 19.8,
      21.0, 17.5, 20.3,
    ],
    uptimeDays: 11,
    change24hUsd: -10.01,
    change24hPercent: -4.06,
  },
  {
    id: 'agent-3',
    name: 'Agents Name',
    status: 'stopped',
    balanceUsd: 20.3,
    balanceHistory: [20.3, 20.3, 20.3, 20.3, 20.3, 20.3, 20.3],
    uptimeDays: 11,
    change24hUsd: 0,
    change24hPercent: 0,
  },
  {
    id: 'agent-4',
    name: 'Otaku Whale Trader',
    status: 'active',
    balanceUsd: 100000.0,
    balanceHistory: [
      92000, 94500, 93000, 96000, 95200, 98000, 97500, 100000,
    ],
    uptimeDays: 45,
    change24hUsd: 4250.0,
    change24hPercent: 4.44,
  },
  {
    id: 'agent-5',
    name: 'DeFi Arbitrage Bot',
    status: 'active',
    balanceUsd: 12560.21,
    balanceHistory: [11800, 12100, 11950, 12300, 12150, 12400, 12560.21],
    uptimeDays: 28,
    change24hUsd: 840.5,
    change24hPercent: 7.17,
  },
];

export const MOCK_CHATS: ChatItem[] = [
  {
    id: 'chat-1',
    title: 'Fringilla turpis praesent',
    timestamp: 'Today - 08:00AM',
    isPinned: true,
  },
  {
    id: 'chat-2',
    title: 'Fringilla turpis praesent',
    timestamp: 'Today - 08:00AM',
    isPinned: false,
  },
  {
    id: 'chat-3',
    title: 'Fringilla turpis praesent nullam phasell...',
    timestamp: 'May 17 - 08:00AM',
    isPinned: false,
  },
  {
    id: 'chat-4',
    title: 'Fringilla turpis praesent',
    timestamp: 'Yesterday - 06:56PM',
    isPinned: false,
  },
  {
    id: 'chat-5',
    title: 'Solana yield farming optimization',
    timestamp: 'Yesterday - 02:15PM',
    isPinned: false,
  },
];

export const MOCK_AGENT_HOLDINGS: AgentTokenHolding[] = [
  {
    id: 'holding-sol',
    name: 'Solana',
    symbol: '$SOL',
    avatar: SOL_ICON,
    change1hPercent: 23.06,
    priceUsd: 0.045,
    marketCapUsd: '$580K',
  },
  {
    id: 'holding-usdc',
    name: 'Token name',
    symbol: '$SOL',
    avatar: USDC_ICON,
    change1hPercent: 23.06,
    priceUsd: 0.045,
    marketCapUsd: '$580K',
  },
  {
    id: 'holding-otaku',
    name: 'Token name',
    symbol: '$SOL',
    avatar: OTAKU_ICON,
    change1hPercent: 23.06,
    priceUsd: 0.045,
    marketCapUsd: '$580K',
  },
  {
    id: 'holding-jup',
    name: 'Token name',
    symbol: '$SOL',
    avatar: JUP_ICON,
    change1hPercent: 23.06,
    priceUsd: 0.045,
    marketCapUsd: '$580K',
  },
  {
    id: 'holding-michi',
    name: 'Token name',
    symbol: '$SOL',
    avatar: MICHI_ICON,
    change1hPercent: 23.06,
    priceUsd: 0.045,
    marketCapUsd: '$580K',
  },
  {
    id: 'holding-froggy',
    name: 'Token name',
    symbol: '$SOL',
    avatar: FROGGY_ICON,
    change1hPercent: 23.06,
    priceUsd: 0.045,
    marketCapUsd: '$580K',
  },
];

export const MOCK_AGENT_ACTIVITIES: AgentActivityItem[] = [
  {
    id: 'act-1',
    type: 'swap',
    description: 'Swapped 1.5 SOL for 45,000 OTAKU',
    timestamp: '2m ago',
    amountUsd: '$225.00',
    status: 'confirmed',
  },
  {
    id: 'act-2',
    type: 'sell',
    description: 'Take Profit: Sold 20% JUP position',
    timestamp: '1h ago',
    amountUsd: '$84.20',
    status: 'confirmed',
  },
  {
    id: 'act-3',
    type: 'rebalance',
    description: 'Rebalanced: Allocated 10% to USDC',
    timestamp: '3h ago',
    amountUsd: '$150.00',
    status: 'confirmed',
  },
  {
    id: 'act-4',
    type: 'buy',
    description: 'Limit Buy: 0.8 SOL of MICHI executed',
    timestamp: '6h ago',
    amountUsd: '$120.00',
    status: 'confirmed',
  },
];

export function getAgentDetail(id: string): AgentDetailModel {
  const agent = MOCK_AGENTS.find((a) => a.id === id) ?? MOCK_AGENTS[0];

  return {
    ...agent,
    holdings: MOCK_AGENT_HOLDINGS,
    activities: MOCK_AGENT_ACTIVITIES,
  };
}
