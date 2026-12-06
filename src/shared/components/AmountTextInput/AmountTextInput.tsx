import React, { useRef, useState, useEffect, forwardRef, useImperativeHandle } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  TextInputProps,
  TextInputSelectionChangeEvent,
  NativeSyntheticEvent,
  TargetedEvent,
  Platform,
} from "react-native";
import {
  formatIndianAmount,
  parseIndianAmount,
  locateAmountEdit,
  cursorAfterFormatting,
  validateAmountInput,
} from "@/shared/formatters/currencyFormatter";
import { styles } from "./AmountTextInput.styles";

export interface AmountTextInputProps extends Omit<TextInputProps, "value" | "onChangeText"> {
  value: string | number | null | undefined;
  onChangeText: (rawNumeric: string) => void;
  allowDecimals?: boolean;
  allowNegative?: boolean;
  maxDecimals?: number;
  maxAmount?: number;
  minAmount?: number;
}

export const AmountTextInput = forwardRef<TextInput, AmountTextInputProps>(
  (
    {
      value,
      onChangeText,
      allowDecimals = false,
      allowNegative = false,
      maxDecimals = 2,
      maxAmount,
      minAmount,
      maxLength,
      keyboardType,
      onSelectionChange,
      onFocus,
      onBlur,
      ...restProps
    },
    ref
  ) => {
    const rawValue = parseIndianAmount(value, allowDecimals, allowNegative, maxDecimals);
    const formattedValue = formatIndianAmount(rawValue, allowDecimals, maxDecimals);

    const inputRef = useRef<TextInput>(null);
    useImperativeHandle(ref, () => inputRef.current as TextInput);

    // Cursor position in the currently displayed (formatted) string.
    const cursorRef = useRef(formattedValue.length);

    // Cursor placed after formatting, held until the native side confirms it or the user touches the
    // field. Selection events that arrive before that describe the pre-format text and are ignored.
    const pendingCursorRef = useRef<number | null>(null);
    const [selection, setSelection] = useState<{ start: number; end: number } | undefined>(undefined);

    // Tracks previously displayed formatted value
    const prevFormattedRef = useRef(formattedValue);

    // Sync prevFormattedRef when the formatted value changes from an external prop update.
    useEffect(() => {
      prevFormattedRef.current = formattedValue;
    }, [formattedValue]);

    // Overwrites the text the native input shows (typings omit setNativeProps for this component).
    const syncDisplayedText = (text: string) => {
      const node = inputRef.current as unknown as { setNativeProps?: (props: { text: string }) => void } | null;
      node?.setNativeProps?.({ text });
    };

    const placeCursor = (position: number, textNeedsSync: boolean) => {
      cursorRef.current = position;
      // When the displayed text equals what the keyboard produced, the native cursor is already right.
      if (textNeedsSync) {
        pendingCursorRef.current = position;
        setSelection({ start: position, end: position });
      } else {
        pendingCursorRef.current = null;
        if (selection !== undefined) setSelection(undefined);
      }
    };

    const handleChangeText = (inputText: string) => {
      const prevFormatted = prevFormattedRef.current;

      // Where the edit happened, independent of possibly stale selection events.
      const edit = locateAmountEdit(prevFormatted, inputText, cursorRef.current);

      // 1. Strict real-time amount validation (paise precision, max bounds, decimals count, syntax)
      const validation = validateAmountInput(edit.text, {
        allowDecimals,
        allowNegative,
        maxDecimals,
        maxAmount,
        minAmount,
      });

      if (!validation.isValid) {
        // Reject invalid keystroke/paste: restore the text and keep the cursor where it was.
        syncDisplayedText(formattedValue);
        placeCursor(Math.min(cursorRef.current, formattedValue.length), true);
        return;
      }

      const raw = validation.raw;
      const constrained = maxLength ? raw.slice(0, maxLength) : raw;
      const newFormatted = formatIndianAmount(constrained, allowDecimals, maxDecimals);
      const newCursor = cursorAfterFormatting(edit.text, edit.cursor, newFormatted);

      prevFormattedRef.current = newFormatted;
      placeCursor(newCursor, newFormatted !== inputText);

      if (constrained === rawValue) {
        // The value did not change (for example a comma was deleted): re-sync the displayed text
        // here, because the parent will not re-render.
        syncDisplayedText(newFormatted);
        return;
      }
      onChangeText(constrained);
    };

    const handleSelectionChange = (e: TextInputSelectionChangeEvent) => {
      const { end } = e.nativeEvent.selection;
      const pending = pendingCursorRef.current;
      if (pending !== null) {
        if (end === pending) {
          // Native side reached the cursor we placed: release the programmatic selection.
          pendingCursorRef.current = null;
          cursorRef.current = end;
          setSelection(undefined);
        }
        // Any other position is a stale event from before the text was re-formatted.
        onSelectionChange?.(e);
        return;
      }
      cursorRef.current = end;
      if (selection !== undefined) setSelection(undefined);
      onSelectionChange?.(e);
    };

    const handlePressIn = (e: any) => {
      // User tapped input: unlock selection immediately so native tap positions cursor freely
      pendingCursorRef.current = null;
      if (selection !== undefined) {
        setSelection(undefined);
      }
      (restProps as any).onPressIn?.(e);
    };

    const handleFocus = (e: any) => {
      pendingCursorRef.current = null;
      if (selection !== undefined) {
        setSelection(undefined);
      }
      onFocus?.(e);
    };

    const handleBlur = (e: NativeSyntheticEvent<TargetedEvent>) => {
      pendingCursorRef.current = null;
      setSelection(undefined);
      onBlur?.(e);
    };

    const isNegativeActive = rawValue.startsWith("-");

    const handleToggleSign = () => {
      let nextRaw: string;
      if (rawValue.startsWith("-")) {
        nextRaw = rawValue.slice(1);
      } else if (rawValue.length > 0) {
        nextRaw = `-${rawValue}`;
      } else {
        nextRaw = "-";
      }

      const nextFormatted = formatIndianAmount(nextRaw, allowDecimals, maxDecimals);
      cursorRef.current = nextFormatted.length;
      prevFormattedRef.current = nextFormatted;
      if (selection !== undefined) {
        setSelection(undefined);
      }
      onChangeText(nextRaw);
    };

    const textInputNode = (
      <TextInput
        {...restProps}
        ref={inputRef as any}
        value={formattedValue}
        onChangeText={handleChangeText}
        onSelectionChange={handleSelectionChange}
        onPressIn={handlePressIn}
        onFocus={handleFocus}
        onBlur={handleBlur}
        selection={selection}
        inputMode={allowDecimals || allowNegative ? "decimal" : "numeric"}
        keyboardType={
          keyboardType ??
          (allowNegative
            ? Platform.select({
                ios: "numbers-and-punctuation",
                android: "decimal-pad",
                default: "decimal-pad",
              })
            : allowDecimals
              ? "decimal-pad"
              : "numeric")
        }
      />
    );

    if (!allowNegative) {
      return textInputNode;
    }

    return (
      <View style={styles.container}>
        {textInputNode}
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={isNegativeActive ? "Toggle positive value" : "Toggle negative value"}
          activeOpacity={0.7}
          onPress={handleToggleSign}
          style={[styles.signToggleBtn, isNegativeActive && styles.signToggleBtnActive]}
        >
          <Text style={[styles.signToggleText, isNegativeActive && styles.signToggleTextActive]}>
            {isNegativeActive ? "−" : "±"}
          </Text>
        </TouchableOpacity>
      </View>
    );
  }
);

AmountTextInput.displayName = "AmountTextInput";

export default AmountTextInput;
