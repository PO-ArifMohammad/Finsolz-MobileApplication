import React, { useEffect, useState } from "react";
import { View, Text } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  withDelay,
  Easing,
  interpolate,
} from "react-native-reanimated";
import Svg, { Path, Defs, LinearGradient, Stop, Circle } from "react-native-svg";
import Ionicons from "@expo/vector-icons/Ionicons";
import { getCibilCategory } from "@/types/cibil.types";
import { styles } from "@/styles/components/cibil/cibilGauge.styles";

interface CibilScoreGaugeProps {
  score: number;
  minScore?: number;
  maxScore?: number;
  lastUpdatedDate?: string;
  nextReportDate?: string;
}

export function CibilScoreGauge({
  score,
  minScore = 300,
  maxScore = 900,
  lastUpdatedDate,
  nextReportDate,
}: CibilScoreGaugeProps) {
  const category = getCibilCategory(score);
  const clampedScore = Math.min(Math.max(score, minScore), maxScore);
  const scoreFraction = (clampedScore - minScore) / (maxScore - minScore);
  const targetAngle = -90 + scoreFraction * 180;

  // Shared animation values
  const gaugeSweep = useSharedValue(0);
  const needleRotation = useSharedValue(-90);
  const badgeOpacity = useSharedValue(0);
  const glowPulse = useSharedValue(0);

  // Display count-up state
  const [displayScore, setDisplayScore] = useState(minScore);

  useEffect(() => {
    // 1. Animate coloured arc sweep
    gaugeSweep.value = withTiming(1, {
      duration: 1300,
      easing: Easing.out(Easing.cubic),
    });

    // 2. Animate needle moving smoothly from -90 deg to targetAngle
    needleRotation.value = withSpring(targetAngle, {
      damping: 14,
      stiffness: 75,
      mass: 0.9,
    });

    // 3. Highlight/glow when needle reaches final position
    glowPulse.value = withDelay(
      1100,
      withTiming(1, { duration: 600, easing: Easing.out(Easing.ease) })
    );

    // 4. Fade-in category badge
    badgeOpacity.value = withDelay(
      800,
      withTiming(1, { duration: 500, easing: Easing.out(Easing.ease) })
    );

    // 5. Progressive score number counter
    const startTime = Date.now();
    const duration = 1200;
    const interval = setInterval(() => {
      const elapsed = Date.now() - startTime;
      const progress = Math.min(elapsed / duration, 1);
      // Ease-out cubic progression for number
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = Math.round(minScore + (clampedScore - minScore) * eased);
      setDisplayScore(current);

      if (progress >= 1) {
        clearInterval(interval);
      }
    }, 25);

    return () => clearInterval(interval);
  }, [clampedScore, targetAngle, minScore, gaugeSweep, needleRotation, glowPulse, badgeOpacity]);

  const animatedNeedleStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${needleRotation.value}deg` }],
  }));

  const animatedBadgeStyle = useAnimatedStyle(() => ({
    opacity: badgeOpacity.value,
    transform: [
      {
        scale: interpolate(badgeOpacity.value, [0, 1], [0.85, 1]),
      },
    ],
  }));

  const animatedGlowStyle = useAnimatedStyle(() => ({
    opacity: glowPulse.value,
  }));

  return (
    <View style={styles.gaugeCard}>
      {/* Subtle top ambient aura */}
      <Animated.View style={[styles.cardGlowAura, animatedGlowStyle]} />

      {/* Semicircular Gauge SVG Canvas */}
      <View style={styles.gaugeSvgContainer}>
        <Svg width={280} height={160} viewBox="0 0 280 160">
          <Defs>
            {/* 5-Color Official Range Gradient */}
            <LinearGradient id="gaugeGrad5" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0%" stopColor="#EF4444" />
              <Stop offset="25%" stopColor="#F97316" />
              <Stop offset="55%" stopColor="#EAB308" />
              <Stop offset="78%" stopColor="#84CC16" />
              <Stop offset="100%" stopColor="#16A34A" />
            </LinearGradient>
          </Defs>

          {/* Background Track (Muted Grey Semicircle) */}
          <Path
            d="M 35 140 A 105 105 0 0 1 245 140"
            fill="none"
            stroke="#F1F5F9"
            strokeWidth={14}
            strokeLinecap="round"
          />

          {/* Colored Semicircle Arc */}
          <Path
            d="M 35 140 A 105 105 0 0 1 245 140"
            fill="none"
            stroke="url(#gaugeGrad5)"
            strokeWidth={14}
            strokeLinecap="round"
          />
        </Svg>

        {/* Gauge Pointer Arrow (rides cleanly on the arc track; zero overlap with center score number) */}
        <Animated.View
          pointerEvents="none"
          style={[
            {
              position: "absolute",
              left: 20,
              top: 20,
              width: 240,
              height: 240,
              alignItems: "center",
              justifyContent: "center",
            },
            animatedNeedleStyle,
          ]}
        >
          <Svg width={240} height={240} viewBox="0 0 240 240">
            {/* Precision arrow pointing outward to the arc centerline at radius 105 (y = 15) */}
            <Path
              d="M 113 36 L 120 14 L 127 36 L 120 30 Z"
              fill="#0F172A"
            />
            {/* High-precision indicator dot on the rainbow arc */}
            <Circle cx="120" cy="14" r="4.5" fill="#0F172A" />
            <Circle cx="120" cy="14" r="2" fill="#FFFFFF" />
          </Svg>
        </Animated.View>

        {/* Score Number Display Overlay */}
        <View style={styles.scoreCenterOverlay}>
          <Text style={styles.scoreNumberText}>{displayScore}</Text>
        </View>
      </View>

      {/* Maximum Score Label (Moved cleanly below the pivot circle & needle) */}
      <Text style={styles.scoreMaxText}>/ {maxScore}</Text>

      {/* Official Score Category Badge */}
      <Animated.View
        style={[
          styles.categoryBadge,
          {
            backgroundColor: category.bgLight,
            borderColor: `${category.color}40`,
          },
          animatedBadgeStyle,
        ]}
      >
        <Ionicons name="shield-checkmark" size={14} color={category.color} />
        <Text style={[styles.categoryBadgeText, { color: category.color }]}>
          {category.label}
        </Text>
      </Animated.View>

      {/* Min / Max Indicator Markers */}
      <View style={styles.minMaxRow}>
        <Text style={styles.minMaxText}>Min {minScore}</Text>
        <Text style={styles.minMaxText}>Max {maxScore}</Text>
      </View>

      {/* Report Update Information */}
      <View style={styles.updateNoticeRow}>
        <Ionicons name="calendar-outline" size={14} color="#64748B" />
        <Text style={styles.updateNoticeText}>
          {nextReportDate
            ? `Next bureau refresh: ${nextReportDate}`
            : lastUpdatedDate
            ? `Last updated: ${lastUpdatedDate}`
            : "Monthly bureau updates active"}
        </Text>
      </View>
    </View>
  );
}
