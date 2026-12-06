import { ApiError } from "@/core/api/apiError";

const TECHNICAL_MARKERS = ["sql", "hibernate", "exception", "constraint", "foreign key", "could not execute", "table \"", "org.", "com."];

export const describeSaveError = (err: unknown): string => {
  const raw = ((err as { message?: unknown } | null)?.message as string | undefined) || "";
  const lower = raw.toLowerCase();
  const isTechnical = TECHNICAL_MARKERS.some((m) => lower.includes(m)) || raw.length > 250;

  const api = err as { statusCode?: unknown; code?: unknown; message?: string } | null;
  if (err instanceof ApiError || typeof api?.statusCode === "number") {
    const statusCode = Number(api?.statusCode);
    const err2 = { code: api?.code, message: raw, statusCode };
    if (err2.code === "NETWORK_ERROR") return err2.message;
    if (err2.statusCode === 401) {
      return "Your session has expired. Please log in again and retry.";
    }
    if (err2.statusCode === 403) {
      return `${isTechnical ? "Access was refused." : err2.message}\n\nThe server refused this request. Please log in again; if it persists, the TDS service may not be available on this server.`;
    }
    // Database or server internals (SQL, constraint names, ids) are never shown to the user.
    if (isTechnical || err2.statusCode >= 500) {
      return "We couldn't save your application right now. Please log in again and retry. If it keeps happening, contact support.";
    }
    return err2.message;
  }
  if (isTechnical) {
    return "We couldn't save your application right now. Please log in again and retry. If it keeps happening, contact support.";
  }
  return raw || "Failed to save your TDS details. Please try again.";
};
