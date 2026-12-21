import { z } from 'zod';

import {
  studioFeesCardSchema,
  tokenLaunchCardSchema,
  type OtakuCard,
} from '@/features/chat/domain/structuredOutputSchema';
import { apiClient } from '@/services/api/apiClient';
import { Endpoints } from '@/services/api/endpoints';
import {
  assistantTxProposalSchema,
  type AssistantTxProposal,
} from '@/services/tx-firewall/txFirewallTypes';

export type PrepareStudioLaunchRequest = {
  readonly platform?: 'jupiter_studio' | 'bags' | 'pump';
  readonly name: string;
  readonly ticker: string;
  readonly description: string;
  readonly preset?: 'meme' | 'indie' | 'custom';
  readonly quoteToken?: 'USDC' | 'SOL';
  readonly initialMarketCapUsd?: number;
  readonly migrationMarketCapUsd?: number;
  readonly antiSniping?: boolean;
  readonly feeBps?: 100 | 200;
  readonly isLpLocked?: boolean;
  readonly initialBuySol?: number;
  readonly bagsProtocol?: 'meteora' | 'raydium';
  readonly mayhemMode?: boolean;
  readonly websiteUrl?: string;
  readonly twitterUrl?: string;
  readonly telegramUrl?: string;
  readonly imageUrl?: string;
  readonly imageBytesBase64?: string;
  readonly imageContentType?: 'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp';
};

const prepareStudioEnvelopeSchema = z.object({
  success: z.literal(true),
  proposal: assistantTxProposalSchema,
  card: tokenLaunchCardSchema,
  mint: z.string(),
  studioUrl: z.string(),
});

const submitStudioEnvelopeSchema = z.object({
  success: z.literal(true),
  mint: z.string(),
  configKey: z.string(),
  studioUrl: z.string(),
});

const studioFeesQueryEnvelopeSchema = z.object({
  success: z.literal(true),
  card: studioFeesCardSchema,
});

const studioClaimFeesEnvelopeSchema = z.object({
  success: z.literal(true),
  proposal: assistantTxProposalSchema,
  card: studioFeesCardSchema,
});

export async function prepareStudioTokenLaunch(input: PrepareStudioLaunchRequest): Promise<{
  readonly proposal: AssistantTxProposal;
  readonly card: Extract<OtakuCard, { type: 'token_launch' }>;
  readonly mint: string;
  readonly studioUrl: string;
}> {
  return await apiClient.request({
    method: 'POST',
    path: Endpoints.studio.prepare,
    body: input,
    parse: (rawBody) => {
      const parsed = prepareStudioEnvelopeSchema.parse(JSON.parse(rawBody));

      return {
        proposal: parsed.proposal,
        card: parsed.card,
        mint: parsed.mint,
        studioUrl: parsed.studioUrl,
      };
    },
  });
}

export async function submitSignedStudioLaunch(input: {
  readonly signedTransaction: string;
  readonly content?: string;
}): Promise<{
  readonly mint: string;
  readonly configKey: string;
  readonly studioUrl: string;
}> {
  return await apiClient.request({
    method: 'POST',
    path: Endpoints.studio.submit,
    body: input,
    parse: (rawBody) => {
      const parsed = submitStudioEnvelopeSchema.parse(JSON.parse(rawBody));

      return {
        mint: parsed.mint,
        configKey: parsed.configKey,
        studioUrl: parsed.studioUrl,
      };
    },
  });
}

export async function fetchStudioCreatorFees(input: {
  readonly mint?: string;
  readonly poolAddress?: string;
  readonly quoteSymbol?: 'USDC' | 'SOL';
}): Promise<Extract<OtakuCard, { type: 'studio_fees' }>> {
  const query: Record<string, string> = {};

  if (input.mint) {
    query.mint = input.mint;
  }

  if (input.poolAddress) {
    query.poolAddress = input.poolAddress;
  }

  if (input.quoteSymbol) {
    query.quoteSymbol = input.quoteSymbol;
  }

  return await apiClient.request({
    method: 'GET',
    path: Endpoints.studio.fees,
    query,
    parse: (rawBody) => {
      const parsed = studioFeesQueryEnvelopeSchema.parse(JSON.parse(rawBody));

      return parsed.card;
    },
  });
}

export async function prepareClaimStudioCreatorFees(input: {
  readonly mint?: string;
  readonly poolAddress?: string;
  readonly maxQuoteAmount?: number;
  readonly quoteSymbol?: 'USDC' | 'SOL';
}): Promise<{
  readonly proposal: AssistantTxProposal;
  readonly card: Extract<OtakuCard, { type: 'studio_fees' }>;
}> {
  return await apiClient.request({
    method: 'POST',
    path: Endpoints.studio.claimFees,
    body: input,
    parse: (rawBody) => {
      const parsed = studioClaimFeesEnvelopeSchema.parse(JSON.parse(rawBody));

      return {
        proposal: parsed.proposal,
        card: parsed.card,
      };
    },
  });
}
