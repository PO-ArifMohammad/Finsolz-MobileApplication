import React, { useState, useMemo } from "react";
import { View, Text } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useTheme } from "@/shared/hooks/useTheme";
import { BrandColors } from "@/shared/theme";
import { ComplianceFormData } from "@/modules/gst/validation/complianceSchema";
import {
  GstReviewUploadedDocsCard,
  GstReviewUploadedDocItem,
  GstReviewEditButton,
} from "@/modules/gst/components/common";
import { GstViewDocumentModal } from "@/modules/gst/components/GstDocumentCard";
import { styles } from "./GstComplianceReviewStep.styles";

export interface GstComplianceReviewStepProps {
  formData: ComplianceFormData;
  dbData?: any;
  complianceId?: string | null;
  onEditStep: (section?: string) => void;
}

interface ReviewRowProps {
  label: string;
  value: string;
  isDark: boolean;
  multiline?: boolean;
  isMissing?: boolean;
}

const ReviewRow: React.FC<ReviewRowProps> = ({ label, value, isDark, multiline = false, isMissing = false }) => (
  <View style={styles.row}>
    <Text style={[styles.label, isDark && styles.labelDark]}>{label}</Text>
    <Text
      style={[styles.value, isDark && styles.valueDark, multiline && styles.valueMultiline, isMissing && styles.valueMissing]}
      numberOfLines={multiline ? undefined : 1}
    >
      {value || "-"}
    </Text>
  </View>
);

export const formatGstr2bReference = (formDataVal?: string | null, dbDataVal?: string | null): string => {
  const cleanForm = typeof formDataVal === "string" ? formDataVal.trim() : "";
  const cleanDb = typeof dbDataVal === "string" ? dbDataVal.trim() : "";

  const isValidValue = (v: string): boolean => {
    if (!v) return false;
    const upper = v.toUpperCase();
    return upper !== "NOT_SPECIFIED" && upper !== "NOT_PROVIDED" && upper !== "NOT SPECIFIED" && upper !== "NOT PROVIDED";
  };

  if (isValidValue(cleanForm)) return cleanForm;
  if (isValidValue(cleanDb)) return cleanDb;
  return "Not Provided";
};

export const GstComplianceReviewStep: React.FC<GstComplianceReviewStepProps> = ({
  formData,
  dbData,
  complianceId,
  onEditStep,
}) => {
  const { isDark } = useTheme();
  const [previewDoc, setPreviewDoc] = useState<GstReviewUploadedDocItem | null>(null);

  const displayRequestType = formData.requestType
    ? formData.requestType
    : dbData?.requestType === "RECONCILIATION_SUPPORT"
    ? "Reconciliation Support"
    : dbData?.requestType === "NOTICE_RESPONSE"
    ? "Notice Response"
    : dbData?.requestType || "";

  const isRecon = displayRequestType === "Reconciliation Support";

  const uploadedDocItems: GstReviewUploadedDocItem[] = useMemo(() => {
    const list: GstReviewUploadedDocItem[] = [];
    if (isRecon) {
      if (formData.purchaseDoc?.uri) {
        list.push({
          id: "purchase-doc",
          name: "Purchase Register",
          fileUri: formData.purchaseDoc.uri,
          fileName: formData.purchaseDoc.name,
          fileSize: formData.purchaseDoc.sizeFormatted,
          mimeType: formData.purchaseDoc.mimeType,
        });
      }
      if (formData.salesDoc?.uri) {
        list.push({
          id: "sales-doc",
          name: "Sales Register / Additional Reconciliation Data",
          fileUri: formData.salesDoc.uri,
          fileName: formData.salesDoc.name,
          fileSize: formData.salesDoc.sizeFormatted,
          mimeType: formData.salesDoc.mimeType,
        });
      }
    } else {
      if (formData.noticeDoc?.uri) {
        list.push({
          id: "notice-doc",
          name: "Department Notice / Order Document",
          fileUri: formData.noticeDoc.uri,
          fileName: formData.noticeDoc.name,
          fileSize: formData.noticeDoc.sizeFormatted,
          mimeType: formData.noticeDoc.mimeType,
        });
      }
    }
    return list;
  }, [isRecon, formData.purchaseDoc, formData.salesDoc, formData.noticeDoc]);

  const renderEditButton = (section?: string) => (
    <GstReviewEditButton onPress={() => onEditStep(section)} />
  );

  const gstr2bDisplay = formatGstr2bReference(formData.gstr2bRef, dbData?.gstr2bNumber);

  return (
    <View style={styles.container}>
      {/* 2. Request Overview Card */}
      <View style={[styles.card, isDark ? styles.cardDark : styles.cardLight]}>
        <View style={styles.cardHeaderRow}>
          <Text style={[styles.cardTitle, isDark && styles.cardTitleDark]}>
            Request & Filing Details
          </Text>
          {renderEditButton("details")}
        </View>
        <View style={[styles.divider, isDark && styles.dividerDark]} />

        <ReviewRow label="GSTIN" value={formData.gstin || dbData?.gstin} isDark={isDark} />
        <ReviewRow label="Financial Year" value={formData.financialYear || dbData?.financialYear} isDark={isDark} />
        <ReviewRow label="Request Type" value={displayRequestType} isDark={isDark} />
      </View>

      {/* 3. Section Specific Details Card */}
      <View style={[styles.card, isDark ? styles.cardDark : styles.cardLight]}>
        <View style={styles.cardHeaderRow}>
          <Text style={[styles.cardTitle, isDark && styles.cardTitleDark]}>
            {isRecon ? "Reconciliation Parameters" : "Notice Details"}
          </Text>
          {renderEditButton(isRecon ? "recon" : "notice")}
        </View>
        <View style={[styles.divider, isDark && styles.dividerDark]} />

        {isRecon ? (
          <>
            <ReviewRow label="GSTR-2B Ref / Period" value={gstr2bDisplay} isDark={isDark} />
            <ReviewRow label="Remarks" value={formData.reconciliationRemarks || dbData?.message || "None"} isDark={isDark} multiline />
          </>
        ) : (
          <>
            <ReviewRow label="Notice / Order No." value={formData.noticeNumber || dbData?.noticeNumber} isDark={isDark} />
            <ReviewRow label="Notice Issue Date" value={formData.noticeIssueDate || dbData?.noticeIssueDate} isDark={isDark} />
            <ReviewRow label="Reply Due Date" value={formData.replyDueDate || dbData?.replyDueDate} isDark={isDark} />
            <ReviewRow label="Remarks / Grounds" value={formData.noticeRemarks || dbData?.message || "None"} isDark={isDark} multiline />
          </>
        )}
      </View>

      {/* 4. Uploaded Documents Card */}
      <GstReviewUploadedDocsCard
        documents={uploadedDocItems}
        onEdit={() => onEditStep("docs")}
        onPreviewDoc={(item) => setPreviewDoc(item)}
        emptyText="No documents uploaded"
      />

      {/* In-App Document Preview Modal */}
      <GstViewDocumentModal
        visible={Boolean(previewDoc)}
        title={previewDoc?.name || "Document Preview"}
        fileUri={previewDoc?.fileUri}
        fileName={previewDoc?.fileName || previewDoc?.name}
        fileSize={previewDoc?.fileSize}
        fileTypeLabel={
          previewDoc?.fileTypeLabel ||
          previewDoc?.fileName?.split(".").pop()?.toUpperCase()
        }
        mimeType={previewDoc?.mimeType}
        onClose={() => setPreviewDoc(null)}
      />
    </View>
  );
};

export default GstComplianceReviewStep;
