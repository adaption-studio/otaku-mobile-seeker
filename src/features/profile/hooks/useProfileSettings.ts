import { useCallback, useEffect, useRef, useState } from 'react';
import { Vibration } from 'react-native';

import { ApiError } from '@/services/api/apiError';
import { sessionStore } from '@/services/auth/sessionStore';
import { resolveUserAvatarUri } from '@/services/profile/defaultAvatars';
import { profileRepository as walletProfileRepository } from '@/services/profile/profileRepository';
import {
  checkUsernameAvailability,
  fetchUserProfile,
  isValidUsername,
  normalizeUsernameInput,
  updateUserProfile,
} from '@/services/profile/userProfileApi';
import { widgetSyncService } from '@/services/widgets/widgetSyncService';
import type { WidgetMarketSource, WidgetThemePreference } from '@/services/widgets/widgetTypes';
import { usePreferencesContext } from '@/shared/providers/PreferencesProvider';
import { profileRepository } from '../data/profileRepository';
import type {
  CurrencyOption,
  LanguageOption,
  ProfileSettings,
  ProfileTab,
} from '../domain/profileTypes';

export type UsernameStatus =
  | 'idle'
  | 'invalid'
  | 'checking'
  | 'available'
  | 'taken'
  | 'saving'
  | 'saved'
  | 'error';

export function useProfileSettings() {
  const [activeTab, setActiveTab] = useState<ProfileTab>('general');

  const {
    language,
    setLanguage: setGlobalLanguage,
    currency,
    setCurrency: setGlobalCurrency,
  } = usePreferencesContext();

  const [settings, setSettings] = useState<ProfileSettings>(() => {
    const loaded = profileRepository.loadSettings();
    const wallet = walletProfileRepository.get();

    return wallet !== null && wallet.username.length > 0
      ? { ...loaded, username: wallet.username }
      : loaded;
  });

  const initialUsername = normalizeUsernameInput(settings.username);
  const [savedUsername, setSavedUsername] = useState<string>(initialUsername);
  const [usernameStatus, setUsernameStatus] = useState<UsernameStatus>('idle');
  const [usernameFeedback, setUsernameFeedback] = useState<string | null>(null);
  const checkTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const checkSeqRef = useRef(0);

  useEffect(() => {
    let mounted = true;

    void sessionStore.ensureLoaded().then(async () => {
      if (!mounted || sessionStore.getAccessToken() === null) {
        return;
      }

      try {
        const remote = await fetchUserProfile();

        if (!mounted || remote.username.trim().length === 0) {
          return;
        }

        const normalized = normalizeUsernameInput(remote.username);

        setSavedUsername(normalized);
        setSettings((prev) => ({ ...prev, username: normalized }));
        profileRepository.setUsername(normalized);
        walletProfileRepository.set({
          username: normalized,
          displayName: remote.displayName ?? null,
          avatarUrl: resolveUserAvatarUri(remote.avatarUrl, remote.publicKey),
        });
      } catch (cause) {
        console.warn('[useProfileSettings] Failed to hydrate profile from backend:', cause);
      }
    });

    return () => {
      mounted = false;

      if (checkTimerRef.current !== null) {
        clearTimeout(checkTimerRef.current);
      }
    };
  }, []);

  const setUsername = useCallback(
    (val: string) => {
      const normalized = normalizeUsernameInput(val);

      setSettings((prev) => ({ ...prev, username: normalized }));

      if (checkTimerRef.current !== null) {
        clearTimeout(checkTimerRef.current);
        checkTimerRef.current = null;
      }

      checkSeqRef.current += 1;
      const requestSeq = checkSeqRef.current;

      if (normalized.length === 0 || normalized.toLowerCase() === savedUsername.toLowerCase()) {
        setUsernameStatus('idle');
        setUsernameFeedback(null);

        return;
      }

      if (!isValidUsername(normalized)) {
        setUsernameStatus('invalid');
        setUsernameFeedback('Use 3–14 letters, numbers, or underscores.');

        return;
      }

      setUsernameStatus('checking');
      setUsernameFeedback('Checking…');

      checkTimerRef.current = setTimeout(() => {
        void checkUsernameAvailability(normalized)
          .then(async (result) => {
            if (checkSeqRef.current !== requestSeq) {
              return;
            }

            if (!result.available) {
              setUsernameStatus('taken');
              setUsernameFeedback('Username is already taken');

              return;
            }

            setUsernameStatus('saving');
            setUsernameFeedback('Saving…');

            try {
              const updated = await updateUserProfile({ username: normalized });

              if (checkSeqRef.current !== requestSeq) {
                return;
              }

              const persisted = normalizeUsernameInput(updated.username);

              setSavedUsername(persisted);
              setSettings((prev) => ({ ...prev, username: persisted }));
              profileRepository.setUsername(persisted);
              walletProfileRepository.set({
                username: persisted,
                displayName: updated.displayName ?? null,
                avatarUrl: resolveUserAvatarUri(updated.avatarUrl, updated.publicKey),
              });
              setUsernameStatus('saved');
              setUsernameFeedback('Saved');
            } catch (saveCause) {
              if (checkSeqRef.current !== requestSeq) {
                return;
              }

              if (saveCause instanceof ApiError && saveCause.status === 409) {
                setUsernameStatus('taken');
                setUsernameFeedback('Username is already taken');

                return;
              }

              setUsernameStatus('error');
              setUsernameFeedback(
                saveCause instanceof Error ? saveCause.message : 'Unable to save username',
              );
            }
          })
          .catch((cause) => {
            if (checkSeqRef.current !== requestSeq) {
              return;
            }

            console.warn('[useProfileSettings] Username availability check failed:', cause);
            setUsernameStatus('error');
            setUsernameFeedback('Unable to check availability');
          });
      }, 450);
    },
    [savedUsername],
  );

  const saveUsername = useCallback(async () => {
    const clean = normalizeUsernameInput(settings.username);

    if (!isValidUsername(clean)) {
      setUsernameStatus('invalid');
      setUsernameFeedback('Use 3–14 letters, numbers, or underscores.');

      return false;
    }

    if (clean === savedUsername) {
      setUsernameStatus('idle');
      setUsernameFeedback(null);

      return true;
    }

    if (checkTimerRef.current !== null) {
      clearTimeout(checkTimerRef.current);
      checkTimerRef.current = null;
    }

    checkSeqRef.current += 1;
    setUsernameStatus('saving');
    setUsernameFeedback('Saving username…');

    try {
      const updated = await updateUserProfile({ username: clean });
      const persisted = normalizeUsernameInput(updated.username);

      setSavedUsername(persisted);
      setSettings((prev) => ({ ...prev, username: persisted }));
      profileRepository.setUsername(persisted);
      walletProfileRepository.set({
        username: persisted,
        displayName: updated.displayName ?? null,
        avatarUrl: resolveUserAvatarUri(updated.avatarUrl, updated.publicKey),
      });
      setUsernameStatus('saved');
      setUsernameFeedback('Username saved');

      return true;
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 409) {
        setUsernameStatus('taken');
        setUsernameFeedback('Username is already taken');

        return false;
      }

      setUsernameStatus('error');
      setUsernameFeedback(
        cause instanceof Error ? cause.message : 'Unable to save username right now.',
      );

      return false;
    }
  }, [savedUsername, settings.username]);

  const setLanguage = useCallback(
    (val: LanguageOption) => {
      setSettings((prev) => ({ ...prev, language: val }));
      setGlobalLanguage(val);
      profileRepository.setLanguage(val);
    },
    [setGlobalLanguage],
  );

  const setCurrency = useCallback(
    (val: CurrencyOption) => {
      setSettings((prev) => ({ ...prev, currency: val }));
      setGlobalCurrency(val);
      profileRepository.setCurrency(val);
    },
    [setGlobalCurrency],
  );

  const setAutoRefresh = useCallback((val: boolean) => {
    setSettings((prev) => ({ ...prev, autoRefresh: val }));
    profileRepository.setAutoRefresh(val);
  }, []);

  const setSoundEffects = useCallback((val: boolean) => {
    setSettings((prev) => ({ ...prev, soundEffects: val }));
    profileRepository.setSoundEffects(val);
  }, []);

  const setHapticFeedback = useCallback((val: boolean) => {
    setSettings((prev) => ({ ...prev, hapticFeedback: val }));
    profileRepository.setHapticFeedback(val);

    if (val) {
      Vibration.vibrate(15);
    }
  }, []);

  const setPushNotifications = useCallback((val: boolean) => {
    setSettings((prev) => ({ ...prev, pushNotifications: val }));
    profileRepository.setPushNotifications(val);
  }, []);

  const setTransactionAlerts = useCallback((val: boolean) => {
    setSettings((prev) => ({ ...prev, transactionAlerts: val }));
    profileRepository.setTransactionAlerts(val);
  }, []);

  const setMarketAlerts = useCallback((val: boolean) => {
    setSettings((prev) => ({ ...prev, marketAlerts: val }));
    profileRepository.setMarketAlerts(val);
  }, []);

  const setSecurityAlerts = useCallback((val: boolean) => {
    setSettings((prev) => ({ ...prev, securityAlerts: val }));
    profileRepository.setSecurityAlerts(val);
  }, []);

  const setHideSmallBalances = useCallback((val: boolean) => {
    setSettings((prev) => ({ ...prev, hideSmallBalances: val }));
    profileRepository.setHideSmallBalances(val);
  }, []);

  const setShowMarketCap = useCallback((val: boolean) => {
    setSettings((prev) => ({ ...prev, showMarketCap: val }));
    profileRepository.setShowMarketCap(val);
  }, []);

  const setCompactMode = useCallback((val: boolean) => {
    setSettings((prev) => ({ ...prev, compactMode: val }));
    profileRepository.setCompactMode(val);
  }, []);

  const setWidgetSource = useCallback((val: WidgetMarketSource) => {
    setSettings((prev) => ({ ...prev, widgetSource: val }));
    profileRepository.setWidgetSource(val);
    void widgetSyncService.syncWidget();
  }, []);

  const setWidgetTheme = useCallback((val: WidgetThemePreference) => {
    setSettings((prev) => ({ ...prev, widgetTheme: val }));
    profileRepository.setWidgetTheme(val);
    void widgetSyncService.syncWidget();
  }, []);

  return {
    activeTab,
    setActiveTab,
    settings: {
      ...settings,
      language,
      currency,
    },
    savedUsername,
    usernameStatus,
    usernameFeedback,
    setUsername,
    saveUsername,
    setLanguage,
    setCurrency,
    setAutoRefresh,
    setSoundEffects,
    setHapticFeedback,
    setPushNotifications,
    setTransactionAlerts,
    setMarketAlerts,
    setSecurityAlerts,
    setHideSmallBalances,
    setShowMarketCap,
    setCompactMode,
    setWidgetSource,
    setWidgetTheme,
  };
}
