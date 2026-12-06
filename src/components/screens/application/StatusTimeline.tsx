import React from "react";
import { View, Text, type ViewStyle } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { TimelineStep, IconName } from "@/types/domain";
import { getStageCardTitle } from "@/modules/applications/utils/lifecycleStatus";
import {
  STAGE_CURRENT_TONE,
  STAGE_DONE_TONE,
  STAGE_PENDING_TONE,
  STAGE_STOPPED_TONE,
  timelineStyles,
  type StageTone,
} from "./StatusTimeline.styles";

interface StatusTimelineProps {
  steps: TimelineStep[];
  stopped?: boolean;
  attention?: boolean;
}

const STAGE_ICONS: Readonly<Record<string, IconName>> = {
  Verify: "shield-checkmark-outline",
  Payment: "card-outline",
  "Assign Agent": "person-outline",
  "Agent Checks": "document-text-outline",
  Completed: "checkmark-circle-outline",
};

function iconForStage(title: string): IconName {
  return STAGE_ICONS[title] || "ellipse-outline";
}

interface StageVisual {
  tone: StageTone;
  nodeStyle: ViewStyle;
  connectorStyle: ViewStyle;
  iconName: IconName;
  activeOrDone: boolean;
}

function resolveStageVisual(step: TimelineStep, stopped: boolean): StageVisual {
  const isDone = step.status === "completed";
  const isCurrent = step.status === "current";

  if (isCurrent && stopped) {
    return {
      tone: STAGE_STOPPED_TONE,
      nodeStyle: timelineStyles.nodeStopped,
      connectorStyle: timelineStyles.connectorStopped,
      iconName: "close",
      activeOrDone: true,
    };
  }
  if (isDone) {
    return {
      tone: STAGE_DONE_TONE,
      nodeStyle: timelineStyles.nodeDone,
      connectorStyle: timelineStyles.connectorDone,
      iconName: "checkmark",
      activeOrDone: true,
    };
  }
  if (isCurrent) {
    return {
      tone: STAGE_CURRENT_TONE,
      nodeStyle: timelineStyles.nodeCurrent,
      connectorStyle: timelineStyles.connectorCurrent,
      iconName: iconForStage(step.title),
      activeOrDone: true,
    };
  }
  return {
    tone: STAGE_PENDING_TONE,
    nodeStyle: timelineStyles.nodePending,
    connectorStyle: timelineStyles.connectorPending,
    iconName: iconForStage(step.title),
    activeOrDone: false,
  };
}

/**
 * Larger single-card vertical workflow stepper in a unified green scheme:
 * completed steps show a green circle and tick mark, the active step shows its
 * step icon in soft green, and upcoming steps remain uncolored/empty.
 */
export function StatusTimeline({ steps, stopped = false }: StatusTimelineProps) {
  return (
    <View style={timelineStyles.wrapper}>
      {steps.map((step, index) => {
        const isLast = index === steps.length - 1;
        const visual = resolveStageVisual(step, stopped);
        const cardTitle = getStageCardTitle(step.title);

        return (
          <View key={step.title} style={timelineStyles.row}>
            <View style={timelineStyles.railColumn}>
              <View style={[timelineStyles.nodeBase, visual.nodeStyle]}>
                <Ionicons name={visual.iconName} size={19} color={visual.tone.icon} />
              </View>

              {!isLast && (
                <View style={timelineStyles.connectorWrap}>
                  <View style={[timelineStyles.connectorLine, visual.connectorStyle]} />
                  <View style={timelineStyles.arrowIconWrap}>
                    <Ionicons name="chevron-down" size={14} color={visual.tone.line} />
                  </View>
                </View>
              )}
            </View>

            <View
              style={[
                timelineStyles.stepBody,
                isLast ? timelineStyles.stepBodyLast : timelineStyles.stepBodySpaced,
              ]}
            >
              <Text
                style={[
                  timelineStyles.stageTitle,
                  !visual.activeOrDone && timelineStyles.stageTitleMuted,
                ]}
              >
                {cardTitle}
              </Text>
              {Boolean(step.description) && (
                <Text style={timelineStyles.stageDesc}>{step.description}</Text>
              )}
            </View>
          </View>
        );
      })}
    </View>
  );
}
