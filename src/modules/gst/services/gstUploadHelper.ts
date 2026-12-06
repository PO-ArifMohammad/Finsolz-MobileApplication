import { apiClient, SERVER_IP, SERVER_PORT } from "../../../core/api/apiClient";
import { getActiveBaseUrl } from "../../../core/api/apiConfig";
import { tokenManager } from "../../../core/authentication/tokenManager";
import { tokenRefreshManager } from "@/core/authentication/tokenRefreshManager";
import { logger } from "../../../core/logging/logger";
import { extractNativeXhrError, isNativeFileReadError, normalizeLocalDocumentUri } from "../../../shared/utils/localDocumentDiagnostics";
import { findUnreadableFormDataPart } from "../../../shared/utils/localDocumentStorage";

export interface UploadDocumentItem {
  id?: string;
  name?: string;
  fileUri?: string | null;
  fileName?: string | null;
  subtitle?: string | null;
  mimeType?: string | null;
}

export class GstApiUploadError extends Error {
  constructor(
    message: string,
    public readonly statusCode?: number,
    public readonly technicalDetails?: string
  ) {
    super(message);
    this.name = "GstApiUploadError";
  }
}

/**
 * Normalizes document file URI across iOS and Android file picking APIs.
 */
export function normalizeDocumentUri(uri: string): string {
  return normalizeLocalDocumentUri(uri);
}

/**
 * Resolves appropriate MIME type based on filename extension or explicit MIME.
 */
export function resolveDocumentMimeType(filename?: string | null, fallback = "application/pdf"): string {
  if (!filename) return fallback;
  const lower = filename.trim().toLowerCase();
  if (lower.endsWith(".pdf")) return "application/pdf";
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".heic")) return "image/heic";
  if (lower.endsWith(".heif") || lower.endsWith(".hif")) return "image/heif";
  if (lower.endsWith(".xlsx")) return "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  if (lower.endsWith(".xls")) return "application/vnd.ms-excel";
  if (lower.endsWith(".csv")) return "text/csv";
  if (lower.endsWith(".json")) return "application/json";
  return fallback;
}

/**
 * Execute a multipart form-data upload via XMLHttpRequest (bulletproof in React Native).
 */
export async function executeXhrUpload(
  url: string,
  method: "POST" | "PUT",
  formData: FormData,
  onFallback?: () => Promise<string>,
  isRetry = false
): Promise<string> {
  if (!isRetry) {
    const unreadable = await findUnreadableFormDataPart(formData);
    if (unreadable) {
      logger.error(`[gstUploadHelper] Local file ${unreadable.reason} before XHR ${method} upload`, {
        fieldName: unreadable.fieldName,
        fileName: unreadable.name,
        uri: unreadable.uri,
      });
      throw new GstApiUploadError(
        `The attached file "${unreadable.name}" is missing or unreadable on your device. Please re-select it and try again.`,
        0,
        `Local file ${unreadable.reason} before XHR ${method} upload to ${url}: ${unreadable.uri}`
      );
    }
  }

  const token = await tokenRefreshManager.getValidAccessToken();

  return new Promise<string>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, url);
    xhr.timeout = 60000;

    if (token) {
      xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    }

    xhr.onload = async () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(xhr.responseText);
      } else if ((xhr.status === 401 || xhr.status === 403) && !isRetry && (await tokenRefreshManager.attemptRefresh())) {
        // Access token rejected: rotated once, replay the upload with the new token.
        executeXhrUpload(url, method, formData, onFallback, true).then(resolve, reject);
      } else if ((xhr.status === 404 || xhr.status === 409 || xhr.status === 500 || xhr.status === 400) && onFallback) {
        try {
          logger.info(`[gstUploadHelper] XHR ${method} ${url} status ${xhr.status}, executing onFallback...`);
          const fallbackResult = await onFallback();
          resolve(fallbackResult);
        } catch (fbErr) {
          reject(fbErr);
        }
      } else {
        let errText = xhr.responseText;
        const isAuthError = xhr.status === 401 || xhr.status === 403;
        try {
          const parsed = JSON.parse(xhr.responseText);
          if (parsed && typeof parsed.message === "string" && parsed.message.trim()) {
            errText = parsed.message.trim();
          }
        } catch (parseErr) {
          logger.debug("[gstUploadHelper] Non-JSON error response during XHR upload", { status: xhr.status, error: parseErr });
        }

        let userMsg: string;
        if (isAuthError) {
          userMsg = "Your session has expired. Please log in again to continue.";
        } else if (xhr.status === 409) {
          userMsg = errText || "Documents already exist for this application.";
        } else if (xhr.status >= 500) {
          userMsg = "The server encountered an error while uploading documents. Please try again.";
        } else if (xhr.status === 400) {
          userMsg = errText || "Invalid document format or size. Please verify your files.";
        } else {
          userMsg = errText || `Upload failed with status ${xhr.status}.`;
        }

        const cleanUserMsg = userMsg.replace(/https?:\/\/[^\s]+/gi, "").trim();

        reject(
          new GstApiUploadError(
            cleanUserMsg || "Document upload failed. Please try again.",
            xhr.status,
            `XHR ${method} ${url} failed with status ${xhr.status}: ${xhr.responseText}`
          )
        );
      }
    };

    xhr.onerror = async () => {
      const nativeError = extractNativeXhrError(xhr);
      logger.error(`[gstUploadHelper] Network error during XHR ${method} upload to ${url}`, {
        nativeError: nativeError || "unknown",
      });
      if (isNativeFileReadError(nativeError)) {
        reject(
          new GstApiUploadError(
            "One or more attached document files could not be read from your device. Please re-select your documents and try again.",
            0,
            `File read error during XHR ${method} upload to ${url}: ${nativeError}`
          )
        );
        return;
      }
      if (onFallback) {
        try {
          logger.info(`[gstUploadHelper] Attempting onFallback after network error for ${url}...`);
          const fallbackResult = await onFallback();
          resolve(fallbackResult);
          return;
        } catch (fbErr) {
          logger.warn("[gstUploadHelper] onFallback also failed after onerror", { error: fbErr });
        }
      }
      reject(
        new GstApiUploadError(
          "Unable to connect to the server. Please check your network connection and try again.",
          0,
          `Network error during XHR ${method} upload to ${url}${nativeError ? `: ${nativeError}` : ""}`
        )
      );
    };

    xhr.ontimeout = () => {
      logger.error(`[gstUploadHelper] Upload timed out after 60s for ${method} ${url}`);
      reject(
        new GstApiUploadError(
          "Document upload timed out. Please check your network connection and retry.",
          408,
          `Timeout during XHR ${method} upload to ${url}`
        )
      );
    };

    xhr.send(formData);
  });
}

/**
 * Get active base URL with default fallback.
 * Checks apiClient.getBaseUrl() first, then AsyncStorage / centralized environment.
 */
export function resolveApiBaseUrl(): string {
  const clientBase = apiClient.getBaseUrl();
  if (clientBase && clientBase.trim()) {
    return clientBase.replace(/\/$/, "");
  }
  return `http://${SERVER_IP}:${SERVER_PORT}`;
}

/**
 * Asynchronously resolves active base URL ensuring custom storage config is fully loaded.
 */
export async function resolveAsyncApiBaseUrl(): Promise<string> {
  try {
    const loaded = await apiClient.ensureBaseUrlLoaded();
    if (loaded && loaded.trim()) {
      return loaded.replace(/\/$/, "");
    }
  } catch (err) {
    logger.debug("[gstUploadHelper] Failed to ensureBaseUrlLoaded, falling back to getActiveBaseUrl", { error: err });
  }
  try {
    const active = await getActiveBaseUrl();
    if (active && active.trim()) {
      return active.replace(/\/$/, "");
    }
  } catch (err) {
    logger.debug("[gstUploadHelper] Failed getActiveBaseUrl", { error: err });
  }
  return resolveApiBaseUrl();
}

/**
 * Map document key to registration backend field name.
 */
export function mapRegistrationDocField(key: string): string {
  const k = key.toLowerCase();
  if (k.includes("pan")) return "panCard";
  if (k.includes("aadhaar") || k.includes("adhar")) return "aadhaarCard";
  if (k.includes("business")) return "businessRegistrationProof";
  if (k.includes("address") || k.includes("place")) return "principalPlaceAddressProof";
  if (k.includes("bank") || k.includes("cheque") || k.includes("passbook") || k.includes("statement")) {
    return "bankPassbookOrCancelledCheque";
  }
  if (k.includes("photo") || k.includes("passport") || k.includes("image")) {
    return "passportSizePhotograph";
  }
  return "";
}

/**
 * Map document key to filing backend field name.
 */
export function mapFilingDocField(key: string): string {
  const k = key.toLowerCase();
  if (k.includes("sales")) return "salesInvoice";
  if (k.includes("purchase")) return "purchaseInvoices";
  if (k.includes("2b") || k.includes("itc")) return "gstr2bItcStatement";
  if (k.includes("credit")) return "creditNotes";
  if (k.includes("debit")) return "debitNotes";
  if (k.includes("e-invoice") || k.includes("einvoice")) return "eInvoiceData";
  if (k.includes("e-way") || k.includes("eway")) return "eWayBillData";
  if (k.includes("expense") || k.includes("voucher")) return "expenseInvoicesAndVouchers";
  if (k.includes("bank")) return "bankStatement";
  if (k.includes("previous") && k.includes("acknowledgement")) return "previousFilingAcknowledgement";
  if (k.includes("previous")) return "previousGstReturns";
  return "otherSupportingDocuments";
}

/**
 * Normalize address proof type enum.
 */
export function resolveAddressProofEnum(selectedType?: string | null): string {
  const raw = (selectedType || "RENTAL_AGREEMENT").toUpperCase().replace(/[^A-Z]/g, "_");
  if (raw.includes("OWNER")) return "OWNERSHIP_PROOF";
  if (raw.includes("ELECTRI")) return "ELECTRICITY_BILL";
  if (raw.includes("OTHER")) return "OTHER_ADDRESS_PROOF";
  return "RENTAL_AGREEMENT";
}
