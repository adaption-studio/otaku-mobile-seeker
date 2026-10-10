import { useLocalSearchParams } from 'expo-router';

import { SwapScreen } from '@/features/swap/screens/SwapScreen';

export default function SwapRoute() {
  const params = useLocalSearchParams<{
    inputToken?: string;
  }>();

  return <SwapScreen initialTokenTicker={params.inputToken} />;
}
