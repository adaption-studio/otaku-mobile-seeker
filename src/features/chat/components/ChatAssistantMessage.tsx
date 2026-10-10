import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import type { ToolCallItem } from '../domain/chatTypes';
import { ChatToolMetadataRow } from './ChatToolMetadataRow';
import { MarkdownRenderer } from './MarkdownRenderer';

interface ChatAssistantMessageProps {
  content: string;
  tools?: ToolCallItem[];
  tasksCount?: string;
  duration?: string;
  showMetadata?: boolean;
}

export const ChatAssistantMessage = memo(function ChatAssistantMessage({
  content,
  tools,
  tasksCount = '12+ tasks',
  duration = '24s',
  showMetadata = true,
}: ChatAssistantMessageProps) {
  return (
    <View style={styles.container}>
      {/* AI response rendered directly on bare background - NO BUBBLE */}
      <MarkdownRenderer content={content} />

      {/* Tools called and tasks execution metadata */}
      {showMetadata ? (
        <ChatToolMetadataRow
          tools={tools}
          tasksCount={tasksCount}
          duration={duration}
        />
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    width: '100%',
    paddingHorizontal: 16,
    marginVertical: 10,
    backgroundColor: 'transparent', // Unconditionally bare background!
  },
});
