import { useLocalSearchParams } from 'expo-router';

import { PerpMarketScreen } from '@/features/perps/screens/PerpMarketScreen';

export default function PerpDetailRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>();

  return <PerpMarketScreen symbol={id ?? 'SOL'} />;
}
