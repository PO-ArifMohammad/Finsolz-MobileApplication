import React, { forwardRef, useImperativeHandle, useRef, type ComponentRef } from "react";
import { TextInput, type TextInputProps } from "react-native";
import { removeEmoji } from "@/shared/utils/emojiFilter";

type TextInputInstance = ComponentRef<typeof TextInput>;

export interface EmojiFreeTextInputProps extends TextInputProps {
  /** Opt out of global emoji backspacing when a specific field explicitly needs emojis. */
  allowEmoji?: boolean;
  /** Optional field-specific sanitizer applied after stripping emojis. */
  sanitizeText?: (text: string) => string;
}

type NativeEditableNode = {
  setNativeProps?: (props: { text: string }) => void;
};

/**
 * Global controlled TextInput wrapper that immediately backspaces emojis (and
 * optionally sanitizes typed/pasted characters), keeping Android native EditText
 * in sync even when the sanitized string equals the previous controlled value.
 */
export const EmojiFreeTextInput = forwardRef<TextInputInstance, EmojiFreeTextInputProps>(
  ({ allowEmoji = false, sanitizeText, value, onChangeText, ...props }, ref) => {
    const inputRef = useRef<TextInputInstance>(null);
    useImperativeHandle(ref, () => inputRef.current as TextInputInstance);

    const handleChangeText = (rawText: string) => {
      const stripped = allowEmoji ? rawText : removeEmoji(rawText);
      const cleaned = sanitizeText ? sanitizeText(stripped) : stripped;

      if (value !== undefined && cleaned === value && rawText !== cleaned) {
        const node = inputRef.current as unknown as NativeEditableNode | null;
        node?.setNativeProps?.({ text: cleaned });
      }

      onChangeText?.(cleaned);
    };

    return (
      <TextInput
        ref={inputRef}
        value={value}
        onChangeText={handleChangeText}
        {...props}
      />
    );
  }
);

EmojiFreeTextInput.displayName = "EmojiFreeTextInput";

export default EmojiFreeTextInput;
