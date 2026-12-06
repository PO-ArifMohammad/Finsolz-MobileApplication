import React from "react";
import { View, Text } from "react-native";
import Animated, { FadeInUp } from "react-native-reanimated";
import Ionicons from "@expo/vector-icons/Ionicons";
import { styles } from "@/styles/components/cibil/cibilEducational.styles";

export function CibilEducationalCard() {
  return (
    <Animated.View
      entering={FadeInUp.delay(350).duration(450)}
      style={styles.cardContainer}
    >
      <View style={styles.iconBox}>
        <Ionicons name="bulb-outline" size={20} color="#2563EB" />
      </View>
      <View style={styles.contentWrap}>
        <Text style={styles.title}>Do you know?</Text>
        <Text style={styles.description}>
          Regularly checking your Credit Score on Finsolz will not impact your
          score. It is treated as an informational check with the credit bureau.
        </Text>
      </View>
    </Animated.View>
  );
}
