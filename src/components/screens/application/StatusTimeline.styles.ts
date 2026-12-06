import { StyleSheet } from "react-native";

export interface StageTone {
  bg: string;
  border: string;
  icon: string;
  line: string;
}

export const STAGE_DONE_TONE: StageTone = {
  bg: "#DCFCE7",
  border: "#22C55E",
  icon: "#16A34A",
  line: "#22C55E",
};

export const STAGE_CURRENT_TONE: StageTone = {
  bg: "#F0FDF4",
  border: "#4ADE80",
  icon: "#16A34A",
  line: "#86EFAC",
};

export const STAGE_PENDING_TONE: StageTone = {
  bg: "#FFFFFF",
  border: "#CBD5E1",
  icon: "#94A3B8",
  line: "#CBD5E1",
};

export const STAGE_STOPPED_TONE: StageTone = {
  bg: "#FEF2F2",
  border: "#FCA5A5",
  icon: "#DC2626",
  line: "#FCA5A5",
};

export const timelineStyles = StyleSheet.create({
  wrapper: {
    paddingVertical: 4,
  },
  row: {
    flexDirection: "row",
    alignItems: "stretch",
  },
  railColumn: {
    width: 46,
    alignItems: "center",
    paddingTop: 2,
  },
  nodeBase: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1.75,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 2,
  },
  nodeDone: { backgroundColor: "#DCFCE7", borderColor: "#22C55E" },
  nodeCurrent: { backgroundColor: "#F0FDF4", borderColor: "#4ADE80" },
  nodePending: { backgroundColor: "#FFFFFF", borderColor: "#CBD5E1" },
  nodeStopped: { backgroundColor: "#FEF2F2", borderColor: "#FCA5A5" },
  connectorWrap: {
    flex: 1,
    alignItems: "center",
    minHeight: 26,
    marginVertical: 2,
  },
  connectorLine: {
    width: 2.5,
    flex: 1,
    minHeight: 18,
  },
  connectorDone: { backgroundColor: "#22C55E" },
  connectorCurrent: { backgroundColor: "#86EFAC" },
  connectorPending: { backgroundColor: "#E2E8F0" },
  connectorStopped: { backgroundColor: "#FCA5A5" },
  arrowIconWrap: {
    marginTop: -4,
    marginBottom: -2,
  },
  stepBody: {
    flex: 1,
    marginLeft: 12,
    paddingTop: 2,
  },
  stepBodySpaced: {
    paddingBottom: 16,
    marginBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },
  stepBodyLast: {
    paddingBottom: 2,
  },
  stageTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#0F172A",
    letterSpacing: -0.2,
    marginBottom: 3,
  },
  stageTitleMuted: {
    color: "#64748B",
    fontWeight: "600",
  },
  stageDesc: {
    fontSize: 13,
    color: "#475569",
    lineHeight: 18,
  },
});
