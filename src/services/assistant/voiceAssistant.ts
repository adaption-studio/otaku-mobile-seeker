import { requireNativeModule, type EventSubscription } from 'expo-modules-core';

export interface AssistantEventPayload {
  triggerSource: 'wake_word' | 'hardware_gesture' | 'in_app';
  keyword?: string;
  initialPrompt?: string;
}

type NativeAssistantBridge = {
  isDefaultAssistant(): Promise<boolean>;
  openDefaultAssistantSettings(): Promise<void>;
  startWakeWordListening(accessKey?: string): Promise<boolean>;
  stopWakeWordListening(): Promise<void>;
  showAssistantOverlay(initialPrompt?: string): Promise<void>;
  hideAssistantOverlay(): Promise<void>;
  addListener(eventName: string, listener: (event: AssistantEventPayload) => void): EventSubscription;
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
} catch {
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
   * Starts background wake-word listening ("Hey Otaku" / "Need Help Now").
   */
  async startWakeWordListening(accessKey?: string): Promise<boolean> {
    if (!nativeModule) {
      throw new VoiceAssistantError(
        'module_unavailable',
        'NativeAssistant module is not available in this build.'
      );
    }

    try {
      return await nativeModule.startWakeWordListening(accessKey);
    } catch (err: unknown) {
      throw new VoiceAssistantError(
        'listening_failed',
        `Failed to start wake word listening: ${err instanceof Error ? err.message : String(err)}`,
        err
      );
    }
  },

  /**
   * Suspends wake-word listening (e.g. during media playback).
   */
  async stopWakeWordListening(): Promise<void> {
    if (!nativeModule) {
      throw new VoiceAssistantError(
        'module_unavailable',
        'NativeAssistant module is not available in this build.'
      );
    }

    try {
      await nativeModule.stopWakeWordListening();
    } catch (err: unknown) {
      throw new VoiceAssistantError(
        'listening_failed',
        `Failed to stop wake word listening: ${err instanceof Error ? err.message : String(err)}`,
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
   * Subscribes to assistant events (wake word triggers, dismissal).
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
};
