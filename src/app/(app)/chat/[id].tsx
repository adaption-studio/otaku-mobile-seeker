import { useLocalSearchParams } from 'expo-router';

import { ChatScreen } from '@/features/chat/screens/ChatScreen';

export default function ChatDetailRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();

  return <ChatScreen chatId={id} />;
}
