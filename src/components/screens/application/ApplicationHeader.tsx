import React from "react";
import { View, Text, TouchableOpacity } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { styles } from "@/styles/app/application/[id].styles";

export type DetailTab = "OVERVIEW" | "STATUS" | "CHAT";

export const TABS: { id: DetailTab; label: string }[] = [
  { id: "OVERVIEW", label: "Overview" },
  { id: "STATUS", label: "Status" },
  { id: "CHAT", label: "Chat with CA" },
];

export const GST_CERTIFICATE_TABS: { id: DetailTab; label: string }[] = [
  { id: "OVERVIEW", label: "Overview" },
  { id: "CHAT", label: "Chat with Manager" },
];

interface ApplicationHeaderProps {
  topInset: number;
  serviceName: string;
  activeTab: DetailTab;
  setActiveTab: (tab: DetailTab) => void;
  onBack: () => void;
  onSettings?: () => void;
  isGstCertificate?: boolean;
}

export function ApplicationHeader({
  topInset,
  serviceName,
  activeTab,
  setActiveTab,
  onBack,
  isGstCertificate = false,
}: ApplicationHeaderProps) {
  const visibleTabs = isGstCertificate ? GST_CERTIFICATE_TABS : TABS;

  return (
    <>
      {/* ── Navy Blue Header with Application Details & Selected Application Name ── */}
      <View style={[styles.navyHeader, { paddingTop: topInset + 8 }]}>
        <View style={styles.topNavRow}>
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={onBack}
            style={styles.backButton}
            accessibilityRole="button"
            accessibilityLabel="Back"
          >
            <Ionicons name="arrow-back" size={22} color="#FFFFFF" />
          </TouchableOpacity>

          <View style={styles.headerTitleWrap}>
            <Text style={styles.navTitle}>Application Details</Text>
          </View>

          <View style={styles.navSpacer} />
        </View>

        <View style={styles.headerTextWrap}>
          <Text style={styles.navAppName}>
            {serviceName}
          </Text>
        </View>
      </View>

      {/* ── Evenly spaced top tabs so Status stays dead-center between Overview and Chat ── */}
      <View style={styles.tabsContainer}>
        <View style={styles.tabsScrollContent}>
          {visibleTabs.map((tab, index) => {
            const isActive = activeTab === tab.id;
            const slotAlignment =
              index === 0
                ? styles.tabSlotLeft
                : index === visibleTabs.length - 1
                  ? styles.tabSlotRight
                  : styles.tabSlotCenter;
            return (
              <TouchableOpacity
                key={tab.id}
                activeOpacity={0.75}
                onPress={() => setActiveTab(tab.id)}
                style={[styles.tabItem, slotAlignment]}
                accessibilityRole="tab"
                accessibilityState={{ selected: isActive }}
              >
                <View style={styles.tabInner}>
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.tabLabel,
                      {
                        color: isActive ? "#EA580C" : "#64748B",
                        fontWeight: isActive ? "700" : "500",
                      },
                    ]}
                  >
                    {tab.label}
                  </Text>
                  <View
                    style={
                      isActive
                        ? styles.activeTabIndicator
                        : styles.inactiveTabIndicator
                    }
                  />
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    </>
  );
}
