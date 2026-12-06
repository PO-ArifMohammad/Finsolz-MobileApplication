import { containsEmoji, removeEmoji } from "@/shared/utils/emojiFilter";
import { collapseTypingSpaces } from "@/shared/validators/profileValidators";

/**
 * Single-line text from pasted or typed input: emojis are removed immediately, line
 * breaks/tabs/control characters become spaces (so "Acme\nCorp" stays readable), runs
 * of spaces collapse and a leading space is dropped. Letters of any script stay intact.
 */
export const toSingleLine = (text: string): string =>
  collapseTypingSpaces(
    removeEmoji(text).replace(/[\u0000-\u001F\u007F-\u009F]+/g, " ")
  );

export const normalizeIndianMobile = (text: string): string => {
  const value = text.trim();
  if (!value || !/^\+?[\d\s()-]+$/.test(value)) return text;

  const digits = value.replace(/\D/g, "");
  if (
    digits.length === 12 &&
    digits.startsWith("91") &&
    /^\+?91(?:[\s()-]*\d){10}$/.test(value)
  ) {
    return digits.slice(2);
  }
  if (
    digits.length === 11 &&
    digits.startsWith("0") &&
    /^0(?:[\s()-]*\d){10}$/.test(value)
  ) {
    return digits.slice(1);
  }
  if (digits.length === 10 && !value.startsWith("+")) return digits;

  return text;
};

/** Punctuation allowed in a short "specify" answer, e.g. a loan purpose. */
export const SHORT_TEXT_PUNCTUATION = ".,&'-/()";
/** Punctuation allowed in a sentence-style description. */
export const DESCRIPTION_PUNCTUATION = ".,&'-/():;!?%";

const escapeForClass = (chars: string): string => chars.replace(/[\\\]^-]/g, "\\$&");

const allowedClass = (punctuation: string): string =>
  String.raw`\p{L}\p{M}\p{N} ` + escapeForClass(punctuation);

/**
 * Removes, as the customer types, every character a free-text answer may not hold: emoji and
 * symbols go, only letters (any script), digits, single spaces and the listed punctuation stay.
 */
export function sanitizeFreeText(text: string, punctuation: string): string {
  const withoutEmoji = removeEmoji(text);
  const notAllowed = new RegExp(`[^${allowedClass(punctuation)}]`, "gu");
  return toSingleLine(withoutEmoji.replace(notAllowed, ""));
}

/**
 * Customer-facing problem with a generic placeholder text field when strict punctuation sets
 * aren't enforced, blocking emojis and ensuring at least one letter or number when required.
 */
export function describeNoEmojiText(
  raw: string,
  options: {
    label: string;
    requiredMessage: string;
    invalidMessage?: string;
    min?: number;
    max: number;
    optional?: boolean;
  }
): string | null {
  const { label, requiredMessage, invalidMessage, min = 1, max, optional = false } = options;
  if (containsEmoji(raw)) {
    return `${label} cannot contain emojis`;
  }
  const text = toSingleLine(raw).trim();
  if (!text) return optional ? null : requiredMessage;
  if (!/[\p{L}\p{N}]/u.test(text)) {
    return invalidMessage ?? `Enter a valid ${label.toLowerCase()}`;
  }
  const length = Array.from(text).length;
  if (length < min) return `${label} must be at least ${min} characters`;
  if (length > max) return `${label} can be up to ${max} characters`;
  return null;
}

/**
 * Customer-facing problem with a free-text answer, or null when it is acceptable.
 * Checks, in order: empty, emojis, spaces, characters, runs of symbols, letters, length.
 */
export function describeFreeTextProblem(
  raw: string,
  options: { label: string; requiredMessage: string; min: number; max: number; punctuation: string }
): string | null {
  const { label, requiredMessage, min, max, punctuation } = options;
  const text = (raw ?? "").trim();
  if (!text) return requiredMessage;
  if (containsEmoji(text)) {
    return `${label} can only contain letters, numbers and ${punctuation.split("").join(" ")} (emojis are not allowed)`;
  }
  if (/\s{2,}/.test(text)) return `${label} cannot contain consecutive spaces`;
  if (!new RegExp(`^[${allowedClass(punctuation)}]+$`, "u").test(text)) {
    return `${label} can only contain letters, numbers and ${punctuation.split("").join(" ")}`;
  }
  // Brackets, apostrophes and % are ordinary parts of a sentence ("(2 units), 50%, ..."), so only
  // the remaining punctuation counts towards a run such as ",,", "--", "!!" or ".,".
  const runCharacters = punctuation.replace(/[()'%]/g, "");
  if (runCharacters && new RegExp(`[${escapeForClass(runCharacters)}]{2,}`).test(text)) {
    return `${label} cannot contain consecutive symbols`;
  }
  if (!/\p{L}/u.test(text)) return `${label} must include letters`;
  const length = Array.from(text).length;
  if (length < min) return `${label} must be at least ${min} characters`;
  if (length > max) return `${label} can be up to ${max} characters`;
  return null;
}
