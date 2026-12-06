import { tokenManager } from "@/core/authentication/tokenManager";
import { tokenRefreshManager } from "@/core/authentication/tokenRefreshManager";
import { ApiError } from "@/core/api/apiError";
import { passcodeService } from "@/modules/authentication/services/passcodeService";
import { getActiveCustomerMobile } from "@/store/applicationStorage";

export const TDS_SESSION_EXPIRED_MESSAGE = "Your session has expired. Please log in again and retry.";

/**
 * The TDS endpoints do not reject a request that has no sign-in: the server then treats it as
 * "anonymousUser" and fails with a database error instead of a 401, so the app never refreshes.
 * Make sure there is a valid token before saving: use the stored one, refresh it, or log in again with
 * the passcode stored on this device. Fail clearly only when none of these works.
 */
export async function ensureSignedIn(): Promise<void> {
  if (await tokenManager.hasValidToken()) return;

  // attemptRefresh logs the user out on failure, so only try it when there is a refresh token.
  if ((await tokenManager.getRefreshToken()) && (await tokenRefreshManager.attemptRefresh())) {
    if (await tokenManager.hasValidToken()) return;
  }

  if ((await passcodeService.restoreBackendSession(getActiveCustomerMobile())) && (await tokenManager.hasValidToken())) return;

  throw new ApiError(TDS_SESSION_EXPIRED_MESSAGE, 401, "SESSION_EXPIRED");
}
