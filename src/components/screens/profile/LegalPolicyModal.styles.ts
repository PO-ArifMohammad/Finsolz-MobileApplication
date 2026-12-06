import { StyleSheet } from "react-native";
import { BorderRadius, BrandColors, Spacing, Typography } from "@/shared/theme";

export const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(5, 39, 80, 0.45)",
    justifyContent: "center",
    padding: Spacing.md,
  },
  modalContainer: {
    borderRadius: 20,
    padding: Spacing.base,
    maxHeight: "88%",
    alignSelf: "center",
    width: "100%",
    maxWidth: 440,
    backgroundColor: BrandColors.WHITE,
  },
  bodyScroll: {
    paddingVertical: Spacing.xs,
    paddingBottom: Spacing.md,
  },
  scrollWrapper: {
    flexShrink: 1,
    width: "100%",
  },
  tabBar: {
    flexDirection: "row",
    backgroundColor: "#F1F5F9",
    borderRadius: BorderRadius.md,
    padding: 3,
    marginBottom: Spacing.sm,
  },
  tabButton: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: BorderRadius.md - 2,
    alignItems: "center",
    justifyContent: "center",
  },
  tabButtonActive: {
    backgroundColor: BrandColors.WHITE,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  tabButtonText: {
    fontSize: Typography.fontSize.xs + 0.5,
    fontWeight: Typography.fontWeight.medium,
    color: "#64748B",
  },
  tabButtonTextActive: {
    color: BrandColors.PRIMARY_ORANGE,
    fontWeight: Typography.fontWeight.bold,
  },
  docHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: Spacing.sm,
  },
  docIconBox: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    marginRight: Spacing.sm,
  },
  docIconBoxTerms: {
    backgroundColor: "#EEF2F6",
  },
  docIconBoxPrivacy: {
    backgroundColor: "#ECFDF5",
  },
  docHeaderTitle: {
    fontSize: Typography.fontSize.base,
    fontWeight: Typography.fontWeight.bold,
    color: "#0F172A",
  },
  preambleBox: {
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: BorderRadius.md,
    padding: Spacing.sm + 2,
    marginBottom: Spacing.md,
  },
  preambleText: {
    fontSize: Typography.fontSize.xs + 0.5,
    lineHeight: 18,
    color: "#475569",
    fontStyle: "italic",
  },
  sectionBox: {
    marginBottom: Spacing.md,
  },
  sectionHeading: {
    fontSize: Typography.fontSize.sm + 0.5,
    fontWeight: Typography.fontWeight.bold,
    color: "#0F172A",
    marginBottom: 4,
  },
  sectionParagraph: {
    fontSize: Typography.fontSize.xs + 0.5,
    lineHeight: 19,
    color: "#475569",
  },
  bulletList: {
    marginTop: 4,
    paddingLeft: 4,
  },
  bulletItem: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: 4,
  },
  bulletDot: {
    fontSize: Typography.fontSize.sm,
    lineHeight: 18,
    marginRight: 6,
    color: "#64748B",
  },
  bulletText: {
    flex: 1,
    fontSize: Typography.fontSize.xs + 0.5,
    lineHeight: 18,
    color: "#475569",
  },
  switchTabLinkRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    marginTop: Spacing.md,
    marginBottom: Spacing.xs,
  },
  switchTabLinkText: {
    fontSize: Typography.fontSize.xs + 1,
    color: BrandColors.PRIMARY_ORANGE,
    fontWeight: Typography.fontWeight.bold,
  },
  agreementActionContainer: {
    marginTop: Spacing.xs,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xs,
    borderTopWidth: 1,
    borderTopColor: "#E2E8F0",
    width: "100%",
  },
  agreeSubmitBtn: {
    backgroundColor: BrandColors.PRIMARY_ORANGE,
    borderRadius: BorderRadius.md,
    paddingVertical: Spacing.sm + 4,
    alignItems: "center",
    justifyContent: "center",
    width: "100%",
  },
  agreeSubmitBtnDisabled: {
    backgroundColor: "#CBD5E1",
  },
  agreeSubmitBtnTextDisabled: {
    color: "#64748B",
  },
  agreeSubmitBtnText: {
    fontSize: Typography.fontSize.sm,
    fontWeight: Typography.fontWeight.bold,
    color: BrandColors.WHITE,
  },
});
