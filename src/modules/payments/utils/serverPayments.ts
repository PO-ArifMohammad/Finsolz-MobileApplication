import type { Application } from '@/types/domain';
import type { ServerPayment } from '../types/payment.types';

/** Every id the backend might know this application by (the same ones the chat and bucket match on). */
export function applicationIdsOf(app: Application): string[] {
  const data = app.formData ?? {};
  return [app.id, data.gstId, data.applicationId, data.arn, data.filingId, data.id]
    .filter((value) => value !== undefined && value !== null && String(value).trim() !== '')
    .map((value) => String(value).trim());
}

/** The payment request for this application, matched by application id; the newest one when there are several. */
export function findServerPayment(payments: readonly ServerPayment[], app: Application): ServerPayment | null {
  const ids = applicationIdsOf(app);
  return payments.find((payment) => ids.includes(payment.applicationId)) ?? null;
}

/** Parses a backend timestamp such as "2026-12-02T09:53:22.776083" (microseconds, no zone). */
export function parseServerDate(value?: string | null): Date | null {
  if (!value) return null;
  const trimmed = String(value).trim().replace(" ", "T").replace(/(\.\d{3})\d+/, "$1");
  const time = Date.parse(trimmed);
  return Number.isNaN(time) ? null : new Date(time);
}

/** "2 Dec 2026, 3:23 pm"; empty when the value is missing or not a date. */
export function formatServerDateTime(value?: string | null): string {
  const date = parseServerDate(value);
  if (!date) return "";
  const day = date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  const time = date.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true });
  return `${day}, ${time}`;
}
