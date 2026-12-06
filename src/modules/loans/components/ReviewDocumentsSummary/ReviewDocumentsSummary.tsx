import React from "react";
import { Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { GstReviewEditButton } from "@/modules/gst/components/common/GstReviewEditButton";
import type { LoanDocumentChecklistItem } from "../../validation/loanDocumentsValidation";
import { styles } from "./ReviewDocumentsSummary.styles";

interface ReviewDocumentsSummaryProps {
  items: LoanDocumentChecklistItem[];
  /** Returns the customer to the document upload screen. */
  onEditDocuments: () => void;
  error?: string;
}

/** Read-only upload status. Uploading, replacing and removing happen on the Documents screen only. */
export const ReviewDocumentsSummary: React.FC<ReviewDocumentsSummaryProps> = ({
  items,
  onEditDocuments,
  error,
}) => {
  const uploaded = items.filter((item) => item.isUploaded);

  return (
    <View style={[styles.card, error ? styles.cardError : null]}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Uploaded Documents</Text>
        <GstReviewEditButton onPress={onEditDocuments} accessibilityLabel="Edit documents" />
      </View>

      {error ? (
        <View style={styles.errorRow}>
          <Ionicons name="alert-circle" size={15} color="#B91C1C" />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      {uploaded.map((item) => (
        <View key={item.id} style={styles.item}>
          <Ionicons name="checkmark-circle" size={18} color="#059669" />
          <Text style={styles.itemName}>{item.name}</Text>
        </View>
      ))}
    </View>
  );
};

export default ReviewDocumentsSummary;
