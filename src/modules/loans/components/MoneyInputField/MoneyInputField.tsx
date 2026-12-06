import React, { useMemo } from "react";
import { Text, View } from "react-native";
import { EmojiFreeTextInput } from "@/shared/components/Input";
import { removeEmoji } from "@/shared/utils/emojiFilter";
import { groupIndianDigits } from "@/shared/formatters/currencyFormatter";
import {
  formatDecimalMoneyDisplay,
  normalizeDecimalMoneyInput,
  normalizeMoneyInput,
} from "../../utils/moneyInput";
import { styles } from "./MoneyInputField.styles";

interface MoneyInputFieldProps {
  label: string;
  /** Raw amount text, e.g. "100000" or "100000.50". */
  value: string;
  onChange: (rawDigits: string) => void;
  placeholder?: string;
  error?: string;
  required?: boolean;
  maxLength?: number;
  /**
   * Paise are accepted, at most 2 decimal places ("99.99"). Turn off for an amount the backend
   * stores as a whole number (the Personal Loan amount).
   */
  allowDecimals?: boolean;
  /** Called when the field loses focus, so its error can be shown straight away. */
  onBlur?: () => void;
  rejectMalformedInput?: boolean;
  onInvalidInput?: () => void;
}

/**
 * Rupee amount input component.
 *
 * Requirements:
 * - Empty: displays "" so placeholder remains visible.
 * - Typing and blurred: displays Indian comma grouping (e.g. 10,00,000) live.
 * - Underlying state: stores clean digits with at most 2 decimals (no commas), so the backend
 *   never receives formatting characters; extra decimals are dropped as they are typed and
 *   other invalid text is preserved for validation.
 */
export const MoneyInputField: React.FC<MoneyInputFieldProps> = ({
  label,
  value,
  onChange,
  placeholder,
  error,
  required = false,
  maxLength = 22,
  allowDecimals = true,
  onBlur,
  rejectMalformedInput = false,
  onInvalidInput,
}) => {
  // Always show Indian grouping (e.g. 10,00,000) for plain digits, even while typing.
  // State keeps clean digits only; malformed text is shown as-is for the validators.
  const displayValue = useMemo(() => {
    const trimmed = (value ?? "").trim();
    if (!trimmed) return "";
    if (allowDecimals) return formatDecimalMoneyDisplay(trimmed);
    const withoutSymbol = trimmed.replace(/^₹\s*/, "");
    return /^\d+$/.test(withoutSymbol) ? groupIndianDigits(withoutSymbol) : trimmed;
  }, [value, allowDecimals]);

  const handleChangeText = (text: string) => {
    const cleaned = removeEmoji(text);
    const normalized = allowDecimals
      ? normalizeDecimalMoneyInput(cleaned)
      : normalizeMoneyInput(cleaned);
    onChange(normalized);
  };

  return (
    <View style={styles.wrapper}>
      <Text style={styles.label}>
        {label} {required ? <Text style={styles.requiredStar}>*</Text> : null}
      </Text>
      <View style={[styles.row, error ? styles.rowError : null]}>
        <Text style={styles.prefix}>₹</Text>
        <EmojiFreeTextInput
          style={styles.input}
          value={displayValue}
          onChangeText={handleChangeText}
          onBlur={onBlur}
          placeholder={placeholder}
          placeholderTextColor="#94A3B8"
          keyboardType={allowDecimals ? "decimal-pad" : "number-pad"}
          maxLength={maxLength}
          accessibilityLabel={label}
        />
      </View>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
};

export default MoneyInputField;
