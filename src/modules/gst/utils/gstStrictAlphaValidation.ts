/**
 * Reusable Strict Alphabetic Name Validation and Sanitization for GST Fields
 *
 * Applicable Fields:
 * - GST Registration:
 *   1. Legal Name of Business
 *   2. Trade Name (Business Name / Registered Business Name)
 *   3. Branch Name
 *   4. Bank Name
 * - GST Amendment:
 *   1. Legal Name (newLegalBusinessName)
 *   2. Bank Name (newBankName)
 *   3. Full Name of Signatory (newSignatoryName)
 *   4. Principal Place City / Town (newPrincipalCity)
 *   5. Principal Place District (newPrincipalDistrict)
 *   6. Additional Place City / Town (newAdditionalCity)
 *
 * Rules:
 * - Only English alphabets (A-Z, a-z) and spaces between words.
 * - Disallow special characters (@, #, $, %, &, *, !, etc.), symbols (- _ + = / \ . , : ;),
 *   brackets, numbers (0-9), emojis, and non-letter symbols.
 * - Live input: removes invalid characters immediately, strips leading whitespace,
 *   collapses consecutive spaces, allows a single trailing space while actively typing next word.
 * - Final validation / submission: must match ^[A-Za-z]+(?: [A-Za-z]+)*$ with no trailing/leading space.
 */

export const STRICT_ALPHA_NAME_REGEX = /^[A-Za-z]+(?: [A-Za-z]+)*$/;

/**
 * Regex matching any emoji or pictogram sequence.
 */
const EMOJI_REGEX =
  /(?:[0-9#*]\uFE0F?\u20E3|\p{Extended_Pictographic}|\p{Emoji_Presentation}|[\u{1F1E6}-\u{1F1FF}\u{1F3FB}-\u{1F3FF}\u{E0020}-\u{E007F}\uFE0E\uFE0F\u200D\u20E3])/gu;

/**
 * Live sanitizer for strictly alphabetic name fields.
 * Keeps only A-Z, a-z and single space between words.
 * Strips leading spaces and collapses multiple consecutive spaces.
 */
export function normalizeStrictAlphaName(text?: string | null): string {
  if (!text || typeof text !== "string") return "";
  let val = text.replace(EMOJI_REGEX, "");
  // Strip any characters that are not English letters or whitespace
  val = val.replace(/[^A-Za-z\s]/g, "");
  // Remove leading spaces
  val = val.replace(/^\s+/, "");
  // Replace newlines/tabs with space
  val = val.replace(/[\r\n\t\f\v]+/g, " ");
  // Collapse consecutive spaces into a single space
  val = val.replace(/ {2,}/g, " ");
  return val;
}

/**
 * Trims and collapses spaces for final storage, review, or submit.
 * Ensures no leading or trailing whitespace.
 */
export function finalizeStrictAlphaName(text?: string | null): string {
  if (!text || typeof text !== "string") return "";
  const cleaned = normalizeStrictAlphaName(text).trim();
  return cleaned.replace(/\s{2,}/g, " ");
}

/**
 * Validates if the string consists strictly of English alphabets with single spaces between words.
 * Returns false if string is empty, has leading/trailing/multiple spaces, numbers, or special chars.
 */
export function isValidStrictAlphaName(value?: string | null): boolean {
  if (!value || typeof value !== "string") return false;
  return STRICT_ALPHA_NAME_REGEX.test(value);
}

/**
 * Validates a strict alphabetic name field.
 * Handles empty values gracefully (leaves empty check to required validator if configured).
 * Returns an error message if invalid, or "" if valid.
 */
export function validateStrictAlphaField(
  value: string | undefined | null,
  fieldLabel: string,
  minLen = 2,
  maxLen = 100,
  required = true,
  requiredMessage?: string
): string {
  const raw = value ?? "";
  const clean = raw.trim();

  if (!clean) {
    return required ? (requiredMessage || `${fieldLabel} is required`) : "";
  }

  if (raw !== clean || /\s{2,}/.test(raw)) {
    return "Use a single space between words.";
  }

  if (clean.length < minLen) {
    return `${fieldLabel} must be at least ${minLen} characters`;
  }

  if (clean.length > maxLen) {
    return `${fieldLabel} cannot exceed ${maxLen} characters`;
  }

  if (!STRICT_ALPHA_NAME_REGEX.test(clean)) {
    return `${fieldLabel} can only contain alphabetic letters and spaces`;
  }

  return "";
}
