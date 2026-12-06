/**
 * Global Unicode-aware emoji detection and stripping utilities.
 *
 * Removes standard emojis, variation selectors, skin-tone modifiers, flags,
 * keycap sequences, and ZWJ sequences while preserving Indian scripts, Latin letters,
 * numbers, currency symbols, standard punctuation, and whitespace.
 */

export const EMOJI_FILTER_REGEX =
  /(?:[0-9#*]\uFE0F?\u20E3|\p{Extended_Pictographic}|\p{Emoji_Presentation}|[\u{1F1E6}-\u{1F1FF}\u{1F3FB}-\u{1F3FF}\u{E0020}-\u{E007F}\uFE0E\uFE0F\u200D\u20E3])/gu;

export const EMOJI_DETECTION_REGEX =
  /(?:[0-9#*]\uFE0F?\u20E3|\p{Extended_Pictographic}|\p{Emoji_Presentation}|[\u{1F1E6}-\u{1F1FF}\u{1F3FB}-\u{1F3FF}\u{E0020}-\u{E007F}\uFE0E\uFE0F\u200D\u20E3])/u;

/** Checks whether the provided value contains any emoji character or sequence. */
export function containsEmoji(text?: unknown): boolean {
  if (typeof text !== "string" || !text) return false;
  return EMOJI_DETECTION_REGEX.test(text);
}

/**
 * Strips all emoji characters, sequences, and modifiers from input text.
 * Returns the original string untouched when no emoji is present.
 */
export function removeEmoji(text?: string | null): string {
  if (!text || typeof text !== "string") return "";
  if (!EMOJI_DETECTION_REGEX.test(text)) return text;
  return text.replace(EMOJI_FILTER_REGEX, "");
}

/** Wraps an onChangeText handler to strip emojis before forwarding the text. */
export function withEmojiFilter(
  callback?: (text: string) => void
): (text: string) => void {
  return (text: string) => {
    if (!callback) return;
    callback(removeEmoji(text));
  };
}
