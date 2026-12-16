import type { UIMessage } from 'ai';

import type { CardLoadingState, OtakuCard } from './structuredOutputSchema';
import type { AssistantTxProposal } from '@/services/tx-firewall/txFirewallTypes';

export interface AttachedToken {
  address: string;
  symbol: string;
  name: string;
  price: number | string;
  priceChange: number | string;
  marketCap?: string;
  iconUrl?: string;
}

export interface AttachedMedia {
  uri: string;
  /** Request-only image bytes, never persisted in chat history. */
  dataUrl?: string;
  name?: string;
  type?: string;
  size?: number;
}

export type ChatUIMessage = UIMessage<
  {
    createdAt: number;
    attachedToken?: AttachedToken;
    attachedMedia?: AttachedMedia;
  },
  {
    'card-loading': CardLoadingState;
    'otaku-card': OtakuCard;
    'tx-proposal': AssistantTxProposal;
  }
>;

export interface ToolCallItem {
  id: string;
  toolName: string;
  status: 'calling' | 'success' | 'failed';
  result?: unknown;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  createdAt: number;
  attachedToken?: AttachedToken;
  attachedMedia?: AttachedMedia;
  tools?: ToolCallItem[];
  cardLoading?: CardLoadingState;
  card?: OtakuCard;
  tasksCount?: string;
  duration?: string;
  isStreaming?: boolean;
}

export interface ChatSession {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messages: ChatMessage[];
}
