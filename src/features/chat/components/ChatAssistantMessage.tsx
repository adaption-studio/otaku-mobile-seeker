import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import type { ToolCallItem } from '../domain/chatTypes';
import { AppText } from '@/design/components/AppText';
import { Spacing } from '@/design/foundations/spacing';
import { ChatToolMetadataRow } from './ChatToolMetadataRow';
import { MarkdownRenderer } from './MarkdownRenderer';

interface ChatAssistantMessageProps {
  content: string;
  tools?: ToolCallItem[];
  tasksCount?: string;
  duration?: string;
  showMetadata?: boolean;
  isStreaming?: boolean;
}

export const ChatAssistantMessage = memo(function ChatAssistantMessage({
  content,
  tools,
  tasksCount,
  duration,
  showMetadata = true,
  isStreaming = false,
}: ChatAssistantMessageProps) {
  return (
    <View style={styles.container}>
      {/* AI response rendered directly on bare background - NO BUBBLE */}
      <MarkdownRenderer content={content} />
      {isStreaming && !content ? <AppText color="textSecondary">Thinking...</AppText> : null}

      {/* Tools called and tasks execution metadata */}
      {showMetadata && (tools?.length || duration) ? (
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
    paddingHorizontal: Spacing.three,
    marginVertical: Spacing.two,
    backgroundColor: 'transparent', // Unconditionally bare background!
  },
});
