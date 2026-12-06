import React from "react";
import { View, Text, TouchableOpacity, type StyleProp, type TextStyle, type ViewStyle } from "react-native";
import { useRouter } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { styles } from "@/styles/app/application/[id].styles";
import type { Application, IconName, TimelineStep } from "@/types/domain";
import type { DetailTab } from "./ApplicationHeader";
import { resolveApplicationStatusUI } from "./applicationStatusResolver";
import { StatusTimeline } from "./StatusTimeline";
import { hasPaymentStep, toLifecycle } from "@/modules/applications/utils/lifecycleStatus";

interface StatusTabProps {
  app?: Application;
  timelineSteps?: TimelineStep[];
  currentStatus?: string;
  appliedDate?: string;
  completedDate?: string;
  onNavigateTab?: (tab: DetailTab) => void;
}

interface BannerConfig {
  cardStyle: StyleProp<ViewStyle>;
  iconBoxStyle: StyleProp<ViewStyle>;
  iconColor: string;
  icon: IconName;
  title: string;
  desc: string;
  actionLabel?: string;
  actionTextStyle?: StyleProp<TextStyle>;
  onAction?: () => void;
}

export function StatusTab({
  app,
  timelineSteps,
  onNavigateTab,
}: StatusTabProps) {
  const router = useRouter();
  const statusUI = resolveApplicationStatusUI(app);
  const resolvedSteps =
    timelineSteps && timelineSteps.length > 0 && !app
      ? timelineSteps
      : statusUI.timelineSteps;

  const { summary, guidance, normalizedStatus } = statusUI;
  const lifecycle = toLifecycle(app?.status);
  const isOverallRejected = normalizedStatus === "REJECTED";
  const isPendingDocs = normalizedStatus === "PENDING_DOCUMENTS";
  const isAwaitingPayment = lifecycle === "AWAITING_PAYMENT" && Boolean(app && hasPaymentStep(app));
  const isCompleted = normalizedStatus === "COMPLETED";
  const isDraft = lifecycle === "DRAFT";

  const bottomBanner: BannerConfig | null = isOverallRejected
    ? {
        cardStyle: styles.guidanceRed,
        iconBoxStyle: styles.guidanceIconRed,
        iconColor: "#DC2626",
        icon: "close",
        title: "Application Cancelled",
        desc: summary.description,
        actionLabel: "Chat with CA ›",
        actionTextStyle: styles.actionTextRed,
        onAction: () => onNavigateTab?.("CHAT"),
      }
    : isCompleted
      ? {
          cardStyle: styles.guidanceGreen,
          iconBoxStyle: styles.guidanceIconGreen,
          iconColor: "#16A34A",
          icon: "checkmark",
          title: "Application Process Completed",
          desc: guidance.description || summary.description,
        }
      : isAwaitingPayment
        ? {
            cardStyle: styles.guidanceGreen,
            iconBoxStyle: styles.guidanceIconGreen,
            iconColor: "#16A34A",
            icon: "card-outline",
            title: "Payment Required",
            desc: "Service charges are finalized. Pay from the Payments tab to continue.",
            actionLabel: "Go to Payments ›",
            actionTextStyle: styles.actionTextGreen,
            onAction: () => router.push("/(main)/payments"),
          }
        : isPendingDocs
          ? {
              cardStyle: styles.guidanceGreen,
              iconBoxStyle: styles.guidanceIconGreen,
              iconColor: "#16A34A",
              icon: "alert-circle-outline",
              title: "Action Required",
              desc: "Updated details or documents were requested. Open Chat with CA to respond.",
              actionLabel: "Chat with CA ›",
              actionTextStyle: styles.actionTextGreen,
              onAction: () => onNavigateTab?.("CHAT"),
            }
          : isDraft
            ? null
            : {
                cardStyle: styles.guidanceGreen,
                iconBoxStyle: styles.guidanceIconGreen,
                iconColor: "#16A34A",
                icon: "information-circle-outline",
                title: "In Progress",
                desc: summary.description || "Your application is in progress. You will be notified about the next update.",
              };

  return (
    <View style={styles.statusTabWrap}>
      {/* 1. Single unified white card holding all workflow steps cleanly */}
      <View style={[styles.card, styles.statusTimelineCard]}>
        <StatusTimeline
          steps={resolvedSteps}
          stopped={isOverallRejected}
          attention={isPendingDocs || isAwaitingPayment}
        />
      </View>

      {/* 2. Single bottom status banner */}
      {bottomBanner ? (
        <View style={[styles.statusGuidanceCard, bottomBanner.cardStyle]}>
          <View style={styles.statusGuidanceTopRow}>
            <View style={[styles.statusGuidanceIconBox, bottomBanner.iconBoxStyle]}>
              <Ionicons name={bottomBanner.icon} size={18} color={bottomBanner.iconColor} />
            </View>
            <View style={styles.statusGuidanceContent}>
              <Text style={styles.statusGuidanceTitle}>{bottomBanner.title}</Text>
              <Text style={styles.statusGuidanceDesc}>{bottomBanner.desc}</Text>
            </View>
          </View>
          {bottomBanner.actionLabel && bottomBanner.onAction ? (
            <>
              <View style={styles.statusGuidanceDivider} />
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={bottomBanner.onAction}
                style={styles.statusGuidanceActionRow}
              >
                <Text style={[styles.statusGuidanceActionText, bottomBanner.actionTextStyle]}>
                  {bottomBanner.actionLabel}
                </Text>
              </TouchableOpacity>
            </>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
