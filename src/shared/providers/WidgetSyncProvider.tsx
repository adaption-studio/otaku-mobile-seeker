import { type ReactNode, useEffect } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

import { tokenBookmarksService } from '@/services/token/tokenBookmarksService';
import { widgetSyncService } from '@/services/widgets/widgetSyncService';

type WidgetSyncProviderProps = {
  isAuthenticated: boolean;
  isOnboarded: boolean;
  children: ReactNode;
};

/**
 * Keeps the Android home screen widget in sync on app start, foreground resume,
 * and whenever the user stars/unstars a token.
 */
export function WidgetSyncProvider({
  isAuthenticated,
  isOnboarded,
  children,
}: WidgetSyncProviderProps) {
  useEffect(() => {
    if (!isOnboarded || !isAuthenticated) {
      return undefined;
    }

    void widgetSyncService.syncWidget();

    const unsubscribeBookmarks = tokenBookmarksService.subscribe(() => {
      void widgetSyncService.syncWidget();
    });

    const appStateSubscription = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      if (nextState === 'active') {
        void widgetSyncService.syncWidget();
      }
    });

    return () => {
      unsubscribeBookmarks();
      appStateSubscription.remove();
    };
  }, [isAuthenticated, isOnboarded]);

  return children;
}
