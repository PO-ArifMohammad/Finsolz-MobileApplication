import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  BackHandler,
  RefreshControl,
} from "react-native";
import { FocusAwareStatusBar } from "@/shared/components/FocusAwareStatusBar";
import { useLocalSearchParams, useRouter, useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { applicationService } from "@/modules/applications/services/applicationService";
import {
  enrichApplicationDetails,
  getInMemoryBackendApplication,
} from "@/modules/applications/services/applicationDetailEnrichment";
import { logger } from "@/core/logging/logger";
import type { Application, TimelineStep } from "@/types/domain";
import { styles } from "@/styles/app/application/[id].styles";

import {
  ApplicationHeader,
  type DetailTab,
} from "@/components/screens/application/ApplicationHeader";
import { OverviewTab } from "@/components/screens/application/OverviewTab";
import { GstCertificateOverviewTab } from "@/modules/gst/gst-certificate/components/GstCertificateOverviewTab";
import { StatusTab } from "@/components/screens/application/StatusTab";
import { ChatTab } from "@/components/screens/application/ChatTab";
import { useApplicationChat } from "@/modules/communication/hooks/useApplicationChat";
import { uploadChatAttachment } from "@/modules/communication/services/chatAttachmentService";
import {
  formatDisplayDate,
  getServiceSpecificTimeline,
  resolveApplicationAppliedDate,
  resolveApplicationCompletedDate,
} from "@/components/screens/application/applicationDetailsUtils";
import { isLoanServiceId } from "@/modules/applications/utils/applicationStatusUtils";

const APP_ID_FIELDS = [
  "arn",
  "gstId",
  "applicationId",
  "amendmentId",
  "complianceId",
  "gstfilingId",
  "itrId",
  "revisedItrId",
  "tdsRefundId",
  "loanBackendId",
  "companyRegistrationId",
] as const;

const matchesAppById = (app: Application, cleanId: string): boolean => {
  const target = cleanId.toLowerCase();
  if (app.id.toLowerCase() === target) return true;
  const fd = app.formData;
  return Boolean(fd && APP_ID_FIELDS.some((k) => fd[k] && String(fd[k]).trim().toLowerCase() === target));
};

export default function ApplicationDetailScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id, tab } = useLocalSearchParams<{ id: string; tab?: string }>();

  const cleanId = id ? String(id).trim() : "";
  const cachedBackendApp = cleanId ? getInMemoryBackendApplication(cleanId) : null;

  const [detailState, setDetailState] = useState<{
    id: string;
    app: Application | null;
    error: string | null;
    settled: boolean;
  }>({
    id: cleanId,
    app: cachedBackendApp,
    error: null,
    settled: !cleanId || Boolean(cachedBackendApp),
  });
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [chatInput, setChatInput] = useState("");
  const [activeTab, setActiveTab] = useState<DetailTab>(tab === "CHAT" ? "CHAT" : "OVERVIEW");

  const isCurrentId = detailState.id === cleanId;
  const rawApp =
    isCurrentId && detailState.app && matchesAppById(detailState.app, cleanId)
      ? detailState.app
      : cachedBackendApp && matchesAppById(cachedBackendApp, cleanId)
        ? cachedBackendApp
        : null;
  const app = rawApp;
  const loadError = isCurrentId ? detailState.error : null;
  const isLoadingRemote = Boolean(cleanId) && (!isCurrentId || !detailState.settled) && !app;

  // Return to the Applications page that is already in the stack. Replacing with a new copy of it on
  // every Back stacked another set of tabs each time, so repeated Back presses walked through the
  // applications that had been opened before.
  const handleBack = React.useCallback(() => {
    const nav = router as unknown as { dismissTo?: (href: string) => void };
    if (typeof nav.dismissTo === "function") {
      try {
        nav.dismissTo("/(main)/applications");
        return;
      } catch {
        // fall through to replace
      }
    }
    router.replace("/(main)/applications" as any);
  }, [router]);

  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      handleBack();
      return true;
    });
    return () => sub.remove();
  }, [handleBack]);

  useEffect(() => {
    if (tab === "PAYMENTS") {
      router.replace("/(main)/payments");
    }
  }, [tab, router]);

  // The Chat tab talks to the manager who took the application, through the backend chat.
  const chat = useApplicationChat(app, activeTab === "CHAT");

  const handleSendMessage = async (
    attachment?: { uri: string; fileName: string; fileSize?: number; mimeType: string } | null,
  ) => {
    const text = chatInput.trim();
    if (!text && !attachment) return;
    if (!app) return;

    try {
      if (attachment) {
        const uploaded = await uploadChatAttachment({
          uri: attachment.uri,
          name: attachment.fileName,
          type: attachment.mimeType,
          size: attachment.fileSize,
        });

        await chat.send({
          text,
          attachmentKey: uploaded.attachmentKey,
          attachmentName: uploaded.attachmentName,
          attachmentMime: uploaded.attachmentMime,
          messageType: uploaded.messageType,
        });
      } else {
        await chat.send(text);
      }
      setChatInput("");
    } catch (err) {
      logger.warn("[ApplicationDetails] Failed to send chat message", { error: err });
      throw err;
    }
  };

  const fetchBackendDetails = async (targetId: string, cancelledRef?: { current: boolean }) => {
    if (!targetId) return;
    try {
      const base = await applicationService.getApplicationById(targetId);
      if (cancelledRef?.current) return;
      if (!base) {
        setDetailState({ id: targetId, app: null, error: null, settled: true });
        return;
      }
      const enriched = await enrichApplicationDetails(base);
      if (cancelledRef?.current) return;
      setDetailState({ id: targetId, app: enriched, error: null, settled: true });
    } catch (err) {
      if (!cancelledRef?.current) {
        logger.warn("[ApplicationDetails] Backend fetch failed", { error: err });
        setDetailState((prev) =>
          prev.id === targetId && prev.app
            ? { ...prev, settled: true }
            : {
                id: targetId,
                app: null,
                error: "Unable to load application details from server.",
                settled: true,
              }
        );
      }
    } finally {
      if (!cancelledRef?.current) {
        setIsRefreshing(false);
      }
    }
  };

  useFocusEffect(
    useCallback(() => {
      if (!cleanId) return undefined;
      const cancelledRef = { current: false };
      void fetchBackendDetails(cleanId, cancelledRef);
      return () => {
        cancelledRef.current = true;
      };
    }, [cleanId])
  );

  const handleManualRefresh = () => {
    setIsRefreshing(true);
    void fetchBackendDetails(cleanId);
  };

  if (!app && !isLoadingRemote) {
    return (
      <View
        style={[
          styles.container,
          { backgroundColor: "#0A2346", paddingTop: insets.top + 20 },
        ]}
      >
        <FocusAwareStatusBar barStyle="light-content" backgroundColor="#0A2346" />
        <View style={styles.topNavRow}>
          <TouchableOpacity
            onPress={handleBack}
            style={styles.backButton}
          >
            <Ionicons name="chevron-back" size={22} color="#FFF" />
          </TouchableOpacity>
          <Text style={styles.navTitle}>{loadError ? "Connection Error" : "Not Found"}</Text>
          <View style={styles.navSpacer} />
        </View>
        <View style={styles.errorContent}>
          <Ionicons name="warning-outline" size={48} color="#EA580C" />
          <Text style={styles.errorText}>{loadError || "Application not found."}</Text>
          {loadError ? (
            <TouchableOpacity
              onPress={() => {
                setDetailState({ id: cleanId, app: null, error: null, settled: false });
                void fetchBackendDetails(cleanId);
              }}
              style={[styles.actionBtnFilled, styles.retryActionSpacer]}
            >
              <Text style={styles.actionBtnFilledText}>Retry</Text>
            </TouchableOpacity>
          ) : null}
          <TouchableOpacity
            onPress={handleBack}
            style={styles.actionBtnFilled}
          >
            <Text style={styles.actionBtnFilledText}>
              Return to Applications
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // ── Derived Application Metadata ──────────────────────────────────────────

  const isGstCertificate = Boolean(
    app &&
      (app.serviceId === "gst-certificate" ||
        Boolean(app.serviceName && app.serviceName.toLowerCase().includes("gst certificate"))),
  );
  const isGstAmendment = app?.serviceId === "gst-amendment";
  const formData = (app?.formData || {}) as Record<string, any>;
  const isLoans = Boolean(app && isLoanServiceId(app.serviceId, app.category));

  const displayId =
    (isGstAmendment && formData.arn ? String(formData.arn) : null) ||
    formData.applicationId ||
    app?.id ||
    cleanId;

  const filingPeriod =
    formData.filingPeriod ||
    formData.returnPeriod ||
    formData.period ||
    formData.periodData?.filingPeriod ||
    formData.filingMonth;

  const displayName =
    (isGstAmendment && formData.section
      ? `GST Amendment — ${formData.section}`
      : filingPeriod &&
        (app?.serviceId?.includes("filing") || app?.serviceName?.toLowerCase().includes("filing")) &&
        !app?.serviceName?.includes(filingPeriod)
        ? `${app?.serviceName} (${filingPeriod})`
        : app?.serviceName) || "Application";

  const appliedDate = app ? resolveApplicationAppliedDate(app, formData) : "";
  const completedDate = app ? resolveApplicationCompletedDate(app, formData) : undefined;

  const assignedCA =
    app?.assignedExecutive && app.assignedExecutive.trim() !== ""
      ? app.assignedExecutive.trim()
      : isLoans
        ? "Loan Processing Officer"
        : "CA not assigned yet";

  const timelineSteps: TimelineStep[] =
    app?.timeline && app.timeline.length > 0
      ? app.timeline
      : app
        ? getServiceSpecificTimeline(app, appliedDate, completedDate)
        : [];

  return (
    <View style={styles.container}>
      <FocusAwareStatusBar barStyle="light-content" backgroundColor="#0A2346" />

      {/* Header and horizontal tabs (Screens 2–6 Reference) */}
      <ApplicationHeader
        topInset={insets.top}
        serviceName={displayName}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onBack={handleBack}
        onSettings={() => router.push("/profile" as any)}
        isGstCertificate={isGstCertificate}
      />

      {/* Main Tab Content */}
      {activeTab === "CHAT" ? (
        <ChatTab
          chatHistory={chat.messages}
          assignedCA={chat.manager?.name ?? assignedCA}
          isLoans={isLoans}
          appliedDate={appliedDate}
          chatInput={chatInput}
          setChatInput={setChatInput}
          isSendingChat={chat.sending}
          managerName={chat.manager?.name ?? null}
          chatStatus={chat.loading && !chat.manager ? "loading" : chat.error ? "error" : !chat.manager ? "no-manager" : "ready"}
          chatError={chat.error}
          onSendMessage={handleSendMessage}
          formatDisplayDate={formatDisplayDate}
          bottomInset={insets.bottom}
        />
      ) : (
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: insets.bottom + 24 },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={handleManualRefresh}
              colors={["#0A2346"]}
              tintColor="#0A2346"
            />
          }
        >
          {!app ? (
            <View style={[styles.card, styles.inlineLoaderCard]}>
              <ActivityIndicator size="small" color="#EA580C" />
              <Text style={styles.cardSubtitle}>Fetching details from server...</Text>
            </View>
          ) : (
            <>
              {activeTab === "OVERVIEW" && (
                isGstCertificate ? (
                  <GstCertificateOverviewTab app={app} appliedDate={appliedDate} />
                ) : (
                  <OverviewTab
                    app={app}
                    displayId={displayId}
                    appliedDate={appliedDate}
                    completedDate={completedDate}
                    onChatWithCA={() => setActiveTab("CHAT")}
                  />
                )
              )}

              {activeTab === "STATUS" && (
                <StatusTab
                  app={app}
                  timelineSteps={timelineSteps}
                  currentStatus={app.status || "Submitted"}
                  onNavigateTab={(t) => setActiveTab(t)}
                />
              )}
            </>
          )}
        </ScrollView>
      )}
    </View>
  );
}
