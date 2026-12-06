import React from "react";
import { View, Text } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useTheme } from "@/shared/hooks/useTheme";
import { styles } from "./GstReviewInfoBanner.styles";

export interface GstReviewInfoBannerProps {
  title: string;
  description: string;
  testID?: string;
}

export const GstReviewInfoBanner: React.FC<GstReviewInfoBannerProps> = ({
  title,
  description,
  testID,
}) => {
  const { isDark } = useTheme();

  return (
    <View style={[styles.readyCard, isDark && styles.readyCardDark]} testID={testID}>
      <View style={styles.readyIconBox}>
        <Ionicons name="checkmark-done" size={20} color="#16A34A" />
      </View>
      <View style={styles.readyTextCol}>
        <Text style={[styles.readyHeading, isDark && styles.readyHeadingDark]}>
          {title}
        </Text>
        <Text style={[styles.readySub, isDark && styles.readySubDark]}>
          {description}
        </Text>
      </View>
    </View>
  );
};

export default GstReviewInfoBanner;
