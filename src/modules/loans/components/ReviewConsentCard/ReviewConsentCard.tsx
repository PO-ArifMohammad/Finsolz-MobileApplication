import React from "react";
import { View, Text, TouchableOpacity } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { styles } from "./ReviewConsentCard.styles";

interface ReviewConsentCardProps {
  isConfirmed: boolean;
  onToggleConfirm: (val: boolean) => void;
  error?: string;
  /** Reports the card's y position inside its parent so the screen can scroll to it. */
  onLayoutY?: (y: number) => void;
}

export const ReviewConsentCard: React.FC<ReviewConsentCardProps> = ({
  isConfirmed,
  onToggleConfirm,
  error,
  onLayoutY,
}) => {
  return (
    <View
      style={[styles.card, error ? styles.cardError : null]}
      onLayout={(e) => onLayoutY?.(e.nativeEvent.layout.y)}
    >
      <TouchableOpacity
        style={styles.consentRow}
        activeOpacity={0.8}
        onPress={() => onToggleConfirm(!isConfirmed)}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: isConfirmed }}
        accessibilityLabel="Confirm application accuracy declaration"
      >
        <View
          style={[
            styles.checkbox,
            isConfirmed && styles.checkboxChecked,
          ]}
        >
          {isConfirmed && (
            <Ionicons name="checkmark" size={15} color="#FFFFFF" />
          )}
        </View>

        <View style={styles.consentTextWrapper}>
          <Text style={styles.consentText}>
            I confirm that the information provided in this application is accurate and complete.
          </Text>
        </View>
      </TouchableOpacity>


      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
};

export default ReviewConsentCard;
