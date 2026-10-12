import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';

const CHANNEL_ID = 'default';

/** Install the foreground handler once, at app start. */
export function configureNotificationHandler(): void {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

async function ensureAndroidChannel(): Promise<void> {
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: 'Default',
    importance: Notifications.AndroidImportance.MAX,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: '#FF383C',
  });
}

/** Request notification permission (Android 13+ shows the system prompt). */
export async function requestPushPermission(): Promise<boolean> {
  await ensureAndroidChannel();

  const { status: existing } = await Notifications.getPermissionsAsync();

  if (existing === 'granted') {
    return true;
  }

  const { status } = await Notifications.requestPermissionsAsync();

  return status === 'granted';
}

/**
 * Resolve the Expo push token for this device, or null when the project has no
 * EAS `projectId` configured (see `app.json#extra.eas.projectId`).
 */
export async function getPushToken(): Promise<string | null> {
  const projectId =
    Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;

  if (projectId === undefined) {
    return null;
  }

  const token = await Notifications.getExpoPushTokenAsync({ projectId });

  return token.data;
}

/**
 * Ensure permission, then return the Expo push token (or null). With
 * `askPermission=false` this never prompts — used for a silent token refresh on
 * launch. Never throws; callers treat null as "no token".
 */
export async function registerForPushToken(askPermission: boolean): Promise<string | null> {
  await ensureAndroidChannel();

  const { status: existing } = await Notifications.getPermissionsAsync();
  let status = existing;

  if (status !== 'granted' && askPermission) {
    status = (await Notifications.requestPermissionsAsync()).status;
  }

  if (status !== 'granted') {
    return null;
  }

  try {
    return await getPushToken();
  } catch (err: unknown) {
    console.error(
      '[ExpoNotifications] Failed to obtain push notification token:',
      err instanceof Error ? err.message : String(err)
    );

    return null;
  }
}
