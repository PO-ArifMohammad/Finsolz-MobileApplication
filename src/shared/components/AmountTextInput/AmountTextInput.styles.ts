import { StyleSheet } from "react-native";
import { BrandColors, Typography, BorderRadius } from "@/shared/theme";

export const styles = StyleSheet.create({
  container: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
  },
  input: {
    flex: 1,
    height: "100%",
  },
  signToggleBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: BorderRadius.xs,
    backgroundColor: "#F1F5F9",
    borderWidth: 1,
    borderColor: "#CBD5E1",
    marginLeft: 6,
    justifyContent: "center",
    alignItems: "center",
  },
  signToggleBtnActive: {
    backgroundColor: "#FEF2F2",
    borderColor: "#EF4444",
  },
  signToggleText: {
    fontSize: Typography.fontSize.xs,
    fontWeight: Typography.fontWeight.bold,
    color: "#475569",
  },
  signToggleTextActive: {
    color: "#DC2626",
    fontWeight: Typography.fontWeight.bold,
  },
});
