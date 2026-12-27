import { describe, expect, test } from 'bun:test';

import {
  getInAppCameraSnapshot,
  requestInAppCameraCapture,
  resolveInAppCameraCapture,
  setInAppCameraInlineHostActive,
  subscribeInAppCamera,
} from '@/services/chat/inAppCameraStore';
import {
  isSystemPromptLockGraceActive,
  subscribeSystemPromptLockGraceExpired,
  withSystemPromptLockGrace,
} from '@/services/security/systemPromptLockGrace';

describe('inAppCameraStore & systemPromptLockGrace', () => {
  test('opens in-app camera, resolves captured JPEG outcome, and closes state deterministically', async () => {
    let emissions = 0;

    const unsub = subscribeInAppCamera(() => {
      emissions += 1;
    });

    expect(getInAppCameraSnapshot().isOpen).toBe(false);

    const capturePromise = requestInAppCameraCapture();

    expect(getInAppCameraSnapshot().isOpen).toBe(true);

    resolveInAppCameraCapture({
      status: 'captured',
      uri: 'file:///cache/photo_1.jpg',
      base64: '/9j/4AAQSkZJRgABAQAAAQABAAD/',
      width: 1080,
      height: 1440,
    });

    const outcome = await capturePromise;

    expect(outcome.status).toBe('captured');

    if (outcome.status === 'captured') {
      expect(outcome.width).toBe(1080);
      expect(outcome.base64.startsWith('/9j/')).toBe(true);
    }

    expect(getInAppCameraSnapshot().isOpen).toBe(false);
    expect(emissions).toBeGreaterThanOrEqual(2);
    unsub();
  });

  test('supersedes an earlier pending camera request cleanly with cancelled and tracks inline host flag', async () => {
    setInAppCameraInlineHostActive(true);
    expect(getInAppCameraSnapshot().inlineHostActive).toBe(true);

    const first = requestInAppCameraCapture();
    const second = requestInAppCameraCapture();

    expect((await first).status).toBe('cancelled');

    resolveInAppCameraCapture({ status: 'pick_gallery' });
    expect((await second).status).toBe('pick_gallery');

    setInAppCameraInlineHostActive(false);
    expect(getInAppCameraSnapshot().inlineHostActive).toBe(false);
  });

  test('withSystemPromptLockGrace activates only while promise runs and clears immediately on completion or error', async () => {
    expect(isSystemPromptLockGraceActive()).toBe(false);

    const result = await withSystemPromptLockGrace(async () => {
      expect(isSystemPromptLockGraceActive()).toBe(true);

      return 'granted';
    });

    expect(result).toBe('granted');
    expect(isSystemPromptLockGraceActive()).toBe(false);

    await expect(
      withSystemPromptLockGrace(async () => {
        expect(isSystemPromptLockGraceActive()).toBe(true);
        throw new Error('denied');
      }),
    ).rejects.toThrow('denied');

    expect(isSystemPromptLockGraceActive()).toBe(false);
  });

  test('withSystemPromptLockGrace enforces hard ceiling and notifies fail-closed expiry listeners', async () => {
    let expiredFired = 0;

    const unsub = subscribeSystemPromptLockGraceExpired(() => {
      expiredFired += 1;
    });

    let releaseTask: (() => void) | undefined;

    const hangingTask = new Promise<void>((resolve) => {
      releaseTask = resolve;
    });

    const wrapped = withSystemPromptLockGrace(() => hangingTask, 1_000);

    expect(isSystemPromptLockGraceActive()).toBe(true);
    await new Promise((resolve) => setTimeout(resolve, 1_060));

    expect(isSystemPromptLockGraceActive()).toBe(false);
    expect(expiredFired).toBe(1);

    releaseTask?.();
    await wrapped;
    unsub();
  });
});
