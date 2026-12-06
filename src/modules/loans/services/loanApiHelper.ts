import { describeApiError } from "../utils/apiErrorMessage";
import { getDefaultBaseUrl, getActiveBaseUrl } from "@/core/api/apiConfig";
import { tokenManager } from "@/core/authentication/tokenManager";
import { tokenRefreshManager } from "@/core/authentication/tokenRefreshManager";
import { useAuthStore } from "@/modules/authentication/store/authStore";
import { authStorage } from "@/modules/authentication/services/authStorage";
import { passcodeService } from "@/modules/authentication/services/passcodeService";
import { logger } from "@/core/logging/logger";

export interface AuthenticatedFetchOptions {
  suppressErrorLog?: boolean;
}

/**
 * Refreshes or restores a backend JWT session only when a refresh token or stored passcode exists.
 */
async function restoreSessionIfPossible(): Promise<boolean> {
  const hasRefresh = await tokenManager.getRefreshToken().catch(() => null);
  if (hasRefresh && (await tokenRefreshManager.attemptRefresh())) {
    return true;
  }

  try {
    const activeMobile =
      useAuthStore.getState().mobileNumber ||
      useAuthStore.getState().authenticatedUser?.mobileNumber ||
      authStorage.getSession()?.activeMobile ||
      authStorage.getUser()?.mobileNumber;

    if (activeMobile) {
      return await passcodeService.restoreBackendSession(activeMobile);
    }
  } catch {
    // Non-blocking fallback
  }
  return false;
}

/**
 * Resolves an active, valid Bearer token.
 * Proactively restores session via refresh token or stored passcode if the token is missing.
 */
export async function getOrRestoreValidToken(): Promise<string | null> {
  const token = await tokenRefreshManager.getValidAccessToken();
  if (token) return token;

  if (await restoreSessionIfPossible()) {
    return tokenRefreshManager.getValidAccessToken();
  }

  return tokenManager.getAccessToken();
}

/**
 * Resolves the active base URL for backend API calls.
 */
export async function resolveBaseUrl(): Promise<string> {
  try {
    const active = await getActiveBaseUrl();
    if (active && active.trim()) {
      return active.replace(/\/$/, "");
    }
  } catch {
    // Fall back to default
  }
  return getDefaultBaseUrl().replace(/\/$/, "");
}

/**
 * Normalizes document file URI across platforms (ensures file:// scheme when required).
 */
export function normalizeUri(uri: string): string {
  if (!uri) return "";
  const clean = uri.trim();
  if (clean.startsWith("/") && !clean.startsWith("file://") && !clean.startsWith("content://")) {
    return `file://${clean}`;
  }
  return clean;
}

/**
 * Resolves appropriate MIME type from file extension.
 */
export function resolveMimeType(filename?: string | null, fallback = "application/pdf"): string {
  if (!filename) return fallback;
  const lower = filename.trim().toLowerCase();
  if (lower.endsWith(".pdf")) return "application/pdf";
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  return fallback;
}

/**
 * Parses numeric string or whole rupees into a clean number or null.
 */
export function parseAmount(val?: string | number | null): number | null {
  if (val === undefined || val === null) return null;
  if (typeof val === "number") return isNaN(val) ? null : val;
  const clean = String(val).replace(/[^0-9.]/g, "");
  const num = parseFloat(clean);
  return isNaN(num) ? null : num;
}

/**
 * Generic authenticated fetch wrapper with silent token refresh on 401.
 */
export async function authenticatedFetch(
  url: string,
  method: string,
  body?: any,
  isMultipart = false,
  isRetry = false,
  options?: AuthenticatedFetchOptions
): Promise<string> {
  const headers: Record<string, string> = {};
  if (!isMultipart && body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  const token = await getOrRestoreValidToken();
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const response = await fetch(url, {
    method,
    headers,
    body: isMultipart ? body : (body !== undefined ? JSON.stringify(body) : undefined),
  });

  if (!response.ok) {
    if ((response.status === 401 || response.status === 403) && !isRetry) {
      logger.info(`[LoanApiHelper] ${response.status} encountered, attempting session restoration...`);
      const restored = await restoreSessionIfPossible();
      if (restored) {
        return authenticatedFetch(url, method, body, isMultipart, true, options);
      }
    }

    const errText = await response.text();
    const logFn = options?.suppressErrorLog ? logger.debug.bind(logger) : logger.error.bind(logger);
    logFn(`[LoanApiHelper] HTTP error ${response.status} on ${url}:`, { errText });
    throw new Error(describeApiError(response.status, errText, response.statusText));
  }

  return response.text();
}

/**
 * Uploads a multipart FormData via XMLHttpRequest (bulletproof in React Native).
 */
export async function uploadViaXhr(
  url: string,
  method: "POST" | "PUT",
  formData: FormData,
  isRetry = false
): Promise<string> {
  const token = await getOrRestoreValidToken();

  return new Promise<string>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, url);

    if (token) {
      xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    }

    xhr.onload = async () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(xhr.responseText);
      } else if ((xhr.status === 401 || xhr.status === 403) && !isRetry) {
        // Access token rejected: try refresh and session restoration, then replay.
        let restored = await tokenRefreshManager.attemptRefresh();
        if (!restored) {
          try {
            const activeMobile =
              useAuthStore.getState().mobileNumber ||
              useAuthStore.getState().authenticatedUser?.mobileNumber ||
              authStorage.getSession()?.activeMobile ||
              authStorage.getUser()?.mobileNumber;
            if (activeMobile) {
              restored = await passcodeService.restoreBackendSession(activeMobile);
            }
          } catch {
            restored = false;
          }
        }
        if (restored) {
          uploadViaXhr(url, method, formData, true).then(resolve, reject);
        } else {
          reject(new Error(`Document upload failed with status ${xhr.status}: session expired`));
        }
      } else {
        reject(
          new Error(
            `Document upload failed with status ${xhr.status}: ${xhr.responseText || xhr.statusText}`
          )
        );
      }
    };

    xhr.onerror = () => {
      reject(new Error(`Network error uploading document to ${url}`));
    };

    xhr.send(formData as any);
  });
}

