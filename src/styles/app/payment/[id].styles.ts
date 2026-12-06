/**
 * Screen: Payment / Checkout Screen
 * Extracted stylesheet module for src/app/payment/[id].tsx.
 * Follows strict CTO rules: < 500 lines, styles in styles.ts only.
 */

import { StyleSheet } from "react-native";
import type { ThemeTokens } from "@/shared/constants/theme";

export const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 24,
  },
  errorContent: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    padding: 24,
  },
  errorText: {
    fontSize: 15,
    fontWeight: "600",
    textAlign: "center",
  },

  /* Header */
  headerWrapper: {
    position: "relative",
    overflow: "hidden",
  },
  headerBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  headerBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.14)",
    alignItems: "center",
    justifyContent: "center",
  },
  headerPlaceholder: {
    width: 36,
    height: 36,
  },

  /* Top Standalone Service Card with Module Image */
  serviceBoxCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    padding: 14,
    marginBottom: 12,
    backgroundColor: "#FFFFFF",
  },
  serviceImageContainer: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: "#EFF6FF",
    justifyContent: "center",
    alignItems: "center",
    overflow: "hidden",
  },
  serviceModuleImage: {
    width: 34,
    height: 34,
  },
  serviceText: {
    flex: 1,
  },
  serviceName: {
    fontSize: 14.5,
    fontWeight: "700",
  },
  serviceMeta: {
    fontSize: 12,
    fontWeight: "500",
    marginTop: 2,
  },

  /* Summary Section Container */
  summaryContainer: {
    marginBottom: 6,
  },

  /* Section Title with Orange Underline */
  sectionTitleWithUnderline: {
    marginBottom: 10,
  },
  orangeUnderline: {
    width: 32,
    height: 3,
    backgroundColor: "#FF7A00",
    borderRadius: 2,
    marginTop: 4,
  },

  /* Payment Summary Card */
  card: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    padding: 16,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "700",
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 10,
  },

  /* Fee Breakdown Rows */
  summaryRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 5,
  },
  summaryLabel: {
    fontSize: 13.5,
    fontWeight: "500",
  },
  summaryValue: {
    fontSize: 13.5,
    fontWeight: "600",
  },
  subtotalText: {
    fontWeight: "700",
  },

  /* Total Payable Banner */
  totalPayableBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderRadius: 12,
    backgroundColor: "#EEF5FD",
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginTop: 10,
  },
  totalPayableLabelGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  totalPayableLabel: {
    fontSize: 14.5,
    fontWeight: "700",
    color: "#0F2C59",
  },
  totalPayableValue: {
    fontSize: 16,
    fontWeight: "800",
    color: "#0F2C59",
  },

  /* Encrypted Note (Image 2) */
  secureNote: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 9,
    borderRadius: 12,
    padding: 12,
    marginTop: 14,
  },
  secureText: {
    flex: 1,
    fontSize: 11.5,
    lineHeight: 17,
  },

  /* Sticky Pay Bar */
  payBar: {
    paddingHorizontal: 16,
    paddingTop: 10,
    backgroundColor: "transparent",
  },
  payButton: {
    height: 48,
    borderRadius: 12,
    backgroundColor: "#F97316",
    alignItems: "center",
    justifyContent: "center",
  },
  payBtnRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  payButtonText: {
    fontSize: 15,
    fontWeight: "700",
    color: "#FFFFFF",
  },
});

export type { ThemeTokens };

/** Dynamic styles for detail card container */
export const getThemedCardStyle = (colors: ThemeTokens) => ({
  backgroundColor: String(colors.backgroundElement),
  borderColor: String(colors.border),
});

/** Dynamic styles for sticky pay bar */
export const getPayBarThemedStyle = (colors: ThemeTokens, bottomInset: number) => ({
  backgroundColor: String(colors.background),
  borderTopColor: String(colors.border),
  paddingBottom: bottomInset + 12,
});
