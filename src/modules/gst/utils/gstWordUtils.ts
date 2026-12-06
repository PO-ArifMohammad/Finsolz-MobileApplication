/**
 * GST Word Limiting & Word Counting Utilities
 *
 * Implements word-limit validation and counting without loops (no for, while, forEach).
 *
 * Rules:
 * - A word is defined as non-whitespace characters separated by whitespace (spaces, tabs, newlines).
 * - Accurately counts words even with multiple consecutive spaces, leading/trailing whitespace, or line breaks.
 * - Live clamping prevents entering more words than allowed, while allowing natural typing (including a trailing space
 *   after words as long as words <= maxWords).
 */

/**
 * Counts the number of words in a given string.
 * Multiple spaces, tabs, and newlines are collapsed.
 * Empty string or string with only whitespace returns 0.
 */
export function countWords(text?: string | null): number {
  if (!text || typeof text !== "string") return 0;
  const trimmed = text.trim();
  if (trimmed.length === 0) return 0;
  return trimmed.split(/\s+/).filter(Boolean).length;
}

/**
 * Clamps a given text to a maximum number of words.
 *
 * Typing behavior:
 * - If word count < maxWords: allows the text including any trailing whitespace so user can type next word.
 * - If word count === maxWords:
 *     - If the text has trailing whitespace (user pressed space attempting to start word maxWords + 1),
 *       the trailing whitespace is trimmed to prevent starting a new word!
 *     - Otherwise, preserves the text as the user may still be completing the current (maxWords-th) word.
 * - If word count > maxWords (e.g. pasted text):
 *     - Takes the first maxWords words joined by single space.
 */
export function clampWords(text?: string | null, maxWords = 30): string {
  if (!text || typeof text !== "string") return "";
  const trimmed = text.trim();
  if (trimmed.length === 0) return "";

  const words = trimmed.split(/\s+/).filter(Boolean);

  if (words.length < maxWords) {
    // If text originally had trailing whitespace, keep a single trailing space
    const hasTrailingSpace = /\s$/.test(text);
    // Reconstruct with internal single spaces or preserve line breaks
    // For general clamping, if user is typing, we preserve text or trimmed with space:
    return hasTrailingSpace ? `${words.join(" ")} ` : words.join(" ");
  }

  if (words.length === maxWords) {
    // Exactly maxWords: user can edit the last word, but cannot add a space to begin a new word!
    return words.join(" ");
  }

  // More than maxWords (e.g. pasted text): slice to maxWords
  return words.slice(0, maxWords).join(" ");
}

/**
 * Multiline variant of clampWords for remarks:
 * Preserves newlines when within limit, but prevents exceeding maxWords.
 */
export function clampMultilineWords(text?: string | null, maxWords = 500): string {
  if (!text || typeof text !== "string") return "";
  const trimmed = text.trim();
  if (trimmed.length === 0) return "";

  const words = trimmed.split(/\s+/).filter(Boolean);

  if (words.length < maxWords) {
    return text;
  }

  if (words.length === maxWords) {
    // If user typed a trailing space/newline attempting to start word maxWords + 1, strip trailing whitespace
    return /\s$/.test(text) ? text.replace(/\s+$/, "") : text;
  }

  // Pasted or text > maxWords: slice to maxWords
  return words.slice(0, maxWords).join(" ");
}
