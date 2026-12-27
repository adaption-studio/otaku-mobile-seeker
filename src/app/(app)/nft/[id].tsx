import { useLocalSearchParams } from 'expo-router';

import { NftDetailsScreen } from '@/features/nft-details/screens/NftDetailsScreen';

export default function NftDetailsRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();

  return <NftDetailsScreen nftId={id ?? ''} />;
}
