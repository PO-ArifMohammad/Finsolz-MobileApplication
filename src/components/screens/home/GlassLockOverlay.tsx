import React from "react";
import { StyleSheet, View, Text, Platform } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Ionicons from "@expo/vector-icons/Ionicons";

interface GlassLockOverlayProps {
  isDark?: boolean;
  label?: string;
}

const LIGHT_FROST = [
  "rgba(255, 255, 255, 0.72)",
  "rgba(248, 250, 252, 0.56)",
  "rgba(255, 255, 255, 0.78)",
] as const;

const DARK_FROST = [
  "rgba(15, 23, 42, 0.74)",
  "rgba(30, 41, 59, 0.62)",
  "rgba(15, 23, 42, 0.78)",
] as const;

const styles = StyleSheet.create({
  overlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 10,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 22,
    borderWidth: 1,
    overflow: "hidden",
  },
  overlayLight: {
    borderColor: "rgba(255, 255, 255, 0.85)",
  },
  overlayDark: {
    borderColor: "rgba(148, 163, 184, 0.28)",
  },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 6.5,
    borderRadius: 999,
    borderWidth: 1,
    ...Platform.select({
      ios: {
        shadowColor: "#0F172A",
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.12,
        shadowRadius: 8,
      },
      android: {
        elevation: 4,
      },
      default: {},
    }),
  },
  pillLight: {
    backgroundColor: "rgba(255, 255, 255, 0.94)",
    borderColor: "rgba(226, 232, 240, 0.95)",
  },
  pillDark: {
    backgroundColor: "rgba(30, 41, 59, 0.94)",
    borderColor: "rgba(148, 163, 184, 0.35)",
  },
  pillText: {
    fontSize: 12.5,
    fontWeight: "600",
    letterSpacing: -0.1,
  },
  pillTextLight: {
    color: "#0F172A",
  },
  pillTextDark: {
    color: "#F8FAFC",
  },
});

/** Frosted glassmorphism scrim with a centered Coming Soon lock pill for unavailable Home cards. */
export function GlassLockOverlay({
  isDark = false,
  label = "Coming Soon",
}: GlassLockOverlayProps) {
  return (
    <View
      pointerEvents="none"
      style={[
        styles.overlay,
        isDark ? styles.overlayDark : styles.overlayLight,
      ]}
    >
      <LinearGradient
        colors={isDark ? DARK_FROST : LIGHT_FROST}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <View
        style={[
          styles.pill,
          isDark ? styles.pillDark : styles.pillLight,
        ]}
      >
        <Ionicons
          name="lock-closed-outline"
          size={13.5}
          color={isDark ? "#E2E8F0" : "#334155"}
        />
        <Text
          style={[
            styles.pillText,
            isDark ? styles.pillTextDark : styles.pillTextLight,
          ]}
        >
          {label}
        </Text>
      </View>
    </View>
  );
}

export default GlassLockOverlay;
