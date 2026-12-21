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

export type AttachedMediaKind = 'image' | 'video' | 'document';

export interface AttachedMediaFrame {
  dataUrl: string;
  mediaType: string;
  timestampMs?: number;
}

export interface AttachedMedia {
  uri: string;
  kind?: AttachedMediaKind;
  /** Request-only payload bytes, never persisted in chat history. */
  dataUrl?: string;
  /** Request-only extracted video keyframes for multimodal vision analysis. */
  frames?: AttachedMediaFrame[];
  /** Optional preview thumbnail URI or data URL for video clips. */
  thumbnailUri?: string;
  name?: string;
  type?: string;
  size?: number;
  durationMs?: number;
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
