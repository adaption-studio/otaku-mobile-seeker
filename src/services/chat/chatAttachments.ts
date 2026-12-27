import { Camera } from 'expo-camera';
import { File } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { Keyboard, Platform } from 'react-native';

import type { AttachedMedia } from '@/features/chat/domain/chatTypes';
import { VoiceAssistantService } from '@/services/assistant/voiceAssistant';
import { requestInAppCameraCapture } from '@/services/chat/inAppCameraStore';
import { withSystemPromptLockGrace } from '@/services/security/systemPromptLockGrace';

const MAX_DOCUMENT_BYTES = 3_500_000;

const MAX_IMAGE_BYTES = 4_000_000;

const MAX_VIDEO_SOURCE_BYTES = 60 * 1024 * 1024;

/**
 * Strictly limited document extensions (zero HTML, XML, SVG, or executable/code scripts
 * to eliminate XSS and XXE surfaces).
 */
const ALLOWED_DOCUMENT_EXTENSIONS = new Map<string, string>([
  ['.pdf', 'application/pdf'],
  ['.txt', 'text/plain'],
  ['.md', 'text/markdown'],
  ['.markdown', 'text/markdown'],
  ['.csv', 'text/csv'],
  ['.tsv', 'text/tab-separated-values'],
  ['.json', 'application/json'],
  ['.jsonl', 'application/json'],
]);

const ALLOWED_DOCUMENT_PICKER_MIMES: string[] = [
  'application/pdf',
  'text/plain',
  'text/markdown',
  'text/csv',
  'text/comma-separated-values',
  'text/tab-separated-values',
  'application/json',
];

/**
 * Strictly raster-only image formats (JPEG, PNG, WebP). SVG (`image/svg+xml`) is
 * explicitly excluded to prevent XML/XXE and script injection.
 */
const ALLOWED_RASTER_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

const ALLOWED_RASTER_IMAGE_EXTENSIONS = new Set([
  '',
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
]);

export type PickedChatAttachment = AttachedMedia & {
  dataUrl: string;
};

export type ChatAttachmentErrorCode =
  | 'camera_permission'
  | 'file_too_large'
  | 'unsupported_file'
  | 'read_failed';

export class ChatAttachmentError extends Error {
  readonly code: ChatAttachmentErrorCode;

  constructor(code: ChatAttachmentErrorCode, message: string) {
    super(message);
    this.name = 'ChatAttachmentError';
    this.code = code;
  }
}

function extractExtension(filename: string | undefined): string {
  const lower = (filename ?? '').trim().toLowerCase();
  const dotIdx = lower.lastIndexOf('.');

  return dotIdx >= 0 ? lower.slice(dotIdx) : '';
}

function estimateBase64Bytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');

  if (commaIdx === -1) {
    return 0;
  }

  const base64Len = dataUrl.length - commaIdx - 1;

  return Math.max(0, Math.floor((base64Len * 3) / 4));
}

function verifyBase64RasterMagicHeader(base64Payload: string): 'image/jpeg' | 'image/png' | 'image/webp' | undefined {
  const head = base64Payload.trimStart().slice(0, 24);

  // JPEG magic: FF D8 FF -> base64 starts with "/9j/"
  if (head.startsWith('/9j/')) {
    return 'image/jpeg';
  }

  // PNG magic: 89 50 4E 47 0D 0A 1A 0A -> base64 starts with "iVBORw0KGgo"
  if (head.startsWith('iVBORw0KGgo')) {
    return 'image/png';
  }

  // WebP magic: "RIFF"...."WEBP" -> base64 starts with "UklGR"
  if (head.startsWith('UklGR')) {
    return 'image/webp';
  }

  return undefined;
}

function extractBase64Body(dataUrl: string): string {
  const commaIdx = dataUrl.indexOf(',');

  return commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : '';
}

function resolveAllowedDocumentMime(
  rawMime: string | undefined,
  filename: string | undefined,
): string | undefined {
  const ext = extractExtension(filename);

  if (ext.length > 0) {
    return ALLOWED_DOCUMENT_EXTENSIONS.get(ext);
  }

  const normalizedMime = (rawMime ?? '').trim().toLowerCase();

  if (
    normalizedMime === 'application/pdf' ||
    normalizedMime === 'text/plain' ||
    normalizedMime === 'text/markdown' ||
    normalizedMime === 'text/x-markdown' ||
    normalizedMime === 'text/csv' ||
    normalizedMime === 'text/comma-separated-values' ||
    normalizedMime === 'text/tab-separated-values' ||
    normalizedMime === 'application/json' ||
    normalizedMime === 'application/x-ndjson'
  ) {
    return normalizedMime === 'text/x-markdown'
      ? 'text/markdown'
      : normalizedMime === 'text/comma-separated-values'
        ? 'text/csv'
        : normalizedMime === 'application/x-ndjson'
          ? 'application/json'
          : normalizedMime;
  }

  return undefined;
}

export async function pickChatImage(): Promise<PickedChatAttachment | undefined> {
  const result = await withSystemPromptLockGrace(() =>
    ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: false,
      quality: 0.82,
      base64: true,
    }),
  );

  if (result.canceled || result.assets.length === 0) return undefined;

  const asset = result.assets[0];

  if (!asset?.base64) {
    throw new ChatAttachmentError('read_failed', 'The selected photo could not be read.');
  }

  const ext = extractExtension(asset.fileName ?? undefined);
  const rawMime = (asset.mimeType ?? 'image/jpeg').toLowerCase();
  const verifiedMime = verifyBase64RasterMagicHeader(asset.base64);

  if (
    !verifiedMime ||
    !ALLOWED_RASTER_IMAGE_MIMES.has(rawMime) ||
    !ALLOWED_RASTER_IMAGE_EXTENSIONS.has(ext)
  ) {
    throw new ChatAttachmentError(
      'unsupported_file',
      'Only JPEG, PNG, and WebP photos are supported.',
    );
  }

  const size = asset.fileSize ?? Math.floor((asset.base64.length * 3) / 4);

  if (size > MAX_IMAGE_BYTES) {
    throw new ChatAttachmentError('file_too_large', 'Photo exceeds the 4 MB limit.');
  }

  return {
    uri: asset.uri,
    kind: 'image',
    name: asset.fileName ?? 'photo.jpg',
    type: verifiedMime,
    size,
    dataUrl: `data:${verifiedMime};base64,${asset.base64}`,
  };
}

export async function captureChatCameraImage(): Promise<PickedChatAttachment | undefined> {
  const currentPerm = await Camera.getCameraPermissionsAsync();

  if (!currentPerm.granted) {
    const requested = await withSystemPromptLockGrace(() =>
      Camera.requestCameraPermissionsAsync(),
    );

    if (!requested.granted) {
      throw new ChatAttachmentError(
        'camera_permission',
        'Camera permission is required to take a photo.',
      );
    }
  }

  Keyboard.dismiss();

  const outcome = await requestInAppCameraCapture();

  if (outcome.status === 'cancelled') {
    return undefined;
  }

  if (outcome.status === 'pick_gallery') {
    return await pickChatImage();
  }

  const verifiedMime = verifyBase64RasterMagicHeader(outcome.base64);

  if (!verifiedMime) {
    throw new ChatAttachmentError(
      'unsupported_file',
      'Captured photo could not be verified as a valid raster image.',
    );
  }

  const size = Math.floor((outcome.base64.length * 3) / 4);

  if (size > MAX_IMAGE_BYTES) {
    throw new ChatAttachmentError('file_too_large', 'Photo exceeds the 4 MB limit.');
  }

  return {
    uri: outcome.uri,
    kind: 'image',
    name: `camera_${Date.now()}.jpg`,
    type: verifiedMime,
    size,
    dataUrl: `data:${verifiedMime};base64,${outcome.base64}`,
  };
}

export async function pickChatVideo(): Promise<PickedChatAttachment | undefined> {
  const result = await withSystemPromptLockGrace(() =>
    ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['videos'],
      allowsEditing: false,
      quality: 0.8,
    }),
  );

  if (result.canceled || result.assets.length === 0) return undefined;

  const asset = result.assets[0];

  if (!asset) return undefined;

  if (asset.fileSize !== undefined && asset.fileSize > MAX_VIDEO_SOURCE_BYTES) {
    throw new ChatAttachmentError(
      'file_too_large',
      'Please choose a video clip under 60 MB.',
    );
  }

  const videoMime = (asset.mimeType ?? 'video/mp4').toLowerCase();
  const displayName = asset.fileName ?? `video_${Date.now()}.mp4`;
  const extracted = await VoiceAssistantService.extractVideoFrames(asset.uri, 4);

  if (extracted && extracted.frames.length > 0) {
    const firstFrame = extracted.frames[0];

    return {
      uri: asset.uri,
      kind: 'video',
      name: displayName,
      type: videoMime,
      size: asset.fileSize,
      durationMs: extracted.durationMs > 0 ? extracted.durationMs : (asset.duration ?? undefined),
      thumbnailUri: firstFrame?.dataUrl,
      dataUrl: firstFrame?.dataUrl ?? `data:${videoMime};base64,AAAA`,
      frames: extracted.frames,
    };
  }

  let fallbackDataUrl = `data:${videoMime};base64,AAAA`;

  try {
    const videoFile = new File(asset.uri);

    if (videoFile.size > 0 && videoFile.size <= MAX_DOCUMENT_BYTES) {
      const base64 = await videoFile.base64();
      fallbackDataUrl = `data:${videoMime};base64,${base64}`;
    }
  } catch {
    // Keep lightweight metadata placeholder data URL so sendMessage succeeds cleanly.
  }

  return {
    uri: asset.uri,
    kind: 'video',
    name: displayName,
    type: videoMime,
    size: asset.fileSize,
    durationMs: asset.duration ?? undefined,
    dataUrl: fallbackDataUrl,
  };
}

export async function pickChatDocument(): Promise<PickedChatAttachment | undefined> {
  if (Platform.OS === 'android' && VoiceAssistantService.isAvailable()) {
    const picked = await withSystemPromptLockGrace(() =>
      VoiceAssistantService.pickAttachment('files'),
    );

    if (!picked) {
      return undefined;
    }

    const byteSize = picked.size ?? estimateBase64Bytes(picked.dataUrl);
    const filename = picked.name ?? 'document';
    const rawMime = picked.mediaType.trim().toLowerCase();
    const ext = extractExtension(filename);
    const base64Body = extractBase64Body(picked.dataUrl);

    if (ALLOWED_RASTER_IMAGE_MIMES.has(rawMime) && ALLOWED_RASTER_IMAGE_EXTENSIONS.has(ext)) {
      const verifiedImageMime = verifyBase64RasterMagicHeader(base64Body);

      if (!verifiedImageMime) {
        throw new ChatAttachmentError(
          'unsupported_file',
          'Invalid image file. Only JPEG, PNG, and WebP images are allowed.',
        );
      }

      if (byteSize > MAX_IMAGE_BYTES) {
        throw new ChatAttachmentError('file_too_large', 'Photo exceeds the 4 MB limit.');
      }

      const cleanImageDataUrl = `data:${verifiedImageMime};base64,${base64Body}`;

      return {
        uri: cleanImageDataUrl,
        kind: 'image',
        name: filename,
        type: verifiedImageMime,
        size: byteSize,
        dataUrl: cleanImageDataUrl,
      };
    }

    if (byteSize > MAX_DOCUMENT_BYTES) {
      throw new ChatAttachmentError(
        'file_too_large',
        'Document exceeds the 3.5 MB limit. Please upload a smaller file.',
      );
    }

    const resolvedMime = resolveAllowedDocumentMime(rawMime, filename);

    if (!resolvedMime) {
      throw new ChatAttachmentError(
        'unsupported_file',
        'Supported documents: PDF, TXT, MD, CSV, TSV, JSON, or JSONL only.',
      );
    }

    // Verify %PDF- ("JVBERi0" in base64) magic header for PDF documents
    if (resolvedMime === 'application/pdf' && !base64Body.startsWith('JVBERi0')) {
      throw new ChatAttachmentError(
        'unsupported_file',
        'The selected file is not a valid PDF document.',
      );
    }

    const normalizedDataUrl = `data:${resolvedMime};base64,${base64Body}`;

    return {
      uri: picked.uri ?? normalizedDataUrl,
      kind: 'document',
      name: filename,
      type: resolvedMime,
      size: byteSize,
      dataUrl: normalizedDataUrl,
    };
  }

  const picked = await withSystemPromptLockGrace(() =>
    File.pickFileAsync({
      multipleFiles: false,
      mimeTypes: ALLOWED_DOCUMENT_PICKER_MIMES,
    }),
  );

  if (picked.canceled || !picked.result) {
    return undefined;
  }

  const file = picked.result;
  const filename = file.name || 'document';
  const rawMime = file.type.trim().toLowerCase();
  const ext = extractExtension(filename);

  if (ALLOWED_RASTER_IMAGE_MIMES.has(rawMime) && ALLOWED_RASTER_IMAGE_EXTENSIONS.has(ext)) {
    if (file.size > MAX_IMAGE_BYTES) {
      throw new ChatAttachmentError('file_too_large', 'Photo exceeds the 4 MB limit.');
    }

    const base64 = await file.base64();
    const verifiedImageMime = verifyBase64RasterMagicHeader(base64);

    if (!verifiedImageMime) {
      throw new ChatAttachmentError(
        'unsupported_file',
        'Invalid image file. Only JPEG, PNG, and WebP images are allowed.',
      );
    }

    return {
      uri: file.uri,
      kind: 'image',
      name: filename,
      type: verifiedImageMime,
      size: file.size,
      dataUrl: `data:${verifiedImageMime};base64,${base64}`,
    };
  }

  if (file.size > MAX_DOCUMENT_BYTES) {
    throw new ChatAttachmentError(
      'file_too_large',
      'Document exceeds the 3.5 MB limit. Please upload a smaller file.',
    );
  }

  const resolvedMime = resolveAllowedDocumentMime(rawMime, filename);

  if (!resolvedMime) {
    throw new ChatAttachmentError(
      'unsupported_file',
      'Supported documents: PDF, TXT, MD, CSV, TSV, JSON, or JSONL only.',
    );
  }

  const base64 = await file.base64();

  if (resolvedMime === 'application/pdf' && !base64.startsWith('JVBERi0')) {
    throw new ChatAttachmentError(
      'unsupported_file',
      'The selected file is not a valid PDF document.',
    );
  }

  return {
    uri: file.uri,
    kind: 'document',
    name: filename,
    type: resolvedMime,
    size: file.size,
    dataUrl: `data:${resolvedMime};base64,${base64}`,
  };
}
