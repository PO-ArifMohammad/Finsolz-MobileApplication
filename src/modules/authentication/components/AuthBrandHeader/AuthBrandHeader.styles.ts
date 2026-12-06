import { StyleSheet } from "react-native";
import { Spacing, BorderRadius, Typography } from "../../../../shared/theme";

export const styles = StyleSheet.create({
  header: {
    alignItems: "center",
    marginBottom: Spacing.xl,
  },
  logo: {
    width: 76,
    height: 76,
    borderRadius: BorderRadius.lg,
    marginBottom: Spacing.md,
  },
  brandTitleRow: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "center",
  },
  brandTitleFin: {
    fontSize: 28,
    fontWeight: "900",
    color: "#0070F3",
    letterSpacing: 0.5,
  },
  brandTitleSolz: {
    fontSize: 28,
    fontWeight: "900",
    color: "#FF7A00",
    letterSpacing: 0.5,
  },
  taglineRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
    gap: 6,
  },
  taglineDash: {
    width: 14,
    height: 1.5,
    backgroundColor: "#FF7A00",
    borderRadius: 1,
  },
  brandTagline: {
    fontSize: 11,
    fontWeight: "600",
    color: "#475569",
    letterSpacing: 0.5,
  },
  brandTitle: {
    fontSize: Typography.fontSize.hero,
    fontWeight: Typography.fontWeight.extraBold,
    letterSpacing: 2,
  },
  brandSub: {
    fontSize: Typography.fontSize.sm,
    fontWeight: Typography.fontWeight.bold,
    letterSpacing: 3.5,
    marginTop: 3,
  },
});
