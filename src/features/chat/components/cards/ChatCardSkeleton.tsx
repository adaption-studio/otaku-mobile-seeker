import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/design/components/AppText';
import {
  SKELETON_CARD_BONE_COLOR,
  SkeletonWaveGroup,
  useSkeletonClock,
} from '@/design/components/useSkeletonPulse';
import type { CardLoadingState, OtakuCard } from '@/features/chat/domain/structuredOutputSchema';

import { ChatCardSurface } from './CardPrimitives';

export type LoadingCardType = Exclude<OtakuCard['type'], 'conversation'>;

type ChatCardSkeletonProps = {
  readonly cardType: LoadingCardType;
  readonly label?: string;
};

const TOOL_CARD_LOADING_MAP = new Map<
  string,
  { readonly cardType: LoadingCardType; readonly label: string }
>([
  ['searchTokens', { cardType: 'token_list', label: 'Searching Solana tokens...' }],
  ['searchTokensByDex', { cardType: 'token_list', label: 'Scanning Solana DEX pools...' }],
  ['getMarketData', { cardType: 'token_list', label: 'Fetching live market data...' }],
  ['getTokenOverview', { cardType: 'token_overview', label: 'Loading token metrics & chart...' }],
  ['getTokenDetails', { cardType: 'token_overview', label: 'Analyzing token metrics...' }],
  ['analyzeToken', { cardType: 'token_overview', label: 'Analyzing token metrics...' }],
  ['checkTokenSafety', { cardType: 'token_overview', label: 'Running on-chain safety audit...' }],
  ['rugCheckToken', { cardType: 'token_overview', label: 'Running security & holder checks...' }],
  ['getTokenSecurity', { cardType: 'token_overview', label: 'Checking token security...' }],
  ['compareTokens', { cardType: 'token_comparison', label: 'Comparing tokens...' }],
  ['getTrendingTokens', { cardType: 'token_list', label: 'Fetching trending Solana tokens...' }],
  ['discoverTokens', { cardType: 'token_list', label: 'Discovering tokens...' }],
  ['filterTokens', { cardType: 'token_list', label: 'Filtering tokens...' }],
  ['getTopGainers', { cardType: 'token_list', label: 'Loading top gainers...' }],
  ['getNewPools', { cardType: 'token_list', label: 'Scanning new pools...' }],
  ['analyzeWallet', { cardType: 'wallet_preview', label: 'Inspecting wallet portfolio...' }],
  ['resolveSolanaDomain', { cardType: 'wallet_preview', label: 'Resolving .sol domain...' }],
  ['getPortfolio', { cardType: 'portfolio_snapshot', label: 'Loading portfolio holdings...' }],
  ['getWalletBalance', { cardType: 'portfolio_snapshot', label: 'Checking wallet balances...' }],
  ['getWalletSnapshot', { cardType: 'portfolio_snapshot', label: 'Loading wallet snapshot...' }],
  ['inspectWallet', { cardType: 'wallet_preview', label: 'Inspecting wallet...' }],
  ['getWalletOverview', { cardType: 'wallet_preview', label: 'Loading wallet preview...' }],
  ['getWalletTransactionHistory', { cardType: 'wallet_tx_history', label: 'Reading recent transactions...' }],
  ['getWalletTransactions', { cardType: 'wallet_tx_history', label: 'Fetching wallet activity...' }],
  ['getTransactionHistory', { cardType: 'wallet_tx_history', label: 'Loading transaction history...' }],
  ['getTokenPnl', { cardType: 'pnl_overview', label: 'Calculating wallet PnL...' }],
  ['getWalletPnl', { cardType: 'pnl_overview', label: 'Calculating realized & unrealized PnL...' }],
  ['quoteSwap', { cardType: 'swap_preview', label: 'Fetching best Jupiter swap route...' }],
  ['getSwapQuote', { cardType: 'swap_preview', label: 'Fetching best Jupiter route...' }],
  ['prepareSwapTransaction', { cardType: 'swap_preview', label: 'Preparing swap transaction...' }],
  ['previewLimitOrder', { cardType: 'limit_order', label: 'Preparing limit order preview...' }],
  ['prepareCreateLimitOrder', { cardType: 'limit_order', label: 'Preparing Jupiter Trigger limit order...' }],
  ['prepareLimitOrder', { cardType: 'limit_order', label: 'Preparing limit order...' }],
  ['getLimitOrders', { cardType: 'limit_orders_list', label: 'Loading limit orders...' }],
  ['getOpenLimitOrders', { cardType: 'limit_orders_list', label: 'Loading Jupiter Trigger limit orders...' }],
  ['prepareCancelLimitOrder', { cardType: 'limit_orders_list', label: 'Preparing limit order cancellation...' }],
  ['previewDcaSchedule', { cardType: 'dca_schedule', label: 'Preparing DCA schedule preview...' }],
  ['prepareCreateDcaOrder', { cardType: 'dca_schedule', label: 'Preparing Jupiter Trigger DCA schedule...' }],
  ['prepareDcaOrder', { cardType: 'dca_schedule', label: 'Preparing DCA schedule...' }],
  ['getDcaOrders', { cardType: 'dca_orders_list', label: 'Loading DCA schedules...' }],
  ['getActiveDcaOrders', { cardType: 'dca_orders_list', label: 'Loading active DCA schedules...' }],
  ['prepareCancelDcaOrder', { cardType: 'dca_orders_list', label: 'Preparing DCA cancellation...' }],
  ['previewTokenLaunch', { cardType: 'token_launch', label: 'Preparing token launch preview...' }],
  ['prepareTokenLaunch', { cardType: 'token_launch', label: 'Preparing Jupiter Studio launch...' }],
  ['launchToken', { cardType: 'token_launch', label: 'Preparing token launch...' }],
  ['searchPredictionMarkets', { cardType: 'prediction_market', label: 'Checking live prediction odds...' }],
  ['getPredictionMarkets', { cardType: 'prediction_market', label: 'Loading prediction markets...' }],
  ['preparePredictionOrder', { cardType: 'prediction_market', label: 'Preparing prediction order...' }],
  ['getMyPredictionPositions', { cardType: 'prediction_positions', label: 'Loading prediction positions...' }],
  ['prepareClosePredictionPosition', { cardType: 'prediction_positions', label: 'Preparing prediction exit...' }],
  ['prepareClaimPredictionWinnings', { cardType: 'prediction_positions', label: 'Preparing winnings claim...' }],
  ['getPerpMarkets', { cardType: 'perp_market', label: 'Reading Phoenix perp markets...' }],
  ['getPerpPositions', { cardType: 'perp_positions', label: 'Loading perp positions...' }],
  ['getMyPerpPositions', { cardType: 'perp_positions', label: 'Loading Phoenix perp positions...' }],
  ['prepareClosePerpPosition', { cardType: 'perp_positions', label: 'Preparing perp close order...' }],
  ['preparePerpOrder', { cardType: 'perp_market', label: 'Preparing perp order...' }],
  ['getStudioCreatorFees', { cardType: 'studio_fees', label: 'Checking Jupiter Studio creator fees...' }],
  ['prepareClaimStudioFees', { cardType: 'studio_fees', label: 'Preparing Studio fee claim...' }],
  ['getNftCollection', { cardType: 'nft_collection', label: 'Checking NFT collection stats...' }],
  ['getNftItem', { cardType: 'nft_item', label: 'Loading NFT metadata...' }],
  ['getTransactionDetails', { cardType: 'transaction_receipt', label: 'Inspecting transaction receipt...' }],
  ['getTransactionReceipt', { cardType: 'transaction_receipt', label: 'Fetching transaction receipt...' }],
  ['prepareTransferTransaction', { cardType: 'transaction_receipt', label: 'Preparing transfer...' }],
  ['getLatestCryptoNews', { cardType: 'social_feed', label: 'Fetching latest crypto news...' }],
  ['getSolanaKolPosts', { cardType: 'social_feed', label: 'Fetching Solana KOL posts...' }],
  ['getTopKols', { cardType: 'social_feed', label: 'Loading top KOL activity...' }],
  ['getSocialFeed', { cardType: 'social_feed', label: 'Loading social feed...' }],
  ['searchTwitter', { cardType: 'tweet', label: 'Searching X posts...' }],
  ['getTweets', { cardType: 'tweet', label: 'Fetching posts...' }],
  ['searchTweets', { cardType: 'tweet', label: 'Searching posts...' }],
  ['scanWalletTokenAccounts', { cardType: 'token_cleanup', label: 'Scanning token accounts & reclaimable SOL...' }],
  ['prepareTokenCleanupTransaction', { cardType: 'token_cleanup', label: 'Building unsigned SOL reclaim transaction...' }],
  ['getSolanaYields', { cardType: 'yield_opportunities', label: 'Fetching Solana staking & earn yields...' }],
  ['getYieldValidators', { cardType: 'yield_opportunities', label: 'Loading Solana validators...' }],
  ['prepareEnterYield', { cardType: 'yield_opportunities', label: 'Preparing unsigned Solana staking transaction...' }],
  ['getMyYieldPositions', { cardType: 'yield_positions', label: 'Scanning Solana staking & earn positions...' }],
  ['prepareExitYield', { cardType: 'yield_positions', label: 'Preparing unsigned unstake transaction...' }],
  ['prepareManageYield', { cardType: 'yield_positions', label: 'Preparing yield lifecycle transaction...' }],
]);

export function inferCardLoadingFromToolName(toolName: string): CardLoadingState | undefined {
  const exact = TOOL_CARD_LOADING_MAP.get(toolName);

  if (exact) {
    return {
      toolName,
      cardType: exact.cardType,
      status: 'loading',
      label: exact.label,
    };
  }

  const lower = toolName.toLowerCase();

  if (lower.includes('studio') && lower.includes('fee')) {
    return { toolName, cardType: 'studio_fees', status: 'loading', label: 'Checking Studio creator fees...' };
  }

  if (lower.includes('launch') || lower.includes('studio')) {
    return { toolName, cardType: 'token_launch', status: 'loading', label: 'Preparing Jupiter Studio launch...' };
  }

  if (lower.includes('swap')) {
    return { toolName, cardType: 'swap_preview', status: 'loading', label: 'Fetching swap quote...' };
  }

  if (lower.includes('limit') && (lower.includes('open') || lower.includes('list') || lower.includes('cancel'))) {
    return { toolName, cardType: 'limit_orders_list', status: 'loading', label: 'Loading limit orders...' };
  }

  if (lower.includes('limit')) {
    return { toolName, cardType: 'limit_order', status: 'loading', label: 'Loading limit order...' };
  }

  if (lower.includes('dca') && (lower.includes('active') || lower.includes('list') || lower.includes('cancel'))) {
    return { toolName, cardType: 'dca_orders_list', status: 'loading', label: 'Loading DCA schedules...' };
  }

  if (lower.includes('dca')) {
    return { toolName, cardType: 'dca_schedule', status: 'loading', label: 'Loading DCA schedule...' };
  }

  if (lower.includes('compare')) {
    return { toolName, cardType: 'token_comparison', status: 'loading', label: 'Comparing tokens...' };
  }

  if (lower.includes('pnl')) {
    return { toolName, cardType: 'pnl_overview', status: 'loading', label: 'Calculating PnL...' };
  }

  if (lower.includes('portfolio')) {
    return { toolName, cardType: 'portfolio_snapshot', status: 'loading', label: 'Loading portfolio...' };
  }

  if (lower.includes('predict') && (lower.includes('position') || lower.includes('claim') || lower.includes('close'))) {
    return { toolName, cardType: 'prediction_positions', status: 'loading', label: 'Loading prediction positions...' };
  }

  if (lower.includes('predict')) {
    return { toolName, cardType: 'prediction_market', status: 'loading', label: 'Loading prediction market...' };
  }

  if (lower.includes('perp') && (lower.includes('position') || lower.includes('close'))) {
    return { toolName, cardType: 'perp_positions', status: 'loading', label: 'Loading perp positions...' };
  }

  if (lower.includes('perp')) {
    return { toolName, cardType: 'perp_market', status: 'loading', label: 'Loading perp market...' };
  }

  if (lower.includes('nft')) {
    return {
      toolName,
      cardType: lower.includes('item') ? 'nft_item' : 'nft_collection',
      status: 'loading',
      label: 'Loading NFT data...',
    };
  }

  if (lower.includes('kol') || lower.includes('social')) {
    return { toolName, cardType: 'social_feed', status: 'loading', label: 'Loading social activity...' };
  }

  if (lower.includes('tweet')) {
    return { toolName, cardType: 'tweet', status: 'loading', label: 'Loading post...' };
  }

  if (lower.includes('transfer') || lower.includes('receipt')) {
    return { toolName, cardType: 'transaction_receipt', status: 'loading', label: 'Preparing transaction...' };
  }

  if (lower.includes('token') && (lower.includes('list') || lower.includes('trend') || lower.includes('search') || lower.includes('discover') || lower.includes('filter') || lower.includes('gainer') || lower.includes('pool'))) {
    return { toolName, cardType: 'token_list', status: 'loading', label: 'Loading tokens...' };
  }

  if (lower.includes('token') || lower.includes('rug') || lower.includes('security')) {
    return { toolName, cardType: 'token_overview', status: 'loading', label: 'Loading token info...' };
  }

  if (lower.includes('clean') || lower.includes('burn') || lower.includes('reclaim') || lower.includes('close')) {
    return { toolName, cardType: 'token_cleanup', status: 'loading', label: 'Scanning token accounts...' };
  }

  if (lower.includes('yield') && (lower.includes('position') || lower.includes('exit') || lower.includes('manage'))) {
    return { toolName, cardType: 'yield_positions', status: 'loading', label: 'Loading Solana yield positions...' };
  }

  if (lower.includes('yield') || lower.includes('stak')) {
    return { toolName, cardType: 'yield_opportunities', status: 'loading', label: 'Fetching Solana yield opportunities...' };
  }

  if (lower.includes('wallet')) {
    return { toolName, cardType: 'wallet_preview', status: 'loading', label: 'Inspecting wallet...' };
  }

  return undefined;
}

export const ChatCardSkeleton = memo(function ChatCardSkeleton({
  cardType,
  label,
}: ChatCardSkeletonProps) {
  const clock = useSkeletonClock();

  return (
    <ChatCardSurface>
      {label ? (
        <AppText variant="caption" color="textSecondary" style={styles.statusLabel} numberOfLines={1}>
          {label}
        </AppText>
      ) : null}

      {cardType === 'token_overview' || cardType === 'token_comparison' ? (
        <>
          <SkeletonWaveGroup progress={clock} index={0} style={styles.headerRow}>
            <View style={styles.leftGroup}>
              <View style={[styles.bone, styles.avatar40]} />
              <View style={styles.stack4}>
                <View style={[styles.bone, styles.line120]} />
                <View style={[styles.bone, styles.line72]} />
              </View>
            </View>
            <View style={styles.rightStack}>
              <View style={[styles.bone, styles.line76]} />
              <View style={[styles.bone, styles.pill56]} />
            </View>
          </SkeletonWaveGroup>

          <SkeletonWaveGroup progress={clock} index={1} style={styles.chartBlock}>
            <View style={[styles.bone, styles.chartInner]} />
          </SkeletonWaveGroup>

          <SkeletonWaveGroup progress={clock} index={2} style={styles.statsGrid}>
            <View style={styles.statTile}>
              <View style={[styles.bone, styles.line52]} />
              <View style={[styles.bone, styles.line68]} />
            </View>
            <View style={styles.statTile}>
              <View style={[styles.bone, styles.line52]} />
              <View style={[styles.bone, styles.line68]} />
            </View>
            <View style={styles.statTile}>
              <View style={[styles.bone, styles.line52]} />
              <View style={[styles.bone, styles.line68]} />
            </View>
          </SkeletonWaveGroup>
        </>
      ) : null}

      {cardType === 'token_list' ||
      cardType === 'wallet_tx_history' ||
      cardType === 'social_feed' ||
      cardType === 'token_cleanup' ||
      cardType === 'prediction_positions' ||
      cardType === 'perp_positions' ||
      cardType === 'limit_orders_list' ||
      cardType === 'dca_orders_list' ||
      cardType === 'yield_opportunities' ||
      cardType === 'yield_positions' ? (
        <>
          <SkeletonWaveGroup progress={clock} index={0} style={styles.headerRow}>
            <View style={[styles.bone, styles.line150]} />
            <View style={[styles.bone, styles.pill56]} />
          </SkeletonWaveGroup>

          {[0, 1, 2, 3].map((rowIndex) => (
            <SkeletonWaveGroup key={rowIndex} progress={clock} index={rowIndex + 1} style={styles.listRow}>
              <View style={styles.leftGroup}>
                <View style={[styles.bone, styles.avatar34]} />
                <View style={styles.stack4}>
                  <View style={[styles.bone, styles.line104]} />
                  <View style={[styles.bone, styles.line76]} />
                </View>
              </View>
              <View style={styles.rightStack}>
                <View style={[styles.bone, styles.line64]} />
                <View style={[styles.bone, styles.line44]} />
              </View>
            </SkeletonWaveGroup>
          ))}
        </>
      ) : null}

      {cardType === 'portfolio_snapshot' || cardType === 'wallet_preview' || cardType === 'pnl_overview' ? (
        <>
          <SkeletonWaveGroup progress={clock} index={0} style={styles.headerRow}>
            <View style={styles.leftGroup}>
              <View style={[styles.bone, styles.avatar34]} />
              <View style={styles.stack4}>
                <View style={[styles.bone, styles.line110]} />
                <View style={[styles.bone, styles.line72]} />
              </View>
            </View>
            <View style={[styles.bone, styles.pill68]} />
          </SkeletonWaveGroup>

          <SkeletonWaveGroup progress={clock} index={1} style={styles.pillRow}>
            <View style={[styles.bone, styles.statBanner]} />
            <View style={[styles.bone, styles.statBanner]} />
          </SkeletonWaveGroup>

          {[0, 1, 2].map((rowIndex) => (
            <SkeletonWaveGroup key={rowIndex} progress={clock} index={rowIndex + 2} style={styles.listRow}>
              <View style={styles.leftGroup}>
                <View style={[styles.bone, styles.avatar30]} />
                <View style={styles.stack4}>
                  <View style={[styles.bone, styles.line84]} />
                  <View style={[styles.bone, styles.line60]} />
                </View>
              </View>
              <View style={[styles.bone, styles.line68]} />
            </SkeletonWaveGroup>
          ))}
        </>
      ) : null}

      {cardType === 'swap_preview' || cardType === 'limit_order' || cardType === 'dca_schedule' ? (
        <>
          <SkeletonWaveGroup progress={clock} index={0} style={styles.headerRow}>
            <View style={[styles.bone, styles.line120]} />
            <View style={[styles.bone, styles.pill68]} />
          </SkeletonWaveGroup>

          <SkeletonWaveGroup progress={clock} index={1} style={styles.routeBox}>
            <View style={[styles.bone, styles.line96]} />
            <View style={[styles.bone, styles.line20]} />
            <View style={[styles.bone, styles.line96]} />
          </SkeletonWaveGroup>

          <SkeletonWaveGroup progress={clock} index={2} style={styles.pillRow}>
            <View style={[styles.bone, styles.pill76]} />
            <View style={[styles.bone, styles.pill76]} />
            <View style={[styles.bone, styles.pill76]} />
          </SkeletonWaveGroup>

          <SkeletonWaveGroup progress={clock} index={3} style={styles.buttonWrap}>
            <View style={[styles.bone, styles.buttonFull]} />
          </SkeletonWaveGroup>
        </>
      ) : null}

      {cardType === 'token_launch' ? (
        <>
          <SkeletonWaveGroup progress={clock} index={0} style={styles.headerRow}>
            <View style={[styles.bone, styles.line136]} />
            <View style={styles.pillGroup}>
              <View style={[styles.bone, styles.pill68]} />
              <View style={[styles.bone, styles.pill56]} />
            </View>
          </SkeletonWaveGroup>

          <SkeletonWaveGroup progress={clock} index={1} style={styles.listRow}>
            <View style={styles.leftGroup}>
              <View style={[styles.bone, styles.avatar40]} />
              <View style={styles.stack4}>
                <View style={[styles.bone, styles.line120]} />
                <View style={[styles.bone, styles.line150]} />
              </View>
            </View>
          </SkeletonWaveGroup>

          <SkeletonWaveGroup progress={clock} index={2} style={styles.pillRow}>
            <View style={[styles.bone, styles.statTileCompact]} />
            <View style={[styles.bone, styles.statTileCompact]} />
            <View style={[styles.bone, styles.statTileCompact]} />
          </SkeletonWaveGroup>

          <SkeletonWaveGroup progress={clock} index={3} style={styles.buttonWrap}>
            <View style={[styles.bone, styles.buttonFull]} />
          </SkeletonWaveGroup>
        </>
      ) : null}

      {cardType === 'prediction_market' ||
      cardType === 'perp_market' ||
      cardType === 'studio_fees' ||
      cardType === 'nft_collection' ||
      cardType === 'nft_item' ||
      cardType === 'transaction_receipt' ||
      cardType === 'tweet' ? (
        <>
          <SkeletonWaveGroup progress={clock} index={0} style={styles.headerRow}>
            <View style={[styles.bone, styles.line136]} />
            <View style={[styles.bone, styles.pill68]} />
          </SkeletonWaveGroup>

          <SkeletonWaveGroup progress={clock} index={1} style={styles.listRow}>
            <View style={styles.leftGroup}>
              <View style={[styles.bone, styles.avatar36]} />
              <View style={styles.stack4}>
                <View style={[styles.bone, styles.line140]} />
                <View style={[styles.bone, styles.line96]} />
              </View>
            </View>
          </SkeletonWaveGroup>

          <SkeletonWaveGroup progress={clock} index={2} style={styles.pillRow}>
            <View style={[styles.bone, styles.statBanner]} />
            <View style={[styles.bone, styles.statBanner]} />
          </SkeletonWaveGroup>

          <SkeletonWaveGroup progress={clock} index={3} style={styles.buttonWrap}>
            <View style={[styles.bone, styles.buttonFull]} />
          </SkeletonWaveGroup>
        </>
      ) : null}
    </ChatCardSurface>
  );
});

const styles = StyleSheet.create({
  statusLabel: {
    marginBottom: 8,
  },
  bone: {
    backgroundColor: SKELETON_CARD_BONE_COLOR,
    borderRadius: 8,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 10,
  },
  leftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  stack4: {
    gap: 5,
    flex: 1,
  },
  rightStack: {
    alignItems: 'flex-end',
    gap: 5,
  },
  pillGroup: {
    flexDirection: 'row',
    gap: 6,
  },
  avatar30: {
    width: 30,
    height: 30,
    borderRadius: 15,
  },
  avatar34: {
    width: 34,
    height: 34,
    borderRadius: 17,
  },
  avatar36: {
    width: 36,
    height: 36,
    borderRadius: 18,
  },
  avatar40: {
    width: 40,
    height: 40,
    borderRadius: 20,
  },
  line20: {
    width: 24,
    height: 12,
  },
  line44: {
    width: 44,
    height: 11,
  },
  line52: {
    width: 52,
    height: 10,
  },
  line60: {
    width: 60,
    height: 11,
  },
  line64: {
    width: 64,
    height: 13,
  },
  line68: {
    width: 68,
    height: 14,
  },
  line72: {
    width: 72,
    height: 11,
  },
  line76: {
    width: 76,
    height: 13,
  },
  line84: {
    width: 84,
    height: 13,
  },
  line96: {
    width: 96,
    height: 14,
  },
  line104: {
    width: 104,
    height: 14,
  },
  line110: {
    width: 110,
    height: 14,
  },
  line120: {
    width: 120,
    height: 15,
  },
  line136: {
    width: 136,
    height: 15,
  },
  line140: {
    width: 140,
    height: 15,
  },
  line150: {
    width: 150,
    height: 14,
  },
  pill56: {
    width: 56,
    height: 22,
    borderRadius: 999,
  },
  pill68: {
    width: 68,
    height: 22,
    borderRadius: 999,
  },
  pill76: {
    flex: 1,
    height: 28,
    borderRadius: 10,
  },
  chartBlock: {
    marginBottom: 10,
  },
  chartInner: {
    width: '100%',
    height: 92,
    borderRadius: 14,
  },
  statsGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  statTile: {
    flex: 1,
    borderRadius: 12,
    backgroundColor: '#252525',
    padding: 10,
    gap: 6,
  },
  statTileCompact: {
    flex: 1,
    height: 46,
    borderRadius: 12,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#252525',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 8,
  },
  pillRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  statBanner: {
    flex: 1,
    height: 42,
    borderRadius: 12,
  },
  routeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#252525',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 14,
    marginBottom: 10,
  },
  buttonWrap: {
    marginTop: 2,
  },
  buttonFull: {
    width: '100%',
    height: 40,
    borderRadius: 999,
  },
});
