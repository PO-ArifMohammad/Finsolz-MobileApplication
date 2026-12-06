/**
 * Revised ITR save errors. The API layer throws `HTTP error! Status: 404. Details: {"message":...}`;
 * these helpers read the status and message out of that text and give the user a plain message.
 */

export const ACCOUNT_NOT_FOUND_MESSAGE =
  "We couldn't find your account on the server. Please sign out, sign in again and retry. If it keeps happening, contact support.";

/** HTTP status and server message from an error thrown by the Revised ITR API layer. */
export function parseRevisedApiError(error: unknown): { status?: number; message: string } {
  const raw = error instanceof Error ? error.message : typeof error === "string" ? error : "";
  const statusMatch = raw.match(/Status:\s*(\d{3})/i);
  const status = statusMatch ? Number(statusMatch[1]) : undefined;

  let message = raw;
  const detailsAt = raw.indexOf("Details:");
  if (detailsAt >= 0) {
    const details = raw.slice(detailsAt + "Details:".length).trim();
    try {
      const parsed = JSON.parse(details);
      if (parsed && typeof parsed.message === "string") message = parsed.message;
      else message = details;
    } catch {
      message = details;
    }
  }
  return { status, message: message.trim() };
}

/** True when the server says the customer id sent does not exist. */
export function isCustomerNotFound(error: unknown): boolean {
  const { status, message } = parseRevisedApiError(error);
  return status === 404 && message.toLowerCase().includes("customer not found");
}

/** User-facing text for a failed Revised ITR save: no raw JSON, status lines or internal ids. */
export function describeRevisedSaveError(error: unknown, fallback = "Failed to save revised ITR."): string {
  if (isCustomerNotFound(error)) return ACCOUNT_NOT_FOUND_MESSAGE;
  const { status, message } = parseRevisedApiError(error);
  if (status && status >= 500) return "Unable to save right now. Please try again later.";
  if (status === 401 || status === 403) return "Your session has expired. Please sign in again to continue.";
  if (/network request failed|failed to fetch|network error/i.test(message)) {
    return "Unable to connect to the server. Please check your internet connection and try again.";
  }
  if (message && message.length <= 200 && !/^[{<]/.test(message) && !/exception|sql|constraint/i.test(message)) {
    return message;
  }
  return fallback;
}

/** The id whose sign-in token the server trusts, used when the stored customer id is stale. */
export function pickRetryCustomerId(currentId: string, tokenSubject: string | undefined | null): string | null {
  const sub = (tokenSubject || "").trim();
  if (!sub || sub === "undefined" || sub === currentId.trim()) return null;
  return sub;
}
