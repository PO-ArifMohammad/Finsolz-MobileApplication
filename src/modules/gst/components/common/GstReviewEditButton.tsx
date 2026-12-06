import React from "react";
import { TouchableOpacity, Text } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { BrandColors } from "@/shared/theme";
import { styles } from "./GstReviewEditButton.styles";

interface GstReviewEditButtonProps {
  onPress?: () => void;
  label?: string;
  accessibilityLabel?: string;
}

export const GstReviewEditButton: React.FC<GstReviewEditButtonProps> = React.memo(({
  onPress,
  label = "Edit",
  accessibilityLabel,
}) => (
  <TouchableOpacity
    style={styles.button}
    onPress={onPress}
    activeOpacity={0.7}
    accessibilityRole="button"
    accessibilityLabel={accessibilityLabel || label}
  >
    <Ionicons name="pencil" size={13} color={BrandColors.PRIMARY_ORANGE} />
    <Text style={styles.text}>{label}</Text>
  </TouchableOpacity>
));

GstReviewEditButton.displayName = "GstReviewEditButton";
export default GstReviewEditButton;
