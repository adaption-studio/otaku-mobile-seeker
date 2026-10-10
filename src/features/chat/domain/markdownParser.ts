export interface InlineToken {
  type: 'text' | 'bold' | 'italic' | 'code';
  content: string;
}

export interface BlockToken {
  type: 'h1' | 'h2' | 'h3' | 'paragraph' | 'code_block' | 'list_item' | 'blockquote' | 'divider';
  content: string;
  inlines: InlineToken[];
  language?: string;
  ordered?: boolean;
  index?: number;
}

export function parseInlineMarkdown(text: string): InlineToken[] {
  if (!text) {
    return [];
  }

  const tokens: InlineToken[] = [];
  const regex = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null = null;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({
        type: 'text',
        content: text.slice(lastIndex, match.index),
      });
    }

    const matchedStr = match[0];

    if (matchedStr.startsWith('**') && matchedStr.endsWith('**') && matchedStr.length >= 4) {
      tokens.push({
        type: 'bold',
        content: matchedStr.slice(2, -2),
      });
    } else if (matchedStr.startsWith('*') && matchedStr.endsWith('*') && matchedStr.length >= 2) {
      tokens.push({
        type: 'italic',
        content: matchedStr.slice(1, -1),
      });
    } else if (matchedStr.startsWith('`') && matchedStr.endsWith('`') && matchedStr.length >= 2) {
      tokens.push({
        type: 'code',
        content: matchedStr.slice(1, -1),
      });
    } else {
      tokens.push({
        type: 'text',
        content: matchedStr,
      });
    }

    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    tokens.push({
      type: 'text',
      content: text.slice(lastIndex),
    });
  }

  return tokens;
}

export function parseMarkdown(markdown: string): BlockToken[] {
  if (!markdown) {
    return [];
  }

  const lines = markdown.split(/\r?\n/);
  const blocks: BlockToken[] = [];
  let inCodeBlock = false;
  let codeBlockLanguage = '';
  let codeBlockBuffer: string[] = [];
  let paragraphBuffer: string[] = [];

  const flushParagraph = () => {
    if (paragraphBuffer.length === 0) return;
    const content = paragraphBuffer.join(' ').trim();

    if (content.length > 0) {
      blocks.push({
        type: 'paragraph',
        content,
        inlines: parseInlineMarkdown(content),
      });
    }

    paragraphBuffer = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i] ?? '';
    const trimmed = rawLine.trim();

    // Check for fenced code block start/end
    if (trimmed.startsWith('```')) {
      if (inCodeBlock) {
        // End of code block
        blocks.push({
          type: 'code_block',
          content: codeBlockBuffer.join('\n'),
          inlines: [],
          language: codeBlockLanguage,
        });
        codeBlockBuffer = [];
        codeBlockLanguage = '';
        inCodeBlock = false;
      } else {
        // Start of code block
        flushParagraph();
        inCodeBlock = true;
        codeBlockLanguage = trimmed.slice(3).trim();
        codeBlockBuffer = [];
      }

      continue;
    }

    if (inCodeBlock) {
      codeBlockBuffer.push(rawLine);
      continue;
    }

    // Blank line terminates active paragraph
    if (trimmed.length === 0) {
      flushParagraph();
      continue;
    }

    // Divider
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      flushParagraph();
      blocks.push({
        type: 'divider',
        content: '',
        inlines: [],
      });
      continue;
    }

    // Headings
    if (trimmed.startsWith('### ')) {
      flushParagraph();
      const content = trimmed.slice(4).trim();
      blocks.push({
        type: 'h3',
        content,
        inlines: parseInlineMarkdown(content),
      });
      continue;
    }

    if (trimmed.startsWith('## ')) {
      flushParagraph();
      const content = trimmed.slice(3).trim();
      blocks.push({
        type: 'h2',
        content,
        inlines: parseInlineMarkdown(content),
      });
      continue;
    }

    if (trimmed.startsWith('# ')) {
      flushParagraph();
      const content = trimmed.slice(2).trim();
      blocks.push({
        type: 'h1',
        content,
        inlines: parseInlineMarkdown(content),
      });
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('> ') || trimmed === '>') {
      flushParagraph();
      const content = trimmed.replace(/^>\s?/, '').trim();
      blocks.push({
        type: 'blockquote',
        content,
        inlines: parseInlineMarkdown(content),
      });
      continue;
    }

    // Unordered List (- or *)
    const bulletMatch = trimmed.match(/^[-*]\s+(.*)$/);

    if (bulletMatch) {
      flushParagraph();
      const content = (bulletMatch[1] ?? '').trim();
      blocks.push({
        type: 'list_item',
        content,
        ordered: false,
        inlines: parseInlineMarkdown(content),
      });
      continue;
    }

    // Ordered List (1. 2. etc)
    const orderedMatch = trimmed.match(/^(\d+)\.\s+(.*)$/);

    if (orderedMatch) {
      flushParagraph();
      const index = parseInt(orderedMatch[1] ?? '1', 10);
      const content = (orderedMatch[2] ?? '').trim();
      blocks.push({
        type: 'list_item',
        content,
        ordered: true,
        index,
        inlines: parseInlineMarkdown(content),
      });
      continue;
    }

    // Regular line in paragraph
    paragraphBuffer.push(trimmed);
  }

  // Flush any trailing code block or paragraph
  if (inCodeBlock && codeBlockBuffer.length > 0) {
    blocks.push({
      type: 'code_block',
      content: codeBlockBuffer.join('\n'),
      inlines: [],
      language: codeBlockLanguage,
    });
  } else {
    flushParagraph();
  }

  return blocks;
}
