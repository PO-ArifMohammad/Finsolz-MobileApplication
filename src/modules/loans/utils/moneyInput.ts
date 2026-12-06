/**
 * Largest amount the backend can store. Every amount column is numeric(15,2): 13 whole-rupee
 * digits plus paise, i.e. values below 10^13. Anything larger overflows the column.
 */
export const MAX_AMOUNT_DIGITS = 13;
export const MAX_AMOUNT_MESSAGE = "Amount cannot exceed ₹99,99,99,99,99,999";

/** True for an all-digit amount (commas / ₹ allowed) too large to store, whatever its length. */
export function isAboveMaxAmount(text: string): boolean {
  // Only the whole-rupee part decides the size; paise are checked separately.
  const wholePart = (text ?? "")
    .trim()
    .replace(/^₹\s*/, "")
    .replace(/,/g, "")
    .replace(/\.\d*$/, "");
  const digits = wholePart.replace(/^0+(?=\d)/, "");
  return /^\d+$/.test(digits) && digits.length > MAX_AMOUNT_DIGITS;
}

/** Largest loan a customer can request, in every loan module: ₹10 crore. */
export const MAX_LOAN_AMOUNT = 100000000;
export const MAX_LOAN_AMOUNT_MESSAGE = "Loan amount cannot exceed ₹10,00,00,000";
/** Largest property value a customer can enter, in every loan module: ₹50 crore. */
export const MAX_PROPERTY_VALUE = 500000000;
export const MAX_PROPERTY_VALUE_MESSAGE = "Property value cannot exceed ₹50,00,00,000";

/** True when an all-digit amount (commas / ₹ / paise allowed) is above `max`, whatever its length. */
export function isAboveLimit(text: string, max: number): boolean {
  const whole = (text ?? "").trim().replace(/^₹\s*/, "").replace(/,/g, "").replace(/\.\d*$/, "");
  if (!/^\d+$/.test(whole)) return false;
  const digits = whole.replace(/^0+(?=\d)/, "");
  const maxDigits = String(max).length;
  if (digits.length !== maxDigits) return digits.length > maxDigits;
  return digits > String(max) || (digits === String(max) && /\.\d*[1-9]/.test(text));
}

/** The problem with a requested loan amount being too large, or null. */
export const loanAmountLimitProblem = (text: string): string | null =>
  isAboveLimit(text, MAX_LOAN_AMOUNT) ? MAX_LOAN_AMOUNT_MESSAGE : null;

/** The problem with a property value being too large, or null. */
export const propertyValueLimitProblem = (text: string): string | null =>
  isAboveLimit(text, MAX_PROPERTY_VALUE) ? MAX_PROPERTY_VALUE_MESSAGE : null;

export const DECIMAL_AMOUNT_FORMAT_MESSAGE =
  "Enter a valid amount in rupees using numbers only, with up to 2 decimal places (e.g. 150000 or 150000.50)";

/**
 * Normalizes input for fields that take rupees and paise (at most 2 decimal places).
 * - Clean amounts keep a single "." and at most 2 decimals: extra decimals typed or pasted are
 *   dropped, so "9.5558283" becomes "9.55".
 * - Anything else (letters, symbols, a second ".") is kept as typed so validation can explain it.
 */
export const normalizeDecimalMoneyInput = (text: string): string => {
  const single = text.replace(/[\u0000-\u001F\u007F-\u009F]+/g, " ").trim();
  if (!single) return "";
  const withoutSymbol = single.replace(/^₹\s*/, "").trim();
  const noCommas = withoutSymbol.replace(/,/g, "");
  const match = /^(\d*)(\.(\d*))?$/.exec(noCommas);
  if (!match || noCommas === "") return withoutSymbol;
  const whole = match[1].replace(/^0+(?=\d)/, "");
  if (match[2] === undefined) return whole;
  return `${whole || "0"}.${(match[3] ?? "").slice(0, 2)}`;
};

/** Rounds to paise (2 decimals) so a float such as 0.1 + 0.2 is sent as 0.3, never 0.30000000000000004. */
export const roundToPaise = (amount: number): number => Math.round(amount * 100) / 100;

/** An amount with up to 2 decimals as a number, or null when it is not a clean amount. */
export function parseDecimalAmount(text: string): number | null {
  const raw = (text ?? "").trim().replace(/^₹\s*/, "").replace(/,/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(raw)) return null;
  const amount = Number(raw);
  return Number.isFinite(amount) ? amount : null;
}

/**
 * The one rule for rupee amounts that may carry paise (columns are numeric(15,2)): digits with an
 * optional ".", at most 2 decimals, above zero, not beyond the largest storable value.
 * Returns the customer-facing problem, or null when the amount is acceptable.
 */
export function decimalAmountProblem(
  raw: string,
  options: { malformed?: boolean; emptyMessage?: string; zeroMessage?: string } = {}
): string | null {
  if (options.malformed) return DECIMAL_AMOUNT_FORMAT_MESSAGE;
  const text = (raw ?? "").trim();
  if (!text) return options.emptyMessage ?? "Enter an amount";
  if (isAboveMaxAmount(text)) return MAX_AMOUNT_MESSAGE;
  const withoutSymbol = text.replace(/^₹\s*/, "");
  const wholePart = withoutSymbol.replace(/\.\d*$/, "");
  // Commas, when present, must be correct Indian grouping (e.g. 5,00,000).
  if (wholePart.includes(",") && !/^\d{1,2}(?:,\d{2})*,\d{3}$/.test(wholePart)) {
    return DECIMAL_AMOUNT_FORMAT_MESSAGE;
  }
  const amount = parseDecimalAmount(withoutSymbol);
  if (amount === null) return DECIMAL_AMOUNT_FORMAT_MESSAGE;
  if (amount <= 0) return options.zeroMessage ?? "Enter an amount greater than zero";
  return null;
}

/** Display text for a stored amount: Indian grouping on the whole part, paise as typed. */
export function formatDecimalMoneyDisplay(raw: string): string {
  const match = /^(\d*)(\.\d{0,2})?$/.exec(raw ?? "");
  if (!match || !raw) return raw ?? "";
  const whole = match[1].replace(/^0+(?=\d)/, "");
  const grouped = whole.length <= 3
    ? whole
    : `${whole.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ",")},${whole.slice(-3)}`;
  return `${grouped || (match[2] ? "0" : "")}${match[2] ?? ""}`;
}

/** Accepts digits or correctly grouped Indian rupee digits; empty is allowed while editing. */
export const isValidWholeRupeeInput = (text: string): boolean =>
  text.length === 0 || /^\d+$/.test(text.replace(/,/g, ""));

/** Parses valid whole-rupee input without turning malformed text into an amount. */
export function parseWholeRupeeAmount(text: string): number | null {
  const raw = text.trim().replace(/^₹\s*/, "");
  if (!raw) return null;

  const digits = raw.replace(/,/g, "");
  if (!/^\d+$/.test(digits)) return null;

  const amount = Number(digits);
  return Number.isSafeInteger(amount) ? amount : null;
}

/**
 * Normalizes money input text for storage in loan form state.
 *
 * Requirements:
 * - Empty / whitespace -> ""
 * - Standard Indian currency formatted whole-rupee values (e.g. "50,000", "₹50,000", "₹ 50,000", "1,00,000", "2,500")
 *   normalize to pure whole-rupee digits (e.g. "50000", "100000", "2500").
 * - Pure whole-rupee digits (e.g. "25000", "10000000") remain pure digits.
 * - Leading zeros are cleaned except for "0" itself.
 * - Invalid values (decimals "50,000.75", scientific notation "1e9", negative "-50000",
 *   special characters "50@000", "50#000", "50$000", "50%000", "50abc", embedded whitespace "50 000", "50\n000")
 *   are preserved without corruption so the validation layer can reject them with actionable errors.
 */
export const normalizeMoneyInput = (text: string): string => {
  const single = text.replace(/[\u0000-\u001F\u007F-\u009F]+/g, " ").trim();
  if (!single) return "";

  // Strip optional leading currency symbol if present
  const withoutSymbol = single.replace(/^₹\s*/, "").trim();

  // Commas are display-only (the field re-groups digits as the user types), so any
  // digits-and-commas text is a plain amount: "1,00,0000" -> "10000000".
  const withoutCommas = withoutSymbol.replace(/,/g, "");
  if (/^\d+$/.test(withoutCommas)) {
    return withoutCommas.replace(/^0+(?=\d)/, "");
  }

  // Preserve invalid string so validation can inspect and reject it
  return withoutSymbol;
};
