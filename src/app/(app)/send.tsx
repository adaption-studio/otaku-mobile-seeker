import { useLocalSearchParams } from 'expo-router';

import { SendScreen } from '@/features/send/screens/SendScreen';

export default function SendRoute() {
  const params = useLocalSearchParams<{
    token?: string;
    recipient?: string;
  }>();

  return (
    <SendScreen
      initialTokenTicker={params.token}
      initialRecipient={params.recipient}
    />
  );
}
