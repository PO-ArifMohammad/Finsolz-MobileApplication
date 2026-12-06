import React, { useState } from "react";
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  Alert,
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { styles } from "@/styles/components/cibil/cibilRaiseIssue.styles";

interface CibilRaiseIssueModalProps {
  visible: boolean;
  onClose: () => void;
  onNavigateSupport?: () => void;
}

const ISSUE_TYPES = [
  {
    id: "account_mismatch",
    title: "Incorrect Account / Loan Entry",
    description: "An account on this report does not belong to me.",
    icon: "warning-outline",
  },
  {
    id: "payment_status",
    title: "Payment Status Discrepancy",
    description: "An overdue or delayed flag shown incorrectly.",
    icon: "cash-outline",
  },
  {
    id: "personal_details",
    title: "Personal / PAN Details Error",
    description: "Name, PAN or address records need correction.",
    icon: "person-outline",
  },
];

export function CibilRaiseIssueModal({
  visible,
  onClose,
  onNavigateSupport,
}: CibilRaiseIssueModalProps) {
  const [selectedId, setSelectedId] = useState<string>("account_mismatch");

  const handleSubmit = () => {
    onClose();
    Alert.alert(
      "Issue Ticket Created",
      "Your dispute has been logged. Our Finsolz credit compliance desk will review with TransUnion bureau records and assist you via support chat.",
      [
        {
          text: "Open Chat",
          onPress: () => onNavigateSupport && onNavigateSupport(),
        },
        { text: "Done", style: "cancel" },
      ]
    );
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.modalSheet}>
          <View style={styles.dragHandle} />

          <View style={styles.headerRow}>
            <View style={styles.titleGroup}>
              <Text style={styles.modalTitle}>Raise a Bureau Dispute</Text>
              <Text style={styles.modalSubtitle}>
                Select the issue category to request a bureau correction
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={20} color="#0F172A" />
            </TouchableOpacity>
          </View>

          <View style={styles.optionsList}>
            {ISSUE_TYPES.map((item) => {
              const isSelected = selectedId === item.id;
              return (
                <TouchableOpacity
                  key={item.id}
                  activeOpacity={0.85}
                  onPress={() => setSelectedId(item.id)}
                  style={[
                    styles.issueOption,
                    isSelected && styles.issueOptionSelected,
                  ]}
                >
                  <Ionicons
                    name={item.icon as any}
                    size={22}
                    color={isSelected ? "#2563EB" : "#64748B"}
                  />
                  <View style={styles.issueTextWrap}>
                    <Text
                      style={[
                        styles.issueTitle,
                        isSelected && { color: "#1D4ED8" },
                      ]}
                    >
                      {item.title}
                    </Text>
                    <Text style={styles.issueDesc}>{item.description}</Text>
                  </View>
                  <Ionicons
                    name={
                      isSelected
                        ? "radio-button-on"
                        : "radio-button-off"
                    }
                    size={20}
                    color={isSelected ? "#2563EB" : "#CBD5E1"}
                  />
                </TouchableOpacity>
              );
            })}
          </View>

          <TouchableOpacity
            activeOpacity={0.88}
            onPress={handleSubmit}
            style={styles.submitButton}
          >
            <Text style={styles.submitButtonText}>Submit Dispute Request</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}
