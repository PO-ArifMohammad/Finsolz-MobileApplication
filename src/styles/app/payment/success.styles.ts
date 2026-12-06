/**
 * Screen: Payment Success / Completed Screen
 * Extracted stylesheet module for src/app/payment/success.tsx.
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
    paddingBottom: 32,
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

  /* Success Hero Card */
  heroCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    padding: 24,
    alignItems: "center",
    marginBottom: 16,
    backgroundColor: "#FFFFFF",
  },
  iconOuterRing: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: "#DCFCE7",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  iconInnerCircle: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: "#10B981",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#10B981",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  successTitle: {
    fontSize: 21,
    fontWeight: "800",
    color: "#0F2C59",
    textAlign: "center",
    marginBottom: 8,
  },
  successSubtitle: {
    fontSize: 13.5,
    fontWeight: "500",
    color: "#64748B",
    textAlign: "center",
    lineHeight: 20,
    paddingHorizontal: 8,
  },

  /* Receipt / Details Card */
  detailsCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    padding: 16,
    marginBottom: 16,
    backgroundColor: "#FFFFFF",
  },
  serviceRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingBottom: 14,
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
  serviceInfo: {
    flex: 1,
  },
  serviceName: {
    fontSize: 14.5,
    fontWeight: "700",
    color: "#0F2C59",
  },
  serviceMeta: {
    fontSize: 12,
    fontWeight: "500",
    color: "#64748B",
    marginTop: 2,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: "#E2E8F0",
    marginVertical: 12,
  },

  /* Breakdown rows */
  detailRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 7,
  },
  detailLabel: {
    fontSize: 13.5,
    fontWeight: "500",
    color: "#64748B",
  },
  detailValue: {
    fontSize: 13.5,
    fontWeight: "700",
    color: "#0F2C59",
  },
  amountValue: {
    fontSize: 16,
    fontWeight: "800",
    color: "#10B981",
  },
  statusBadge: {
    backgroundColor: "#ECFDF5",
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#A7F3D0",
  },
  statusBadgeText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#059669",
  },

  /* Info reassurance card */
  infoNotice: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    backgroundColor: "#EFF6FF",
    borderWidth: 1,
    borderColor: "#DBEAFE",
    borderRadius: 14,
    padding: 14,
    marginBottom: 20,
  },
  infoNoticeText: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 18,
    color: "#1E40AF",
    fontWeight: "500",
  },

  /* Action Buttons */
  buttonContainer: {
    gap: 12,
  },
  primaryButton: {
    height: 48,
    borderRadius: 12,
    backgroundColor: "#F97316",
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 8,
    shadowColor: "#F97316",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 3,
  },
  primaryButtonText: {
    fontSize: 15,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  secondaryButton: {
    height: 48,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: "#CBD5E1",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
  },
  secondaryButtonText: {
    fontSize: 14.5,
    fontWeight: "700",
    color: "#0F2C59",
  },
});

export type { ThemeTokens };

export const getThemedCardStyle = (colors: ThemeTokens) => ({
  backgroundColor: String(colors.backgroundElement),
  borderColor: String(colors.border),
});
