import {
  parseJsonEventStream,
  readUIMessageStream,
  uiMessageChunkSchema,
  type UIMessageChunk,
} from 'ai';

import {
  cardLoadingSchema,
  otakuCardSchema,
  parseOtakuStructuredMessage,
  type CardLoadingState,
  type OtakuCard,
} from '@/features/chat/domain/structuredOutputSchema';
import type { ChatUIMessage } from '@/features/chat/domain/chatTypes';
import { chatMessageText } from '@/services/chat/chatProtocol';
import {
  type AssistantTxProposal,
  assistantTxProposalSchema,
} from '@/services/tx-firewall/txFirewallTypes';

export type ConsumeAssistantUIMessageStreamInput = {
  readonly stream: ReadableStream<Uint8Array>;
  readonly onCardLoading?: (loading: CardLoadingState) => void;
  readonly onTxProposal?: (proposal: AssistantTxProposal) => void;
  readonly onUpdate: (text: string, isFinal: boolean, card?: OtakuCard) => void;
};

const STREAM_FLUSH_MS = 16;

/**
 * Consumes an AI SDK UI SSE byte stream (`createUIMessageStreamResponse`) using
 * the official AI SDK `parseJsonEventStream` + `uiMessageChunkSchema` + `readUIMessageStream`
 * pipeline (identical to `DefaultChatTransport` & `useChat`), dispatching custom data
 * parts (`data-card-loading`, `data-otaku-card`, transient `data-tx-proposal`) at 0ms
 * and frame-pacing text updates at 16ms (60fps).
 */
export async function consumeAssistantUIMessageStream(
  input: ConsumeAssistantUIMessageStreamInput,
): Promise<{
  readonly finalText: string;
  readonly rawText: string;
  readonly finalCard: OtakuCard | undefined;
  readonly lastMessage: ChatUIMessage | undefined;
}> {
  let rawAccumulated = '';
  let latestVisible = '';
  let streamedCard: OtakuCard | undefined;
  let lastUiMessage: ChatUIMessage | undefined;
  let lastEmitMs = 0;
  let pendingTimer: ReturnType<typeof setTimeout> | null = null;

  const flushVisibleText = () => {
    if (pendingTimer !== null) {
      clearTimeout(pendingTimer);
      pendingTimer = null;
    }

    lastEmitMs = Date.now();
    input.onUpdate(latestVisible, false);
  };

  const scheduleTextFlush = () => {
    const elapsed = Date.now() - lastEmitMs;

    if (elapsed >= STREAM_FLUSH_MS) {
      flushVisibleText();

      return;
    }

    if (pendingTimer === null) {
      pendingTimer = setTimeout(() => {
        flushVisibleText();
      }, STREAM_FLUSH_MS - elapsed);
    }
  };

  const chunkStream = parseJsonEventStream({
    stream: input.stream,
    schema: uiMessageChunkSchema,
  }).pipeThrough(
    new TransformStream<
      { readonly success: true; readonly value: UIMessageChunk } | { readonly success: false; readonly error: Error },
      UIMessageChunk
    >({
      transform(parsed, controller) {
        if (!parsed.success) {
          return;
        }

        const chunk = parsed.value;

        if (chunk.type === 'data-tx-proposal') {
          const proposal = assistantTxProposalSchema.safeParse(chunk.data);

          if (proposal.success) {
            input.onTxProposal?.(proposal.data);
          }
        } else if (chunk.type === 'data-card-loading') {
          const loading = cardLoadingSchema.safeParse(chunk.data);

          if (loading.success) {
            input.onCardLoading?.(loading.data);
          }
        } else if (chunk.type === 'data-otaku-card') {
          const card = otakuCardSchema.safeParse(chunk.data);

          if (card.success) {
            streamedCard = card.data;

            if (pendingTimer !== null) {
              clearTimeout(pendingTimer);
              pendingTimer = null;
            }

            lastEmitMs = Date.now();
            input.onUpdate(latestVisible, false, streamedCard);
          }
        }

        controller.enqueue(chunk);
      },
    }),
  );

  for await (const uiMessage of readUIMessageStream<ChatUIMessage>({
    stream: chunkStream,
    onError: (streamErr) => {
      console.warn('[assistantChatStream] UIMessage stream error:', streamErr);
    },
  })) {
    lastUiMessage = uiMessage;
    rawAccumulated = chatMessageText(uiMessage);
    const partial = parseOtakuStructuredMessage(rawAccumulated, true);

    if (partial.content.length > 0 && partial.content !== latestVisible) {
      latestVisible = partial.content;
      scheduleTextFlush();
    }
  }

  if (pendingTimer !== null) {
    clearTimeout(pendingTimer);
    pendingTimer = null;
  }

  const completed = parseOtakuStructuredMessage(rawAccumulated, false);
  const finalText = completed.content || latestVisible;
  const finalCard = streamedCard ?? completed.card;

  input.onUpdate(finalText, true, finalCard);

  return {
    finalText,
    rawText: rawAccumulated,
    finalCard,
    lastMessage: lastUiMessage,
  };
}
