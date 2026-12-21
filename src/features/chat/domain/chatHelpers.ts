import type { AttachedMedia, AttachedMediaKind } from './chatTypes';

export interface PercentChangeResult {
  text: string;
  isPositive: boolean;
}

export function formatPrice(value: number | string | undefined | null): string {
  if (value === undefined || value === null) return '$0.00';

  const num = Number(value);

  if (Number.isNaN(num)) return '$0.00';

  if (num < 0.0001) return `$${num.toFixed(6)}`;

  if (num < 1) return `$${num.toFixed(4)}`;

  return `$${num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function formatPercentChange(value: number | string | undefined | null): PercentChangeResult {
  if (value === undefined || value === null) {
    return { text: '+0.00%', isPositive: true };
  }

  const num = Number(value);

  if (Number.isNaN(num)) {
    return { text: '+0.00%', isPositive: true };
  }

  const isPositive = num >= 0;
  const prefix = isPositive ? '+' : '';

  return {
    text: `${prefix}${num.toFixed(2)}%`,
    isPositive,
  };
}

export function formatDuration(seconds: number): string {
  if (seconds < 60) {
    return `${Math.max(1, Math.round(seconds))}s`;
  }

  const mins = Math.floor(seconds / 60);
  const secs = Math.round(seconds % 60);

  return `${mins}m ${secs}s`;
}

export function formatFileSize(bytes: number | undefined): string | undefined {
  if (bytes === undefined || !Number.isFinite(bytes) || bytes <= 0) {
    return undefined;
  }

  if (bytes < 1024) {
    return `${Math.round(bytes)} B`;
  }

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(bytes < 10 * 1024 ? 1 : 0)} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatVideoClock(durationMs: number | undefined): string | undefined {
  if (durationMs === undefined || !Number.isFinite(durationMs) || durationMs <= 0) {
    return undefined;
  }

  const totalSeconds = Math.max(1, Math.round(durationMs / 1000));
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;

  return `${mins}:${secs < 10 ? `0${secs}` : secs}`;
}

export function inferAttachmentKind(
  media: Pick<AttachedMedia, 'kind' | 'type' | 'name'>,
): AttachedMediaKind {
  if (media.kind) {
    return media.kind;
  }

  const mime = (media.type ?? '').toLowerCase();

  if (mime.startsWith('video/')) {
    return 'video';
  }

  if (mime.startsWith('image/')) {
    return 'image';
  }

  const lowerName = (media.name ?? '').toLowerCase();

  if (/\.(mp4|mov|webm|mkv|m4v)$/u.test(lowerName)) {
    return 'video';
  }

  if (/\.(jpg|jpeg|png|webp|gif|heic)$/u.test(lowerName)) {
    return 'image';
  }

  return mime.length > 0 || lowerName.includes('.') ? 'document' : 'image';
}

export function formatAttachmentBadgeLabel(
  media: Pick<AttachedMedia, 'kind' | 'type' | 'name'>,
): string {
  const kind = inferAttachmentKind(media);

  if (kind === 'video') return 'VID';

  if (kind === 'image') return 'IMG';

  const name = (media.name ?? '').trim();
  const dotIdx = name.lastIndexOf('.');

  if (dotIdx >= 0 && dotIdx < name.length - 1) {
    const ext = name.slice(dotIdx + 1).toUpperCase();

    if (ext.length >= 2 && ext.length <= 4) {
      return ext === 'MARKDOWN' ? 'MD' : ext;
    }
  }

  const mime = (media.type ?? '').toLowerCase();

  if (mime === 'application/pdf') return 'PDF';

  if (mime.includes('csv')) return 'CSV';

  if (mime.includes('json')) return 'JSON';

  if (mime.includes('markdown')) return 'MD';

  if (mime.startsWith('text/')) return 'TXT';

  return 'DOC';
}

export function formatAttachmentSubtitle(media: AttachedMedia): string {
  const kind = inferAttachmentKind(media);
  const sizeLabel = formatFileSize(media.size);

  if (kind === 'video') {
    const clock = formatVideoClock(media.durationMs);

    if (clock && sizeLabel) return `Video · ${clock} · ${sizeLabel}`;

    if (clock) return `Video · ${clock}`;

    if (sizeLabel) return `Video · ${sizeLabel}`;

    return 'Video';
  }

  if (kind === 'document') {
    const badge = formatAttachmentBadgeLabel(media);

    return sizeLabel ? `${badge} · ${sizeLabel}` : `${badge} Document`;
  }

  return sizeLabel ? `Photo · ${sizeLabel}` : 'Photo';
}
