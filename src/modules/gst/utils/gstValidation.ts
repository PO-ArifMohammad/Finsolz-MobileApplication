/**
 * GST Validation Utilities
 * Indian GSTIN format validation, file type checks, and size validation.
 * Centralized structural GSTIN validation across all GST modules (without checksum validation).
 */

// 15-character GSTIN format regex (strict PAN entity type validation):
// 2 digits (state code) + 3 letters (PAN 1-3) + entity type [ABCFGHJLPT] (PAN 4) +
// 1 letter (PAN 5) + 4 digits (PAN 6-9) + 1 letter (PAN 10) + entity number [1-9A-Z] + 'Z' + 15th char [0-9A-Z]
export const GSTIN_REGEX = /^[0-9]{2}[A-Z]{3}[ABCFGHJLPT][A-Z][0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

export const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MiB (10,485,760 bytes)

/**
 * 36 Active Domestic Indian States and Union Territories (GST Portal & Census 2011 standard).
 * Codes: 01–24, 26, 27, and 29–38.
 * Excludes: 00, 25 (legacy), 28 (defunct), 39–96, 97, 98, 99.
 */
export const VALID_GST_STATE_CODES: ReadonlySet<string> = new Set([
  "01", "02", "03", "04", "05", "06", "07", "08", "09", "10",
  "11", "12", "13", "14", "15", "16", "17", "18", "19", "20",
  "21", "22", "23", "24", "26", "27", "29", "30", "31", "32",
  "33", "34", "35", "36", "37", "38",
]);

/**
 * Valid PAN holder categories (4th PAN character / 6th GSTIN character):
 * A, B, C, F, G, H, J, L, P, T
 */
export const VALID_PAN_HOLDER_CATEGORIES: ReadonlySet<string> = new Set([
  "A", "B", "C", "F", "G", "H", "J", "L", "P", "T",
]);

/**
 * Standard PAN format regex: 3 letters + entity category + 1 letter + 4 digits + 1 letter
 */
export const PAN_STRUCTURE_REGEX = /^[A-Z]{3}[ABCFGHJLPT][A-Z][0-9]{4}[A-Z]$/;

export function isValidGstStateCode(code: string): boolean {
  if (!code) return false;
  return VALID_GST_STATE_CODES.has(code.trim());
}

export const RECONCILIATION_ALLOWED_EXTENSIONS = [
  ".pdf",
  ".xls",
  ".xlsx",
  ".csv",
  ".jpg",
  ".jpeg",
  ".png",
  ".heic",
  ".heif",
  ".hif",
];
export const NOTICE_ALLOWED_EXTENSIONS = [
  ".pdf",
  ".jpg",
  ".jpeg",
  ".png",
  ".heic",
  ".heif",
  ".hif",
  ".xls",
  ".xlsx",
  ".csv",
];

export function isValidGstin(gstin: string): boolean {
  return validateGstinFull(gstin) === null;
}

/**
 * Progressive GSTIN validator for real-time (keystroke) feedback.
 * Returns positional error message as soon as an invalid character is entered at any position,
 * without waiting for all 15 characters. Returns null for partial but valid input.
 * Does not calculate or verify checksum.
 */
export function validateGstinLive(gstin: string): string | null {
  if (!gstin) return null;
  const clean = gstin.trim().toUpperCase();
  if (!clean) return null;

  const len = clean.length;
  if (len > 15) return "Please enter a valid 15-character GSTIN.";

  // Position 1–2: State code
  if (len >= 2 && !VALID_GST_STATE_CODES.has(clean.slice(0, 2))) {
    return "Invalid GSTIN: Please enter a valid state code in the first two characters.";
  }

  // Positions 3–5: PAN letters
  if (len >= 3) {
    const panP1 = clean.slice(2, Math.min(len, 5));
    if (!/^[A-Z]+$/.test(panP1)) {
      return "Invalid GSTIN: PAN format is incorrect.";
    }
  }

  // Position 6: PAN holder category
  if (len >= 6 && !VALID_PAN_HOLDER_CATEGORIES.has(clean[5])) {
    return "Invalid GSTIN: PAN format is incorrect.";
  }

  // Position 7: PAN 5th character
  if (len >= 7 && !/^[A-Z]$/.test(clean[6])) {
    return "Invalid GSTIN: PAN format is incorrect.";
  }

  // Positions 8–11: PAN 4 digits
  if (len >= 8) {
    const digitsPart = clean.slice(7, Math.min(len, 11));
    if (!/^[0-9]+$/.test(digitsPart)) {
      return "Invalid GSTIN: PAN format is incorrect.";
    }
  }

  // Position 12: PAN check character
  if (len >= 12 && !/^[A-Z]$/.test(clean[11])) {
    return "Invalid GSTIN: PAN format is incorrect.";
  }

  // Position 13: Entity code (1-9 or A-Z, not 0)
  if (len >= 13 && !/^[1-9A-Z]$/.test(clean[12])) {
    return "Invalid GSTIN: Please check the 13th character.";
  }

  // Position 14: Fixed character Z
  if (len >= 14 && clean[13] !== "Z") {
    return "Invalid GSTIN: The 14th character must be Z.";
  }

  // Position 15: Valid GSTIN character (A-Z or 0-9)
  if (len >= 15 && !/^[0-9A-Z]$/.test(clean[14])) {
    return "Invalid GSTIN: Please check the 15th character.";
  }

  return null;
}

/**
 * Full GSTIN validator checking length, state code, PAN structure, entity number,
 * and default character without checksum validation.
 *
 * Specific validation messages:
 * - Invalid state code: "Invalid GSTIN: Please enter a valid state code in the first two characters."
 * - Invalid PAN structure: "Invalid GSTIN: PAN format is incorrect."
 * - Invalid entity number: "Invalid GSTIN: Please check the 13th character."
 * - Invalid default character: "Invalid GSTIN: The 14th character must be Z."
 * - Invalid 15th character: "Invalid GSTIN: Please check the 15th character."
 * - Incomplete GSTIN: "Please enter a valid 15-character GSTIN."
 */
export function validateGstinFull(gstin: string): string | null {
  if (!gstin || typeof gstin !== "string") {
    return "Please enter a valid 15-character GSTIN.";
  }
  const clean = gstin.trim().toUpperCase();
  if (clean.length !== 15) {
    return "Please enter a valid 15-character GSTIN.";
  }

  // Position 1–2: State code
  if (!VALID_GST_STATE_CODES.has(clean.slice(0, 2))) {
    return "Invalid GSTIN: Please enter a valid state code in the first two characters.";
  }

  // Position 3–12: PAN structure
  const pan = clean.slice(2, 12);
  if (!PAN_STRUCTURE_REGEX.test(pan)) {
    return "Invalid GSTIN: PAN format is incorrect.";
  }

  // Position 13: Entity code (1-9 or A-Z, must not be 0)
  if (!/^[1-9A-Z]$/.test(clean[12])) {
    return "Invalid GSTIN: Please check the 13th character.";
  }

  // Position 14: Must be Z
  if (clean[13] !== "Z") {
    return "Invalid GSTIN: The 14th character must be Z.";
  }

  // Position 15: Any valid GSTIN character (A-Z or 0-9)
  if (!/^[0-9A-Z]$/.test(clean[14])) {
    return "Invalid GSTIN: Please check the 15th character.";
  }

  return null;
}

export function cleanGstinInput(text: string): string {
  return text.replace(/[^a-zA-Z0-9]/g, "").toUpperCase().slice(0, 15);
}

export function isFileSizeValid(
  bytes?: number,
  maxBytes: number = MAX_FILE_SIZE_BYTES
): boolean {
  if (bytes === undefined || bytes === null || typeof bytes !== "number" || isNaN(bytes) || bytes <= 0) {
    return false;
  }
  return bytes <= maxBytes;
}

export function isFileTypeAllowed(filename: string, allowedExtensions: string[]): boolean {
  if (!filename) return false;
  const lower = filename.toLowerCase();
  return allowedExtensions.some((ext) => lower.endsWith(ext.toLowerCase()));
}

export function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return "0 KB";
  const kb = bytes / 1024;
  if (kb < 1024) {
    return `${Math.round(kb)} KB`;
  }
  const mb = kb / 1024;
  return `${mb.toFixed(1)} MB`;
}

export function generateComplianceRefId(): string {
  const year = new Date().getFullYear();
  const randomSeq = String(Math.floor(100000 + Math.random() * 900000));
  return `GSTC-${year}-${randomSeq}`;
}

export function getTodayFormatted(): string {
  const d = new Date();
  const months = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
  ];
  const day = String(d.getDate()).padStart(2, "0");
  const month = months[d.getMonth()];
  const year = d.getFullYear();
  return `${day} ${month} ${year}`;
}
