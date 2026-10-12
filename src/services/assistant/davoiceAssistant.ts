import {
  createKeyWordRNBridgeInstance,
  type KeyWordRNBridgeInstance,
} from 'react-native-wakeword';

import { StorageKeys } from '@/services/storage/keys';
import { nonSecretStorage } from '@/services/storage/nonSecretStorage';
import { VoiceAssistantService } from './voiceAssistant';

/** DaVoice keyword-detection license. Expires 2026-11-01 (temporary). */
const WAKE_WORD_LICENSE =
  'MTc5MzQ4NDAwMDAwMA==-cpeHAmR/9wRKvv9rBJ+36JqMUxmXR3RIpi5lK67VsUQ=';

const NEED_HELP_NOW_MODEL = 'need_help_now.onnx';

let bridgeInstance: KeyWordRNBridgeInstance | null = null;

let isListeningActive = false;

export const DaVoiceAssistantService = {
  /**
   * Checks whether the user has voice assistant activation enabled in settings/onboarding.
   */
  isEnabled(): boolean {
    return (
      nonSecretStorage.getBoolean(StorageKeys.onboardingVoiceAssistantEnabled) ??
      false
    );
  },
  /**
   * Initializes and starts listening for "Need Help Now" wake word.
   */
  async startListening(
    onDetected?: (phrase: string) => void,
  ): Promise<boolean> {
    if (isListeningActive && bridgeInstance) {
      return true;
    }

    try {
      const instance = await createKeyWordRNBridgeInstance(
        'need_help_now_instance',
        false,
      );

      if (!instance) {
        return false;
      }

      await instance.createInstance(NEED_HELP_NOW_MODEL, 0.99, 3);
      await instance.setKeywordDetectionLicense(WAKE_WORD_LICENSE);

      instance.onKeywordDetectionEvent((phrase: string) => {
        // Automatically pop open the Gemini-style Otaku assistant overlay
        void VoiceAssistantService.showAssistantOverlay().catch(() => {
          // Handled via overlay state fallback
        });

        if (onDetected) {
          onDetected(phrase);
        }
      });

      await instance.startKeywordDetection(0.99);

      bridgeInstance = instance;
      isListeningActive = true;

      return true;
    } catch (err: unknown) {
      console.warn(
        '[DaVoiceAssistant] Failed to start wake word listening:',
        err instanceof Error ? err.message : String(err)
      );

      return false;
    }
  },

  /**
   * Stops listening for wake word.
   */
  async stopListening(): Promise<void> {
    if (!bridgeInstance) {
      return;
    }

    try {
      await bridgeInstance.stopKeywordDetection();
    } catch (err: unknown) {
      console.warn(
        '[DaVoiceAssistant] Failed to stop wake word listening:',
        err instanceof Error ? err.message : String(err)
      );
    }

    isListeningActive = false;
  },

  isListening(): boolean {
    return isListeningActive;
  },
};
