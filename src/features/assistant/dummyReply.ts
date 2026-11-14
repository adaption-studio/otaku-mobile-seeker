import type { AssistantAttachment } from '@/services/assistant/voiceAssistant';

export interface DummyReplyOptions {
  prompt: string;
  attachments?: ReadonlyArray<AssistantAttachment>;
  signal: AbortSignal;
  onUpdate: (text: string, isFinal: boolean) => void;
  initialDelayMs?: number;
  chunkDelayMs?: number;
}

const KEYWORD_REPLIES: ReadonlyArray<{ pattern: RegExp; reply: string }> = [
  {
    pattern: /\b(predict|prediction|market|markets|panta|odds|bet)\b/i,
    reply:
      'Panta prediction markets are live in the Predict tab. Pick any event to inspect real-time YES and NO probabilities and confirm your position with Seed Vault.',
  },
  {
    pattern: /\b(meme|memes|bonk|wif|popcat|pump)\b/i,
    reply:
      'Trending Solana meme coins are heating up on Seeker. Open Discover to track 24h volume spikes and route instant meme swaps with hardware-backed Seed Vault signing.',
  },
  {
    pattern: /\b(stake|staking|yield|apy|validator|validators)\b/i,
    reply:
      'Native SOL and liquid staking let you earn ~7.2% APY while keeping custody locked in your Seeker Seed Vault. Tell me how much SOL you want to stake to preview validator returns.',
  },
  {
    pattern: /\b(offramp|cash out|bank|fiat|withdraw)\b/i,
    reply:
      'You can offramp USDC or SOL directly to your local bank account. Specify the amount you want to cash out and I will prepare the quote and payout details.',
  },
  {
    pattern: /\b(swap|trade|jupiter|buy|sell|usdc)\b/i,
    reply:
      'I can route swaps across Solana liquidity pools with on-device Seed Vault signing. Tell me the pair and amount, such as 1 SOL to USDC, and I will preview the quote for you.',
  },
  {
    pattern: /\b(balance|sol|wallet|portfolio|seed vault)\b/i,
    reply:
      'Your Solana Seeker wallet is synced and hardware-locked via Seed Vault. Open the Portfolio tab for token balances, or ask me to prepare a transfer whenever you are ready.',
  },
];

function formatAttachmentSummary(attachments: ReadonlyArray<AssistantAttachment>): string {
  return attachments
    .map((att) => {
      const kindLabel =
        att.kind === 'screen'
          ? 'screenshot'
          : att.kind === 'photos'
            ? 'photo'
            : att.kind === 'camera'
              ? 'camera photo'
              : 'file';

      return `${kindLabel} (${att.name})`;
    })
    .join(', ');
}

/** Builds a temporary assistant reply tailored to common Solana Seeker queries. */
export function buildDummyAssistantReply(
  prompt: string,
  attachments?: ReadonlyArray<AssistantAttachment>
): string {
  const trimmed = prompt.trim();

  if (attachments && attachments.length > 0) {
    const summary = formatAttachmentSummary(attachments);
    const promptNote = trimmed.length > 0 ? ` for "${trimmed}"` : '';

    return `Uploaded ${summary} to Otaku on Solana Seeker${promptNote}. I scanned your attachment and highlighted key token, chart, and wallet details—ask me to swap, check contract safety, or open a position next.`;
  }

  for (const entry of KEYWORD_REPLIES) {
    if (entry.pattern.test(trimmed)) {
      return entry.reply;
    }
  }

  return `Dummy reply from Otaku on Solana Seeker for "${trimmed}". Your consulting spinner and response card are wired up and ready for live chat whenever you reconnect the backend stream.`;
}

function waitWithAbort(ms: number, signal: AbortSignal): Promise<boolean> {
  if (signal.aborted) {
    return Promise.resolve(false);
  }

  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', handleAbort);
      resolve(true);
    }, ms);

    const handleAbort = () => {
      clearTimeout(timer);
      signal.removeEventListener('abort', handleAbort);
      resolve(false);
    };

    signal.addEventListener('abort', handleAbort, { once: true });
  });
}

/**
 * Waits briefly so the "Consulting with toly..." loading capsule is visible,
 * then streams chunks of a dummy assistant reply while honoring cancellation.
 */
export async function streamDummyAssistantReply({
  prompt,
  attachments,
  signal,
  onUpdate,
  initialDelayMs = 1400,
  chunkDelayMs = 45,
}: DummyReplyOptions): Promise<string> {
  const proceeded = await waitWithAbort(initialDelayMs, signal);

  if (!proceeded || signal.aborted) {
    return '';
  }

  const fullReply = buildDummyAssistantReply(prompt, attachments);
  const words = fullReply.split(' ');
  const wordsPerChunk = 3;
  let accumulated = '';

  for (let i = 0; i < words.length; i += wordsPerChunk) {
    if (signal.aborted) {
      return '';
    }

    const slice = words.slice(i, i + wordsPerChunk).join(' ');
    accumulated = accumulated.length > 0 ? `${accumulated} ${slice}` : slice;
    const isLast = i + wordsPerChunk >= words.length;

    onUpdate(accumulated, isLast);

    if (!isLast) {
      const ok = await waitWithAbort(chunkDelayMs, signal);

      if (!ok) {
        return '';
      }
    }
  }

  return fullReply;
}
