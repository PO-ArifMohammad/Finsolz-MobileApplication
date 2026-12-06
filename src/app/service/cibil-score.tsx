import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  BackHandler,
} from "react-native";
import { useRouter, useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FocusAwareStatusBar } from "@/shared/components/FocusAwareStatusBar";
import Ionicons from "@expo/vector-icons/Ionicons";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";

import { useAuthStore } from "@/store/authStore";
import { cibilService } from "@/services/cibilService";
import type { CibilScoreResponse, CibilScreenState } from "@/types/cibil.types";
import { styles } from "@/styles/app/service/cibil-score.styles";

// Modular Sub-components
import { CibilConnectionAnimation } from "@/components/screens/cibil/CibilConnectionAnimation";
import { CibilScoreGauge } from "@/components/screens/cibil/CibilScoreGauge";
import { CibilScoreDeltaCard } from "@/components/screens/cibil/CibilScoreDeltaCard";
import { CibilInsightsSection } from "@/components/screens/cibil/CibilInsightsSection";
import { CibilEducationalCard } from "@/components/screens/cibil/CibilEducationalCard";
import { CibilReportModal } from "@/components/screens/cibil/CibilReportModal";
import { CibilRaiseIssueModal } from "@/components/screens/cibil/CibilRaiseIssueModal";

export default function CibilScoreScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const user = useAuthStore((s) => s.authenticatedUser);
  const customer = useAuthStore((s) => s.customer);
  const userName = customer?.name || user?.name || "Member";

  // Screen State
  const [screenState, setScreenState] = useState<CibilScreenState>("CONNECTING");
  const [connectionStage, setConnectionStage] = useState<"connecting" | "fetching">("connecting");
  const [scoreData, setScoreData] = useState<CibilScoreResponse | null>(null);
  const [errorMessage, setErrorMessage] = useState<string>("");

  // Modals
  const [isReportModalVisible, setIsReportModalVisible] = useState(false);
  const [isIssueModalVisible, setIsIssueModalVisible] = useState(false);

  const loadScore = useCallback(async (options?: { simulateError?: boolean }) => {
    try {
      setScreenState("CONNECTING");
      setConnectionStage("connecting");
      setErrorMessage("");

      // Stage 1: CIBIL to Finsolz Connection Animation
      await new Promise((resolve) => setTimeout(resolve, 1400));
      setConnectionStage("fetching");

      // Stage 2: Fetch score from provider
      const response = await cibilService.fetchCreditScore(options);
      setScoreData(response);

      if (!response.hasCreditHistory) {
        setScreenState("NO_HISTORY");
      } else if (response.isFirstTimeCheck) {
        setScreenState("FIRST_TIME");
      } else if (!response.fullReportAvailable) {
        setScreenState("REPORT_UNAVAILABLE");
      } else {
        setScreenState("SUCCESS");
      }
    } catch (error: any) {
      setErrorMessage(
        error?.message || "Failed to retrieve CIBIL score. Please check your connection and retry."
      );
      setScreenState("ERROR");
    }
  }, []);

  useEffect(() => {
    loadScore();
  }, [loadScore]);

  useFocusEffect(
    useCallback(() => {
      const onBackPress = () => {
        handleBack();
        return true;
      };
      const sub = BackHandler.addEventListener("hardwareBackPress", onBackPress);
      return () => sub.remove();
    }, [])
  );

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/(main)/home");
    }
  };

  const handleOpenSupport = () => {
    router.push("/chat/support");
  };

  // ── Render Connecting / Fetching State (States A & B) ─────────────────────
  if (screenState === "CONNECTING" || screenState === "FETCHING") {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <FocusAwareStatusBar barStyle="dark-content" />
        <CibilConnectionAnimation currentStage={connectionStage} />
      </View>
    );
  }

  // ── Render Main Dashboard ─────────────────────────────────────────────────
  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <FocusAwareStatusBar barStyle="dark-content" />

      {/* Header Bar */}
      <View style={styles.headerBar}>
        <TouchableOpacity
          onPress={handleBack}
          style={styles.backBtn}
          accessibilityRole="button"
          accessibilityLabel="Back to Home"
          hitSlop={8}
        >
          <Ionicons name="chevron-back" size={22} color="#0F172A" />
        </TouchableOpacity>

        <Text style={styles.headerTitle}>CIBIL Score</Text>

        <TouchableOpacity
          onPress={() => loadScore()}
          style={styles.backBtn}
          accessibilityRole="button"
          accessibilityLabel="Refresh"
          hitSlop={8}
        >
          <Ionicons name="refresh-outline" size={18} color="#0F172A" />
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: insets.bottom + 24 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* State F: Error with Retry */}
        {screenState === "ERROR" && (
          <Animated.View entering={FadeIn.duration(400)} style={styles.errorCard}>
            <View style={styles.errorIconBox}>
              <Ionicons name="cloud-offline-outline" size={28} color="#DC2626" />
            </View>
            <Text style={styles.errorTitle}>Handshake Failed</Text>
            <Text style={styles.errorDesc}>{errorMessage}</Text>
            <TouchableOpacity
              activeOpacity={0.88}
              onPress={() => loadScore()}
              style={styles.retryBtn}
            >
              <Ionicons name="refresh" size={16} color="#FFFFFF" />
              <Text style={styles.retryBtnText}>Retry Connection</Text>
            </TouchableOpacity>
          </Animated.View>
        )}

        {/* State E: No Credit History */}
        {screenState === "NO_HISTORY" && (
          <Animated.View entering={FadeIn.duration(400)} style={styles.noHistoryCard}>
            <View style={styles.noHistoryIconBox}>
              <Ionicons name="document-text-outline" size={28} color="#2563EB" />
            </View>
            <Text style={styles.noHistoryTitle}>No Credit History Found</Text>
            <Text style={styles.noHistoryDesc}>
              You do not have sufficient credit history recorded with TransUnion CIBIL
              yet. As you apply for loans or credit cards, your credit file will establish.
            </Text>
          </Animated.View>
        )}

        {/* States C, D, G: Score Dashboard Available */}
        {scoreData && scoreData.hasCreditHistory && (
          <Animated.View entering={FadeIn.duration(450)}>
            {/* Animated Semicircular Gauge (Section 4) */}
            <CibilScoreGauge
              score={scoreData.score}
              minScore={scoreData.minScore}
              maxScore={scoreData.maxScore}
              lastUpdatedDate={scoreData.lastUpdatedDate}
              nextReportDate={scoreData.nextReportDate}
            />

            {/* Score Increase / Decrease Delta Card (Section 5) */}
            <CibilScoreDeltaCard
              scoreDelta={scoreData.scoreDelta}
              previousScore={scoreData.previousScore}
            />

            {/* Credit Score Insights Section (Section 6) */}
            <CibilInsightsSection
              userName={userName}
              insights={scoreData.insights}
              onSelectInsight={() => setIsReportModalVisible(true)}
            />

            {/* Action Buttons: View Full Report & Raise Issue */}
            <View style={styles.actionSection}>
              {/* Section 7: View Full Report Button */}
              <TouchableOpacity
                activeOpacity={0.88}
                onPress={() => setIsReportModalVisible(true)}
                style={styles.viewReportBtn}
                accessibilityRole="button"
                accessibilityLabel="View Full Report"
              >
                <Text style={styles.viewReportBtnText}>View Full Report</Text>
                <Ionicons name="arrow-forward" size={16} color="#FFFFFF" />
              </TouchableOpacity>

              {/* Section 8: Educational Card */}
              <CibilEducationalCard />

              {/* Section 9: Raise an Issue Section */}
              <View style={styles.raiseIssueRow}>
                <Text style={styles.raiseIssueText}>
                  Issue with your CIBIL Score?{" "}
                </Text>
                <TouchableOpacity
                  onPress={() => setIsIssueModalVisible(true)}
                  hitSlop={6}
                >
                  <Text style={styles.raiseIssueLink}>Raise an issue</Text>
                </TouchableOpacity>
              </View>
            </View>
          </Animated.View>
        )}
      </ScrollView>

      {/* Full Report Modal (Section 7) */}
      <CibilReportModal
        visible={isReportModalVisible}
        onClose={() => setIsReportModalVisible(false)}
        reportData={scoreData?.fullReport}
        isReportAvailable={scoreData?.fullReportAvailable ?? false}
      />

      {/* Raise Issue Modal (Section 9) */}
      <CibilRaiseIssueModal
        visible={isIssueModalVisible}
        onClose={() => setIsIssueModalVisible(false)}
        onNavigateSupport={handleOpenSupport}
      />
    </View>
  );
}
