import { useLocalSearchParams } from 'expo-router';

import { TokenDetailsScreen } from '@/features/token-details/screens/TokenDetailsScreen';

export default function TokenDetailsRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();

  return <TokenDetailsScreen tokenId={id ?? 'bonke'} />;
}
