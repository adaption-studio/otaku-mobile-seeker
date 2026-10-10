import { useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';

import type { AttachedToken } from '@/features/chat/domain/chatTypes';
import { ChatScreen } from '@/features/chat/screens/ChatScreen';

export default function ChatRoute() {
  const params = useLocalSearchParams<{
    tokenAddress?: string;
    tokenSymbol?: string;
    tokenName?: string;
    tokenPrice?: string;
    tokenPriceChange?: string;
    tokenMarketCap?: string;
    tokenIconUrl?: string;
  }>();

  const initialToken = useMemo<AttachedToken | undefined>(() => {
    if (!params.tokenSymbol) return undefined;

    return {
      address: params.tokenAddress ?? '',
      symbol: params.tokenSymbol,
      name: params.tokenName ?? params.tokenSymbol,
      price: params.tokenPrice ?? '$0.00',
      priceChange: params.tokenPriceChange ?? '+0.00%',
      marketCap: params.tokenMarketCap,
      iconUrl: params.tokenIconUrl,
    };
  }, [
    params.tokenAddress,
    params.tokenIconUrl,
    params.tokenMarketCap,
    params.tokenName,
    params.tokenPrice,
    params.tokenPriceChange,
    params.tokenSymbol,
  ]);

  return <ChatScreen initialToken={initialToken} />;
}
