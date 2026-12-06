import { StyleSheet } from "react-native";

export const styles = StyleSheet.create({
  readyCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: "#F0FDF4",
    borderWidth: 1,
    borderColor: "#86EFAC",
    borderRadius: 14,
    padding: 14,
    gap: 12,
  },
  readyCardDark: {
    backgroundColor: "#064E3B",
    borderColor: "#059669",
  },
  readyIconBox: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: "#DCFCE7",
    justifyContent: "center",
    alignItems: "center",
  },
  readyTextCol: {
    flex: 1,
  },
  readyHeading: {
    fontSize: 14,
    fontWeight: "700",
    color: "#166534",
  },
  readyHeadingDark: {
    color: "#86EFAC",
  },
  readySub: {
    fontSize: 12.5,
    color: "#15803D",
    marginTop: 2,
    lineHeight: 18,
  },
  readySubDark: {
    color: "#BBF7D0",
  },
});
