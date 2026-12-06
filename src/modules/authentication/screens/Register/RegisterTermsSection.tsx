import React from "react";
import { View, Text, TouchableOpacity, type LayoutChangeEvent } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { BrandColors } from "@/shared/theme";
import { styles } from "./RegisterScreen.styles";

export interface RegisterTermsSectionProps {
  agreed: boolean;
  onToggle: () => void;
  onOpenTerms: () => void;
  onOpenPrivacy: () => void;
  error?: string;
  onLayout?: (e: LayoutChangeEvent) => void;
}

export function RegisterTermsSection({
  agreed,
  onToggle,
  onOpenTerms,
  onOpenPrivacy,
  error,
  onLayout,
}: RegisterTermsSectionProps) {
  return (
    <View style={styles.termsContainer} onLayout={onLayout}>
      <TouchableOpacity activeOpacity={0.7} onPress={onToggle} style={styles.termsRow}>
        <View
          style={[
            styles.termsCheckbox,
            agreed && styles.termsCheckboxChecked,
            Boolean(error) && styles.termsCheckboxError,
          ]}
        >
          {agreed && <Ionicons name="checkmark" size={14} color={BrandColors.WHITE} />}
        </View>
        <Text style={styles.termsText}>
          By creating an account, I agree to the{" "}
          <Text style={styles.termsLink} onPress={onOpenTerms}>
            Terms & Conditions
          </Text>{" "}
          and{" "}
          <Text style={styles.termsLink} onPress={onOpenPrivacy}>
            Privacy Policy
          </Text>.
        </Text>
      </TouchableOpacity>
      {error ? <Text style={styles.termsErrorText}>{error}</Text> : null}
    </View>
  );
}
