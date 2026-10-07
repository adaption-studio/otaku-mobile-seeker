import type { AgentItem, ChatItem } from '../domain/agentTypes';

export const MOCK_AGENTS: AgentItem[] = [
  {
    id: 'agent-1',
    name: 'Agents Name',
    status: 'active',
    balanceUsd: 20.3,
    balanceHistory: [
      18.5, 17.2, 17.8, 19.4, 18.2, 17.0, 18.5, 17.1, 18.0, 16.5, 21.0, 19.5,
      22.0, 18.0, 20.3,
    ],
    uptimeDays: 11,
    change24hUsd: 5.3,
    change24hPercent: 2.06,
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
