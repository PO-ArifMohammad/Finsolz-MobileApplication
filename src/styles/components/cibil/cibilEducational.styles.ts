import { StyleSheet } from "react-native";
import { Spacing, Typography, BorderRadius } from "@/shared/theme";

export const styles = StyleSheet.create({
  cardContainer: {
    backgroundColor: "#F0F7FF",
    borderRadius: 20,
    borderWidth: 1.2,
    borderColor: "#BFDBFE",
    padding: 16,
    marginTop: 20,
    flexDirection: "row",
    gap: 14,
    alignItems: "flex-start",
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#DBEAFE",
    alignItems: "center",
    justifyContent: "center",
  },
  contentWrap: {
    flex: 1,
  },
  title: {
    fontSize: 14.5,
    fontWeight: "800",
    color: "#1E40AF",
    marginBottom: 4,
  },
  description: {
    fontSize: 12.5,
    fontWeight: "500",
    color: "#334155",
    lineHeight: 18,
  },
});
