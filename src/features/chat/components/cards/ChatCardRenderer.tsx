import { memo } from 'react';

import type { AttachedToken } from '../../domain/chatTypes';
import type { OtakuCard } from '../../domain/structuredOutputSchema';
import {
  PnlOverviewChatCard,
  TransactionReceiptChatCard,
} from './AnalyticsAndReceiptCards';
import {
  NftCollectionChatCard,
  NftItemChatCard,
  PerpMarketChatCard,
  PredictionMarketChatCard,
  SwapPreviewChatCard,
} from './NftAndMarketCards';
import {
  PortfolioSnapshotChatCard,
  WalletPreviewChatCard,
  WalletTxHistoryChatCard,
} from './PortfolioAndWalletCards';
import {
  DcaScheduleChatCard,
  LimitOrderChatCard,
  SocialFeedChatCard,
  TokenLaunchChatCard,
  type TokenLaunchSubmitDraft,
  TweetChatCard,
} from './SocialAndOrderCards';
import {
  PerpPositionsChatCard,
  PredictionPositionsChatCard,
  StudioFeesChatCard,
  type PerpPositionCardItem,
  type PredictionPositionCardItem,
  type StudioFeesCardData,
} from './PositionAndFeeCards';
import { TokenComparisonChatCard } from './TokenComparisonChatCard';
import {
  TokenCleanupChatCard,
  type TokenCleanupSubmitSelection,
} from './TokenCleanupChatCard';
import { TokenListChatCard } from './TokenListChatCard';
import { TokenOverviewChatCard } from './TokenOverviewChatCard';

type ChatCardRendererProps = {
  readonly card?: OtakuCard;
  readonly onSelectToken?: (token: AttachedToken) => void;
  readonly onLaunchToken?: (draft: TokenLaunchSubmitDraft) => void;
  readonly onReviewLaunch?: () => void;
  readonly onPrepareCleanup?: (selection: TokenCleanupSubmitSelection) => void;
  readonly onReviewCleanup?: () => void;
  readonly onClosePredictionPosition?: (item: PredictionPositionCardItem) => void;
  readonly onClaimPredictionPosition?: (item: PredictionPositionCardItem) => void;
  readonly onClosePerpPosition?: (item: PerpPositionCardItem) => void;
  readonly onClaimStudioFees?: (card: StudioFeesCardData) => void;
  readonly onReviewPendingProposal?: () => void;
};

export const ChatCardRenderer = memo(function ChatCardRenderer({
  card,
  onSelectToken,
  onLaunchToken,
  onReviewLaunch,
  onPrepareCleanup,
  onReviewCleanup,
  onClosePredictionPosition,
  onClaimPredictionPosition,
  onClosePerpPosition,
  onClaimStudioFees,
  onReviewPendingProposal,
}: ChatCardRendererProps) {
  if (card === undefined) {
    return null;
  }

  switch (card.type) {
    case 'conversation':
      return null;
    case 'token_overview':
      return <TokenOverviewChatCard card={card} />;
    case 'token_list':
      return <TokenListChatCard card={card} onSelectToken={onSelectToken} />;
    case 'token_comparison':
      return <TokenComparisonChatCard card={card} />;
    case 'portfolio_snapshot':
      return <PortfolioSnapshotChatCard card={card} />;
    case 'wallet_preview':
      return <WalletPreviewChatCard card={card} />;
    case 'wallet_tx_history':
      return <WalletTxHistoryChatCard card={card} />;
    case 'nft_collection':
      return <NftCollectionChatCard card={card} />;
    case 'nft_item':
      return <NftItemChatCard card={card} />;
    case 'swap_preview':
      return <SwapPreviewChatCard card={card} />;
    case 'prediction_market':
      return <PredictionMarketChatCard card={card} />;
    case 'perp_market':
      return <PerpMarketChatCard card={card} />;
    case 'transaction_receipt':
      return <TransactionReceiptChatCard card={card} />;
    case 'pnl_overview':
      return <PnlOverviewChatCard card={card} />;
    case 'token_launch':
      return (
        <TokenLaunchChatCard
          card={card}
          onLaunchToken={onLaunchToken}
          onReviewLaunch={onReviewLaunch}
        />
      );
    case 'social_feed':
      return <SocialFeedChatCard card={card} />;
    case 'tweet':
      return <TweetChatCard card={card} />;
    case 'limit_order':
      return <LimitOrderChatCard card={card} />;
    case 'dca_schedule':
      return <DcaScheduleChatCard card={card} />;
    case 'token_cleanup':
      return (
        <TokenCleanupChatCard
          card={card}
          onPrepareCleanup={onPrepareCleanup}
          onReviewCleanup={onReviewCleanup}
        />
      );
    case 'prediction_positions':
      return (
        <PredictionPositionsChatCard
          card={card}
          onClosePredictionPosition={onClosePredictionPosition}
          onClaimPredictionPosition={onClaimPredictionPosition}
        />
      );
    case 'perp_positions':
      return (
        <PerpPositionsChatCard
          card={card}
          onClosePerpPosition={onClosePerpPosition}
        />
      );
    case 'studio_fees':
      return (
        <StudioFeesChatCard
          card={card}
          onClaimStudioFees={onClaimStudioFees}
          onReviewPendingProposal={onReviewPendingProposal}
        />
      );
  }
});
