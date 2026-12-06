import { StyleSheet } from "react-native";
import { BrandColors } from "@/shared/theme";

const SUCCESS = "#16A34A";
const ERROR = "#DC2626";
const BORDER = "#E2E8F0";
const MARKER = 28;

export const styles = StyleSheet.create({
  track: { flexDirection: "row", alignItems: "flex-start", paddingVertical: 6 },
  step: { flex: 1, minWidth: 0, alignItems: "center", gap: 6 },
  // Drawn from the centre of this step to the centre of the next, leaving room around both markers.
  connector: { position: "absolute", top: MARKER / 2 - 1, left: "50%", right: "-50%", marginHorizontal: 16, height: 2, borderRadius: 2, backgroundColor: BORDER },
  connectorDone: { backgroundColor: SUCCESS },
  marker: { width: MARKER, height: MARKER, borderRadius: MARKER / 2, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  doneMarker: { borderColor: SUCCESS, backgroundColor: SUCCESS },
  currentMarker: { borderColor: BrandColors.PRIMARY_ORANGE, backgroundColor: BrandColors.PRIMARY_ORANGE },
  attentionMarker: { borderColor: "#F59E0B", backgroundColor: "#FEF3C7" },
  stoppedMarker: { borderColor: ERROR, backgroundColor: ERROR },
  pendingMarker: { borderColor: BORDER, backgroundColor: BrandColors.WHITE },
  number: { fontSize: 12, fontWeight: "700" },
  doneNumber: { color: BrandColors.WHITE },
  currentNumber: { color: BrandColors.WHITE },
  attentionNumber: { color: "#B45309" },
  stoppedNumber: { color: BrandColors.WHITE },
  pendingNumber: { color: "#94A3B8" },
  label: { fontSize: 11, lineHeight: 14, fontWeight: "600", color: "#64748B", textAlign: "center", paddingHorizontal: 2 },
  labelDone: { color: SUCCESS },
  labelActive: { color: "#083B75" },
  note: { fontSize: 9.5, lineHeight: 12, fontWeight: "700", color: BrandColors.PRIMARY_ORANGE, backgroundColor: "#FFF1E6", borderRadius: 8, overflow: "hidden", paddingHorizontal: 5, paddingVertical: 2, textAlign: "center" },
  noteStopped: { color: ERROR, backgroundColor: "#FEE2E2" },
});
