import type { ChatMessage } from "@/types/domain";

export interface SelectedChatAttachment {
  uri: string;
  fileName: string;
  fileSize?: number;
  mimeType: string;
  isDocument?: boolean;
}

export type SelectedImageAttachment = SelectedChatAttachment;

export const MAX_ATTACHMENT_BYTES = 15 * 1024 * 1024; // 15MB

/**
 * Formats a byte count into a user-friendly string (e.g. "1.2 MB" or "450 KB").
 */
export function formatFileSize(bytes?: number): string {
  if (typeof bytes !== "number" || bytes <= 0 || !Number.isFinite(bytes)) {
    return "";
  }
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${Math.round(bytes / 1024)} KB`;
  }
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(1)} MB`;
}

/**
 * Validates a picked attachment's size and MIME type according to project rules.
 * Supports Images (JPEG, PNG, WEBP, GIF, HEIC) and Documents (PDF, Excel, Word, CSV, TXT).
 */
export function validatePickedAttachment(asset: {
  fileSize?: number | null;
  mimeType?: string | null;
  fileName?: string | null;
}): { valid: boolean; error?: string; isDocument?: boolean } {
  if (typeof asset.fileSize === "number" && asset.fileSize > MAX_ATTACHMENT_BYTES) {
    return {
      valid: false,
      error: "Selected file exceeds the 15MB limit. Please choose a smaller file.",
    };
  }

  const mime = (asset.mimeType || "").toLowerCase();
  const name = (asset.fileName || "").toLowerCase();

  const isImage =
    mime.startsWith("image/") ||
    name.endsWith(".jpg") ||
    name.endsWith(".jpeg") ||
    name.endsWith(".png") ||
    name.endsWith(".webp") ||
    name.endsWith(".gif") ||
    name.endsWith(".heic");

  const isDoc =
    mime === "application/pdf" ||
    mime.includes("spreadsheet") ||
    mime.includes("wordprocessing") ||
    mime.includes("ms-excel") ||
    mime.includes("msword") ||
    name.endsWith(".pdf") ||
    name.endsWith(".xlsx") ||
    name.endsWith(".xls") ||
    name.endsWith(".docx") ||
    name.endsWith(".doc") ||
    name.endsWith(".csv") ||
    name.endsWith(".txt");

  if (!isImage && !isDoc) {
    return {
      valid: false,
      error: "Unsupported file format. Please select an image (JPEG, PNG, WEBP) or document (PDF, Excel, Word).",
    };
  }

  return { valid: true, isDocument: !isImage };
}

/**
 * Validates a picked image's size and MIME type according to project rules.
 */
export function validatePickedImage(asset: {
  fileSize?: number;
  mimeType?: string;
}): { valid: boolean; error?: string } {
  return validatePickedAttachment(asset);
}

/**
 * Strips raw local file paths (e.g. file://..., /data/..., [Attached: ...]) so
 * raw device filesystem paths never leak into user-facing chat message text.
 */
export function sanitizeMessageText(text?: string): string {
  if (!text) return "";
  const trimmed = text.trim();
  if (
    trimmed.startsWith("file://") ||
    trimmed.startsWith("content://") ||
    trimmed.startsWith("/data/") ||
    trimmed.startsWith("/var/") ||
    trimmed.startsWith("/storage/")
  ) {
    return "";
  }
  if (trimmed.startsWith("[Attached:") && trimmed.endsWith("]")) {
    return "";
  }
  return trimmed;
}

/**
 * Checks whether a given message has an image attachment.
 */
export function isImageAttachment(msg?: ChatMessage | null): boolean {
  if (!msg) return false;
  return Boolean(msg.imageUrl || msg.attachmentUrl);
}

const MONTH_SHORT = [
  "JAN", "FEB", "MAR", "APR", "MAY", "JUN",
  "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"
] as const;

export function getDynamicDateDivider(): string {
  const d = new Date();
  const day = d.getDate();
  const m = MONTH_SHORT[d.getMonth()];
  return `TODAY · ${day} ${m}`;
}
