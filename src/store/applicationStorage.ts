import AsyncStorage from "@react-native-async-storage/async-storage";
import { useAuthStore } from "@/modules/authentication/store/authStore";
import { addDraftToIndex, removeDraftFromIndex } from "@/shared/hooks/useServiceDraft";
import type { Application } from "@/types/domain";
import { logger } from "@/core/logging/logger";
import { getErrorMessage } from "@/core/error-handling/errorMessage";

/**
 * Retrieves the cleaned mobile number of the currently authenticated customer.
 */
export function getActiveCustomerMobile(): string {
  try {
    const authState = useAuthStore.getState();
    const mobile =
      authState.customer?.mobile ||
      authState.authenticatedUser?.mobileNumber ||
      authState.mobileNumber;
    return mobile ? String(mobile).replace(/\D/g, "") : "";
  } catch (error) {
    logger.warn("Failed to get active customer mobile", { error: getErrorMessage(error) });
    return "";
  }
}

/**
 * Submitted applications are retrieved from the database backend only.
 * Always returns an empty array and purges any legacy local submitted applications.
 */
export async function getPersistedApplications(cleanMobile: string): Promise<Application[]> {
  if (cleanMobile) {
    clearPersistedApplications(cleanMobile).catch(() => {});
  }
  return [];
}

/**
 * Submitted applications are not persisted locally.
 * Ensures any legacy submitted application cache is removed from AsyncStorage.
 */
export async function savePersistedApplications(
  cleanMobile: string,
  _apps: Application[]
): Promise<void> {
  if (cleanMobile) {
    clearPersistedApplications(cleanMobile).catch(() => {});
  }
}

/**
 * Purges any cached submitted applications from AsyncStorage.
 */
export async function clearPersistedApplications(cleanMobile: string): Promise<void> {
  if (!cleanMobile) return;
  try {
    await AsyncStorage.removeItem(`@finsolz_apps_${cleanMobile}`);
  } catch (err) {
    logger.warn("Failed to clear persisted applications from AsyncStorage", { error: getErrorMessage(err) });
  }
}

/**
 * Generic helper to save a service draft to AsyncStorage and update the draft index.
 */
export async function persistDraftRecord(
  cleanMobile: string,
  serviceKey: string,
  payload: Record<string, unknown>
): Promise<void> {
  if (!cleanMobile) return;
  try {
    await Promise.all([
      addDraftToIndex(cleanMobile, serviceKey),
      AsyncStorage.setItem(
        `@finsolz_draft_${cleanMobile}_${serviceKey}`,
        JSON.stringify(payload)
      ),
    ]);
  } catch (error) {
    logger.warn("Failed to persist draft", { serviceKey, error: getErrorMessage(error) });
  }
}

/**
 * Generic helper to remove a service draft from AsyncStorage and the draft index.
 */
export async function removeDraftRecord(
  cleanMobile: string,
  serviceKey: string
): Promise<void> {
  if (!cleanMobile) return;
  try {
    await Promise.all([
      removeDraftFromIndex(cleanMobile, serviceKey),
      AsyncStorage.removeItem(`@finsolz_draft_${cleanMobile}_${serviceKey}`),
    ]);
  } catch (error) {
    logger.warn("Failed to remove draft", { serviceKey, error: getErrorMessage(error) });
  }
}

