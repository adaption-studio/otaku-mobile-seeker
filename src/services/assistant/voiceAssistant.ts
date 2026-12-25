import { requireNativeModule, type EventSubscription } from 'expo-modules-core';

export interface AssistantEventPayload {
  triggerSource:
    | 'hardware_gesture'
    | 'system_assist'
    | 'in_app'
    | 'voice_mode'
    | 'native_voice_mode'
    | 'native_voice_stop'
    | 'native_voice_mute'
    | 'native_voice_unmute'
    | 'native_review_tx'
    | 'native_open_route';
  initialPrompt?: string;
}

export type AssistantAttachmentKind = 'screen' | 'photos' | 'video' | 'camera' | 'files';

export interface ExtractedVideoFrame {
  dataUrl: string;
  mediaType: string;
  timestampMs?: number;
}

export interface ExtractedVideoFramesResult {
  durationMs: number;
  frames: ExtractedVideoFrame[];
}

/** Attachment forwarded from the native overlay into the chat stream. */
export interface AssistantAttachment {
  kind: AssistantAttachmentKind;
  mediaType: string;
  dataUrl: string;
  name?: string;
  uri?: string;
  size?: number;
}

/** Query submitted inside the native assistant overlay. */
export interface AssistantQueryPayload {
  query: string;
  attachments: AssistantAttachment[];
}

/** 16 kHz mono PCM16 audio chunk emitted by the native microphone engine. */
export interface VoiceAudioChunkPayload {
  audioBase64: string;
  level: number;
  bass?: number;
  mid?: number;
  treble?: number;
}

/** Continuous 3-band acoustic voice pattern metering (mic input & AI TTS playback). */
export interface VoiceMeterPayload {
  level: number;
  bass: number;
  mid: number;
  treble: number;
  isPlayback: boolean;
}

/** On-device Silero VAD transition emitted by the native audio engine. */
export interface VoiceVadEventPayload {
  type: 'speech_start' | 'speech_end';
}

type NativeAssistantBridge = {
  isDefaultAssistant(): Promise<boolean>;
  openDefaultAssistantSettings(): Promise<void>;
  showAssistantOverlay(initialPrompt?: string): Promise<void>;
  hideAssistantOverlay(): Promise<void>;
  updateAssistantResponse(text: string, isFinal: boolean, cardJson?: string | null): Promise<void>;
  updateNativeVoiceState?(
    status: string,
    energy: number,
    transcript: string,
    toolLabel: string | null,
    error: string | null,
    cardJson: string | null,
  ): Promise<void>;
  showNativeTxProposal?(title: string | null): Promise<void>;
  setAssistantThinking(thinking: boolean): Promise<void>;
  captureScreenshot(): Promise<AssistantAttachment | null>;
  pickAttachment(kind: AssistantAttachmentKind): Promise<AssistantAttachment | null>;
  extractVideoFrames?(uriString: string, maxFrames: number): Promise<ExtractedVideoFramesResult | null>;
  isScreenshotEnabled(): Promise<boolean>;
  openScreenshotSettings(): Promise<void>;
  startVoiceCapture?(): Promise<boolean>;
  stopVoiceCapture?(): Promise<void>;
  enqueueVoiceAudio?(audioBase64: string): Promise<void>;
  stopVoicePlayback?(): Promise<number>;
  setVoiceMuted?(muted: boolean): Promise<void>;
  setOverlayVoiceCredential?(apiBaseUrl: string, apiKey: string): Promise<boolean>;
  clearOverlayVoiceCredential?(): Promise<void>;
  consumePendingNativeTxProposal?(): Promise<string | null>;
  addListener<T = AssistantEventPayload>(
    eventName: string,
    listener: (event: T) => void
  ): EventSubscription;
  removeListeners?(count: number): void;
};

export type VoiceAssistantErrorCode =
  | 'module_unavailable'
  | 'permission_denied'
  | 'listening_failed'
  | 'ui_error'
  | 'unknown';

export class VoiceAssistantError extends Error {
  readonly code: VoiceAssistantErrorCode;

  constructor(code: VoiceAssistantErrorCode, message: string, cause?: unknown) {
    super(message);
    this.name = 'VoiceAssistantError';
    this.code = code;

    if (cause !== undefined) {
      this.cause = cause;
    }
  }
}

let nativeModule: NativeAssistantBridge | null = null;

try {
  nativeModule = requireNativeModule<NativeAssistantBridge>('NativeAssistant');
} catch (cause) {
  console.warn('[VoiceAssistant] NativeAssistant module unavailable in this build:', cause);
  nativeModule = null;
}

export const VoiceAssistantService = {
  /**
   * Whether the native assistant module is available in this build.
   */
  isAvailable(): boolean {
    return nativeModule !== null;
  },

  /**
   * Checks if Otaku is registered as the default digital assistant in Android Settings.
   */
  async isDefaultAssistant(): Promise<boolean> {
    if (!nativeModule) {
      return false;
    }

    try {
      return await nativeModule.isDefaultAssistant();
    } catch (err: unknown) {
      throw new VoiceAssistantError(
        'unknown',
        `Failed to check if default assistant: ${err instanceof Error ? err.message : String(err)}`,
        err
      );
    }
  },

  /**
   * Opens Android Default Digital Assistant settings so the user can select Otaku.
   */
  async openDefaultAssistantSettings(): Promise<void> {
    if (!nativeModule) {
      throw new VoiceAssistantError(
        'module_unavailable',
        'NativeAssistant module is not available in this build.'
      );
    }

    try {
      await nativeModule.openDefaultAssistantSettings();
    } catch (err: unknown) {
      throw new VoiceAssistantError(
        'ui_error',
        `Failed to open default assistant settings: ${err instanceof Error ? err.message : String(err)}`,
        err
      );
    }
  },

  /**
   * Programmatically opens the assistant overlay UI.
   */
  async showAssistantOverlay(initialPrompt?: string): Promise<void> {
    if (!nativeModule) {
      throw new VoiceAssistantError(
        'module_unavailable',
        'NativeAssistant module is not available in this build.'
      );
    }

    try {
      await nativeModule.showAssistantOverlay(initialPrompt);
    } catch (err: unknown) {
      throw new VoiceAssistantError(
        'ui_error',
        `Failed to show assistant overlay: ${err instanceof Error ? err.message : String(err)}`,
        err
      );
    }
  },

  /**
   * Dismisses the assistant overlay UI.
   */
  async hideAssistantOverlay(): Promise<void> {
    if (!nativeModule) {
      throw new VoiceAssistantError(
        'module_unavailable',
        'NativeAssistant module is not available in this build.'
      );
    }

    try {
      await nativeModule.hideAssistantOverlay();
    } catch (err: unknown) {
      throw new VoiceAssistantError(
        'ui_error',
        `Failed to hide assistant overlay: ${err instanceof Error ? err.message : String(err)}`,
        err
      );
    }
  },

  /**
   * Subscribes to assistant trigger events.
   */
  subscribe(onTrigger: (event: AssistantEventPayload) => void): () => void {
    if (!nativeModule) {
      return () => {};
    }

    const sub = nativeModule.addListener('onAssistantTriggered', onTrigger);

    return () => {
      sub.remove();
    };
  },

  /**
   * Subscribes to queries submitted inside the native overlay so JS can stream
   * an AI reply and push it back with `updateAssistantResponse`.
   */
  subscribeToQuery(onQuery: (payload: AssistantQueryPayload) => void): () => void {
    if (!nativeModule?.addListener) {
      return () => {};
    }

    const sub = nativeModule.addListener<AssistantQueryPayload>('onAssistantQuery', onQuery);

    return () => {
      sub.remove();
    };
  },

  /** Subscribes to native Stop/dismiss actions to abort an active query stream. */
  subscribeToCancel(onCancel: () => void): () => void {
    if (!nativeModule) {
      return () => {};
    }

    const cancelSub = nativeModule.addListener('onAssistantCancelled', onCancel);
    const dismissSub = nativeModule.addListener('onAssistantDismissed', onCancel);

    return () => {
      cancelSub.remove();
      dismissSub.remove();
    };
  },

  /** Pushes streamed assistant text + optional structured card JSON into the native overlay. */
  async updateAssistantResponse(
    text: string,
    isFinal: boolean,
    cardJson?: string | null,
  ): Promise<void> {
    if (!nativeModule) {
      return;
    }

    try {
      await nativeModule.updateAssistantResponse(text, isFinal, cardJson ?? null);
    } catch (err: unknown) {
      console.warn(
        '[VoiceAssistant] Failed to update overlay response:',
        err instanceof Error ? err.message : String(err)
      );
    }
  },

  /** Updates the in-overlay native live voice UI without launching MainActivity. */
  async updateNativeVoiceState(input: {
    readonly status: string;
    readonly energy: number;
    readonly transcript: string;
    readonly toolLabel: string | null;
    readonly error: string | null;
    readonly cardJson?: string | null;
  }): Promise<void> {
    if (!nativeModule?.updateNativeVoiceState) {
      return;
    }

    try {
      await nativeModule.updateNativeVoiceState(
        input.status,
        input.energy,
        input.transcript,
        input.toolLabel,
        input.error,
        input.cardJson ?? null,
      );
    } catch (err: unknown) {
      console.warn(
        '[VoiceAssistant] Failed to update native voice UI state:',
        err instanceof Error ? err.message : String(err),
      );
    }
  },

  /** Shows a native Review & Approve CTA inside the floating system overlay. */
  async showNativeTxProposal(title: string | null): Promise<void> {
    if (!nativeModule?.showNativeTxProposal) {
      return;
    }

    try {
      await nativeModule.showNativeTxProposal(title);
    } catch (err: unknown) {
      console.warn(
        '[VoiceAssistant] Failed to show native tx proposal CTA:',
        err instanceof Error ? err.message : String(err),
      );
    }
  },

  /** Toggles the native overlay's "thinking" indicator. */
  async setAssistantThinking(thinking: boolean): Promise<void> {
    if (!nativeModule) {
      return;
    }

    try {
      await nativeModule.setAssistantThinking(thinking);
    } catch (err: unknown) {
      console.warn(
        '[VoiceAssistant] Failed to toggle thinking state:',
        err instanceof Error ? err.message : String(err)
      );
    }
  },

  /**
   * Captures a screenshot using the 3-tier native capture pipeline
   * (VoiceInteractionSession assist screenshot -> OtakuScreenshotService ->
   * active Activity window PixelCopy) and returns the captured attachment.
   */
  async captureScreenshot(): Promise<AssistantAttachment | null> {
    if (!nativeModule) {
      return null;
    }

    try {
      const result = await nativeModule.captureScreenshot();

      return result ?? null;
    } catch (err: unknown) {
      console.warn(
        '[VoiceAssistant] Failed to capture screenshot:',
        err instanceof Error ? err.message : String(err)
      );

      return null;
    }
  },

  /**
   * Launches the native attachment picker (`screen`, `photos`, `camera`, `files`)
   * and resolves with the selected attachment or `null` if cancelled.
   */
  async pickAttachment(kind: AssistantAttachmentKind): Promise<AssistantAttachment | null> {
    if (!nativeModule?.pickAttachment) {
      return null;
    }

    try {
      const result = await nativeModule.pickAttachment(kind);

      return result ?? null;
    } catch (err: unknown) {
      console.warn(
        '[VoiceAssistant] Failed to pick attachment:',
        err instanceof Error ? err.message : String(err)
      );

      return null;
    }
  },

  /**
   * Extracts up to `maxFrames` JPEG keyframes from a local video URI for multimodal AI vision.
   * Returns `null` when unavailable in an older native binary so callers can degrade gracefully.
   */
  async extractVideoFrames(
    uriString: string,
    maxFrames = 4,
  ): Promise<ExtractedVideoFramesResult | null> {
    if (!nativeModule?.extractVideoFrames) {
      return null;
    }

    try {
      const result = await nativeModule.extractVideoFrames(uriString, maxFrames);

      return result ?? null;
    } catch (err: unknown) {
      console.warn(
        '[VoiceAssistant] Failed to extract video frames:',
        err instanceof Error ? err.message : String(err),
      );

      return null;
    }
  },

  /** Whether the screenshot accessibility service is enabled by the user. */
  async isScreenshotEnabled(): Promise<boolean> {
    if (!nativeModule) {
      return false;
    }

    try {
      return await nativeModule.isScreenshotEnabled();
    } catch (cause) {
      console.warn('[VoiceAssistant] Failed to check screenshot accessibility status:', cause);

      return false;
    }
  },

  /** Opens system Accessibility settings so the user can enable the service. */
  async openScreenshotSettings(): Promise<void> {
    if (!nativeModule) {
      return;
    }

    try {
      await nativeModule.openScreenshotSettings();
    } catch (err: unknown) {
      console.warn(
        '[VoiceAssistant] Failed to open screenshot settings:',
        err instanceof Error ? err.message : String(err)
      );
    }
  },

  /** Starts 16 kHz PCM16 microphone capture with hardware AEC + NS. */
  async startVoiceCapture(): Promise<boolean> {
    if (!nativeModule?.startVoiceCapture) {
      console.warn('[VoiceAssistant] startVoiceCapture unavailable in this native build.');

      return false;
    }

    try {
      return await nativeModule.startVoiceCapture();
    } catch (cause) {
      console.error('[VoiceAssistant] Failed to start voice capture:', cause);

      return false;
    }
  },

  /** Stops live PCM16 microphone capture. */
  async stopVoiceCapture(): Promise<void> {
    if (!nativeModule?.stopVoiceCapture) {
      return;
    }

    try {
      await nativeModule.stopVoiceCapture();
    } catch (cause) {
      console.warn('[VoiceAssistant] Failed to stop voice capture cleanly:', cause);
    }
  },

  /** Enqueues a base64 PCM16 audio chunk for gapless 16 kHz playback. */
  async enqueueVoiceAudio(audioBase64: string): Promise<void> {
    if (!nativeModule?.enqueueVoiceAudio) {
      return;
    }

    try {
      await nativeModule.enqueueVoiceAudio(audioBase64);
    } catch (cause) {
      console.error('[VoiceAssistant] Failed to enqueue voice audio chunk:', cause);
    }
  },

  /** Stops playback immediately and returns approximate played milliseconds for barge-in. */
  async stopVoicePlayback(): Promise<number> {
    if (!nativeModule?.stopVoicePlayback) {
      return 0;
    }

    try {
      return await nativeModule.stopVoicePlayback();
    } catch (cause) {
      console.warn('[VoiceAssistant] Failed to stop voice playback cleanly:', cause);

      return 0;
    }
  },

  /** Mutes or unmutes voice playback speaker output. */
  async setVoiceMuted(muted: boolean): Promise<void> {
    if (!nativeModule?.setVoiceMuted) {
      return;
    }

    try {
      await nativeModule.setVoiceMuted(muted);
    } catch (cause) {
      console.error('[VoiceAssistant] Failed to update voice mute state:', cause);
    }
  },

  /** Subscribes to live 16 kHz PCM16 microphone chunks from the native audio engine. */
  subscribeToVoiceAudio(onChunk: (payload: VoiceAudioChunkPayload) => void): () => void {
    if (!nativeModule?.addListener) {
      return () => {};
    }

    const sub = nativeModule.addListener<VoiceAudioChunkPayload>('onVoiceAudioChunk', onChunk);

    return () => {
      sub.remove();
    };
  },

  /** Subscribes to on-device Silero VAD speech_start / speech_end transitions. */
  subscribeToVoiceVad(onVad: (payload: VoiceVadEventPayload) => void): () => void {
    if (!nativeModule?.addListener) {
      return () => {};
    }

    const sub = nativeModule.addListener<VoiceVadEventPayload>('onVoiceVadEvent', onVad);

    return () => {
      sub.remove();
    };
  },

  /** Subscribes to continuous 3-band voice pattern metering (capture & AI playback). */
  subscribeToVoiceMeter(onMeter: (payload: VoiceMeterPayload) => void): () => void {
    if (!nativeModule?.addListener) {
      return () => {};
    }

    const sub = nativeModule.addListener<VoiceMeterPayload>('onVoiceMeter', onMeter);

    return () => {
      sub.remove();
    };
  },

  /** Seals the scoped device Voice API key inside AndroidKeyStore for standalone overlay use. */
  async setOverlayVoiceCredential(apiBaseUrl: string, apiKey: string): Promise<boolean> {
    if (!nativeModule?.setOverlayVoiceCredential) {
      return false;
    }

    try {
      return await nativeModule.setOverlayVoiceCredential(apiBaseUrl, apiKey);
    } catch (cause) {
      console.warn('[VoiceAssistant] Failed to seal overlay voice credential:', cause);

      return false;
    }
  },

  /** Clears the hardware-sealed overlay Voice API key on logout or wallet switch. */
  async clearOverlayVoiceCredential(): Promise<void> {
    if (!nativeModule?.clearOverlayVoiceCredential) {
      return;
    }

    try {
      await nativeModule.clearOverlayVoiceCredential();
    } catch (cause) {
      console.warn('[VoiceAssistant] Failed to clear overlay voice credential:', cause);
    }
  },

  /** Consumes a pending transaction proposal saved by standalone overlay voice. */
  async consumePendingNativeTxProposal(): Promise<string | null> {
    if (!nativeModule?.consumePendingNativeTxProposal) {
      return null;
    }

    try {
      return (await nativeModule.consumePendingNativeTxProposal()) ?? null;
    } catch (cause) {
      console.warn('[VoiceAssistant] Failed to consume pending native tx proposal:', cause);

      return null;
    }
  },
};
