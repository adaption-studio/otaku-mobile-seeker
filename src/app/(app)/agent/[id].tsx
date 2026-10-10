import { useLocalSearchParams } from 'expo-router';

import { AgentDetailsScreen } from '@/features/agent/screens/AgentDetailsScreen';

export default function AgentDetailsRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();

  return <AgentDetailsScreen agentId={id} />;
}
