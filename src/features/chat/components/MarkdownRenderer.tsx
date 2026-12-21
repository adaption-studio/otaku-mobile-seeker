import { memo, useCallback, useMemo } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import {
  EnrichedMarkdownText,
  type EnrichedMarkdownTextProps,
  type LinkPressEvent,
  type MarkdownStyle,
  type Md4cFlags,
} from 'react-native-enriched-markdown';
import remend, { type RemendOptions } from 'remend';

import { Fonts } from '@/design/foundations/fonts';
import {
  escapeApproxTildesForMarkdown,
  normalizeMarkdownTables,
  safeHttpsUrl,
} from '../domain/structuredOutputSchema';

interface MarkdownRendererProps {
  content: string;
}

const STREAMDOWN_REMEND_CONFIG: RemendOptions = {
  bold: true,
  italic: true,
  boldItalic: true,
  strikethrough: true,
  links: true,
  linkMode: 'text-only',
  images: true,
  inlineCode: true,
  katex: false,
  inlineKatex: false,
  setextHeadings: true,
  singleTilde: true,
};

/**
 * Disable `$...$` LaTeX parsing so crypto tickers and USD prices
 * (e.g. `$SOL`, `$59.85 on $1.79B`) always render as crisp currency/ticker text.
 */
const CRYPTO_SAFE_MD4C_FLAGS: Md4cFlags = {
  latexMath: false,
  admonitions: true,
};

const OTAKU_SELECTION_MENU_CONFIG: NonNullable<EnrichedMarkdownTextProps['selectionMenuConfig']> = {
  copyAsMarkdown: { enabled: false },
  copyImageUrl: { enabled: false },
};

const OTAKU_MARKDOWN_STYLE: MarkdownStyle = {
  paragraph: {
    color: '#C8C8CE',
    fontFamily: Fonts.displayRegular,
    fontSize: 16.5,
    lineHeight: 24,
    marginTop: 0,
    marginBottom: 10,
  },
  strong: {
    color: '#FFFFFF',
    fontFamily: Fonts.displaySemibold,
    fontWeight: 'normal',
  },
  em: {
    color: '#D8D8DE',
    fontFamily: Fonts.displayRegular,
    fontStyle: 'italic',
  },
  h1: {
    color: '#FFFFFF',
    fontFamily: Fonts.displaySemibold,
    fontSize: 21,
    lineHeight: 27,
    marginTop: 10,
    marginBottom: 6,
  },
  h2: {
    color: '#FFFFFF',
    fontFamily: Fonts.displaySemibold,
    fontSize: 19,
    lineHeight: 25,
    marginTop: 8,
    marginBottom: 6,
  },
  h3: {
    color: '#FFFFFF',
    fontFamily: Fonts.displayMedium,
    fontSize: 17.5,
    lineHeight: 23,
    marginTop: 6,
    marginBottom: 4,
  },
  h4: {
    color: '#FFFFFF',
    fontFamily: Fonts.displayMedium,
    fontSize: 16.5,
    lineHeight: 22,
    marginTop: 4,
    marginBottom: 4,
  },
  list: {
    color: '#C8C8CE',
    fontFamily: Fonts.displayRegular,
    fontSize: 16.5,
    lineHeight: 24,
    bulletColor: '#FF4245',
    bulletSize: 6,
    markerColor: '#FFFFFF',
    gapWidth: 8,
    itemSpacing: 6,
    marginTop: 2,
    marginBottom: 10,
  },
  blockquote: {
    color: '#B8B8C0',
    fontFamily: Fonts.displayRegular,
    fontSize: 15.5,
    lineHeight: 22,
    borderColor: '#FF4245',
    borderWidth: 3,
    gapWidth: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderRadius: 10,
    padding: 10,
    marginTop: 6,
    marginBottom: 10,
  },
  code: {
    color: '#FF7B7D',
    fontFamily: Fonts.mono,
    fontSize: 14.5,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  codeBlock: {
    color: '#E4E4E7',
    fontFamily: Fonts.mono,
    fontSize: 13.5,
    lineHeight: 20,
    backgroundColor: '#18181B',
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginTop: 6,
    marginBottom: 10,
  },
  table: {
    color: '#E4E4E7',
    fontFamily: Fonts.displayRegular,
    fontSize: 14,
    lineHeight: 20,
    headerFontFamily: Fonts.displaySemibold,
    headerBackgroundColor: '#1F1F24',
    headerTextColor: '#FFFFFF',
    rowEvenBackgroundColor: '#141418',
    rowOddBackgroundColor: '#19191E',
    borderColor: 'rgba(255, 255, 255, 0.09)',
    borderWidth: 1,
    borderRadius: 10,
    cellPaddingHorizontal: 10,
    cellPaddingVertical: 8,
    marginTop: 6,
    marginBottom: 10,
  },
  link: {
    color: '#FF6B6B',
    fontFamily: Fonts.displayMedium,
    underline: true,
  },
  thematicBreak: {
    color: 'rgba(255, 255, 255, 0.08)',
    height: 1,
    marginTop: 10,
    marginBottom: 10,
  },
};

export const MarkdownRenderer = memo(function MarkdownRenderer({ content }: MarkdownRendererProps) {
  const processedMarkdown = useMemo(() => {
    if (!content) {
      return '';
    }

    return remend(
      normalizeMarkdownTables(escapeApproxTildesForMarkdown(content)),
      STREAMDOWN_REMEND_CONFIG,
    );
  }, [content]);

  const handleLinkPress = useCallback((event: LinkPressEvent) => {
    const validatedUrl = safeHttpsUrl(event.url);

    if (validatedUrl !== undefined) {
      void Linking.openURL(validatedUrl).catch(() => undefined);
    }
  }, []);

  if (!processedMarkdown) {
    return null;
  }

  return (
    <View style={styles.container}>
      <EnrichedMarkdownText
        allowTrailingMargin={false}
        containerStyle={styles.streamdown}
        enableBlockContextMenu={false}
        flavor="github"
        markdown={processedMarkdown}
        markdownStyle={OTAKU_MARKDOWN_STYLE}
        md4cFlags={CRYPTO_SAFE_MD4C_FLAGS}
        onLinkPress={handleLinkPress}
        selectable
        selectionColor="rgba(255, 255, 255, 0.16)"
        selectionHandleColor="#E4E4E7"
        selectionMenuConfig={OTAKU_SELECTION_MENU_CONFIG}
        streamingAnimation
      />
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  streamdown: {
    width: '100%',
  },
});
