import { describe, expect, it } from 'bun:test';
import { parseInlineMarkdown, parseMarkdown } from '../markdownParser';

describe('markdownParser', () => {
  it('parses inline bold, italic, and code tokens', () => {
    const text = 'Hello **bold** and *italic* and `code` here.';
    const tokens = parseInlineMarkdown(text);

    expect(tokens).toEqual([
      { type: 'text', content: 'Hello ' },
      { type: 'bold', content: 'bold' },
      { type: 'text', content: ' and ' },
      { type: 'italic', content: 'italic' },
      { type: 'text', content: ' and ' },
      { type: 'code', content: 'code' },
      { type: 'text', content: ' here.' },
    ]);
  });

  it('parses headings correctly', () => {
    const md = '# Title 1\n## Subtitle 2\n### Sub-heading 3';
    const blocks = parseMarkdown(md);

    expect(blocks.length).toBe(3);
    expect(blocks[0]?.type).toBe('h1');
    expect(blocks[0]?.content).toBe('Title 1');
    expect(blocks[1]?.type).toBe('h2');
    expect(blocks[1]?.content).toBe('Subtitle 2');
    expect(blocks[2]?.type).toBe('h3');
    expect(blocks[2]?.content).toBe('Sub-heading 3');
  });

  it('parses fenced code blocks', () => {
    const md = '```ts\nconst a = 1;\nconsole.log(a);\n```';
    const blocks = parseMarkdown(md);

    expect(blocks.length).toBe(1);
    expect(blocks[0]?.type).toBe('code_block');
    expect(blocks[0]?.language).toBe('ts');
    expect(blocks[0]?.content).toBe('const a = 1;\nconsole.log(a);');
  });

  it('parses list items', () => {
    const md = '- Item A\n* Item B\n1. Numbered 1\n2. Numbered 2';
    const blocks = parseMarkdown(md);

    expect(blocks.length).toBe(4);
    expect(blocks[0]?.type).toBe('list_item');
    expect(blocks[0]?.ordered).toBe(false);
    expect(blocks[0]?.content).toBe('Item A');

    expect(blocks[2]?.type).toBe('list_item');
    expect(blocks[2]?.ordered).toBe(true);
    expect(blocks[2]?.index).toBe(1);
    expect(blocks[2]?.content).toBe('Numbered 1');
  });

  it('parses blockquotes and dividers', () => {
    const md = '> Important note\n---\nAnother paragraph';
    const blocks = parseMarkdown(md);

    expect(blocks.length).toBe(3);
    expect(blocks[0]?.type).toBe('blockquote');
    expect(blocks[0]?.content).toBe('Important note');
    expect(blocks[1]?.type).toBe('divider');
    expect(blocks[2]?.type).toBe('paragraph');
    expect(blocks[2]?.content).toBe('Another paragraph');
  });
});
