import React from "react";
import { View, Text, TextInput } from "react-native";
import { AmountTextInput } from "@/shared/components/AmountTextInput";
import { RevisedItrAckInfoIcon } from "../../common";
import { styles } from "./RevisedFormField.styles";

interface RevisedFormFieldProps {
  label: string;
  value: string;
  onChangeText: (val: string) => void;
  originalValue?: string;
  changeValue?: string;
  isMandatory?: boolean;
  placeholder?: string;
  keyboardType?: "default" | "number-pad" | "numeric" | "decimal-pad";
  maxLength?: number;
  autoCapitalize?: "none" | "sentences" | "words" | "characters";
  error?: string;
  isAmount?: boolean;
  allowDecimals?: boolean;
  maxDecimals?: number;
  maxAmount?: number;
  minAmount?: number;
  onBlur?: () => void;
  infoTooltip?: {
    title: string;
    text: string;
  };
  helperText?: string;
  rightIcon?: React.ReactNode;
  statusHint?: string;
}

export const RevisedFormField: React.FC<RevisedFormFieldProps> = ({
  label,
  value,
  onChangeText,
  originalValue,
  isMandatory = false,
  placeholder,
  keyboardType = "default",
  maxLength,
  autoCapitalize = "none",
  error,
  isAmount = false,
  allowDecimals = true,
  maxDecimals = 2,
  maxAmount,
  minAmount,
  onBlur,
  infoTooltip,
  helperText,
  rightIcon,
  statusHint,
}) => {
  const textInputRef = React.useRef<TextInput>(null);

  const handleNonAmountChange = (text: string) => {
    let sanitized = text;
    if (keyboardType === "numeric" || keyboardType === "number-pad") {
      // Enforce digits only for numeric identifier fields (e.g. Bank Account)
      sanitized = text.replace(/\D/g, "");
    } else if (autoCapitalize === "characters") {
      // Uppercase alphanumeric only for code fields (e.g. IFSC)
      sanitized = text.toUpperCase().replace(/[^A-Z0-9]/g, "");
    }
    if (maxLength !== undefined && sanitized.length > maxLength) {
      sanitized = sanitized.slice(0, maxLength);
    }
    if (sanitized !== text) {
      textInputRef.current?.setNativeProps({ text: sanitized });
    }
    onChangeText(sanitized);
  };

  return (
    <View style={styles.container}>
      <View style={styles.labelRow}>
        <Text style={styles.label}>
          {label} {isMandatory ? <Text style={styles.star}>*</Text> : null}
        </Text>
        {infoTooltip ? (
          <RevisedItrAckInfoIcon
            title={infoTooltip.title}
            text={infoTooltip.text}
            style={styles.infoIconSpacing}
          />
        ) : null}
      </View>

      {helperText ? (
        <Text style={styles.helperText}>{helperText}</Text>
      ) : null}

      <View style={styles.stackedBody}>
        {originalValue ? (
          <View style={styles.stackedRow}>
            <Text style={styles.fieldSubLabel}>Original</Text>
            <Text style={styles.originalValueText}>{originalValue}</Text>
          </View>
        ) : null}

        <View style={styles.inputGroup}>
          {originalValue ? (
            <Text style={styles.inputSubLabel}>Revised</Text>
          ) : null}
          {isAmount ? (
            <AmountTextInput
              style={[styles.input, error ? styles.errorInput : null]}
              value={value}
              onChangeText={onChangeText}
              onBlur={onBlur}
              placeholder={placeholder}
              placeholderTextColor="#94A3B8"
              maxLength={maxLength}
              allowDecimals={allowDecimals}
              maxDecimals={maxDecimals}
              maxAmount={maxAmount}
              minAmount={minAmount}
            />
          ) : (
            <View style={styles.inputWrapper}>
              <TextInput
                ref={textInputRef}
                style={[
                  styles.input,
                  rightIcon ? styles.inputWithRightIcon : null,
                  error ? styles.errorInput : null,
                ]}
                value={value}
                onChangeText={handleNonAmountChange}
                onBlur={onBlur}
                placeholder={placeholder}
                placeholderTextColor="#94A3B8"
                keyboardType={keyboardType}
                maxLength={maxLength}
                autoCapitalize={autoCapitalize}
              />
              {rightIcon ? <View style={styles.rightIconContainer}>{rightIcon}</View> : null}
            </View>
          )}
        </View>
      </View>

      {error ? (
        <Text style={styles.errorText}>{error}</Text>
      ) : statusHint ? (
        <Text style={styles.statusHintText}>{statusHint}</Text>
      ) : null}
    </View>
  );
};
