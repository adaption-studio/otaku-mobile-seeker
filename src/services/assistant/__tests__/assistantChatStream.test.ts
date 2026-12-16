import { createUIMessageStream, createUIMessageStreamResponse } from 'ai';
import { describe, expect, test } from 'bun:test';

import type { ChatUIMessage } from '@/features/chat/domain/chatTypes';
import type { CardLoadingState, OtakuCard } from '@/features/chat/domain/structuredOutputSchema';
import type { AssistantTxProposal } from '@/services/tx-firewall/txFirewallTypes';

import { consumeAssistantUIMessageStream } from '../consumeAssistantUIMessageStream';

describe('consumeAssistantUIMessageStream (official AI SDK v7 UIMessageStream protocol)', () => {
  test('reconciles data-card-loading, data-otaku-card IDs, transient data-tx-proposal, and streamed Output.object JSON', async () => {
    const stream = createUIMessageStream<ChatUIMessage>({
      execute: ({ writer }) => {
        writer.write({ type: 'start', messageId: 'msg_official_1' });

        writer.write({
          type: 'data-card-loading',
          id: 'otaku-card-loading',
          data: {
            cardType: 'token_launch',
            toolName: 'prepareTokenLaunch',
            label: 'Preparing Jupiter Studio launch...',
            status: 'loading',
          },
        });

        writer.write({
          type: 'data-tx-proposal',
          id: 'prop_launch_1',
          transient: true,
          data: {
            id: 'prop_launch_1',
            kind: 'token_launch',
            transactionBase64: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=',
            advisoryTitle: 'Launch Otaku Coin ($OTAKU) on Jupiter Studio',
            submitMode: 'jupiter_studio',
            studioMeta: {
              mint: 'So11111111111111111111111111111111111111112',
              content: 'Non-custodial AI launch',
            },
          },
        });

        writer.write({
          type: 'data-otaku-card',
          id: 'otaku-card',
          data: {
            type: 'token_launch',
            name: 'Otaku Coin',
            ticker: 'OTAKU',
            description: 'Initial preview',
            platform: 'jupiter_studio',
            preset: 'meme',
            mintAddress: 'So11111111111111111111111111111111111111112',
            initialMarketCapUsd: 16000,
            migrationMarketCapUsd: 69000,
            antiSniping: true,
            feeBps: 100,
            isLpLocked: true,
            studioUrl: 'https://jup.ag/studio/So11111111111111111111111111111111111111112',
            imageUrl: null,
            initialBuySol: null,
            websiteUrl: null,
            twitterUrl: null,
            telegramUrl: null,
            status: 'preview',
          },
        });

        // Reconcile same ID in-place (status -> ready)
        writer.write({
          type: 'data-otaku-card',
          id: 'otaku-card',
          data: {
            type: 'token_launch',
            name: 'Otaku Coin',
            ticker: 'OTAKU',
            description: 'Non-custodial AI launch',
            platform: 'jupiter_studio',
            preset: 'meme',
            mintAddress: 'So11111111111111111111111111111111111111112',
            initialMarketCapUsd: 16000,
            migrationMarketCapUsd: 69000,
            antiSniping: true,
            feeBps: 100,
            isLpLocked: true,
            studioUrl: 'https://jup.ag/studio/So11111111111111111111111111111111111111112',
            imageUrl: null,
            initialBuySol: null,
            websiteUrl: null,
            twitterUrl: null,
            telegramUrl: null,
            status: 'ready',
          },
        });

        writer.write({
          type: 'data-card-loading',
          id: 'otaku-card-loading',
          data: {
            cardType: 'token_launch',
            toolName: 'ready',
            label: 'Ready',
            status: 'ready',
          },
        });

        writer.write({ type: 'text-start', id: 'txt_1' });
        writer.write({
          type: 'text-delta',
          id: 'txt_1',
          delta: '{"content":"I\'ve prepared the transaction for you. ',
        });
        writer.write({
          type: 'text-delta',
          id: 'txt_1',
          delta: 'Tap Review & Approve on your screen to verify and sign.","card":{"type":"conversation"}}',
        });
        writer.write({ type: 'text-end', id: 'txt_1' });
        writer.write({ type: 'finish' });
      },
    });

    const sseResponse = createUIMessageStreamResponse({ stream });
    const bodyStream = sseResponse.body;

    expect(bodyStream !== null).toBe(true);

    if (bodyStream === null) {
      return;
    }

    const loadingStates: CardLoadingState[] = [];
    const proposals: AssistantTxProposal[] = [];
    const updates: Array<{ text: string; isFinal: boolean; card?: OtakuCard }> = [];

    const consumed = await consumeAssistantUIMessageStream({
      stream: bodyStream,
      onCardLoading: (state) => {
        loadingStates.push(state);
      },
      onTxProposal: (proposal) => {
        proposals.push(proposal);
      },
      onUpdate: (text, isFinal, card) => {
        updates.push({ text, isFinal, card });
      },
    });

    expect(loadingStates).toHaveLength(2);
    expect(loadingStates[0]?.status).toBe('loading');
    expect(loadingStates[1]?.status).toBe('ready');

    expect(proposals).toHaveLength(1);
    expect(proposals[0]?.id).toBe('prop_launch_1');
    expect(proposals[0]?.submitMode).toBe('jupiter_studio');

    expect(consumed.finalText).toBe(
      "I've prepared the transaction for you. Tap Review & Approve on your screen to verify and sign.",
    );
    expect(consumed.finalCard?.type).toBe('token_launch');

    if (consumed.finalCard?.type === 'token_launch') {
      expect(consumed.finalCard.status).toBe('ready');
      expect(consumed.finalCard.description).toBe('Non-custodial AI launch');
    }

    // Verify readUIMessageStream ID reconciliation: only ONE data-otaku-card part and ZERO transient data-tx-proposal parts
    const assembledParts = consumed.lastMessage?.parts ?? [];
    const cardParts = assembledParts.filter((p) => p.type === 'data-otaku-card');
    const proposalParts = assembledParts.filter((p) => p.type === 'data-tx-proposal');

    expect(cardParts).toHaveLength(1);
    expect(proposalParts).toHaveLength(0);
    expect(updates[updates.length - 1]?.isFinal).toBe(true);
  });
});
