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
  name?: string;
  type?: string;
  size?: number;
}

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
