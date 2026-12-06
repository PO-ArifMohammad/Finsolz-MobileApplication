import * as Device from 'expo-device';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Platform } from 'react-native';
import { logger } from '@/core/logging/logger';
import { useNotificationStore } from '@/store/notificationStore';
import type { NotificationType } from '@/types/domain';

const DEFAULT_ANDROID_CHANNEL_ID = 'default';

const isExpoGo =
  Constants.appOwnership === 'expo' ||
  Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

let Notifications: any = null;
let androidChannelPromise: Promise<void> | null = null;
const recordedNotificationIds = new Set<string>();

try {
  if (!isExpoGo) {
    // Only require expo-notifications in development builds or standalone apps
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    Notifications = require('expo-notifications');
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: true,
      }),
    });
  }
} catch {
  // Gracefully ignored in Expo Go
}

/** Returns true only for real deliverable FCM or Expo push tokens (never synthetic dev stubs). */
export function isRealPushToken(token: unknown): token is string {
  if (typeof token !== 'string') return false;
  const trimmed = token.trim();
  return trimmed.length > 0 && !trimmed.includes('dev-');
}

/** Ensures the Android notification channel referenced by backend push payloads exists. */
export async function ensureAndroidNotificationChannelAsync(): Promise<void> {
  if (isExpoGo || !Notifications || Platform.OS !== 'android') return;
  if (typeof Notifications.setNotificationChannelAsync !== 'function') return;

  if (!androidChannelPromise) {
    androidChannelPromise = (async () => {
      try {
        await Notifications.setNotificationChannelAsync(DEFAULT_ANDROID_CHANNEL_ID, {
          name: 'Default',
          importance: Notifications.AndroidImportance?.MAX ?? 5,
          vibrationPattern: [0, 250, 250, 250],
          lightColor: '#FF236C',
          sound: 'default',
        });
      } catch (err: unknown) {
        androidChannelPromise = null;
        logger.debug('[pushNotifications] Failed to configure Android notification channel', { error: err });
      }
    })();
  }

  return androidChannelPromise;
}

function mapPushNotificationType(data?: Record<string, unknown>): NotificationType {
  const hint = `${String(data?.service || '')} ${String(data?.type || '')}`.toLowerCase();
  if (hint.includes('gst')) return 'gst';
  if (hint.includes('itr') || hint.includes('tds') || hint.includes('tax')) return 'itr';
  if (hint.includes('loan') || hint.includes('finance')) return 'loans';
  if (hint.includes('insurance')) return 'insurance';
  if (hint.includes('business') || hint.includes('company') || hint.includes('project')) return 'business';
  if (hint.includes('payment')) return 'payment';
  if (hint.includes('doc')) return 'document';
  return 'general';
}

function recordIncomingNotification(content: any, identifier?: string): void {
  if (!content) return;
  if (identifier) {
    if (recordedNotificationIds.has(identifier)) return;
    recordedNotificationIds.add(identifier);
  }
  const title = content?.title || 'Finsolz Update';
  const body = content?.body || '';
  const type = mapPushNotificationType(content?.data);
  useNotificationStore.getState().addNotification(title, body, type);
}

/**
 * Requests push notification permissions and fetches the appropriate device/Expo Push Token.
 * - On Android standalone: attempts native FCM token first, falls back to Expo push token.
 * - On iOS: uses Expo Push Token (which reliably translates to Apple APNs via Expo push service).
 * Returns null when unavailable or denied so fake tokens are never stored on the server.
 */
export async function registerForPushNotificationsAsync(): Promise<string | null> {
  if (isExpoGo || !Device.isDevice || !Notifications) {
    logger.debug('[pushNotifications] Push token unavailable outside physical standalone/dev-client build');
    return null;
  }

  try {
    await ensureAndroidNotificationChannelAsync();

    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== 'granted') {
      logger.info('[pushNotifications] Push notification permission not granted by user');
      return null;
    }

    let token: string | null = null;

    // 1. On Android standalone APKs, attempt to get native FCM token
    if (Platform.OS === 'android') {
      try {
        const deviceTokenData = await Notifications.getDevicePushTokenAsync();
        if (isRealPushToken(deviceTokenData?.data)) {
          token = deviceTokenData.data.trim();
          logger.info('[pushNotifications] Android native FCM device token fetched successfully');
        }
      } catch (fcmErr) {
        logger.warn('[pushNotifications] Native FCM fetch failed, falling back to Expo push token', { error: fcmErr });
      }
    }

    // 2. On iOS or when native Android FCM is unavailable, use Expo Push Token
    if (!token) {
      const projectId =
        Constants?.expoConfig?.extra?.eas?.projectId ?? Constants?.easConfig?.projectId;
      const tokenData = await Notifications.getExpoPushTokenAsync(
        projectId ? { projectId } : undefined
      );
      if (isRealPushToken(tokenData?.data)) {
        token = tokenData.data.trim();
        logger.info('[pushNotifications] Expo push token successfully fetched', { platform: Platform.OS });
      }
    }

    return token;
  } catch (error) {
    logger.warn('[pushNotifications] Could not fetch real push token', { error });
    return null;
  }
}

/**
 * Initializes Android notification channel and listeners for foreground / tapped notifications.
 * Automatically saves incoming notifications to the local notification store.
 */
export function initPushNotificationListeners(): () => void {
  if (!Notifications) return () => {};

  ensureAndroidNotificationChannelAsync().catch(() => {});

  try {
    const receivedSubscription = Notifications.addNotificationReceivedListener((notification: any) => {
      try {
        recordIncomingNotification(notification?.request?.content, notification?.request?.identifier);
      } catch (e) {
        logger.debug('[pushNotifications] Error recording received notification', { error: e });
      }
    });

    const responseSubscription = Notifications.addNotificationResponseReceivedListener((response: any) => {
      try {
        const request = response?.notification?.request;
        recordIncomingNotification(request?.content, request?.identifier);
      } catch (e) {
        logger.debug('[pushNotifications] Error recording notification response', { error: e });
      }
    });

    if (typeof Notifications.getLastNotificationResponseAsync === 'function') {
      Notifications.getLastNotificationResponseAsync()
        .then((response: any) => {
          const request = response?.notification?.request;
          if (request?.content) {
            recordIncomingNotification(request.content, request.identifier);
          }
        })
        .catch(() => {});
    }

    return () => {
      receivedSubscription?.remove?.();
      responseSubscription?.remove?.();
    };
  } catch (e) {
    logger.debug('[pushNotifications] Error attaching notification listeners', { error: e });
    return () => {};
  }
}
