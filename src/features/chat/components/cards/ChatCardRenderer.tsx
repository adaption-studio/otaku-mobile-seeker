import { memo } from 'react';

import type { AttachedToken } from '../../domain/chatTypes';
import type { OtakuCard } from '../../domain/structuredOutputSchema';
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
import { TokenComparisonChatCard } from './TokenComparisonChatCard';
import { TokenListChatCard } from './TokenListChatCard';
import { TokenOverviewChatCard } from './TokenOverviewChatCard';

type ChatCardRendererProps = {
  readonly card?: OtakuCard;
  readonly onSelectToken?: (token: AttachedToken) => void;
};

export const ChatCardRenderer = memo(function ChatCardRenderer({
  card,
  onSelectToken,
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
  }
});
