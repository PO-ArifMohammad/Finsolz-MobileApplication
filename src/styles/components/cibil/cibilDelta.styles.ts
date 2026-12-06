import { StyleSheet } from "react-native";
import { Spacing, Typography, BorderRadius } from "@/shared/theme";

export const styles = StyleSheet.create({
  deltaContainer: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginTop: 14,
    gap: 12,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  textWrap: {
    flex: 1,
  },
  primaryText: {
    fontSize: 14,
    fontWeight: "800",
    letterSpacing: -0.2,
  },
  secondaryText: {
    fontSize: 11.5,
    fontWeight: "500",
    color: "#64748B",
    marginTop: 1,
  },
});
