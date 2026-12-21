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

  send(data: string): void {
    this.sentFrames.push(data);
  }

  close(code?: number): void {
    this.closedCode = code ?? 1000;
    this.readyState = 3;
    this.onclose?.({ code: this.closedCode, reason: 'closed' });
  }

  simulateOpen(): void {
    this.readyState = 1;
    this.onopen?.();
  }

  simulateServerJson(payload: Record<string, string>): void {
    this.onmessage?.({ data: JSON.stringify(payload) });
  }
}

describe('VoiceAgentClient lazy Silero VAD cascade transport', () => {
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
      createSocket: () => {
        const fake = new FakeVoiceTransportSocket();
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
});
