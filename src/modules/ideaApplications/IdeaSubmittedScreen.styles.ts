import { StyleSheet, Platform } from "react-native";
import { BrandColors } from "@/shared/theme";

export const getHeaderBarStyle = (topInset: number) => ({
  paddingTop: Math.max(topInset, 12) + 6,
});

export const getContentBottomStyle = (bottomInset: number) => ({
  paddingBottom: Math.max(bottomInset, 16) + 24,
});

export const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8FAFC",
  },
  headerBar: {
    paddingHorizontal: 16,
    paddingBottom: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },
  headerSpacer: {
    width: 38,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#0F172A",
    textAlign: "center",
  },
  scrollView: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  successBanner: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ECFDF5",
    borderRadius: 16,
    padding: 14,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#A7F3D0",
    gap: 12,
  },
  successIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#10B981",
    justifyContent: "center",
    alignItems: "center",
  },
  successTextContainer: {
    flex: 1,
  },
  successTitle: {
    fontSize: 14.5,
    fontWeight: "700",
    color: "#065F46",
  },
  successSubtitle: {
    fontSize: 12,
    color: "#047857",
    marginTop: 2,
    lineHeight: 16,
  },
  heroCard: {
    backgroundColor: BrandColors.PRIMARY_BLUE,
    borderRadius: 20,
    padding: 18,
    marginBottom: 18,
    shadowColor: "#083B75",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 3,
  },
  heroTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  heroAppIdLabel: {
    fontSize: 11.5,
    color: "rgba(255, 255, 255, 0.75)",
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  statusBadge: {
    backgroundColor: "#FEF3C7",
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 14,
  },
  statusBadgeText: {
    fontSize: 11.5,
    fontWeight: "700",
    color: "#92400E",
  },
  heroAppIdValue: {
    fontSize: 17,
    fontWeight: "800",
    color: BrandColors.WHITE,
    marginBottom: 14,
    letterSpacing: 0.3,
    fontFamily: Platform.select({ ios: "System", android: "sans-serif-medium" }),
  },
  heroDivider: {
    height: 1,
    backgroundColor: "rgba(255, 255, 255, 0.15)",
    marginVertical: 10,
  },
  heroRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  rowLabel: {
    fontSize: 12.5,
    color: "rgba(255, 255, 255, 0.75)",
  },
  rowValue: {
    fontSize: 13,
    fontWeight: "700",
    color: BrandColors.WHITE,
    textAlign: "right",
    flexShrink: 1,
    marginLeft: 12,
    fontFamily: Platform.select({ ios: "System", android: "sans-serif-medium" }),
  },
  actionButtonsCol: {
    gap: 12,
    marginTop: 4,
  },
  primaryHomeBtn: {
    height: 52,
    borderRadius: 26,
    backgroundColor: BrandColors.PRIMARY_ORANGE,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
    shadowColor: BrandColors.PRIMARY_ORANGE,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 3,
  },
  primaryHomeBtnText: {
    fontSize: 15,
    fontWeight: "700",
    color: BrandColors.WHITE,
    fontFamily: Platform.select({ ios: "System", android: "sans-serif-medium" }),
  },
  secondaryAppBtn: {
    height: 50,
    borderRadius: 25,
    backgroundColor: "#EAF1FE",
    borderWidth: 1,
    borderColor: "rgba(8, 59, 117, 0.18)",
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
  },
  secondaryAppBtnText: {
    fontSize: 14.5,
    fontWeight: "700",
    color: BrandColors.PRIMARY_BLUE,
    fontFamily: Platform.select({ ios: "System", android: "sans-serif-medium" }),
  },
  contactSupportBtn: {
    height: 48,
    borderRadius: 24,
    backgroundColor: BrandColors.WHITE,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
  },
  contactSupportBtnText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#64748B",
    fontFamily: Platform.select({ ios: "System", android: "sans-serif" }),
  },
});
