import React, { useEffect } from "react";
import { View, Text, Image } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  withSequence,
  withDelay,
  Easing,
  interpolate,
} from "react-native-reanimated";
import Svg, { Line, Circle, Defs, LinearGradient, Stop } from "react-native-svg";
import Ionicons from "@expo/vector-icons/Ionicons";
import { styles } from "@/styles/components/cibil/cibilConnection.styles";

interface CibilConnectionAnimationProps {
  currentStage: "connecting" | "fetching";
}

export function CibilConnectionAnimation({
  currentStage,
}: CibilConnectionAnimationProps) {
  // Animation drivers
  const cibilOpacity = useSharedValue(0);
  const finsolzOpacity = useSharedValue(0);
  const flowProgress = useSharedValue(0);
  const logoPulse = useSharedValue(1);
  const radarRotation = useSharedValue(0);
  const radarPulse = useSharedValue(1);

  useEffect(() => {
    // 1. Initial logo fades
    cibilOpacity.value = withTiming(1, { duration: 600, easing: Easing.out(Easing.ease) });
    finsolzOpacity.value = withDelay(
      400,
      withTiming(1, { duration: 600, easing: Easing.out(Easing.ease) })
    );

    // 2. Continuous particle flow from Left (CIBIL) to Right (Finsolz)
    flowProgress.value = withRepeat(
      withTiming(1, { duration: 1500, easing: Easing.linear }),
      -1,
      false
    );

    // 3. Logo subtle breathing glow
    logoPulse.value = withRepeat(
      withSequence(
        withTiming(1.06, { duration: 1200, easing: Easing.inOut(Easing.ease) }),
        withTiming(1, { duration: 1200, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );

    // 4. Circular radar spinner
    radarRotation.value = withRepeat(
      withTiming(360, { duration: 1800, easing: Easing.linear }),
      -1,
      false
    );

    radarPulse.value = withRepeat(
      withSequence(
        withTiming(1.15, { duration: 900, easing: Easing.inOut(Easing.ease) }),
        withTiming(1, { duration: 900, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );
  }, [cibilOpacity, finsolzOpacity, flowProgress, logoPulse, radarRotation, radarPulse]);

  // Animated styles
  const cibilNodeStyle = useAnimatedStyle(() => ({
    opacity: cibilOpacity.value,
    transform: [{ scale: logoPulse.value }],
  }));

  const finsolzNodeStyle = useAnimatedStyle(() => ({
    opacity: finsolzOpacity.value,
    transform: [{ scale: logoPulse.value }],
  }));

  const particle1Style = useAnimatedStyle(() => {
    const p = flowProgress.value;
    return {
      opacity: interpolate(p, [0, 0.2, 0.8, 1], [0, 1, 1, 0]),
      transform: [{ translateX: interpolate(p, [0, 1], [-45, 45]) }],
    };
  });

  const particle2Style = useAnimatedStyle(() => {
    const p = (flowProgress.value + 0.33) % 1;
    return {
      opacity: interpolate(p, [0, 0.2, 0.8, 1], [0, 1, 1, 0]),
      transform: [{ translateX: interpolate(p, [0, 1], [-45, 45]) }],
    };
  });

  const particle3Style = useAnimatedStyle(() => {
    const p = (flowProgress.value + 0.66) % 1;
    return {
      opacity: interpolate(p, [0, 0.2, 0.8, 1], [0, 1, 1, 0]),
      transform: [{ translateX: interpolate(p, [0, 1], [-45, 45]) }],
    };
  });

  const radarSpinnerStyle = useAnimatedStyle(() => ({
    transform: [
      { rotate: `${radarRotation.value}deg` },
      { scale: radarPulse.value },
    ],
  }));

  return (
    <View style={styles.container}>
      {/* Ambient background glow */}
      <View style={styles.glowBackground} />

      {/* Main Connection Bridge Card */}
      <View style={styles.bridgeCard}>
        <View style={styles.nodesRow}>
          {/* CIBIL Logo (Left) */}
          <Animated.View style={[styles.nodeBox, cibilNodeStyle]}>
            <View style={styles.cibilBadge}>
              <Text style={styles.cibilTextUpper}>TransUnion</Text>
              <Text style={styles.cibilTextMain}>CIBIL</Text>
            </View>
          </Animated.View>

          {/* Animated Flow Track (Middle) */}
          <View style={styles.connectionTrackWrap}>
            <Svg width={110} height={20} style={styles.trackSvg}>
              <Defs>
                <LinearGradient id="trackGrad" x1="0" y1="0" x2="1" y2="0">
                  <Stop offset="0%" stopColor="#0284C7" stopOpacity="0.4" />
                  <Stop offset="50%" stopColor="#2563EB" stopOpacity="0.8" />
                  <Stop offset="100%" stopColor="#082B59" stopOpacity="0.4" />
                </LinearGradient>
              </Defs>
              <Line
                x1="5"
                y1="10"
                x2="105"
                y2="10"
                stroke="url(#trackGrad)"
                strokeWidth={2.5}
                strokeDasharray="4, 4"
              />
            </Svg>

            {/* Glowing moving particles / chevrons */}
            <View style={styles.particlesContainer}>
              <Animated.View style={[{ position: "absolute" }, particle1Style]}>
                <Ionicons name="chevron-forward" size={16} color="#0284C7" />
              </Animated.View>
              <Animated.View style={[{ position: "absolute" }, particle2Style]}>
                <Ionicons name="chevron-forward" size={16} color="#2563EB" />
              </Animated.View>
              <Animated.View style={[{ position: "absolute" }, particle3Style]}>
                <Ionicons name="chevron-forward" size={16} color="#082B59" />
              </Animated.View>
            </View>
          </View>

          {/* Finsolz Logo (Right) */}
          <Animated.View style={[styles.nodeBox, finsolzNodeStyle]}>
            <Image
              source={require("@/../assets/images/logo.png")}
              style={styles.finsolzLogo}
              resizeMode="contain"
            />
          </Animated.View>
        </View>

        {/* Dynamic Status Text */}
        <View style={styles.statusSection}>
          <Text style={styles.phaseTitle}>
            {currentStage === "connecting"
              ? "Connecting to Finsolz..."
              : "Fetching your credit score..."}
          </Text>
          <Text style={styles.phaseSubtitle}>
            {currentStage === "connecting"
              ? "Establishing secure encrypted connection to credit bureau"
              : "Retrieving latest CIBIL credit insights and account history"}
          </Text>
        </View>

        {/* Circular Radar Fetching Spinner */}
        <View style={styles.radarContainer}>
          <Animated.View style={radarSpinnerStyle}>
            <Svg width={54} height={54} viewBox="0 0 54 54">
              <Circle
                cx="27"
                cy="27"
                r="22"
                stroke="#E2E8F0"
                strokeWidth={4}
                fill="none"
              />
              <Circle
                cx="27"
                cy="27"
                r="22"
                stroke="#2563EB"
                strokeWidth={4}
                strokeDasharray="36 90"
                strokeLinecap="round"
                fill="none"
              />
            </Svg>
          </Animated.View>
        </View>

        {/* Bureau Security Badge */}
        <View style={styles.securityBadge}>
          <Ionicons name="shield-checkmark" size={14} color="#16A34A" />
          <Text style={styles.securityText}>256-Bit SSL Encrypted Bureau Verification</Text>
        </View>
      </View>
    </View>
  );
}
