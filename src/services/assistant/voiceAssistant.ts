import { requireNativeModule, type EventSubscription } from 'expo-modules-core';

export interface AssistantEventPayload {
  triggerSource: 'wake_word' | 'hardware_gesture' | 'in_app';
  keyword?: string;
  initialPrompt?: string;
}

export type AssistantAttachmentKind = 'screen' | 'photos' | 'camera' | 'files';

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

type NativeAssistantBridge = {
  isDefaultAssistant(): Promise<boolean>;
  openDefaultAssistantSettings(): Promise<void>;
  startWakeWordListening(accessKey?: string): Promise<boolean>;
  stopWakeWordListening(): Promise<void>;
  showAssistantOverlay(initialPrompt?: string): Promise<void>;
  hideAssistantOverlay(): Promise<void>;
  updateAssistantResponse(text: string, isFinal: boolean): Promise<void>;
  setAssistantThinking(thinking: boolean): Promise<void>;
  captureScreenshot(): Promise<AssistantAttachment | null>;
  pickAttachment(kind: AssistantAttachmentKind): Promise<AssistantAttachment | null>;
  isScreenshotEnabled(): Promise<boolean>;
  openScreenshotSettings(): Promise<void>;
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

  /** Pushes streamed assistant text into the native overlay. */
  async updateAssistantResponse(text: string, isFinal: boolean): Promise<void> {
    if (!nativeModule) {
      return;
    }

    try {
      await nativeModule.updateAssistantResponse(text, isFinal);
    } catch (err: unknown) {
      console.warn(
        '[VoiceAssistant] Failed to update overlay response:',
        err instanceof Error ? err.message : String(err)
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

  /** Whether the screenshot accessibility service is enabled by the user. */
  async isScreenshotEnabled(): Promise<boolean> {
    if (!nativeModule) {
      return false;
    }

    try {
      return await nativeModule.isScreenshotEnabled();
    } catch {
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
};
