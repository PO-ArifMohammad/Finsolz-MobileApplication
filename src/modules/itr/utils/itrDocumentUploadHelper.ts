/**
 * Authoritative file formats and MIME types supported by the Finsolz ITR backend.
 * Backed by com.finsolz.validator.GstFileUploadValidator constraints:
 * - application/pdf
 * - image/jpeg
 * - image/png
 * - application/vnd.openxmlformats-officedocument.spreadsheetml.sheet
 * - application/vnd.ms-excel
 */

export const ITR_ALLOWED_EXTENSIONS = [
  "pdf",
  "jpg",
  "jpeg",
  "png",
  "heic",
  "heif",
  "hif",
  "xlsx",
  "xls",
] as const;

export type ItrAllowedExtension = (typeof ITR_ALLOWED_EXTENSIONS)[number];

export const ITR_MIME_TYPES: Record<string, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  heic: "image/heic",
  heif: "image/heif",
  hif: "image/heif",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  xls: "application/vnd.ms-excel",
};

/** MIME types the OS may report for .heic and .heif files. */
const HEIF_MIME_TYPES = ["image/heic", "image/heif", "image/heic-sequence", "image/heif-sequence"];

export const BACKEND_ALLOWED_CONTENT_TYPES = new Set<string>([
  "application/pdf",
  "image/jpeg",
  "image/png",
  ...HEIF_MIME_TYPES,
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-excel",
]);

/**
 * Checks whether a MIME type is missing, empty, or generic.
 */
export function isGenericMimeType(mime?: string): boolean {
  if (!mime || typeof mime !== "string") return true;
  const clean = mime.trim().toLowerCase();
  return (
    clean === "" ||
    clean === "application/octet-stream" ||
    clean === "*/*" ||
    clean === "binary/octet-stream"
  );
}

/**
 * Extracts lowercase file extension without a leading dot.
 * Handles query parameters and hash fragments safely.
 */
export function getFileExtension(fileName?: string): string {
  if (!fileName || typeof fileName !== "string") return "";
  const clean = fileName.split("?")[0].split("#")[0].trim();
  const lastDot = clean.lastIndexOf(".");
  if (lastDot === -1 || lastDot === clean.length - 1) return "";
  return clean.slice(lastDot + 1).toLowerCase();
}

/**
 * Validates file extension and MIME type strictly:
 * - When both extension and non-generic MIME type are provided, requires them to match.
 * - When MIME is missing or generic (application/octet-stream, wildcard), resolves from extension.
 * - Rejects unsupported extensions even when the supplied MIME type looks valid.
 * - Rejects mismatched extension/MIME combinations (e.g. .exe with application/pdf, .pdf with image/jpeg).
 * - Accepts valid extension-free files only when MIME is in BACKEND_ALLOWED_CONTENT_TYPES.
 */
export function isItrSupportedFile(fileName?: string, mimeType?: string): boolean {
  if (!fileName && !mimeType) return false;

  const ext = getFileExtension(fileName);

  if (ext) {
    // If extension is present, it MUST be supported
    if (!(ITR_ALLOWED_EXTENSIONS as readonly string[]).includes(ext)) {
      return false;
    }

    const expectedMime = ITR_MIME_TYPES[ext];

    // If MIME is missing or generic, accept based on the supported extension
    if (isGenericMimeType(mimeType)) {
      return true;
    }

    // When non-generic MIME is provided, it MUST strictly match the extension
    const normalized = mimeType!.trim().toLowerCase();
    // .heic and .heif files are reported as either image/heic or image/heif by the OS.
    if ((ext === "heic" || ext === "heif" || ext === "hif") && HEIF_MIME_TYPES.includes(normalized)) return true;
    return normalized === expectedMime;
  }

  // When filename has no extension:
  if (isGenericMimeType(mimeType)) {
    return false;
  }

  // Must be in authoritative backend allowed content types
  return BACKEND_ALLOWED_CONTENT_TYPES.has(mimeType!.trim().toLowerCase());
}

/**
 * Resolves the authoritative MIME type based on filename extension and optional provided MIME.
 * Strictly respects extension-to-MIME alignment:
 * - If extension is supported and MIME is missing/generic, resolves to canonical MIME.
 * - If extension and non-generic MIME match, returns canonical MIME.
 * - If mismatched or unsupported, returns "application/octet-stream".
 */
export function resolveItrMimeType(fileName?: string, providedMime?: string): string {
  const ext = getFileExtension(fileName);

  if (ext && ITR_MIME_TYPES[ext]) {
    const canonical = ITR_MIME_TYPES[ext];
    if (isGenericMimeType(providedMime)) {
      return canonical;
    }
    const normalized = providedMime!.trim().toLowerCase();
    if (normalized === canonical) {
      return canonical;
    }
    if ((ext === "heic" || ext === "heif" || ext === "hif") && HEIF_MIME_TYPES.includes(normalized)) {
      return canonical;
    }
    return "application/octet-stream";
  }

  if (!ext && providedMime && !isGenericMimeType(providedMime)) {
    const normalized = providedMime.trim().toLowerCase();
    if (BACKEND_ALLOWED_CONTENT_TYPES.has(normalized)) {
      return normalized;
    }
  }

  return "application/octet-stream";
}

/**
 * Resolves standard file extension from MIME type when filename lacks an extension.
 */
export function resolveExtensionFromMime(mimeType?: string): string {
  if (!mimeType) return "pdf";
  const normalized = mimeType.trim().toLowerCase();
  switch (normalized) {
    case "image/jpeg":
      return "jpg";
    case "image/png":
      return "png";
    case "image/heic":
    case "image/heic-sequence":
      return "heic";
    case "image/heif":
    case "image/heif-sequence":
      return "heif";
    case "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet":
      return "xlsx";
    case "application/vnd.ms-excel":
      return "xls";
    case "application/pdf":
    default:
      return "pdf";
  }
}

/**
 * Returns formatted accepted file types list for user alerts (e.g. "PDF, JPG, JPEG, PNG, XLSX, XLS").
 */
export function getItrAcceptedFormatsString(allowedExtensions?: readonly string[]): string {
  const list = allowedExtensions || ITR_ALLOWED_EXTENSIONS;
  return list.map((e) => e.toUpperCase()).join(", ");
}

/**
 * User-facing text for a failed ITR document save. The upload layer reports
 * `Upload failed with status <code>: <server message>`; raw server text and ids are not shown.
 */
export function describeItrDocumentSaveError(error: unknown): string {
  const message = error instanceof Error ? error.message : "";
  const fromText = message.match(/status\s+(\d{3})/i);
  const code = (error as { statusCode?: unknown } | null)?.statusCode;
  const status = typeof code === "number" ? code : fromText ? Number(fromText[1]) : undefined;
  const lower = message.toLowerCase();

  if (status === 413 || lower.includes("10 mb")) {
    return "A document is larger than 10 MB. Please choose a smaller file.";
  }
  if (lower.includes("unsupported file type") || lower.includes("invalid pdf") || lower.includes("invalid jpeg") ||
      lower.includes("invalid png") || lower.includes("invalid heic")) {
    return "One of the documents could not be accepted. Please upload a valid PDF, JPG, PNG, HEIC, HEIF or Excel file.";
  }
  if (status === 401 || status === 403) return "Your session has expired. Please sign in again to continue.";
  if (status === 404) {
    return "We couldn't find this filing on the server. Please go back to Step 1 and continue again.";
  }
  if (status && status >= 500) return "Unable to save your documents right now. Please try again later.";
  if (status === undefined && /network|timeout|timed out/i.test(message)) {
    return "Unable to connect to the server. Please check your internet connection and try again.";
  }
  return "Failed to save document information to the server.";
}
