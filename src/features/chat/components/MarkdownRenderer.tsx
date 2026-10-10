import { memo, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/design/components/AppText';
import { Fonts } from '@/design/foundations/fonts';
import { type BlockToken, type InlineToken, parseMarkdown } from '../domain/markdownParser';

interface MarkdownRendererProps {
  content: string;
}

function renderInlineTokens(tokens: InlineToken[], baseStyleKey: 'paragraph' | 'heading' = 'paragraph') {
  return tokens.map((tok, idx) => {
    switch (tok.type) {
      case 'bold':
        return (
          <AppText
            key={idx}
            style={[
              baseStyleKey === 'heading' ? styles.headingBold : styles.boldText,
            ]}
          >
            {tok.content}
          </AppText>
        );

      case 'italic':
        return (
          <AppText key={idx} style={styles.italicText}>
            {tok.content}
          </AppText>
        );

      case 'code':
        return (
          <AppText key={idx} style={styles.inlineCodeText}>
            {tok.content}
          </AppText>
        );

      case 'text':
      default:
        return (
          <AppText
            key={idx}
            style={baseStyleKey === 'heading' ? styles.headingText : styles.normalText}
          >
            {tok.content}
          </AppText>
        );
    }
  });
}

function renderBlock(block: BlockToken, index: number) {
  switch (block.type) {
    case 'h1':
      return (
        <View key={index} style={styles.h1Container}>
          <AppText style={styles.h1Text}>
            {renderInlineTokens(block.inlines, 'heading')}
          </AppText>
        </View>
      );

    case 'h2':
      return (
        <View key={index} style={styles.h2Container}>
          <AppText style={styles.h2Text}>
            {renderInlineTokens(block.inlines, 'heading')}
          </AppText>
        </View>
      );

    case 'h3':
      return (
        <View key={index} style={styles.h3Container}>
          <AppText style={styles.h3Text}>
            {renderInlineTokens(block.inlines, 'heading')}
          </AppText>
        </View>
      );

    case 'code_block':
      return (
        <View key={index} style={styles.codeBlockContainer}>
          {block.language ? (
            <View style={styles.codeHeader}>
              <AppText style={styles.codeLanguage}>{block.language}</AppText>
            </View>
          ) : null}
          <AppText style={styles.codeBlockText}>{block.content}</AppText>
        </View>
      );

    case 'list_item':
      return (
        <View key={index} style={styles.listItemRow}>
          <AppText style={styles.listBullet}>
            {block.ordered ? `${block.index ?? 1}.` : '•'}
          </AppText>
          <View style={styles.listContent}>
            <AppText style={styles.paragraphText}>
              {renderInlineTokens(block.inlines)}
            </AppText>
          </View>
        </View>
      );

    case 'blockquote':
      return (
        <View key={index} style={styles.blockquoteContainer}>
          <View style={styles.blockquoteBar} />
          <View style={styles.blockquoteContent}>
            <AppText style={styles.blockquoteText}>
              {renderInlineTokens(block.inlines)}
            </AppText>
          </View>
        </View>
      );

    case 'divider':
      return <View key={index} style={styles.divider} />;

    case 'paragraph':
    default:
      return (
        <View key={index} style={styles.paragraphContainer}>
          <AppText style={styles.paragraphText}>
            {renderInlineTokens(block.inlines)}
          </AppText>
        </View>
      );
  }
}

export const MarkdownRenderer = memo(function MarkdownRenderer({ content }: MarkdownRendererProps) {
  const blocks = useMemo(() => parseMarkdown(content), [content]);

  return (
    <View style={styles.container}>
      {blocks.map((block, idx) => renderBlock(block, idx))}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    width: '100%',
    gap: 8,
  },
  paragraphContainer: {
    width: '100%',
    marginBottom: 4,
  },
  paragraphText: {
    color: '#939393',
    fontFamily: Fonts.displayRegular,
    fontSize: 18,
    lineHeight: 24,
  },
  normalText: {
    color: '#939393',
    fontFamily: Fonts.displayRegular,
    fontSize: 18,
    lineHeight: 24,
  },
  boldText: {
    color: '#FFFFFF',
    fontFamily: Fonts.displayMedium,
    fontSize: 18,
    lineHeight: 24,
  },
  italicText: {
    color: '#B0B0B0',
    fontFamily: Fonts.displayRegular,
    fontStyle: 'italic',
    fontSize: 18,
    lineHeight: 24,
  },
  inlineCodeText: {
    color: '#FF6B6B',
    fontFamily: Fonts.regular,
    fontSize: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  h1Container: {
    marginTop: 8,
    marginBottom: 4,
  },
  h1Text: {
    color: '#FFFFFF',
    fontFamily: Fonts.displayMedium,
    fontSize: 22,
    lineHeight: 28,
  },
  h2Container: {
    marginTop: 6,
    marginBottom: 4,
  },
  h2Text: {
    color: '#FFFFFF',
    fontFamily: Fonts.displayMedium,
    fontSize: 20,
    lineHeight: 26,
  },
  h3Container: {
    marginTop: 4,
    marginBottom: 2,
  },
  h3Text: {
    color: '#FFFFFF',
    fontFamily: Fonts.displayMedium,
    fontSize: 18,
    lineHeight: 24,
  },
  headingText: {
    color: '#FFFFFF',
    fontFamily: Fonts.displayMedium,
  },
  headingBold: {
    color: '#FFFFFF',
    fontFamily: Fonts.displayBold ?? Fonts.displayMedium,
  },
  codeBlockContainer: {
    width: '100%',
    backgroundColor: '#1E1E1E',
    borderRadius: 12,
    padding: 12,
    marginVertical: 6,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
  },
  codeHeader: {
    marginBottom: 6,
    paddingBottom: 4,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
  },
  codeLanguage: {
    color: '#888888',
    fontFamily: Fonts.regular,
    fontSize: 12,
    textTransform: 'uppercase',
  },
  codeBlockText: {
    color: '#E0E0E0',
    fontFamily: Fonts.regular,
    fontSize: 14,
    lineHeight: 20,
  },
  listItemRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginVertical: 2,
    gap: 8,
  },
  listBullet: {
    color: '#FF383C',
    fontFamily: Fonts.displayMedium,
    fontSize: 18,
    lineHeight: 24,
    width: 14,
  },
  listContent: {
    flex: 1,
  },
  blockquoteContainer: {
    flexDirection: 'row',
    marginVertical: 4,
    paddingLeft: 4,
  },
  blockquoteBar: {
    width: 3,
    backgroundColor: '#FF383C',
    borderRadius: 2,
    marginRight: 10,
  },
  blockquoteContent: {
    flex: 1,
  },
  blockquoteText: {
    color: '#BDBDBD',
    fontFamily: Fonts.displayRegular,
    fontSize: 17,
    lineHeight: 23,
    fontStyle: 'italic',
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    marginVertical: 12,
    width: '100%',
  },
});
