import { StyleSheet } from "react-native";
import { BorderRadius, BorderWidth, BrandColors, Spacing, Typography } from "@/shared/theme";

export const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(5, 39, 80, 0.45)",
    justifyContent: "center",
    padding: Spacing.xl,
  },
  modalContainer: {
    borderRadius: 18,
    padding: Spacing.base,
    maxHeight: "85%",
    alignSelf: "center",
    width: "100%",
    maxWidth: 420,
  },
  bodyScroll: {
    paddingVertical: Spacing.xs,
  },
  introText: {
    fontSize: Typography.fontSize.sm,
    lineHeight: 20,
    marginBottom: Spacing.md,
  },
  card: {
    borderRadius: BorderRadius.md,
    borderWidth: BorderWidth.thin,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  cardTitle: {
    fontSize: Typography.fontSize.sm,
    fontWeight: Typography.fontWeight.bold,
    marginBottom: Spacing.sm,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  contactItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: Spacing.sm,
  },
  contactItemBorder: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(8, 59, 117, 0.08)",
  },
  contactInfo: {
    flex: 1,
    marginRight: Spacing.sm,
  },
  contactLabel: {
    fontSize: Typography.fontSize.xs,
    marginBottom: 2,
  },
  contactValue: {
    fontSize: Typography.fontSize.sm + 1,
    fontWeight: Typography.fontWeight.bold,
  },
  actionBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: BorderRadius.sm + 2,
  },
  actionBtnText: {
    color: BrandColors.WHITE,
    fontSize: Typography.fontSize.xs,
    fontWeight: Typography.fontWeight.bold,
  },
  hoursRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
    paddingVertical: 4,
  },
  hoursText: {
    fontSize: Typography.fontSize.xs + 0.5,
    lineHeight: 18,
    flex: 1,
  },
});
