import { Image } from 'expo-image';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';
import type { ToolCallItem } from '../domain/chatTypes';

const TOOLS_GROUP_IMAGE = require('@/assets/chatbot-screen/tools_group.png');

interface ChatToolMetadataRowProps {
  tools?: ToolCallItem[];
  tasksCount?: string;
  duration?: string;
}

export const ChatToolMetadataRow = memo(function ChatToolMetadataRow({
  tasksCount = '12+ tasks',
  duration = '24s',
}: ChatToolMetadataRowProps) {
  return (
    <View style={styles.container}>
      {/* Overlapping Tool Badges (Figma node 445:994) */}
      <Image
        source={TOOLS_GROUP_IMAGE}
        style={styles.toolsImage}
        contentFit="contain"
      />

      {/* Task Count (Figma node 445:991) */}
      <AppText style={styles.metaText}>{tasksCount}</AppText>

      {/* Duration (Figma node 445:992) */}
      <AppText style={styles.metaText}>{duration}</AppText>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
    marginBottom: 4,
  },
  toolsImage: {
    width: 60,
    height: 16,
  },
  metaText: {
    color: '#939393',
    fontFamily: Fonts.displayRegular,
    fontSize: 12,
    lineHeight: 14,
  },
});
