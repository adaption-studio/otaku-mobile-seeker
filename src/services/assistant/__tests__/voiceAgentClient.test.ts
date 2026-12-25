import { describe, expect, it } from 'bun:test';

import {
  VoiceAgentClient,
  type VoiceServerEvent,
  type VoiceTransportSocket,
} from '@/services/assistant/voiceAgentClient';

class FakeVoiceTransportSocket implements VoiceTransportSocket {
  readyState = 0;
  onopen: (() => void) | null = null;
  onmessage: ((event: { readonly data?: string | ArrayBuffer | Blob | null }) => void) | null = null;
  onerror: ((event: { readonly type?: string }) => void) | null = null;
  onclose: ((event: { readonly code: number; readonly reason: string }) => void) | null = null;
  readonly sentFrames: string[] = [];
  closedCode: number | null = null;
  readonly url: string;

  constructor(url = '') {
    this.url = url;
  }

  send(data: string): void {
    this.sentFrames.push(data);
  }

  close(code?: number, reason = 'closed'): void {
    this.closedCode = code ?? 1000;
    this.readyState = 3;
    this.onclose?.({ code: this.closedCode, reason });
  }

  simulateOpen(): void {
    this.readyState = 1;
    this.onopen?.();
  }

  simulateDrop(code = 1006, reason = 'Network lost'): void {
    this.readyState = 3;
    this.onclose?.({ code, reason });
  }

  simulateServerJson(payload: Record<string, string>): void {
    this.onmessage?.({ data: JSON.stringify(payload) });
  }
}

describe('VoiceAgentClient lazy Silero VAD cascade transport & auto-reconnect', () => {
  it('opens zero WebSocket connections on configure while silent and flushes pre-roll FIFO on speech_start', async () => {
    const sockets: FakeVoiceTransportSocket[] = [];
    const events: VoiceServerEvent[] = [];
    const client = new VoiceAgentClient();

    client.configure({
      chatId: 'chat_123',
      onEvent: (event) => {
        events.push(event);
      },
      resolveAccessToken: async () => 'jwt_test_token',
      resolveWsUrl: (chatId) => `wss://api.otakufinance.trade/api/v1/ai/voice?chatId=${chatId ?? ''}`,
      createSocket: (url) => {
        const fake = new FakeVoiceTransportSocket(url);
        sockets.push(fake);

        return fake;
      },
    });

    // No upfront voice-agent socket opened while silent
    expect(sockets.length).toBe(0);

    // On-device Silero VAD detects speech and flushes pre-roll frames
    client.sendVadSpeechStart();
    client.appendAudio('cHJlUm9sbDE=');
    client.appendAudio('cHJlUm9sbDI=');
    client.sendVadSpeechEnd();

    await Promise.resolve();
    expect(sockets.length).toBe(1);

    const activeSocket = sockets[0];
    expect(activeSocket).toBeDefined();

    if (!activeSocket) {
      return;
    }

    expect(activeSocket.sentFrames.length).toBe(0);

    activeSocket.simulateOpen();
    activeSocket.simulateServerJson({
      type: 'session.ready',
      chatId: 'chat_123',
      voice: 'jenna',
    });

    expect(activeSocket.sentFrames).toEqual([
      JSON.stringify({ type: 'vad.speech_start' }),
      JSON.stringify({ type: 'audio.append', audioBase64: 'cHJlUm9sbDE=' }),
      JSON.stringify({ type: 'audio.append', audioBase64: 'cHJlUm9sbDI=' }),
      JSON.stringify({ type: 'vad.speech_end' }),
    ]);

    expect(events[0]).toEqual({
      type: 'session.ready',
      chatId: 'chat_123',
      voice: 'jenna',
    });

    client.disconnect();
    expect(activeSocket.closedCode).toBe(1000);
  });

  it('auto-reconnects with preserved chatId on abnormal 1006 network drop and flushes queued commands', async () => {
    const sockets: FakeVoiceTransportSocket[] = [];
    const events: VoiceServerEvent[] = [];
    let closedCount = 0;
    const client = new VoiceAgentClient();

    client.configure({
      onEvent: (event) => {
        events.push(event);
      },
      onClose: () => {
        closedCount += 1;
      },
      resolveAccessToken: async () => 'jwt_fresh_token',
      resolveWsUrl: (chatId) =>
        `wss://api.otakufinance.trade/api/v1/ai/voice${chatId ? `?chatId=${chatId}` : ''}`,
      reconnectBaseDelayMs: 10,
      maxReconnectAttempts: 3,
      createSocket: (url) => {
        const fake = new FakeVoiceTransportSocket(url);
        sockets.push(fake);

        return fake;
      },
    });

    client.sendTextTurn('Hello Otaku');
    await Promise.resolve();
    expect(sockets.length).toBe(1);

    sockets[0]?.simulateOpen();
    sockets[0]?.simulateServerJson({
      type: 'session.ready',
      chatId: 'chat_persisted_99',
      voice: 'aura',
    });

    // Simulate Wi-Fi -> 5G abnormal drop (1006)
    sockets[0]?.simulateDrop(1006, 'Connection reset');
    expect(closedCount).toBe(0);
    expect(events.some((e) => e.type === 'session.reconnecting')).toBe(true);

    // Queue a turn while disconnected; it should flush as soon as socket #2 opens
    client.sendTextTurn('Are you still there?');
    await new Promise((resolve) => setTimeout(resolve, 40));

    expect(sockets.length).toBe(2);
    expect(sockets[1]?.url).toContain('chatId=chat_persisted_99');

    sockets[1]?.simulateOpen();
    expect(sockets[1]?.sentFrames).toContain(
      JSON.stringify({ type: 'text.send', text: 'Are you still there?' }),
    );

    client.disconnect();
  });

  it('fails fast without retrying on 4401 auth rejection and calls onClose cleanly', async () => {
    const sockets: FakeVoiceTransportSocket[] = [];
    const events: VoiceServerEvent[] = [];
    let closedCount = 0;
    const client = new VoiceAgentClient();

    client.configure({
      onEvent: (event) => {
        events.push(event);
      },
      onClose: () => {
        closedCount += 1;
      },
      resolveAccessToken: async () => 'jwt_expired',
      resolveWsUrl: () => 'wss://api.otakufinance.trade/api/v1/ai/voice',
      reconnectBaseDelayMs: 5,
      maxReconnectAttempts: 3,
      createSocket: (url) => {
        const fake = new FakeVoiceTransportSocket(url);
        sockets.push(fake);

        return fake;
      },
    });

    client.sendVadSpeechStart();
    await Promise.resolve();

    sockets[0]?.simulateDrop(4401, 'Unauthorized');
    await new Promise((resolve) => setTimeout(resolve, 30));

    expect(sockets.length).toBe(1);
    expect(closedCount).toBe(1);
    expect(events.some((e) => e.type === 'error' && e.fatal)).toBe(true);
  });
});
