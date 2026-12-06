import React from "react";
import {
  View,
  Text,
  Modal,
  ScrollView,
  TouchableOpacity,
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { CibilFullReportData } from "@/types/cibil.types";
import { styles } from "@/styles/components/cibil/cibilReportModal.styles";

interface CibilReportModalProps {
  visible: boolean;
  onClose: () => void;
  reportData?: CibilFullReportData;
  isReportAvailable: boolean;
}

export function CibilReportModal({
  visible,
  onClose,
  reportData,
  isReportAvailable,
}: CibilReportModalProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.modalSheet}>
          {/* Top Drag Indicator */}
          <View style={styles.dragHandle} />

          {/* Modal Header */}
          <View style={styles.headerRow}>
            <View style={styles.titleGroup}>
              <Text style={styles.modalTitle}>CIBIL Credit Report</Text>
              <Text style={styles.modalSubtitle}>
                {reportData?.panMasked
                  ? `PAN: ${reportData.panMasked} • Generated ${reportData.generatedDate}`
                  : "Verified bureau statement"}
              </Text>
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={styles.closeBtn}
              accessibilityRole="button"
              accessibilityLabel="Close report"
            >
              <Ionicons name="close" size={20} color="#0F172A" />
            </TouchableOpacity>
          </View>

          {isReportAvailable && reportData ? (
            <ScrollView showsVerticalScrollIndicator={false}>
              {/* Summary Metrics */}
              <View style={styles.summaryGrid}>
                <View style={styles.summaryTile}>
                  <Text style={styles.tileValue}>{reportData.totalAccounts}</Text>
                  <Text style={styles.tileLabel}>Total Accounts</Text>
                </View>
                <View style={styles.summaryTile}>
                  <Text style={[styles.tileValue, { color: "#16A34A" }]}>
                    {reportData.openAccounts}
                  </Text>
                  <Text style={styles.tileLabel}>Active Accounts</Text>
                </View>
                <View style={styles.summaryTile}>
                  <Text style={[styles.tileValue, { color: "#64748B" }]}>
                    {reportData.closedAccounts}
                  </Text>
                  <Text style={styles.tileLabel}>Closed</Text>
                </View>
                <View style={styles.summaryTile}>
                  <Text style={[styles.tileValue, { color: "#2563EB" }]}>
                    {reportData.totalEnquiriesLastYear}
                  </Text>
                  <Text style={styles.tileLabel}>Enquiries</Text>
                </View>
              </View>

              {/* Account Breakdown */}
              <Text style={styles.sectionTitle}>Credit Accounts Breakdown</Text>
              {reportData.accounts?.map((acc, index) => (
                <View key={index} style={styles.accountCard}>
                  <View style={styles.accountHeader}>
                    <Text style={styles.accountType}>{acc.accountType}</Text>
                    <Text style={styles.accountStatus}>{acc.status}</Text>
                  </View>
                  <View style={styles.accountDetails}>
                    <Text style={styles.institution}>
                      {acc.institutionMasked}
                    </Text>
                    <Text style={styles.balance}>Bal: {acc.currentBalance}</Text>
                  </View>
                </View>
              ))}
            </ScrollView>
          ) : (
            /* State: Report Unavailable */
            <View style={styles.unavailableNoticeBox}>
              <Ionicons name="alert-circle" size={32} color="#D97706" />
              <Text style={styles.unavailableTitle}>Detailed Report Unavailable</Text>
              <Text style={styles.unavailableDesc}>
                Your overall CIBIL score is active, but the granular account-level
                breakdown is temporarily undergoing maintenance with the bureau provider.
              </Text>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}
