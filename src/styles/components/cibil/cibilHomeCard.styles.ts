import { StyleSheet, Platform } from "react-native";
import { Spacing, Typography, BorderRadius } from "@/shared/theme";

export const styles = StyleSheet.create({
  cardContainer: {
    backgroundColor: "#FFFFFF",
    borderRadius: 22,
    borderWidth: 1.2,
    borderColor: "#E2E8F0",
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    position: "relative",
    overflow: "hidden",
    ...Platform.select({
      ios: {
        shadowColor: "#0F172A",
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.06,
        shadowRadius: 10,
      },
      android: {
        elevation: 2,
      },
      default: {},
    }),
  },
  cardDark: {
    backgroundColor: "#1E293B",
    borderColor: "#334155",
  },
  leftGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    flex: 1,
  },
  gaugeWrapper: {
    width: 52,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
  },
  textColumn: {
    flex: 1,
    justifyContent: "center",
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 2,
  },
  title: {
    fontSize: 15.5,
    fontWeight: "800",
    color: "#0F172A",
    letterSpacing: -0.2,
  },
  titleDark: {
    color: "#F8FAFC",
  },
  badgePill: {
    backgroundColor: "#DCFCE7",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: "700",
    color: "#166534",
  },
  subtitle: {
    fontSize: 12.5,
    fontWeight: "500",
    color: "#64748B",
  },
  subtitleDark: {
    color: "#94A3B8",
  },
  arrowButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  arrowButtonDark: {
    backgroundColor: "#334155",
    borderColor: "#475569",
  },
  contentDimmed: {
    opacity: 0.45,
  },
});
