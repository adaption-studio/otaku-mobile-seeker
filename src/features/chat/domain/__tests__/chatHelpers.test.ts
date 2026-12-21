import { describe, expect, it } from 'bun:test';
import {
  formatAttachmentBadgeLabel,
  formatAttachmentSubtitle,
  formatDuration,
  formatFileSize,
  formatPercentChange,
  formatPrice,
  formatVideoClock,
  inferAttachmentKind,
} from '../chatHelpers';
import { prepareChatMessages, serializeChatMessage } from '@/services/chat/chatProtocol';

describe('chatHelpers', () => {
  it('formats prices correctly', () => {
    expect(formatPrice(0.045)).toBe('$0.0450');
    expect(formatPrice(125.5)).toBe('$125.50');
    expect(formatPrice(undefined)).toBe('$0.00');
  });

  it('formats percent change correctly', () => {
    const pos = formatPercentChange(23.06);
    expect(pos.text).toBe('+23.06%');
    expect(pos.isPositive).toBe(true);

    const neg = formatPercentChange(-5.4);
    expect(neg.text).toBe('-5.40%');
    expect(neg.isPositive).toBe(false);
  });

  it('formats duration in seconds and minutes', () => {
    expect(formatDuration(24)).toBe('24s');
    expect(formatDuration(65)).toBe('1m 5s');
  });

  it('infers attachment kinds and formats subtitles for image, video, and document attachments', () => {
    expect(formatFileSize(512)).toBe('512 B');
    expect(formatFileSize(48 * 1024)).toBe('48 KB');
    expect(formatFileSize(1.5 * 1024 * 1024)).toBe('1.5 MB');
    expect(formatVideoClock(14_200)).toBe('0:14');

    expect(inferAttachmentKind({ type: 'application/pdf', name: 'whitepaper.pdf' })).toBe('document');
    expect(inferAttachmentKind({ type: 'video/mp4', name: 'demo.mp4' })).toBe('video');
    expect(inferAttachmentKind({ type: 'image/jpeg', name: 'chart.jpg' })).toBe('image');

    expect(formatAttachmentBadgeLabel({ type: 'application/pdf', name: 'whitepaper.pdf' })).toBe('PDF');
    expect(formatAttachmentBadgeLabel({ type: 'text/markdown', name: 'notes.markdown' })).toBe('MD');
    expect(
      formatAttachmentSubtitle({
        uri: '',
        kind: 'document',
        name: 'audit.pdf',
        type: 'application/pdf',
        size: 1_572_864,
      }),
    ).toBe('PDF · 1.5 MB');

    expect(
      formatAttachmentSubtitle({
        uri: 'file:///clip.mp4',
        kind: 'video',
        name: 'clip.mp4',
        type: 'video/mp4',
        durationMs: 14_000,
      }),
    ).toBe('Video · 0:14');
  });

  it('preserves accurate historical placeholders for documents, videos, and images in chatProtocol', () => {
    const prepared = prepareChatMessages([
      {
        id: 'm1',
        role: 'user',
        parts: [
          { type: 'text', text: 'Check this PDF' },
          {
            type: 'file',
            mediaType: 'application/pdf',
            filename: 'whitepaper.pdf',
            url: 'data:application/pdf;base64,AAAA',
          },
        ],
      },
      {
        id: 'm2',
        role: 'user',
        parts: [
          { type: 'text', text: 'Now check this image' },
          {
            type: 'file',
            mediaType: 'image/jpeg',
            filename: 'frame.jpg',
            url: 'data:image/jpeg;base64,BBBB',
          },
        ],
      },
    ]);

    expect(prepared[0]?.parts[1]).toEqual({ type: 'text', text: '[Document: whitepaper.pdf]' });
    expect(prepared[1]?.parts[1]).toEqual({
      type: 'file',
      mediaType: 'image/jpeg',
      filename: 'frame.jpg',
      url: 'data:image/jpeg;base64,BBBB',
    });

    const serializedVideo = serializeChatMessage({
      id: 'm3',
      role: 'user',
      parts: [
        { type: 'text', text: 'Clip' },
        {
          type: 'file',
          mediaType: 'video/mp4',
          filename: 'trade.mp4',
          url: 'data:video/mp4;base64,CCCC',
        },
      ],
    });

    expect(serializedVideo.content.parts[1]).toEqual({ type: 'text', text: '[Video: trade.mp4]' });
  });
});
