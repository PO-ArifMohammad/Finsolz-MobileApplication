export const EMOJI_REGEX =
  /(?:\p{Extended_Pictographic}|\p{Emoji_Presentation}|[\u{1F3FB}-\u{1F3FF}]|[\u{1F1E6}-\u{1F1FF}]|[\u200D\uFE0E\uFE0F])/u;
export const UNSUPPORTED_CHARS_MSG = 'Please remove unsupported special characters.';

export interface CapitalValidationOptions {
  maxIntegerDigits?: number;
  maxDecimals?: number;
  allowDecimals?: boolean;
  maxValue?: number;
  minValue?: number;
}

export const DEFAULT_AUTH_CAPITAL_LIMITS: CapitalValidationOptions = {
  maxIntegerDigits: 12,
  maxDecimals: 2,
  allowDecimals: true,
  maxValue: 999_999_999_999.99,
  minValue: 1,
};

export const DEFAULT_FACE_VALUE_LIMITS: CapitalValidationOptions = {
  maxIntegerDigits: 5,
  maxDecimals: 2,
  allowDecimals: true,
  maxValue: 99_999.99,
  minValue: 1,
};

export interface ProcessCapitalResult {
  sanitized: string;
  error: string | null;
  numericValue: number;
}

/**
 * Validates and processes capital numeric input in real-time while typing or pasting.
 */
export function processCapitalAmountChange(
  raw: string | undefined | null,
  options: CapitalValidationOptions = DEFAULT_AUTH_CAPITAL_LIMITS,
  label = 'Amount'
): ProcessCapitalResult {
  if (raw === undefined || raw === null || raw === '') {
    return { sanitized: '', error: null, numericValue: 0 };
  }
  const rawStr = String(raw);
  let immediateError: string | null = null;
  if (rawStr.includes('-')) {
    immediateError = `${label} must be a positive number.`;
  } else if (EMOJI_REGEX.test(rawStr) || /\s/.test(rawStr) || /[^\d.]/.test(rawStr)) {
    immediateError = UNSUPPORTED_CHARS_MSG;
  }
  const dotCount = (rawStr.match(/\./g) || []).length;
  if (dotCount > 1) immediateError = immediateError || 'Only one decimal point is allowed.';
  const allowDecimals = options.allowDecimals !== false;
  if (!allowDecimals && rawStr.includes('.')) immediateError = immediateError || `${label} does not accept decimal values.`;

  const hasDot = allowDecimals && rawStr.includes('.');
  const parts = rawStr.split('.');
  const rawInt = (parts[0] || '').replace(/\D/g, '');
  const rawDec = hasDot ? parts.slice(1).join('').replace(/\D/g, '') : null;
  const maxInt = options.maxIntegerDigits ?? 12;
  const maxDec = options.maxDecimals ?? 2;

  if (rawInt.length > maxInt) immediateError = immediateError || `${label} cannot exceed ${maxInt} digits.`;
  const cleanInt = rawInt.slice(0, maxInt);
  const normalizedInt = cleanInt.length > 1 && cleanInt.startsWith('0') ? cleanInt.replace(/^0+/, '') || '0' : cleanInt;
  let sanitized = normalizedInt;
  if (hasDot) {
    if (rawDec !== null && rawDec.length > maxDec) immediateError = immediateError || `Maximum ${maxDec} decimal places allowed.`;
    sanitized = `${normalizedInt}.${(rawDec || '').slice(0, maxDec)}`;
  }
  let numericValue = 0;
  if (sanitized && sanitized !== '.') {
    const parsed = Number(sanitized);
    numericValue = Number.isFinite(parsed) ? parsed : 0;
  }
  if (options.maxValue !== undefined && numericValue > options.maxValue) {
    immediateError = immediateError || `${label} cannot exceed ₹${options.maxValue.toLocaleString('en-IN')}.`;
  }
  return { sanitized, error: immediateError, numericValue };
}

/**
 * Sanitizes capital input on blur or before form submission.
 * Trims trailing dots (e.g. "100." -> "100") and dangling decimals.
 */
export function sanitizeCapitalOnBlur(
  val: string | undefined | null,
  options: CapitalValidationOptions = DEFAULT_AUTH_CAPITAL_LIMITS
): string {
  if (!val) return '';
  const trimmed = String(val).trim();
  const processed = processCapitalAmountChange(trimmed, options);
  let cleaned = processed.sanitized;
  if (cleaned.endsWith('.')) {
    cleaned = cleaned.slice(0, -1);
  }
  if (cleaned === '' || cleaned === '0') {
    return cleaned;
  }
  return cleaned;
}

/**
 * Validates capital amount for complete form/step validation.
 */
export function validateCapitalNumeric(
  val?: number | string,
  label = 'Amount',
  options: CapitalValidationOptions = DEFAULT_AUTH_CAPITAL_LIMITS
): string | null {
  if (val === undefined || val === null || String(val).trim() === '') {
    return label === 'Authorised Capital'
      ? 'Please enter Authorised Capital.'
      : label === 'Face Value per Share'
      ? 'Please enter Face Value per Share.'
      : `Please enter ${label}.`;
  }
  const str = String(val).trim();
  if (str.includes('-')) return `${label} must be a positive number.`;
  if (EMOJI_REGEX.test(str) || /\s/.test(str) || /[^\d.]/.test(str)) return UNSUPPORTED_CHARS_MSG;
  const dotCount = (str.match(/\./g) || []).length;
  if (dotCount > 1) return 'Only one decimal point is allowed.';
  if (options.allowDecimals === false && dotCount > 0) return `${label} does not accept decimal values.`;
  const parts = str.split('.');
  const intPart = parts[0] || '';
  const decPart = parts[1];

  const maxInt = options.maxIntegerDigits ?? 12;
  const maxDec = options.maxDecimals ?? 2;

  if (intPart.length > maxInt) return `${label} cannot exceed ${maxInt} digits.`;
  if (decPart !== undefined && decPart.length > maxDec) return `Maximum ${maxDec} decimal places allowed.`;

  const num = Number(str);
  if (!Number.isFinite(num) || num <= 0) {
    return label === 'Authorised Capital'
      ? 'Please enter Authorised Capital.'
      : label === 'Face Value per Share'
      ? 'Please enter Face Value per Share.'
      : `${label} must be a positive number.`;
  }
  if (options.maxValue !== undefined && num > options.maxValue) {
    return `${label} cannot exceed ₹${options.maxValue.toLocaleString('en-IN')}.`;
  }
  return null;
}

/**
 * Compares Face Value per Share with Authorised Capital.
 * - Authorised Capital must be at least equal to Face Value per Share.
 * - Authorised Capital must be exactly divisible by Face Value per Share.
 */
export function validateFaceValueAgainstCapital(
  faceValue?: number | string | null,
  authCapital?: number | string | null
): string | null {
  if (!faceValue || !authCapital || String(faceValue).trim() === '' || String(authCapital).trim() === '') {
    return null;
  }
  const fv = Number(faceValue);
  const ac = Number(authCapital);
  if (!Number.isFinite(fv) || !Number.isFinite(ac) || fv <= 0 || ac <= 0) {
    return null;
  }
  if (fv > ac) {
    return 'Authorised Capital must be at least equal to Face Value per Share.';
  }
  if (ac % fv !== 0) {
    return 'Authorised Capital must be exactly divisible by Face Value per Share.';
  }
  return null;
}

/**
 * Computes authorised shares safely:
 * - Checks that inputs are valid positive numbers.
 * - Guards against division by zero.
 * - Guards against faceValue exceeding authCapital.
 * - Enforces exact divisibility (no fractional or non-divisible shares).
 * - Enforces maxValue limits.
 * - Returns 0 if invalid or non-finite.
 */
export function computeAuthorisedShares(
  authCapital?: number | null,
  faceValue?: number | null,
  hasError = false
): number {
  if (hasError || !authCapital || !faceValue) return 0;
  const ac = Number(authCapital);
  const fv = Number(faceValue);
  if (!Number.isFinite(ac) || !Number.isFinite(fv) || ac <= 0 || fv <= 0 || fv > ac) {
    return 0;
  }
  if (ac > (DEFAULT_AUTH_CAPITAL_LIMITS.maxValue ?? 999_999_999_999.99)) {
    return 0;
  }
  if (ac % fv !== 0) {
    return 0;
  }
  const shares = ac / fv;
  return Number.isFinite(shares) && shares > 0 && Number.isInteger(shares) ? shares : 0;
}

/**
 * Computes subscribed capital safely:
 * - Prevents floating point precision errors.
 * - Guards against non-finite or negative results.
 * - Returns 0 if invalid.
 */
export function computeSubscribedCapital(
  isOpc: boolean,
  authCapital: number,
  totalSubscribedShares: number,
  faceValue: number,
  hasError = false
): number {
  if (hasError) return 0;
  if (isOpc) {
    const ac = Number(authCapital);
    return Number.isFinite(ac) && ac > 0 ? ac : 0;
  }
  const shares = Number(totalSubscribedShares);
  const fv = Number(faceValue);
  if (!Number.isFinite(shares) || !Number.isFinite(fv) || shares <= 0 || fv <= 0) {
    return 0;
  }
  const raw = shares * fv;
  return Number.isFinite(raw) && raw > 0 ? Math.round(raw * 100) / 100 : 0;
}

/**
 * Formats shares count using Indian numbering system.
 */
export function formatCapitalShares(shares: number | null | undefined): string {
  if (!shares || !Number.isFinite(shares) || shares <= 0) return '—';
  return `${shares.toLocaleString('en-IN')} shares`;
}

/**
 * Formats financial capital using Indian currency formatting.
 */
export function formatCapitalCurrency(amt: number | null | undefined): string {
  if (!amt || !Number.isFinite(amt) || amt <= 0) return '—';
  const hasFraction = amt % 1 !== 0;
  return `₹${amt.toLocaleString('en-IN', {
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;
}

export const MAX_ALLOCATED_SHARES_DIGITS = 12;

export interface ProcessAllocatedSharesResult {
  sanitized: string;
  error: string | null;
  numericValue: number;
}

/**
 * Validates and processes allocated shares in real time (onChangeText and paste):
 * - Positive whole numbers only.
 * - Non-numeric (alphabets, emojis, whitespace, decimals, negative signs, symbols) ->
 *   "Allocated Shares must contain digits only."
 * - Zero -> "Allocated Shares must be greater than zero."
 * - Exceeded approved numeric limit -> "Allocated Shares exceeds the permitted limit."
 * - Value greater than Authorised Shares -> "Allocated Shares cannot exceed the total Authorised Shares."
 * - Empty string while typing -> sanitized: "", error: null, numericValue: 0.
 */
export function processAllocatedSharesChange(
  rawInput: string | undefined | null,
  totalAuthShares?: number
): ProcessAllocatedSharesResult {
  if (rawInput === undefined || rawInput === null || rawInput === '') {
    return { sanitized: '', error: null, numericValue: 0 };
  }

  const rawStr = String(rawInput);
  let immediateError: string | null = null;

  if (EMOJI_REGEX.test(rawStr) || /[^\d]/.test(rawStr)) {
    immediateError = 'Allocated Shares must contain digits only.';
  }

  const digitsOnly = rawStr.replace(/\D/g, '');
  if (digitsOnly === '') {
    return {
      sanitized: '',
      error: immediateError || 'Allocated Shares must contain digits only.',
      numericValue: 0,
    };
  }

  let cleanDigits = digitsOnly;
  if (cleanDigits.length > 1 && cleanDigits.startsWith('0')) {
    cleanDigits = cleanDigits.replace(/^0+/, '') || '0';
  }

  if (cleanDigits.length > MAX_ALLOCATED_SHARES_DIGITS) {
    immediateError = immediateError || 'Allocated Shares exceeds the permitted limit.';
    cleanDigits = cleanDigits.slice(0, MAX_ALLOCATED_SHARES_DIGITS);
  }

  const num = parseInt(cleanDigits, 10);
  const numericValue = Number.isFinite(num) ? num : 0;

  if (cleanDigits === '0' || numericValue === 0) {
    immediateError = immediateError || 'Allocated Shares must be greater than zero.';
  } else if (totalAuthShares !== undefined && totalAuthShares > 0 && numericValue > totalAuthShares) {
    immediateError = immediateError || 'Allocated Shares cannot exceed the total Authorised Shares.';
  }

  return {
    sanitized: cleanDigits,
    error: immediateError,
    numericValue,
  };
}

/**
 * Validates allocated shares for a director during step validation or onBlur.
 */
export function validateAllocatedShares(
  val: number | string | undefined | null,
  totalAuthShares?: number,
  isRequired = true
): string | null {
  if (val === undefined || val === null || String(val).trim() === '') {
    return isRequired ? 'Please enter allocated shares for this shareholder.' : null;
  }
  const str = String(val).trim();
  if (EMOJI_REGEX.test(str) || /[^\d]/.test(str)) {
    return 'Allocated Shares must contain digits only.';
  }
  if (str.length > MAX_ALLOCATED_SHARES_DIGITS) {
    return 'Allocated Shares exceeds the permitted limit.';
  }
  const num = parseInt(str, 10);
  if (!Number.isFinite(num) || num <= 0) {
    return 'Allocated Shares must be greater than zero.';
  }
  if (totalAuthShares !== undefined && totalAuthShares > 0 && num > totalAuthShares) {
    return 'Allocated Shares cannot exceed the total Authorised Shares.';
  }
  return null;
}

/**
 * Generates field-specific error message when total allocated shares exceed Authorised Shares.
 * Example: "Total allocated shares (800) exceed authorised shares (750) by 50 shares. Please reduce the allocations."
 */
export function formatTotalAllocationExcessError(
  totalAllocated: number,
  totalAuthShares: number
): string | null {
  const allocated = Number(totalAllocated);
  const auth = Number(totalAuthShares);
  if (!Number.isFinite(allocated) || !Number.isFinite(auth) || auth <= 0) {
    return null;
  }
  if (allocated > auth) {
    const excess = allocated - auth;
    return `Total allocated shares (${allocated.toLocaleString('en-IN')}) exceed authorised shares (${auth.toLocaleString('en-IN')}) by ${excess.toLocaleString('en-IN')} shares. Please reduce the allocations.`;
  }
  return null;
}

/**
 * Generates clear supporting text for the success validation banner.
 * Example: "17 of 750 authorised shares allocated. Total subscribed capital: ₹136."
 */
export function getShareholdingSuccessSubtitle(
  totalSubscribed: number,
  totalAuth: number,
  subscribedCapital: number,
  isOpc = false
): string {
  const formattedCap = formatCapitalCurrency(subscribedCapital);
  if (isOpc) {
    return `100% of authorised shares allocated. Total subscribed capital: ${formattedCap}.`;
  }
  return `${totalSubscribed.toLocaleString('en-IN')} of ${totalAuth.toLocaleString('en-IN')} authorised shares allocated. Total subscribed capital: ${formattedCap}.`;
}



