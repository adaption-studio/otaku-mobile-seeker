import { describe, expect, it } from 'bun:test';
import { createIdempotentHandler } from '../useIdempotentCallback';

describe('useIdempotentCallback / createIdempotentHandler', () => {
  it('executes immediately on the first call (leading-edge)', () => {
    let callCount = 0;

    const handler = createIdempotentHandler(() => {
      callCount += 1;

      return 'success';
    });

    const result = handler();
    expect(result).toBe('success');
    expect(callCount).toBe(1);
  });

  it('drops rapid double-clicks within cooldown period', () => {
    let callCount = 0;

    const handler = createIdempotentHandler(
      () => {
        callCount += 1;

        return callCount;
      },
      { cooldownMs: 300 },
    );

    const first = handler();
    const second = handler(); // Rapid second click
    const third = handler(); // Rapid third click

    expect(first).toBe(1);
    expect(second).toBeUndefined();
    expect(third).toBeUndefined();
    expect(callCount).toBe(1);
  });

  it('allows subsequent clicks after cooldown period expires', async () => {
    let callCount = 0;

    const handler = createIdempotentHandler(
      () => {
        callCount += 1;

        return callCount;
      },
      { cooldownMs: 50 },
    );

    const first = handler();
    expect(first).toBe(1);

    await new Promise((resolve) => setTimeout(resolve, 60));

    const second = handler();
    expect(second).toBe(2);
    expect(callCount).toBe(2);
  });

  it('locks execution while an async request (Promise) is in-flight', async () => {
    let requestCount = 0;

    const handler = createIdempotentHandler(
      async () => {
        requestCount += 1;
        await new Promise((resolve) => setTimeout(resolve, 100));

        return 'network_data';
      },
      { cooldownMs: 10 },
    );

    const firstPromise = handler();
    expect(requestCount).toBe(1);

    // Call again while first promise is still pending
    const secondAttempt = handler();
    const thirdAttempt = handler();

    expect(secondAttempt).toBeUndefined();
    expect(thirdAttempt).toBeUndefined();
    expect(requestCount).toBe(1);

    const result = await firstPromise;
    expect(result).toBe('network_data');

    // After resolution, new request is allowed
    await new Promise((resolve) => setTimeout(resolve, 15));
    const nextPromise = handler();
    expect(requestCount).toBe(2);
    await nextPromise;
  });

  it('unlocks properly even if the async request rejects', async () => {
    let requestCount = 0;

    const handler = createIdempotentHandler(
      async () => {
        requestCount += 1;
        await new Promise((resolve) => setTimeout(resolve, 40));
        throw new Error('network_failure');
      },
      { cooldownMs: 10 },
    );

    const firstPromise = handler();
    expect(requestCount).toBe(1);

    const secondAttempt = handler();
    expect(secondAttempt).toBeUndefined();

    try {
      await firstPromise;
    } catch {
      // Expected rejection
    }

    // Now after failure, next request is allowed
    await new Promise((resolve) => setTimeout(resolve, 15));
    const nextPromise = handler();
    expect(requestCount).toBe(2);

    try {
      await nextPromise;
    } catch {
      // Expected rejection
    }
  });
});
