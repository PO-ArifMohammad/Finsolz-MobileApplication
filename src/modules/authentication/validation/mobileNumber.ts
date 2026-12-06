import { PHONE_REGEX } from "../../../shared/validators/indianTaxValidators";

/**
 * The approved dummy numbers rejected before an OTP is requested (BUG-LOGIN-002). The backend
 * enforces the same list (MobileNumberPolicy.java); keep the two in step.
 */
export const BLOCKED_DUMMY_MOBILE_NUMBERS: ReadonlySet<string> = new Set([
  "9999999999",
  "8888888888",
  "7777777777",
  "6666666666",
]);

export const MOBILE_NOT_ALLOWED_MESSAGE = "This mobile number is not allowed. Please enter a valid mobile number.";

export type MobileNumberResult = { ok: true; value: string } | { ok: false; error: string };

const SEPARATORS = /[\s\-().]/g;

/**
 * Normalises an entered or pasted Indian mobile number to its 10 digits.
 * Accepted: 9876543210, +91 98765 43210, 91-9876543210, 0091 9876543210, 09876543210.
 * Anything else is rejected with a message; nothing is cut down to fit.
 */
export function normalizeIndianMobile(raw: string): MobileNumberResult {
  const compact = (raw || "").trim().replace(SEPARATORS, "");
  if (!compact) return { ok: false, error: "Mobile number is required" };
  if (!/^\+?\d+$/.test(compact)) {
    return { ok: false, error: "Mobile number can contain only digits (an optional +91 prefix is allowed)" };
  }

  let digits = compact;
  if (compact.startsWith("+")) {
    if (!compact.startsWith("+91")) {
      return { ok: false, error: "Only Indian (+91) mobile numbers are supported" };
    }
    digits = compact.slice(3);
  } else if (/^0091\d{10}$/.test(compact)) {
    digits = compact.slice(4);
  } else if (/^91\d{10}$/.test(compact)) {
    digits = compact.slice(2);
  } else if (/^0\d{10}$/.test(compact)) {
    digits = compact.slice(1);
  }

  if (digits.length !== 10) return { ok: false, error: "Please enter a valid 10-digit mobile number" };
  if (!PHONE_REGEX.test(digits)) return { ok: false, error: "Invalid mobile number format" };
  if (BLOCKED_DUMMY_MOBILE_NUMBERS.has(digits)) return { ok: false, error: MOBILE_NOT_ALLOWED_MESSAGE };
  return { ok: true, value: digits };
}

/**
 * Processes typing and pasting for the Indian mobile number input.
 * Strict rules:
 * 1. STRICT 10-DIGIT CAP: The field MUST NEVER allow more than 10 digits under any circumstance,
 *    including rapid typing on mobile devices.
 * 2. COPY-PASTE WHOLE NUMBER: When a number is pasted (e.g. +91 8008390725, 918008390725,
 *    08008390725, 0091 8008390725, or 8008390725), any prefix or separator is stripped and
 *    the full 10-digit mobile number is captured cleanly.
 * 3. TYPING & FAST TYPING: Non-digits are stripped. Typing beyond 10 digits is ignored.
 * 4. BACKSPACE / DELETION: Handled smoothly when deleting characters.
 */
export function applyMobileInput(previous: string, next?: string): string {
  if (next === undefined) return previous;
  if (!next) return "";

  // Deletion / backspace
  if (next.length < previous.length && previous.startsWith(next)) {
    return next.replace(/\D/g, "").slice(0, 10);
  }

  // Handle paste with explicit '+' or '+91'
  if (next.includes("+91")) {
    const plus91Index = next.indexOf("+91");
    const afterPlus91 = next.slice(plus91Index + 3);
    const digits = afterPlus91.replace(/\D/g, "");
    return digits.slice(0, 10);
  }

  if (next.includes("+")) {
    const plusIndex = next.indexOf("+");
    const afterPlus = next.slice(plusIndex + 1);
    const digits = afterPlus.replace(/\D/g, "");
    if (digits.startsWith("91") && digits.length >= 12) {
      return digits.slice(2, 12);
    }
    return digits.slice(0, 10);
  }

  // Handle paste with international '0091' prefix
  const trimmed = next.trim();
  if (trimmed.startsWith("0091")) {
    const digits = trimmed.slice(4).replace(/\D/g, "");
    return digits.slice(0, 10);
  }

  // Extract all digits from input
  const rawDigits = next.replace(/\D/g, "");

  // If pasted with country code '91' prefix (e.g. 919876543210 -> 9876543210)
  if (rawDigits.length >= 12 && rawDigits.startsWith("91")) {
    return rawDigits.slice(2, 12);
  }

  // If pasted with leading trunk '0' prefix (e.g. 09876543210 -> 9876543210)
  if (rawDigits.length >= 11 && rawDigits.startsWith("0")) {
    return rawDigits.slice(1, 11);
  }

  // If already at 10 digits and user is attempting to type more digits, ignore the extra digits
  if (previous.length >= 10 && rawDigits.startsWith(previous)) {
    return previous;
  }

  // Strictly cap any typing (slow or fast) or pasting at exactly 10 digits
  return rawDigits.slice(0, 10);
}
