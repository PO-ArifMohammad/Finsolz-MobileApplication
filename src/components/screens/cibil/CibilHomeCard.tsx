import React, { useEffect } from "react";
import { View, Text, TouchableOpacity } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  withSequence,
  Easing,
} from "react-native-reanimated";
import Svg, { Path, Defs, LinearGradient, Stop, Line, Circle } from "react-native-svg";
import Ionicons from "@expo/vector-icons/Ionicons";
import { styles } from "@/styles/components/cibil/cibilHomeCard.styles";
import { GlassLockOverlay } from "@/components/screens/home/GlassLockOverlay";

interface CibilHomeCardProps {
  onPress: () => void;
  isDark?: boolean;
  locked?: boolean;
}

const AnimatedTouchable = Animated.createAnimatedComponent(TouchableOpacity);

export function CibilHomeCard({
  onPress,
  isDark = false,
  locked = false,
}: CibilHomeCardProps) {
  const pulse = useSharedValue(1);
  const needleRotation = useSharedValue(0);

  useEffect(() => {
    if (locked) {
      pulse.value = 1;
      needleRotation.value = 0;
      return;
    }

    pulse.value = withRepeat(
      withSequence(
        withTiming(1.05, { duration: 1800, easing: Easing.inOut(Easing.ease) }),
        withTiming(1, { duration: 1800, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );

    needleRotation.value = withRepeat(
      withSequence(
        withTiming(6, { duration: 1400, easing: Easing.inOut(Easing.quad) }),
        withTiming(-4, { duration: 1400, easing: Easing.inOut(Easing.quad) }),
        withTiming(0, { duration: 1000, easing: Easing.inOut(Easing.quad) })
      ),
      -1,
      true
    );
  }, [locked, pulse, needleRotation]);

  const animatedGaugeStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.value }],
  }));

  const animatedNeedleStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${needleRotation.value}deg` }],
  }));

  return (
    <AnimatedTouchable
      activeOpacity={0.88}
      onPress={onPress}
      style={[styles.cardContainer, isDark && styles.cardDark]}
      accessibilityRole="button"
      accessibilityLabel={
        locked
          ? "CIBIL Score. Coming Soon."
          : "CIBIL Score. Check your free credit score."
      }
    >
      <View style={[styles.leftGroup, locked && styles.contentDimmed]}>
        {/* Animated colourful mini gauge */}
        <Animated.View style={[styles.gaugeWrapper, animatedGaugeStyle]}>
          <Svg width={50} height={32} viewBox="0 0 50 32">
            <Defs>
              <LinearGradient id="cibilMiniGrad" x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0%" stopColor="#EF4444" />
                <Stop offset="30%" stopColor="#FB923C" />
                <Stop offset="65%" stopColor="#FACC15" />
                <Stop offset="100%" stopColor="#16A34A" />
              </LinearGradient>
            </Defs>
            {/* Rainbow Arc */}
            <Path
              d="M 6 28 A 19 19 0 0 1 44 28"
              fill="none"
              stroke="url(#cibilMiniGrad)"
              strokeWidth={5}
              strokeLinecap="round"
            />
            {/* Needle */}
            <Line
              x1="25"
              y1="28"
              x2="36"
              y2="14"
              stroke={isDark ? "#FFFFFF" : "#0F172A"}
              strokeWidth={2.4}
              strokeLinecap="round"
            />
            {/* Pivot */}
            <Circle cx="25" cy="28" r="3" fill={isDark ? "#FFFFFF" : "#0F172A"} />
            <Circle cx="25" cy="28" r="1.2" fill={isDark ? "#0F172A" : "#FFFFFF"} />
          </Svg>
        </Animated.View>

        {/* Text information */}
        <View style={styles.textColumn}>
          <View style={styles.titleRow}>
            <Text style={[styles.title, isDark && styles.titleDark]}>
              CIBIL Score
            </Text>
            <View style={styles.badgePill}>
              <Text style={styles.badgeText}>Free</Text>
            </View>
          </View>
          <Text style={[styles.subtitle, isDark && styles.subtitleDark]}>
            Check your free credit score
          </Text>
        </View>
      </View>

      {/* Navigation chevron button */}
      <View
        style={[
          styles.arrowButton,
          isDark && styles.arrowButtonDark,
          locked && styles.contentDimmed,
        ]}
      >
        <Ionicons
          name="arrow-forward"
          size={16}
          color={isDark ? "#FFFFFF" : "#0F172A"}
        />
      </View>

      {locked ? <GlassLockOverlay isDark={isDark} /> : null}
    </AnimatedTouchable>
  );
}
