import React from "react";
import { View, Text } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { TimelineStep } from "@/types/domain";
import { styles } from "./StatusProgress.styles";

interface StatusProgressProps {
  steps: TimelineStep[];
  /** The application was cancelled at the current step. */
  stopped?: boolean;
  /** Set when the current step is waiting on the customer; shown under that step. */
  attentionNote?: string;
}

type StepState = "done" | "current" | "attention" | "stopped" | "pending";

/** The dashboards' status tracker: done steps carry a green tick, the others their number. */
export function StatusProgress({ steps, stopped = false, attentionNote }: StatusProgressProps) {
  const stateOf = (step: TimelineStep): StepState => {
    if (step.status === "completed") return "done";
    if (step.status !== "current") return "pending";
    if (stopped) return "stopped";
    return attentionNote ? "attention" : "current";
  };

  return (
    <View style={styles.track}>
      {steps.map((step, index) => {
        const state = stateOf(step);
        const note = state === "stopped" ? "Cancelled" : state === "attention" ? attentionNote : undefined;
        return (
          <View
            key={step.title}
            style={styles.step}
            accessible
            accessibilityLabel={`Step ${index + 1}, ${step.title}, ${note ?? state}`}
          >
            {index < steps.length - 1 && (
              <View style={[styles.connector, state === "done" && styles.connectorDone]} />
            )}
            <View style={[styles.marker, styles[`${state}Marker`]]}>
              {state === "done" || state === "stopped" ? (
                <Ionicons name={state === "done" ? "checkmark" : "close"} size={16} color="#FFFFFF" />
              ) : (
                <Text style={[styles.number, styles[`${state}Number`]]}>{index + 1}</Text>
              )}
            </View>
            <Text style={[styles.label, state === "done" && styles.labelDone, state !== "done" && state !== "pending" && styles.labelActive]}>
              {step.title}
            </Text>
            {note ? (
              <Text style={[styles.note, state === "stopped" && styles.noteStopped]}>{note}</Text>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}
