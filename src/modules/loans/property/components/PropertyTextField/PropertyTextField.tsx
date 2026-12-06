import React from "react";
import { Text, View, type KeyboardTypeOptions } from "react-native";
import { EmojiFreeTextInput } from "@/shared/components/Input";
import { styles } from "./PropertyTextField.styles";

interface PropertyTextFieldProps {
  label: string;
  value: string;
  onChange: (text: string) => void;
  placeholder?: string;
  error?: string;
  maxLength: number;
  keyboardType?: KeyboardTypeOptions;
  required?: boolean;
  onBlur?: () => void;
}

/** A labelled single-line text input with an inline error. Emojis are stripped automatically. */
export const PropertyTextField: React.FC<PropertyTextFieldProps> = ({
  label,
  value,
  onChange,
  placeholder,
  error,
  maxLength,
  keyboardType = "default",
  required = true,
  onBlur,
}) => (
  <View style={styles.wrapper}>
    <Text style={styles.label}>
      {label} {required ? <Text style={styles.requiredStar}>*</Text> : null}
    </Text>
    <EmojiFreeTextInput
      style={[styles.input, error ? styles.inputError : null]}
      value={value}
      onChangeText={onChange}
      onBlur={onBlur}
      placeholder={placeholder}
      placeholderTextColor="#94A3B8"
      maxLength={maxLength}
      keyboardType={keyboardType}
      accessibilityLabel={label}
    />
    {error ? <Text style={styles.errorText}>{error}</Text> : null}
  </View>
);
