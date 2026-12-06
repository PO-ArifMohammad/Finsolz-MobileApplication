/**
 * Customer-facing text for a failed request. The backend's own message is shown for rejected
 * input (4xx); server faults (5xx) and unreadable bodies never leak raw exceptions or SQL.
 * A 404 keeps its "not found" wording because callers fall back to creating the record.
 */
export function describeApiError(status: number, body: string, statusText = ""): string {
  if (status === 401 || status === 403) {
    return "Your session could not be verified. Please log in again.";
  }
  if (status === 404) {
    // Keep the "not found" wording (callers match on it) but say what the server could not find:
    // its own message (e.g. "Customer not found: ...") or the missing route (Spring's "path").
    let detail = "";
    try {
      const parsed = JSON.parse(body);
      detail = String(parsed?.message || (parsed?.path ? `no endpoint ${parsed.path}` : "")).trim();
    } catch {
      detail = "";
    }
    if (detail.length > 200 || /exception|sql|hibernate|org\.|java\./i.test(detail)) detail = "";
    const extra = detail || statusText;
    return `API Error (404): not found${extra ? ` - ${extra}` : ""}`;
  }
  if (status >= 500) return "We couldn't process your request right now. Please try again in a moment.";

  let message = "";
  try {
    const parsed = JSON.parse(body);
    message = String(parsed?.message ?? parsed?.error ?? "").trim();
  } catch {
    message = "";
  }
  // Only short, plain sentences are shown; stack traces and SQL are not.
  if (message && message.length <= 200 && !/exception|sql|hibernate|org\.|java\./i.test(message)) {
    return message;
  }
  return status === 409
    ? "This application conflicts with an existing record. Please review your details and try again."
    : "Some of the details could not be accepted. Please review them and try again.";
}
