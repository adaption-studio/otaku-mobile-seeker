import { useLocalSearchParams } from 'expo-router';

import { ReceiveScreen } from '@/features/receive/screens/ReceiveScreen';

export default function ReceiveRoute() {
  const params = useLocalSearchParams<{
    walletAddress?: string;
  }>();

  return <ReceiveScreen initialWalletAddress={params.walletAddress} />;
}
