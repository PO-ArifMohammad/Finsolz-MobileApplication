/**
 * Strict Input Validators and Sanitizers for Finsolz.
 */
import { isIanaDelegatedTld, IANA_DELEGATED_TLDS } from "@/modules/gst/utils/ianaTldData";

const IANA_TLD_ARRAY: string[] = Array.from(IANA_DELEGATED_TLDS);

export const STRICT_NAME_REGEX = /^[A-Za-z]+( [A-Za-z]+)*$/;
export const STRICT_EMAIL_REGEX = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*\.[a-zA-Z]{2,}$/;
export const STRICT_INDIAN_MOBILE_REGEX = /^[6-9][0-9]{9}$/;
export const STRICT_PINCODE_REGEX = /^[1-9][0-9]{5}$/;
export const STRICT_ADDRESS_REGEX = /^[a-zA-Z0-9\s/,\-.#]+$/;

/**
 * Sanitizes name input in real time for controlled TextInput fields (typing and pasting).
 */
export function sanitizeNameInput(value: string | undefined | null): string {
  if (!value) return "";
  return String(value)
    .replace(/[^a-zA-Z\s]/g, "") // reject numbers, emojis, dots, commas, symbols
    .replace(/\s+/g, " ")        // collapse any whitespace sequence
    .replace(/^\s+/, "");        // reject leading spaces immediately
}

/**
 * Sanitizes name value on blur or prior to submission.
 */
export function sanitizeNameOnBlur(value: string | undefined | null): string {
  return sanitizeNameInput(value).trim();
}

/**
 * Sanitizes input for strict alphabetic fields (typing and pasting).
 */
export function sanitizeAlphabeticInput(
  value: string | undefined | null,
  maxLength = 30
): string {
  if (!value) return "";
  return String(value)
    .replace(/[^a-zA-Z\s]/g, "")
    .replace(/\s+/g, " ")
    .replace(/^\s+/, "")
    .slice(0, maxLength);
}

/**
 * Sanitizes alphabetic input on blur or before storage/submission.
 */
export function sanitizeAlphabeticOnBlur(
  value: string | undefined | null,
  maxLength = 30
): string {
  return sanitizeAlphabeticInput(value, maxLength).trim();
}

/**
 * Sanitizes NIC 5-digit code in real time (digits 0-9 only, max 5).
 */
export function sanitizeNicCode(value: string | undefined | null): string {
  if (!value) return "";
  return String(value).replace(/\D/g, "").slice(0, 5);
}

export interface NameValidationOptions {
  required?: boolean;
  minLength?: number;
  maxLength?: number;
}

/**
 * Validates a name string against strict name rules.
 */
export function isValidName(
  name: string | undefined | null,
  minLength = 2,
  maxLength = 100
): boolean {
  if (!name) return false;
  const clean = String(name).trim();
  if (clean.length < minLength || clean.length > maxLength) return false;
  return STRICT_NAME_REGEX.test(clean);
}

/**
 * Returns a field-specific validation error message if invalid, or null if valid.
 */
export function getNameValidationError(
  name: string | undefined | null,
  fieldLabel = "Name",
  options?: NameValidationOptions
): string | null {
  const isRequired = options?.required ?? true;
  const minLength = options?.minLength ?? 2;
  const maxLength = options?.maxLength ?? 100;

  if (name === undefined || name === null || String(name).trim() === "") {
    if (isRequired) {
      return `${fieldLabel} is required`;
    }
    return null;
  }

  const clean = String(name).trim();

  if (clean.length < minLength) {
    return `${fieldLabel} must be at least ${minLength} characters`;
  }

  if (clean.length > maxLength) {
    return `${fieldLabel} must not exceed ${maxLength} characters`;
  }

  if (!STRICT_NAME_REGEX.test(clean)) {
    return `${fieldLabel} must contain English letters and single spaces only`;
  }

  return null;
}

/**
 * Sanitizes email input in real time (typing and pasting):
 * - Max 254 characters.
 * - Blocks emojis, whitespace, tabs, newlines, and unsupported symbols immediately.
 * - Allows valid email chars: a-zA-Z, 0-9, ., _, -, +, @.
 * - Allows only ONE '@' symbol.
 * - Collapses consecutive dots '..'.
 * - Preserves valid partial input while typing.
 */
export function sanitizeEmailInput(value: string | undefined | null): string {
  if (!value) return "";
  let clean = String(value)
    .replace(/\s+/g, "")
    .replace(/[^a-zA-Z0-9._\-+@]/g, "");

  const firstAt = clean.indexOf("@");
  if (firstAt !== -1) {
    const beforeAt = clean.slice(0, firstAt + 1);
    const afterAt = clean.slice(firstAt + 1).replace(/@/g, "");
    clean = beforeAt + afterAt;
  }

  clean = clean.replace(/\.{2,}/g, ".");
  return clean.slice(0, 254);
}

/**
 * Sanitizes email input on blur or before storage.
 */
export function sanitizeEmailOnBlur(value: string | undefined | null): string {
  return sanitizeEmailInput(value).trim();
}

/**
 * Validates a complete email address:
 * - RFC 5322 local part syntax (<= 64 chars, no consecutive/leading/trailing dots).
 * - Valid DNS domain labels (<= 63 chars each, alphanumeric with internal hyphens).
 * - Authoritative IANA top-level domain verification (e.g. .com, .in, .org, .net, .co.in).
 * - Rejects unrecognized or malformed domain extensions (e.g. .comhshsh, .com123).
 * - Maximum length 254 characters.
 * Returns null if valid, or a descriptive error message.
 */
export function validateEmail(
  email?: string | null,
  isRequired = true,
  fieldLabel = "Email address"
): string | null {
  const trimmed = email?.trim() || "";
  if (!trimmed) {
    return isRequired ? `${fieldLabel} is required.` : null;
  }
  if (trimmed.length > 254) {
    return "Email address must not exceed 254 characters.";
  }
  if (/\s/.test(trimmed) || trimmed.includes("..")) {
    return "Please enter a valid email address.";
  }

  const atIndex = trimmed.indexOf("@");
  if (atIndex === -1 || atIndex !== trimmed.lastIndexOf("@")) {
    return "Please enter a valid email address.";
  }

  const local = trimmed.slice(0, atIndex);
  const domain = trimmed.slice(atIndex + 1);

  if (
    !local ||
    local.length > 64 ||
    local.startsWith(".") ||
    local.endsWith(".") ||
    !/^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+$/.test(local)
  ) {
    return "Please enter a valid email address.";
  }

  if (!domain || domain.length > 253 || domain.startsWith(".") || domain.endsWith(".") || !domain.includes(".")) {
    return "Please enter a valid email address.";
  }

  const labels = domain.split(".");
  if (labels.length < 2) return "Please enter a valid email address.";
  const allLabelsValid = labels.every(
    (l) => l.length >= 1 && l.length <= 63 && /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?$/.test(l)
  );
  if (!allLabelsValid) return "Please enter a valid email address.";

  const tld = labels[labels.length - 1].toLowerCase();
  if ((!/^[a-z]{2,24}$/.test(tld) && !/^xn--[a-z0-9]+$/.test(tld)) || (!isIanaDelegatedTld(tld) && tld !== "example")) {
    return "Please enter a valid email address.";
  }

  return null;
}

/**
 * Checks if a candidate TLD is a valid prefix of any IANA delegated TLD.
 */
export function isPotentiallyValidTldPrefix(candidate?: string | null): boolean {
  if (!candidate) return true;
  const lower = candidate.toLowerCase();
  if (lower === "example" || "example".startsWith(lower)) return true;
  return IANA_TLD_ARRAY.some((tld) => tld.startsWith(lower));
}

export interface InputChangeResult {
  sanitized: string;
  error: string | null;
}
export type EmailChangeResult = InputChangeResult;

export function processEmailChange(raw: string | undefined | null): InputChangeResult {
  if (!raw) return { sanitized: "", error: null };
  const sanitized = sanitizeEmailInput(raw);
  if (raw !== sanitized) return { sanitized, error: "Please enter a valid email address." };

  const atIndex = sanitized.indexOf("@");
  if (atIndex !== -1) {
    const local = sanitized.slice(0, atIndex);
    const domain = sanitized.slice(atIndex + 1);

    if (local.length > 0 && (local.startsWith(".") || local.endsWith("."))) {
      return { sanitized, error: "Please enter a valid email address." };
    }
    if (domain.includes("+") || domain.includes("_") || domain.startsWith(".")) {
      return { sanitized, error: "Please enter a valid email address." };
    }
    if (domain.includes(".")) {
      const labels = domain.split(".");
      const preceding = labels.slice(0, -1);
      const invalidPreceding = preceding.some(
        (l) => !l || !/^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?$/.test(l)
      );
      if (invalidPreceding) return { sanitized, error: "Please enter a valid email address." };
      const tldCandidate = labels[labels.length - 1];
      if (tldCandidate.length > 0 && !isPotentiallyValidTldPrefix(tldCandidate)) {
        return { sanitized, error: "Please enter a valid email address." };
      }
    }
  }
  return { sanitized, error: null };
}

export function sanitizeIndianMobileInput(value: string | undefined | null): string {
  if (!value) return "";
  let digits = String(value).replace(/\D/g, "");
  if (digits.length > 10 && digits.startsWith("91")) digits = digits.slice(2);
  if (digits.length > 10 && digits.startsWith("0")) digits = digits.slice(1);
  return digits.replace(/^[0-5]+/, "").slice(0, 10);
}

export function validateIndianMobile(
  mobile?: string | null,
  isRequired = true,
  fieldLabel = "Mobile number"
): string | null {
  const trimmed = mobile?.trim() || "";
  if (!trimmed) return isRequired ? `${fieldLabel} is required.` : null;
  if (!/^[6-9]/.test(trimmed)) return "Mobile number must start with 6, 7, 8, or 9.";
  if (!STRICT_INDIAN_MOBILE_REGEX.test(trimmed)) return "Enter a valid 10-digit Indian mobile number.";
  return null;
}

export function processIndianMobileChange(raw: string | undefined | null): InputChangeResult {
  if (!raw) return { sanitized: "", error: null };
  const digits = String(raw).replace(/\D/g, "");
  const normalized = digits.length > 10 && digits.startsWith("91") ? digits.slice(2) : digits;
  const sanitized = normalized.slice(0, 10);
  if (sanitized.length > 0 && !/^[6-9]/.test(sanitized)) {
    return { sanitized, error: "Mobile number must start with 6, 7, 8, or 9." };
  }
  return { sanitized, error: null };
}

export function processDinChange(raw: string | undefined | null): InputChangeResult {
  if (!raw) return { sanitized: "", error: null };
  const sanitized = String(raw).replace(/\D/g, "").slice(0, 8);
  if (String(raw).replace(/\s+/g, "") !== sanitized && raw !== "") {
    return { sanitized, error: "DIN must contain numbers only." };
  }
  return { sanitized, error: null };
}

/**
 * Sanitizes address line input in real time (typing and pasting):
 * - Letters, numbers, single internal spaces.
 * - Address punctuation: /, -, ,, ., #.
 * - Strictly blocks emojis and unsupported symbols immediately.
 * - Prevents leading spaces immediately.
 * - Collapses consecutive spaces immediately.
 * - Enforces maxLength (default 100).
 */
export function sanitizeAddressInput(
  value: string | undefined | null,
  maxLength = 100
): string {
  if (!value) return "";
  return String(value)
    .replace(/[^a-zA-Z0-9\s/,\-.#]/g, "")
    .replace(/\s+/g, " ")
    .replace(/^\s+/, "")
    .slice(0, maxLength);
}

/**
 * Sanitizes address input on blur or before storage.
 */
export function sanitizeAddressOnBlur(
  value: string | undefined | null,
  maxLength = 100
): string {
  return sanitizeAddressInput(value, maxLength).trim();
}

/**
 * Sanitizes Indian PIN code input in real time:
 * - Digits 0–9 only.
 * - Max 6 digits.
 * - Rejects leading 0 immediately (first digit must be 1–9).
 */
export function sanitizePinCodeInput(value: string | undefined | null): string {
  if (!value) return "";
  const digits = String(value).replace(/\D/g, "");
  const withoutLeadingZero = digits.replace(/^0+/, "");
  return withoutLeadingZero.slice(0, 6);
}

export function validatePinCode(pin?: string | null, isRequired = true): string | null {
  const trimmed = pin?.trim() || "";
  if (!trimmed) {
    return isRequired ? "PIN code is required." : null;
  }
  if (!STRICT_PINCODE_REGEX.test(trimmed)) {
    return "Enter a valid 6-digit Indian PIN code.";
  }
  return null;
}

export function sanitizeCompanyNameInput(value: string | undefined | null, maxLength = 100): string {
  if (!value) return "";
  return String(value)
    .replace(/(?:\p{Extended_Pictographic}|\p{Emoji_Presentation}|[\u{1F3FB}-\u{1F3FF}]|[\u{1F1E6}-\u{1F1FF}]|[\u200D\uFE0E\uFE0F])/gu, "")
    .replace(/[^a-zA-Z0-9\s&.'\-()]/g, "")
    .replace(/\s+/g, " ")
    .replace(/^\s+/, "")
    .slice(0, maxLength);
}

export function sanitizeCompanyNameOnBlur(value: string | undefined | null, maxLength = 100): string {
  return sanitizeCompanyNameInput(value, maxLength).trim();
}

export function sanitizeBusinessActivityInput(value: string | undefined | null, maxLength = 500): string {
  if (!value) return "";
  return String(value)
    .replace(/(?:\p{Extended_Pictographic}|\p{Emoji_Presentation}|[\u{1F3FB}-\u{1F3FF}]|[\u{1F1E6}-\u{1F1FF}]|[\u200D\uFE0E\uFE0F])/gu, "")
    .replace(/[^a-zA-Z0-9\s,.\-/#()&':;!?%₹*+]/g, "")
    .replace(/\s+/g, " ")
    .replace(/^\s+/, "")
    .slice(0, maxLength);
}

export function sanitizeBusinessActivityOnBlur(value: string | undefined | null, maxLength = 500): string {
  return sanitizeBusinessActivityInput(value, maxLength).trim();
}
