import { StyleSheet, Dimensions } from "react-native";
import { Spacing, Typography, BorderRadius } from "@/shared/theme";

const { height: SCREEN_HEIGHT } = Dimensions.get("window");

export const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.6)",
    justifyContent: "flex-end",
  },
  modalSheet: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingTop: 16,
    paddingBottom: 34,
    paddingHorizontal: 20,
    maxHeight: SCREEN_HEIGHT * 0.82,
  },
  dragHandle: {
    width: 44,
    height: 5,
    borderRadius: 3,
    backgroundColor: "#CBD5E1",
    alignSelf: "center",
    marginBottom: 16,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },
  titleGroup: {
    flex: 1,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "900",
    color: "#0F172A",
    letterSpacing: -0.3,
  },
  modalSubtitle: {
    fontSize: 12,
    fontWeight: "500",
    color: "#64748B",
    marginTop: 2,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
  },
  summaryGrid: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 18,
  },
  summaryTile: {
    flex: 1,
    backgroundColor: "#F8FAFC",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    padding: 10,
    alignItems: "center",
  },
  tileValue: {
    fontSize: 16,
    fontWeight: "800",
    color: "#082B59",
  },
  tileLabel: {
    fontSize: 10.5,
    fontWeight: "600",
    color: "#64748B",
    marginTop: 2,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: "#0F172A",
    marginBottom: 10,
  },
  accountCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    padding: 14,
    marginBottom: 10,
  },
  accountHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  accountType: {
    fontSize: 13.5,
    fontWeight: "800",
    color: "#0F172A",
  },
  accountStatus: {
    fontSize: 11,
    fontWeight: "700",
    color: "#16A34A",
  },
  accountDetails: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  institution: {
    fontSize: 12,
    fontWeight: "500",
    color: "#64748B",
  },
  balance: {
    fontSize: 13,
    fontWeight: "700",
    color: "#0F172A",
  },
  unavailableNoticeBox: {
    backgroundColor: "#FFFBEB",
    borderWidth: 1,
    borderColor: "#FDE68A",
    borderRadius: 16,
    padding: 18,
    alignItems: "center",
    marginVertical: 20,
  },
  unavailableTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: "#B45309",
    marginTop: 8,
  },
  unavailableDesc: {
    fontSize: 12.5,
    fontWeight: "500",
    color: "#78350F",
    textAlign: "center",
    marginTop: 4,
    lineHeight: 18,
  },
});
