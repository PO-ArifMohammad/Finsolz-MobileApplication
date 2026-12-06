import { getErrorMessage } from "@/core/error-handling/errorMessage";
import { logger } from "@/core/logging/logger";
import {
  isRealPushToken,
  registerForPushNotificationsAsync,
} from "@/utils/pushNotificationService";
import { authApi } from "./authApi";
import { authStorage } from "./authStorage";
import { useAuthStore } from "../store/authStore";

export interface SyncPushTokenParams {
  mobileNumber?: string | null;
  customerId?: string | null;
  currentPushToken?: string | null;
  /** Save the token on the server even if this session already did (e.g. right before a submission). */
  force?: boolean;
}

const syncedSignatures = new Set<string>();
let inFlightSync: Promise<string | null> | null = null;

function updateLocalPushToken(cleanMobile: string, token: string): void {
  const existing = cleanMobile ? authStorage.getUserByMobile(cleanMobile) : authStorage.getUser();
  if (existing) {
    authStorage.saveUser({ ...existing, pushToken: token });
  }

  useAuthStore.setState((state) => ({
    authenticatedUser: state.authenticatedUser
      ? { ...state.authenticatedUser, pushToken: token }
      : state.authenticatedUser,
    customer: state.customer
      ? { ...state.customer, pushToken: token }
      : state.customer,
  }));
}

/**
 * Fetches the real FCM/Expo push token for the signed-in user and persists it to PostgreSQL
 * whenever the token is new, missing on the server, or has rotated since the previous sync.
 */
export async function syncCustomerPushToken(
  params?: SyncPushTokenParams
): Promise<string | null> {
  if (inFlightSync) {
    return inFlightSync;
  }

  inFlightSync = (async () => {
    try {
      const token = await registerForPushNotificationsAsync();
      if (!isRealPushToken(token)) {
        return null;
      }

      const authState = useAuthStore.getState();
      const storedUser = authStorage.getUser();
      const rawMobile =
        params?.mobileNumber ||
        authState.customer?.mobile ||
        authState.authenticatedUser?.mobileNumber ||
        storedUser?.mobileNumber ||
        authStorage.getSession().activeMobile ||
        "";
      const cleanMobile = String(rawMobile).replace(/\D/g, "").slice(-10);

      const rawCustId =
        params?.customerId ||
        authState.customer?.customerId ||
        authState.authenticatedUser?.customerId ||
        storedUser?.customerId ||
        "";
      const cleanCustId = String(rawCustId).trim();

      if (!cleanMobile && !cleanCustId) {
        return token;
      }

      updateLocalPushToken(cleanMobile, token);

      const knownToken =
        params?.currentPushToken ??
        authState.customer?.pushToken ??
        authState.authenticatedUser?.pushToken ??
        storedUser?.pushToken;

      const identityKey = cleanCustId || cleanMobile;
      const signature = `${identityKey}:${token}`;
      const needsSync =
        params?.force === true ||
        !isRealPushToken(knownToken) ||
        knownToken !== token ||
        !syncedSignatures.has(signature);

      if (!needsSync) {
        return token;
      }

      const payload: Record<string, string> = { pushToken: token };
      if (cleanCustId && !cleanCustId.startsWith("CUST-2026-")) {
        payload.custId = cleanCustId;
      }
      if (cleanMobile.length === 10) {
        payload.mobileNumber = cleanMobile;
      }

      const res = await authApi.updateCustomerProfile(payload);
      if (res.success) {
        syncedSignatures.add(signature);
        logger.info("[PushTokenSync] Customer push token synced with backend", {
          hasCustId: Boolean(payload.custId),
        });
      } else {
        logger.warn("[PushTokenSync] Backend rejected push token update", {
          message: res.message,
        });
      }

      return token;
    } catch (err) {
      logger.warn("[PushTokenSync] Push token sync failed", {
        error: getErrorMessage(err),
      });
      return null;
    } finally {
      inFlightSync = null;
    }
  })();

  return inFlightSync;
}

/**
 * Resolves a valid device push token for service submissions, falling back to live token fetch
 * when auth state has none or only carries a synthetic token.
 */
export async function resolveSubmissionPushToken(): Promise<string | undefined> {
  try {
    const authState = useAuthStore.getState();
    const cached =
      authState.customer?.pushToken || authState.authenticatedUser?.pushToken;
    if (isRealPushToken(cached)) {
      return cached;
    }
  } catch {
    // Ignore store access issues and try live device token fetch
  }

  const synced = await syncCustomerPushToken();
  return isRealPushToken(synced) ? synced : undefined;
}

export function resetPushTokenSyncCache(): void {
  syncedSignatures.clear();
}
