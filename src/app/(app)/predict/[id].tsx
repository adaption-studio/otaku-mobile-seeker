import { useLocalSearchParams } from 'expo-router';

import { PredictMarketScreen } from '@/features/predict/screens/PredictMarketScreen';

export default function PredictRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();

  return <PredictMarketScreen marketId={id ?? ''} />;
}
