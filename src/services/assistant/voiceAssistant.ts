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
    } catch {
      return false;
    }
  },

  /**
   * Opens Android Default Digital Assistant settings so the user can select Otaku.
   */
  async openDefaultAssistantSettings(): Promise<void> {
    if (!nativeModule) {
      return;
    }

    try {
      await nativeModule.openDefaultAssistantSettings();
    } catch {
      // Graceful fallback
    }
  },

  /**
   * Starts background wake-word listening ("Hey Otaku" / "Hey Google").
   */
  async startWakeWordListening(accessKey?: string): Promise<boolean> {
    if (!nativeModule) {
      return false;
    }

    try {
      return await nativeModule.startWakeWordListening(accessKey);
    } catch {
      return false;
    }
  },

  /**
   * Suspends wake-word listening (e.g. during media playback).
   */
  async stopWakeWordListening(): Promise<void> {
    if (!nativeModule) {
      return;
    }

    try {
      await nativeModule.stopWakeWordListening();
    } catch {
      // Graceful fallback
    }
  },

  /**
   * Programmatically opens the assistant overlay UI.
   */
  async showAssistantOverlay(initialPrompt?: string): Promise<void> {
    if (!nativeModule) {
      return;
    }

    try {
      await nativeModule.showAssistantOverlay(initialPrompt);
    } catch {
      // Graceful fallback
    }
  },

  /**
   * Dismisses the assistant overlay UI.
   */
  async hideAssistantOverlay(): Promise<void> {
    if (!nativeModule) {
      return;
    }

    try {
      await nativeModule.hideAssistantOverlay();
    } catch {
      // Graceful fallback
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
