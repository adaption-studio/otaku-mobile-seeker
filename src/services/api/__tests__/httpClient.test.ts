import { beforeEach, describe, expect, it } from 'bun:test';

import { httpSend, parseErrorEnvelope } from '@/services/api/httpClient';

type QueuedResponse = { status: number; body: string };

let queued: QueuedResponse[] = [];

function installQueuedFetch(): void {
  const handler = async () => {
    const next = queued.shift();

    if (next === undefined) {
      throw new Error('No mock response queued');
    }

    return new Response(next.body, {
      status: next.status,
      headers: { 'content-type': 'application/json' },
    });
  };

  // SAFETY: test double for the global fetch; the network layer only invokes the call signature.
  globalThis.fetch = Object.assign(handler, { preconnect: () => {} });
}

describe('httpClient', () => {
  beforeEach(() => {
    queued = [];
    installQueuedFetch();
  });

  it('returns the raw status and body for a success response', async () => {
    queued = [{ status: 200, body: JSON.stringify({ ok: true }) }];

    const response = await httpSend({ method: 'GET', path: '/api/v1/x' });

    expect(response.status).toBe(200);
    expect(response.body).toBe('{"ok":true}');
  });

  it('throws a typed error carrying the HTTP-mapped and server codes', async () => {
    queued = [{ status: 401, body: JSON.stringify({ success: false, error: 'expired', code: 'UNAUTHORIZED' }) }];

    await expect(httpSend({ method: 'GET', path: '/api/v1/x' })).rejects.toMatchObject({
      name: 'ApiError',
      code: 'unauthorized',
      serverCode: 'UNAUTHORIZED',
      status: 401,
    });
  });

  it('maps a transport failure to a network ApiError', async () => {
    const failing = async () => {
      throw new Error('boom');
    };

    // SAFETY: test double for the global fetch; the network layer only invokes the call signature.
    globalThis.fetch = Object.assign(failing, { preconnect: () => {} });

    await expect(httpSend({ method: 'GET', path: '/api/v1/x' })).rejects.toMatchObject({ code: 'network' });
  });

  it('reads structured fields from the error envelope', () => {
    const parsed = parseErrorEnvelope(
      JSON.stringify({ error: 'Validation Error', code: 'VALIDATION_ERROR', requestId: 'req-1' }),
    );

    expect(parsed.message).toBe('Validation Error');
    expect(parsed.serverCode).toBe('VALIDATION_ERROR');
    expect(parsed.requestId).toBe('req-1');
  });
});
