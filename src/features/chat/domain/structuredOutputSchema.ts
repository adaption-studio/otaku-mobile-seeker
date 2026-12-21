import { z } from 'zod';

import {
  chatDisplayText,
  locateLegacyStructuredEnvelope,
} from '@/services/chat/chatProtocol';

export const chartPointSchema = z.object({
  value: z.number(),
  time: z.number(),
});

export const securityLevelSchema = z.enum([
  'verified',
  'healthy',
  'fair',
  'low',
  'whale',
  'rug',
]);

export const conversationCardSchema = z.object({
  type: z.literal('conversation'),
});

export const tokenOverviewCardSchema = z.object({
  type: z.literal('token_overview'),
  name: z.string(),
  ticker: z.string(),
  mintAddress: z.string(),
  logoUrl: z.string().nullable(),
  priceUsd: z.number().nullable(),
  priceChange24h: z.number().nullable(),
  isVerified: z.boolean().nullable(),
  securityLevel: securityLevelSchema.nullable(),
  securityLabel: z.string().nullable(),
  alert: z.string().nullable(),
  description: z.string().nullable(),
  aiReview: z.string().nullable(),
  marketCapUsd: z.number().nullable(),
  liquidityUsd: z.number().nullable(),
  volume24hUsd: z.number().nullable(),
  dexPaid: z.string().nullable(),
  insidersPct: z.string().nullable(),
  devHoldingsPct: z.string().nullable(),
  top10HoldersPct: z.string().nullable(),
  holderCount: z.string().nullable(),
  audit: z.enum(['pass', 'warn', 'fail']).nullable(),
  websiteUrl: z.string().nullable(),
  twitterUrl: z.string().nullable(),
  telegramUrl: z.string().nullable(),
  chartData: z.array(chartPointSchema).nullable(),
});

export const tokenListItemSchema = z.object({
  name: z.string(),
  ticker: z.string(),
  mintAddress: z.string(),
  logoUrl: z.string().nullable(),
  priceUsd: z.number().nullable(),
  priceChange24h: z.number().nullable(),
  marketCapUsd: z.number().nullable(),
  volume24hUsd: z.number().nullable(),
  isVerified: z.boolean().nullable(),
});

export const tokenListCardSchema = z.object({
  type: z.literal('token_list'),
  title: z.string(),
  category: z.string().nullable(),
  tokens: z.array(tokenListItemSchema),
});

export const comparedTokenSchema = z.object({
  name: z.string(),
  ticker: z.string(),
  mintAddress: z.string(),
  logoUrl: z.string().nullable(),
  priceUsd: z.number().nullable(),
  priceChange24h: z.number().nullable(),
  marketCapUsd: z.number().nullable(),
  volume24hUsd: z.number().nullable(),
  liquidityUsd: z.number().nullable(),
  holderCount: z.string().nullable(),
  audit: z.enum(['pass', 'warn', 'fail']).nullable(),
});

export const tokenComparisonCardSchema = z.object({
  type: z.literal('token_comparison'),
  tokenA: comparedTokenSchema,
  tokenB: comparedTokenSchema,
  winnerTicker: z.string().nullable(),
  verdict: z.string(),
});

export const portfolioSnapshotCardSchema = z.object({
  type: z.literal('portfolio_snapshot'),
  totalValueUsd: z.number(),
  change24hPct: z.number().nullable(),
  allocations: z.array(
    z.object({
      symbol: z.string(),
      mintAddress: z.string(),
      percentage: z.number(),
      valueUsd: z.number(),
      color: z.string(),
    }),
  ),
  topMovers: z.array(
    z.object({
      symbol: z.string(),
      mintAddress: z.string(),
      change24hPct: z.number(),
    }),
  ),
});

export const walletHoldingSchema = z.object({
  symbol: z.string(),
  mintAddress: z.string(),
  logoUrl: z.string().nullable(),
  amount: z.string(),
  valueUsd: z.number(),
});

export const walletPreviewCardSchema = z.object({
  type: z.literal('wallet_preview'),
  address: z.string(),
  domainName: z.string().nullable(),
  totalValueUsd: z.number(),
  solBalance: z.number(),
  holdings: z.array(walletHoldingSchema),
  recentActivity: z.array(
    z.object({
      activityType: z.enum(['buy', 'sell', 'transfer', 'swap', 'other']),
      description: z.string(),
      timeAgo: z.string(),
      signature: z.string().nullable(),
    }),
  ),
});

export const walletTxHistoryCardSchema = z.object({
  type: z.literal('wallet_tx_history'),
  walletAddress: z.string(),
  transactions: z.array(
    z.object({
      signature: z.string(),
      txType: z.string(),
      description: z.string(),
      timestamp: z.number(),
      inputSymbol: z.string().nullable(),
      inputAmount: z.string().nullable(),
      outputSymbol: z.string().nullable(),
      outputAmount: z.string().nullable(),
      status: z.enum(['confirmed', 'failed']),
    }),
  ),
});

export const nftCollectionCardSchema = z.object({
  type: z.literal('nft_collection'),
  name: z.string(),
  collectionSlug: z.string().nullable(),
  bannerUrl: z.string().nullable(),
  iconUrl: z.string().nullable(),
  floorPriceSol: z.number().nullable(),
  floorPriceUsd: z.number().nullable(),
  floorChange24hPct: z.number().nullable(),
  volume24hUsd: z.number().nullable(),
  totalSupply: z.number().nullable(),
});

export const nftAttributeSchema = z.object({
  traitType: z.string(),
  value: z.string(),
});

export const nftItemCardSchema = z.object({
  type: z.literal('nft_item'),
  name: z.string(),
  collectionName: z.string(),
  imageUrl: z.string().nullable(),
  collectionIconUrl: z.string().nullable(),
  mintAddress: z.string(),
  floorPriceSol: z.number().nullable(),
  floorPriceUsd: z.number().nullable(),
  attributes: z.array(nftAttributeSchema).max(12).optional(),
});

export const nftGalleryItemSchema = z.object({
  name: z.string(),
  mintAddress: z.string(),
  imageUrl: z.string().nullable(),
  attributes: z.array(nftAttributeSchema).max(8),
});

export const nftGalleryCardSchema = z.object({
  type: z.literal('nft_gallery'),
  collectionName: z.string(),
  collectionSlug: z.string().nullable(),
  collectionIconUrl: z.string().nullable(),
  floorPriceSol: z.number().nullable(),
  floorPriceUsd: z.number().nullable(),
  page: z.number().int().min(1),
  items: z.array(nftGalleryItemSchema).min(1).max(10),
});

export const swapPreviewCardSchema = z.object({
  type: z.literal('swap_preview'),
  inputMint: z.string(),
  inputSymbol: z.string(),
  inputLogoUrl: z.string().nullable(),
  inputAmount: z.string(),
  outputMint: z.string(),
  outputSymbol: z.string(),
  outputLogoUrl: z.string().nullable(),
  estimatedOutputAmount: z.string(),
  rateLabel: z.string().nullable(),
  slippageBps: z.number(),
  priceImpactPct: z.string().nullable(),
  networkFeeLabel: z.string().nullable(),
  routeLabel: z.string().nullable(),
});

export const predictionMarketCardSchema = z.object({
  type: z.literal('prediction_market'),
  eventId: z.string(),
  title: z.string(),
  imageUrl: z.string().nullable(),
  category: z.string(),
  volumeUsd: z.string(),
  isLive: z.boolean(),
  outcomes: z.array(
    z.object({
      marketId: z.string(),
      name: z.string(),
      probabilityPct: z.number(),
      yesCents: z.number(),
      noCents: z.number(),
    }),
  ),
});

export const perpMarketCardSchema = z.object({
  type: z.literal('perp_market'),
  marketSymbol: z.string(),
  baseSymbol: z.string(),
  logoUrl: z.string().nullable(),
  markPriceUsd: z.number(),
  change24hPct: z.number().nullable(),
  fundingRatePct: z.number().nullable(),
  openInterestUsd: z.number().nullable(),
  maxLeverage: z.number().nullable(),
});

export const transactionReceiptCardSchema = z.object({
  type: z.literal('transaction_receipt'),
  signature: z.string(),
  status: z.enum(['confirmed', 'failed', 'pending']),
  txType: z.string(),
  description: z.string(),
  protocol: z.string().nullable(),
  feeSol: z.number().nullable(),
  timestamp: z.number().nullable(),
  inputSymbol: z.string().nullable(),
  inputAmount: z.string().nullable(),
  outputSymbol: z.string().nullable(),
  outputAmount: z.string().nullable(),
  solscanUrl: z.string().nullable(),
});

export const pnlPositionItemSchema = z.object({
  symbol: z.string(),
  mintAddress: z.string(),
  logoUrl: z.string().nullable(),
  pnlUsd: z.number(),
  pnlPct: z.number().nullable(),
  avgEntryUsd: z.number().nullable(),
  currentPriceUsd: z.number().nullable(),
  holdingValueUsd: z.number(),
});

export const pnlOverviewCardSchema = z.object({
  type: z.literal('pnl_overview'),
  walletAddress: z.string(),
  timeframeLabel: z.string(),
  totalRealizedPnlUsd: z.number(),
  totalUnrealizedPnlUsd: z.number(),
  totalPnlUsd: z.number(),
  winRatePct: z.number().nullable(),
  totalTrades: z.number(),
  topPositions: z.array(pnlPositionItemSchema).max(10),
});

export const tokenLaunchCardSchema = z.object({
  type: z.literal('token_launch'),
  name: z.string(),
  ticker: z.string(),
  description: z.string(),
  platform: z.enum(['jupiter_studio', 'pump', 'bags', 'bonk']),
  preset: z.enum(['meme', 'indie', 'custom']).nullable().optional().default(null),
  mintAddress: z.string().nullable().optional().default(null),
  initialMarketCapUsd: z.number().nullable().optional().default(null),
  migrationMarketCapUsd: z.number().nullable().optional().default(null),
  antiSniping: z.boolean().nullable().optional().default(null),
  feeBps: z.number().nullable().optional().default(null),
  isLpLocked: z.boolean().nullable().optional().default(null),
  studioUrl: z.string().nullable().optional().default(null),
  imageUrl: z.string().nullable(),
  initialBuySol: z.number().nullable(),
  websiteUrl: z.string().nullable(),
  twitterUrl: z.string().nullable(),
  telegramUrl: z.string().nullable(),
  status: z.enum(['preview', 'ready']),
});

export const cardLoadingSchema = z.object({
  cardType: z.enum([
    'token_overview',
    'token_list',
    'token_comparison',
    'portfolio_snapshot',
    'wallet_preview',
    'wallet_tx_history',
    'nft_collection',
    'nft_item',
    'nft_gallery',
    'swap_preview',
    'prediction_market',
    'perp_market',
    'transaction_receipt',
    'pnl_overview',
    'token_launch',
    'social_feed',
    'tweet',
    'limit_order',
    'dca_schedule',
    'limit_orders_list',
    'dca_orders_list',
    'token_cleanup',
    'prediction_positions',
    'perp_positions',
    'studio_fees',
    'yield_opportunities',
    'yield_positions',
    'tx_executed',
    'agent_research',
    'agent_wallet_info',
    'agent_alert',
  ]),
  toolName: z.string(),
  label: z.string(),
  status: z.enum(['loading', 'ready', 'error']),
});

export type CardLoadingState = z.infer<typeof cardLoadingSchema>;

export const socialFeedItemSchema = z.object({
  id: z.string(),
  title: z.string(),
  summary: z.string(),
  author: z.string(),
  source: z.string(),
  url: z.string().nullable(),
  publishedAt: z.string(),
  imageUrl: z.string().nullable(),
  sentiment: z.enum(['bullish', 'bearish', 'neutral']).nullable(),
});

export const socialFeedCardSchema = z.object({
  type: z.literal('social_feed'),
  title: z.string(),
  sourceLabel: z.string(),
  items: z.array(socialFeedItemSchema).max(8),
});

export const tweetCardSchema = z.object({
  type: z.literal('tweet'),
  id: z.string(),
  authorName: z.string(),
  authorHandle: z.string(),
  authorAvatarUrl: z.string().nullable(),
  verified: z.boolean(),
  text: z.string(),
  createdAt: z.string(),
  likes: z.number().nullable(),
  retweets: z.number().nullable(),
  replies: z.number().nullable(),
  tweetUrl: z.string().nullable(),
});

export const limitOrderCardSchema = z.object({
  type: z.literal('limit_order'),
  orderId: z.string().nullable().optional().default(null),
  orderType: z.string(),
  orderKind: z.enum(['single', 'oco', 'otoco']),
  inputSymbol: z.string(),
  inputMint: z.string(),
  outputSymbol: z.string(),
  outputMint: z.string(),
  amount: z.string(),
  totalValueUsd: z.number().nullable(),
  currentPriceUsd: z.number().nullable(),
  targetPriceLabel: z.string(),
  triggerPriceUsd: z.number().nullable().optional().default(null),
  tpPriceUsd: z.number().nullable().optional().default(null),
  slPriceUsd: z.number().nullable().optional().default(null),
  expiresInDays: z.number(),
  requiresTriggerAuth: z.boolean().optional().default(false),
  status: z.enum(['preview', 'ready', 'open']).optional().default('preview'),
});

export const dcaScheduleCardSchema = z.object({
  type: z.literal('dca_schedule'),
  orderId: z.string().nullable().optional().default(null),
  inputSymbol: z.string(),
  inputMint: z.string(),
  outputSymbol: z.string(),
  outputMint: z.string(),
  totalAmount: z.string(),
  orderAmount: z.string(),
  frequency: z.string(),
  intervalSeconds: z.number().int().positive().nullable().optional().default(null),
  totalOrders: z.number(),
  completedOrders: z.number(),
  avgEntryPrice: z.string(),
  nextExecution: z.string(),
  requiresTriggerAuth: z.boolean().optional().default(false),
  status: z.enum(['preview', 'ready', 'active']).optional().default('preview'),
});

export const limitOrdersListItemSchema = z.object({
  orderId: z.string(),
  orderType: z.enum(['single', 'oco', 'otoco']),
  orderState: z.string(),
  inputSymbol: z.string(),
  inputMint: z.string(),
  outputSymbol: z.string(),
  outputMint: z.string(),
  remainingInputRaw: z.string(),
  triggerCondition: z.enum(['above', 'below']).nullable(),
  triggerPriceUsd: z.number().nullable(),
  expiresAtMs: z.number().nullable(),
  fillPercent: z.number().nullable(),
});

export const limitOrdersListCardSchema = z.object({
  type: z.literal('limit_orders_list'),
  title: z.string(),
  walletAddress: z.string(),
  openCount: z.number().int().nonnegative(),
  requiresTriggerAuth: z.boolean().optional().default(false),
  orders: z.array(limitOrdersListItemSchema).max(20),
});

export const dcaOrdersListItemSchema = z.object({
  orderId: z.string(),
  dcaMode: z.enum(['time_based', 'price_conditional']),
  inputSymbol: z.string(),
  inputMint: z.string(),
  outputSymbol: z.string(),
  outputMint: z.string(),
  inputAmountInitialRaw: z.string(),
  amountPerRoundRaw: z.string(),
  frequencyLabel: z.string(),
  roundsFilled: z.number().int().nonnegative(),
  totalRounds: z.number().int().positive(),
  fillPercent: z.number(),
  nextFillAt: z.string().nullable(),
  displayState: z.string(),
});

export const dcaOrdersListCardSchema = z.object({
  type: z.literal('dca_orders_list'),
  title: z.string(),
  walletAddress: z.string(),
  activeCount: z.number().int().nonnegative(),
  requiresTriggerAuth: z.boolean().optional().default(false),
  orders: z.array(dcaOrdersListItemSchema).max(20),
});

export const tokenCleanupAccountSchema = z.object({
  tokenAccount: z.string(),
  mint: z.string(),
  name: z.string(),
  ticker: z.string(),
  logoUrl: z.string().nullable(),
  balanceUi: z.number(),
  rawAmount: z.string(),
  decimals: z.number().int().min(0).max(18),
  usdValue: z.number().nullable(),
  rentSol: z.number(),
  tokenProgram: z.enum(['spl_token', 'token_2022']),
  isEmpty: z.boolean(),
  canBurn: z.boolean(),
  isFrozen: z.boolean(),
  isWrappedSol: z.boolean(),
  ineligibleReason: z.string().nullable(),
});

export const tokenCleanupCardSchema = z.object({
  type: z.literal('token_cleanup'),
  title: z.string(),
  mode: z.enum(['all', 'close_empty', 'burn_and_close']),
  totalAccounts: z.number().int().nonnegative(),
  emptyAccountCount: z.number().int().nonnegative(),
  burnableAccountCount: z.number().int().nonnegative(),
  totalReclaimableSol: z.number().nonnegative(),
  accounts: z.array(tokenCleanupAccountSchema).max(30),
  selectedAccounts: z.array(z.string()).max(48),
  status: z.enum(['select', 'ready']),
});

export const predictionPositionItemSchema = z.object({
  positionPubkey: z.string(),
  marketId: z.string(),
  eventId: z.string().nullable(),
  title: z.string(),
  imageUrl: z.string().nullable(),
  side: z.enum(['yes', 'no']),
  shares: z.string(),
  valueUsd: z.number().nullable(),
  pnlUsd: z.number().nullable(),
  phase: z.enum(['primary', 'secondary', 'resolved', 'cancelled']),
  claimable: z.boolean(),
  claimed: z.boolean(),
  canClose: z.boolean(),
});

export const predictionPositionsCardSchema = z.object({
  type: z.literal('prediction_positions'),
  title: z.string(),
  walletAddress: z.string(),
  totalValueUsd: z.number().nonnegative(),
  totalPnlUsd: z.number(),
  openCount: z.number().int().nonnegative(),
  claimableCount: z.number().int().nonnegative(),
  positions: z.array(predictionPositionItemSchema).max(20),
});

export const perpPositionItemSchema = z.object({
  id: z.string(),
  symbol: z.string(),
  side: z.enum(['long', 'short']),
  sizeBase: z.number().positive(),
  notionalUsd: z.number().nonnegative(),
  entryPrice: z.number().nonnegative(),
  markPrice: z.number().nonnegative(),
  unrealizedPnlUsd: z.number(),
  leverage: z.number().nullable(),
});

export const perpPositionsCardSchema = z.object({
  type: z.literal('perp_positions'),
  title: z.string(),
  walletAddress: z.string(),
  totalNotionalUsd: z.number().nonnegative(),
  totalUnrealizedPnlUsd: z.number(),
  openCount: z.number().int().nonnegative(),
  positions: z.array(perpPositionItemSchema).max(20),
});

export const studioFeesCardSchema = z.object({
  type: z.literal('studio_fees'),
  title: z.string(),
  mintAddress: z.string().nullable(),
  poolAddress: z.string(),
  tokenName: z.string().nullable(),
  tokenSymbol: z.string().nullable(),
  quoteSymbol: z.string(),
  unclaimedRaw: z.string(),
  totalRaw: z.string(),
  unclaimedUi: z.number().nonnegative(),
  totalUi: z.number().nonnegative(),
  canClaim: z.boolean(),
  status: z.enum(['view', 'ready']),
});

export const yieldOpportunityCardItemSchema = z.object({
  id: z.string(),
  name: z.string(),
  providerId: z.string(),
  mechanicsType: z.enum(['staking', 'restaking', 'lending', 'vault', 'liquid-staking', 'other']),
  apyPct: z.number(),
  rateType: z.string(),
  tvlUsd: z.number().nullable(),
  tokenSymbol: z.string(),
  tokenAddress: z.string(),
  tokenLogoUri: z.string().nullable(),
  logoUri: z.string().nullable(),
  canEnter: z.boolean(),
  requiresValidatorSelection: z.boolean(),
  cooldownDays: z.number().nullable(),
  defaultValidatorAddress: z.string().nullable().optional(),
});

export const yieldOpportunitiesCardSchema = z.object({
  type: z.literal('yield_opportunities'),
  title: z.string(),
  subtitle: z.string().nullable(),
  opportunities: z.array(yieldOpportunityCardItemSchema).max(12),
});

export const yieldPositionPendingActionSchema = z.object({
  intent: z.string(),
  type: z.string(),
  passthrough: z.string(),
  amount: z.string().nullable(),
});

export const yieldPositionCardItemSchema = z.object({
  yieldId: z.string(),
  yieldName: z.string(),
  providerId: z.string(),
  balanceType: z.string(),
  amount: z.string(),
  amountUsd: z.number().nullable(),
  apyPct: z.number().nullable(),
  isEarning: z.boolean(),
  availableDate: z.string().nullable(),
  tokenSymbol: z.string(),
  tokenLogoUri: z.string().nullable(),
  validatorAddress: z.string().nullable(),
  validatorName: z.string().nullable(),
  pendingActions: z.array(yieldPositionPendingActionSchema).max(6),
});

export const yieldPositionsCardSchema = z.object({
  type: z.literal('yield_positions'),
  title: z.string(),
  walletAddress: z.string(),
  totalUsd: z.number().nonnegative(),
  positions: z.array(yieldPositionCardItemSchema).max(25),
});

export const txExecutedCardSchema = z.object({
  type: z.literal('tx_executed'),
  actionKind: z.enum(['swap', 'transfer', 'withdraw', 'stake', 'order']),
  title: z.string(),
  txSignature: z.string(),
  status: z.enum(['confirmed', 'submitted', 'failed']),
  inputSymbol: z.string().nullable(),
  inputAmount: z.string().nullable(),
  outputSymbol: z.string().nullable(),
  outputAmount: z.string().nullable(),
  valueUsd: z.number().nullable(),
  slippageBps: z.number().int().nullable(),
  protocol: z.string().nullable(),
  solscanUrl: z.string().nullable(),
  executedAt: z.string(),
});

export const agentResearchSourceSchema = z.object({
  label: z.string(),
  url: z.string().nullable(),
});

export const agentResearchCardSchema = z.object({
  type: z.literal('agent_research'),
  title: z.string(),
  topic: z.string(),
  sentiment: z.enum(['bullish', 'bearish', 'neutral', 'caution']),
  confidence: z.enum(['high', 'medium', 'low']),
  summary: z.string(),
  keyFindings: z.array(z.string()).max(6),
  risks: z.array(z.string()).max(5),
  referencedMints: z.array(z.string()).max(6),
  sources: z.array(agentResearchSourceSchema).max(5),
});

export const agentWalletInfoCardSchema = z.object({
  type: z.literal('agent_wallet_info'),
  agentName: z.string(),
  walletAddress: z.string(),
  status: z.enum(['deploying', 'active', 'stopped', 'failed']),
  totalValueUsd: z.number().nonnegative(),
  solBalance: z.number().nonnegative(),
  holdings: z.array(walletHoldingSchema).max(12),
  watchedWallets: z.array(z.string()).max(10),
  watchedTwitter: z.array(z.string()).max(10),
  lastActiveAt: z.string().nullable(),
});

export const agentAlertCardSchema = z.object({
  type: z.literal('agent_alert'),
  severity: z.enum(['info', 'opportunity', 'warning', 'critical']),
  title: z.string(),
  summary: z.string(),
  triggerSource: z.enum(['wallet_activity', 'twitter_post', 'market_move', 'user_prompt', 'boot']),
  recommendedAction: z.string().nullable(),
  txSignature: z.string().nullable(),
});

export const otakuCardSchema = z.discriminatedUnion('type', [
  conversationCardSchema,
  tokenOverviewCardSchema,
  tokenListCardSchema,
  tokenComparisonCardSchema,
  portfolioSnapshotCardSchema,
  walletPreviewCardSchema,
  walletTxHistoryCardSchema,
  nftCollectionCardSchema,
  nftItemCardSchema,
  nftGalleryCardSchema,
  swapPreviewCardSchema,
  predictionMarketCardSchema,
  perpMarketCardSchema,
  transactionReceiptCardSchema,
  pnlOverviewCardSchema,
  tokenLaunchCardSchema,
  socialFeedCardSchema,
  tweetCardSchema,
  limitOrderCardSchema,
  dcaScheduleCardSchema,
  limitOrdersListCardSchema,
  dcaOrdersListCardSchema,
  tokenCleanupCardSchema,
  predictionPositionsCardSchema,
  perpPositionsCardSchema,
  studioFeesCardSchema,
  yieldOpportunitiesCardSchema,
  yieldPositionsCardSchema,
  txExecutedCardSchema,
  agentResearchCardSchema,
  agentWalletInfoCardSchema,
  agentAlertCardSchema,
]);

export const otakuAgentResponseSchema = z.object({
  content: z.string(),
  card: otakuCardSchema,
});

export type OtakuCard = z.infer<typeof otakuCardSchema>;

export type OtakuAgentResponse = z.infer<typeof otakuAgentResponseSchema>;

export type ParsedOtakuStructuredMessage = {
  readonly content: string;
  readonly card: OtakuCard;
};

/** Legacy v1 structured envelope support so persisted historical chats still render rich cards. */
const legacyTokenSchema = z.object({
  name: z.string(),
  symbol: z.string(),
  address: z.string(),
  iconUrl: z.string().optional().default(''),
  price: z.number().nullable().optional().default(null),
  priceChange: z.number().nullable().optional().default(null),
  marketCap: z.number().nullable().optional().default(null),
  liquidity: z.number().nullable().optional().default(null),
  volume: z.number().nullable().optional().default(null),
  description: z.string().nullable().optional().default(null),
  websiteUrl: z.string().nullable().optional().default(null),
  twitterUrl: z.string().nullable().optional().default(null),
  telegramUrl: z.string().nullable().optional().default(null),
  dexPaid: z.string().nullable().optional().default(null),
  alert: z.string().nullable().optional().default(null),
  devHoldings: z.string().nullable().optional().default(null),
  topHolders: z.string().nullable().optional().default(null),
  holderCount: z.string().nullable().optional().default(null),
  audit: z.enum(['pass', 'warn']).nullable().optional().default(null),
  insiders: z.string().nullable().optional().default(null),
  chartData: z.array(chartPointSchema).nullable().optional().default(null),
});

const legacyEnvelopeSchema = z.object({
  type: z.enum(['chat', 'token_info', 'token_list']),
  content: z.string(),
  token: legacyTokenSchema.nullable().optional(),
  tokens: z
    .array(
      z.object({
        name: z.string(),
        symbol: z.string(),
        address: z.string(),
        iconUrl: z.string().optional().default(''),
        price: z.number().nullable().optional().default(null),
        priceChange: z.number().nullable().optional().default(null),
        marketCap: z.number().nullable().optional().default(null),
        volume: z.number().nullable().optional().default(null),
      }),
    )
    .nullable()
    .optional(),
});

/** OWASP A05/A08: strictly accept only HTTPS URLs for external links and card media. */
export function safeHttpsUrl(raw: string | null | undefined): string | undefined {
  if (raw === null || raw === undefined) {
    return undefined;
  }

  const trimmed = raw.trim();

  if (!trimmed.startsWith('https://')) {
    return undefined;
  }

  try {
    const url = new URL(trimmed);

    return url.protocol === 'https:' ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}

function joinProseBlocks(leadingProse: string, bodyContent: string): string {
  const lead = leadingProse.trim();
  const body = bodyContent.trim();

  if (lead.length > 0 && body.length > 0) {
    return `${lead}\n\n${body}`;
  }

  return body.length > 0 ? bodyContent : lead;
}

/**
 * Escapes standalone approximation tildes (`~3.9%`, `~$59.85`, `~+12%`) outside
 * inline/fenced code spans so C++ `md4c` never misinterprets pairs of `~` prices
 * in the same paragraph as single-tilde strikethrough (`~...~`), while preserving
 * GFM `~~strikethrough~~` and code blocks verbatim.
 */
export function escapeApproxTildesForMarkdown(markdown: string): string {
  if (!markdown.includes('~')) {
    return markdown;
  }

  let out = '';
  let inFence = false;
  let inInlineCode = false;
  let idx = 0;

  while (idx < markdown.length) {
    if (!inInlineCode && markdown.startsWith('```', idx)) {
      inFence = !inFence;
      out += '```';
      idx += 3;
      continue;
    }

    const ch = markdown.charAt(idx);

    if (!inFence && ch === '`') {
      inInlineCode = !inInlineCode;
      out += ch;
      idx += 1;
      continue;
    }

    if (!inFence && !inInlineCode && ch === '~') {
      const prev = idx > 0 ? markdown.charAt(idx - 1) : '';
      const next = idx + 1 < markdown.length ? markdown.charAt(idx + 1) : '';
      const afterNext = idx + 2 < markdown.length ? markdown.charAt(idx + 2) : '';

      const isDoubleTilde = prev === '~' || next === '~';
      const isAlreadyEscaped = prev === '\\';

      const isApproxNumber =
        /\d/u.test(next)
        || ((next === '$' || next === '+' || next === '-') && /\d/u.test(afterNext));

      if (!isDoubleTilde && !isAlreadyEscaped && isApproxNumber) {
        out += '\\~';
        idx += 1;
        continue;
      }
    }

    out += ch;
    idx += 1;
  }

  return out;
}

const GFM_TABLE_SEPARATOR_PATTERN = /\|\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)+\|/u;

/**
 * Normalizes collapsed or unseparated GFM tables emitted by LLMs (e.g.
 * `pick one: | Col1 | Col2 | |---|---| | A | B || C | D |`) into valid
 * blank-line-separated multi-line GFM tables so `md4c` renders native tables
 * instead of raw pipe walls. Skips fenced code blocks verbatim.
 */
export function normalizeMarkdownTables(markdown: string): string {
  if (!markdown.includes('|')) {
    return markdown;
  }

  const lines = markdown.split('\n');
  const out: string[] = [];
  let inFence = false;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i] ?? '';
    const trimmed = line.trim();

    if (trimmed.startsWith('```')) {
      inFence = !inFence;
      out.push(line);
      continue;
    }

    if (inFence) {
      out.push(line);
      continue;
    }

    // Case 1: Inline collapsed table on a single line containing a GFM separator row.
    const sepMatch = GFM_TABLE_SEPARATOR_PATTERN.exec(line);

    if (sepMatch !== null && !/^\s*\|[\s:|-]+\|\s*$/u.test(line)) {
      const sepStart = sepMatch.index;
      const sepText = sepMatch[0].trim();
      const beforeSep = line.slice(0, sepStart);
      const afterSep = line.slice(sepStart + sepMatch[0].length);

      const firstPipe = beforeSep.indexOf('|');

      if (firstPipe !== -1) {
        const prosePrefix = beforeSep.slice(0, firstPipe).trimEnd();
        const headerRow = beforeSep.slice(firstPipe).trim();

        if (prosePrefix.length > 0) {
          out.push(prosePrefix);
          out.push('');
        } else if (out.length > 0 && (out[out.length - 1] ?? '').trim().length > 0) {
          out.push('');
        }

        out.push(headerRow);
        out.push(sepText);

        const bodyTrimmed = afterSep.trim();

        if (bodyTrimmed.length > 0) {
          const normalizedBody = bodyTrimmed
            .replace(/\|\s*\|(?=\s*[^|\s])/gu, '|\n|')
            .split('\n')
            .map((row) => {
              const cleanRow = row.trim();

              if (!cleanRow) {
                return '';
              }

              const withLeading = cleanRow.startsWith('|') ? cleanRow : `| ${cleanRow}`;

              return withLeading.endsWith('|') ? withLeading : `${withLeading} |`;
            })
            .filter((row) => row.length > 0);

          out.push(...normalizedBody);
        }

        continue;
      }
    }

    // Case 2: Standard multi-line GFM table missing a preceding blank line.
    const nextLine = i + 1 < lines.length ? (lines[i + 1] ?? '') : '';

    const isTableHeader =
      trimmed.startsWith('|')
      && trimmed.endsWith('|')
      && /^\s*\|[\s:|-]+\|\s*$/u.test(nextLine);

    if (isTableHeader && out.length > 0 && (out[out.length - 1] ?? '').trim().length > 0) {
      out.push('');
    }

    out.push(line);
  }

  return out.join('\n');
}

function extractLastBalancedJsonObject(raw: string): string | null {
  let depth = 0;
  let inString = false;
  let escaped = false;
  let startIndex = -1;
  let lastValid: string | null = null;

  for (let idx = 0; idx < raw.length; idx += 1) {
    const ch = raw[idx];

    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }

      continue;
    }

    if (ch === '"') {
      inString = true;
    } else if (ch === '{') {
      if (depth === 0) {
        startIndex = idx;
      }

      depth += 1;
    } else if (ch === '}') {
      if (depth > 0) {
        depth -= 1;

        if (depth === 0 && startIndex !== -1) {
          lastValid = raw.slice(startIndex, idx + 1);
          startIndex = -1;
        }
      }
    }
  }

  return lastValid;
}

function parseRawJsonCandidate(cleaned: string): string {
  try {
    JSON.parse(cleaned);

    return cleaned;
  } catch {
    const extracted = extractLastBalancedJsonObject(cleaned);

    if (extracted !== null && extracted !== cleaned) {
      return extracted;
    }

    return cleaned;
  }
}

/**
 * Decodes AI SDK v7 assistant text (pure Markdown first, plus transparent backwards-compatible
 * unwrapping of legacy or multi-step embedded `{ content, card }` JSON envelopes).
 */
export function parseOtakuStructuredMessage(
  rawText: string,
  isStreaming: boolean,
): ParsedOtakuStructuredMessage {
  const located = locateLegacyStructuredEnvelope(rawText);

  if (located === null) {
    return {
      content: chatDisplayText(rawText),
      card: { type: 'conversation' },
    };
  }

  if (isStreaming) {
    return {
      content: chatDisplayText(rawText),
      card: { type: 'conversation' },
    };
  }

  try {
    const rawObject: unknown = JSON.parse(parseRawJsonCandidate(located.jsonSlice));
    const unified = otakuAgentResponseSchema.safeParse(rawObject);

    if (unified.success) {
      return {
        content: joinProseBlocks(located.leadingProse, unified.data.content),
        card: unified.data.card,
      };
    }

    const legacy = legacyEnvelopeSchema.safeParse(rawObject);

    if (legacy.success) {
      const mergedLegacyContent = joinProseBlocks(located.leadingProse, legacy.data.content);

      if (legacy.data.type === 'token_info' && legacy.data.token !== null && legacy.data.token !== undefined) {
        const t = legacy.data.token;

        return {
          content: mergedLegacyContent,
          card: {
            type: 'token_overview',
            name: t.name,
            ticker: t.symbol,
            mintAddress: t.address,
            logoUrl: t.iconUrl || null,
            priceUsd: t.price,
            priceChange24h: t.priceChange,
            isVerified: t.audit === 'pass',
            securityLevel: t.audit === 'warn' ? 'low' : t.audit === 'pass' ? 'healthy' : null,
            securityLabel: t.audit === 'pass' ? 'Verified Audit' : t.audit === 'warn' ? 'Caution' : null,
            alert: t.alert,
            description: t.description,
            aiReview: null,
            marketCapUsd: t.marketCap,
            liquidityUsd: t.liquidity,
            volume24hUsd: t.volume,
            dexPaid: t.dexPaid,
            insidersPct: t.insiders,
            devHoldingsPct: t.devHoldings,
            top10HoldersPct: t.topHolders,
            holderCount: t.holderCount,
            audit: t.audit,
            websiteUrl: t.websiteUrl,
            twitterUrl: t.twitterUrl,
            telegramUrl: t.telegramUrl,
            chartData: t.chartData,
          },
        };
      }

      if (legacy.data.type === 'token_list' && legacy.data.tokens !== null && legacy.data.tokens !== undefined) {
        return {
          content: mergedLegacyContent,
          card: {
            type: 'token_list',
            title: 'Solana Tokens',
            category: null,
            tokens: legacy.data.tokens.map((item) => ({
              name: item.name,
              ticker: item.symbol,
              mintAddress: item.address,
              logoUrl: item.iconUrl || null,
              priceUsd: item.price,
              priceChange24h: item.priceChange,
              marketCapUsd: item.marketCap,
              volume24hUsd: item.volume,
              isVerified: null,
            })),
          },
        };
      }

      return {
        content: mergedLegacyContent,
        card: { type: 'conversation' },
      };
    }

    console.warn('[structuredOutputSchema] Unrecognized structured response payload.');
  } catch (cause) {
    console.warn('[structuredOutputSchema] Failed to parse structured JSON response:', cause);
  }

  return {
    content: chatDisplayText(rawText) || rawText,
    card: { type: 'conversation' },
  };
}
