import { useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';

import { ChatScreen } from '@/features/chat/screens/ChatScreen';

export default function AgentThoughtRoute() {
  const { agentName } = useLocalSearchParams<{
    agentId?: string;
    agentName?: string;
  }>();

  const title = useMemo(() => {
    if (agentName) {
      return `${agentName} Thoughts`;
    }

    return 'Agent Thoughts';
  }, [agentName]);

  return <ChatScreen initialTitle={title} />;
}
