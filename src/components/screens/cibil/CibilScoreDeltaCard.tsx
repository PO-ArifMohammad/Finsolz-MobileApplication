import React, { useEffect } from "react";
import { View, Text } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withSequence,
  withTiming,
  Easing,
} from "react-native-reanimated";
import Ionicons from "@expo/vector-icons/Ionicons";
import { styles } from "@/styles/components/cibil/cibilDelta.styles";

interface CibilScoreDeltaCardProps {
  scoreDelta: number | null;
  previousScore: number | null;
}

export function CibilScoreDeltaCard({
  scoreDelta,
  previousScore,
}: CibilScoreDeltaCardProps) {
  const bounceY = useSharedValue(0);

  useEffect(() => {
    if (scoreDelta !== null && scoreDelta !== 0) {
      const direction = scoreDelta > 0 ? -4 : 4;
      bounceY.value = withRepeat(
        withSequence(
          withTiming(direction, { duration: 700, easing: Easing.inOut(Easing.ease) }),
          withTiming(0, { duration: 700, easing: Easing.inOut(Easing.ease) })
        ),
        -1,
        true
      );
    }
  }, [scoreDelta, bounceY]);

  const animatedArrowStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: bounceY.value }],
  }));

  // State: First time user or no previous score
  if (scoreDelta === null || previousScore === null) {
    return (
      <View
        style={[
          styles.deltaContainer,
          {
            backgroundColor: "#EFF6FF",
            borderColor: "#BFDBFE",
          },
        ]}
      >
        <View style={[styles.iconWrap, { backgroundColor: "#DBEAFE" }]}>
          <Ionicons name="sparkles" size={18} color="#2563EB" />
        </View>
        <View style={styles.textWrap}>
          <Text style={[styles.primaryText, { color: "#1E40AF" }]}>
            Credit score baseline established
          </Text>
          <Text style={styles.secondaryText}>
            Regular checks will track your monthly score progress.
          </Text>
        </View>
      </View>
    );
  }

  // State: Score Increased
  if (scoreDelta > 0) {
    return (
      <View
        style={[
          styles.deltaContainer,
          {
            backgroundColor: "#F0FDF4",
            borderColor: "#BBF7D0",
          },
        ]}
      >
        <Animated.View
          style={[
            styles.iconWrap,
            { backgroundColor: "#DCFCE7" },
            animatedArrowStyle,
          ]}
        >
          <Ionicons name="arrow-up" size={20} color="#16A34A" />
        </Animated.View>
        <View style={styles.textWrap}>
          <Text style={[styles.primaryText, { color: "#15803D" }]}>
            Your score has increased by +{scoreDelta}
          </Text>
          <Text style={styles.secondaryText}>
            Compared to previous score of {previousScore}
          </Text>
        </View>
      </View>
    );
  }

  // State: Score Decreased
  if (scoreDelta < 0) {
    return (
      <View
        style={[
          styles.deltaContainer,
          {
            backgroundColor: "#FEF2F2",
            borderColor: "#FECACA",
          },
        ]}
      >
        <Animated.View
          style={[
            styles.iconWrap,
            { backgroundColor: "#FEE2E2" },
            animatedArrowStyle,
          ]}
        >
          <Ionicons name="arrow-down" size={20} color="#DC2626" />
        </Animated.View>
        <View style={styles.textWrap}>
          <Text style={[styles.primaryText, { color: "#B91C1C" }]}>
            Your score has decreased by {scoreDelta}
          </Text>
          <Text style={styles.secondaryText}>
            Compared to previous score of {previousScore}
          </Text>
        </View>
      </View>
    );
  }

  // State: Score Unchanged
  return (
    <View
      style={[
        styles.deltaContainer,
        {
          backgroundColor: "#F8FAFC",
          borderColor: "#E2E8F0",
        },
      ]}
    >
      <View style={[styles.iconWrap, { backgroundColor: "#F1F5F9" }]}>
        <Ionicons name="remove" size={20} color="#64748B" />
      </View>
      <View style={styles.textWrap}>
        <Text style={[styles.primaryText, { color: "#334155" }]}>
          Your score remains unchanged
        </Text>
        <Text style={styles.secondaryText}>
          Score stable at {previousScore} points.
        </Text>
      </View>
    </View>
  );
}
