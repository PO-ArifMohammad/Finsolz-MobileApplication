/**
 * Unicode-Aware Emoji Filtering Utility
 *
 * Re-exports the global Unicode-standard emoji filter from `@/shared/utils/emojiFilter`
 * for all GST forms, input fields, and backwards-compatible imports.
 */
import {
  EMOJI_FILTER_REGEX as SHARED_EMOJI_FILTER_REGEX,
  EMOJI_DETECTION_REGEX as SHARED_EMOJI_DETECTION_REGEX,
  containsEmoji as sharedContainsEmoji,
  removeEmoji as sharedRemoveEmoji,
  withEmojiFilter as sharedWithEmojiFilter,
} from "@/shared/utils/emojiFilter";

export const EMOJI_FILTER_REGEX = SHARED_EMOJI_FILTER_REGEX;

export const EMOJI_DETECTION_REGEX = SHARED_EMOJI_DETECTION_REGEX;

export function containsEmoji(text?: unknown): boolean {
  return sharedContainsEmoji(text);
}

export function removeEmoji(text?: string | null): string {
  return sharedRemoveEmoji(text);
}

export function withEmojiFilter(
  callback?: (text: string) => void
): (text: string) => void {
  return sharedWithEmojiFilter(callback);
}
