import React, { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { BrandColors } from "@/shared/theme";
import { GstViewDocumentModal } from "@/modules/gst/components/GstDocumentCard";
import {
  ItrFilingFormData,
  ItrDocumentItem,
  MissingInfoItem,
} from "../../types/itrFiling.types";
import { MissingInfoBanner } from "../../../components/MissingInfoBanner";
import { styles } from "./Step5TaxSummaryReview.styles";
import {
  buildIncomeSummaryRows,
  computeMissingRequiredDocs,
  computeMissingInfoItems,
  formatFilingTypeLabel,
} from "./Step5IncomeBreakdownHelper";

interface Step5TaxSummaryReviewProps {
  formData: ItrFilingFormData;
  isSubmitting: boolean;
  onEditStep: (stepIndex: number, section?: string) => void;
  onToggleDeclaration: (accepted: boolean) => void;
  onSubmit: () => void;
}

export const Step5TaxSummaryReview: React.FC<Step5TaxSummaryReviewProps> = ({
  formData,
  isSubmitting,
  onEditStep,
  onToggleDeclaration,
  onSubmit,
}) => {
  const {
    personalInfo,
    bankDetails,
    incomeSources,
    determinedForm,
    documents,
    declarationAccepted,
  } = formData;

  const [previewDoc, setPreviewDoc] = useState<ItrDocumentItem | null>(null);

  const verifiedOrUploadedDocs = documents.filter(
    (d) => (d.fileUri || d.isProfileVerified) && d.tier !== "NOT_REQUIRED"
  );

  const missingRequiredDocs = computeMissingRequiredDocs(documents);
  const missingItems: MissingInfoItem[] = computeMissingInfoItems(missingRequiredDocs);

  const handleSubmitPress = () => {
    if (missingRequiredDocs.length > 0) {
      const missingNames = missingRequiredDocs.map((d) => `• ${d.name}`).join("\n");
      Alert.alert("Required Documents Missing", `Please upload before submitting:\n\n${missingNames}`);
      return;
    }
    if (!declarationAccepted) {
      Alert.alert("Declaration Required", "Please accept the declaration before submitting.");
      return;
    }
    onSubmit();
  };

  const maskedBankNumber = bankDetails.accountNumber
    ? `•••• ${bankDetails.accountNumber.slice(-4)}`
    : "";

  const summaryIncomeRows = buildIncomeSummaryRows(formData);
  const visibleIncomeRows = summaryIncomeRows.filter((r) => r.visible);
  const filingTypeText = formatFilingTypeLabel(personalInfo.filingType);

  return (
    <View style={styles.container}>
      {/* Top Banner */}
      <View style={styles.bannerCard}>
        <Ionicons name="shield-checkmark" size={24} color="#059669" />
        <View style={styles.bannerTextCol}>
          <Text style={styles.bannerTitle}>Review Your ITR Application</Text>
          <Text style={styles.bannerSubtitle}>
            Review your declared income, refund bank account, and documents before submitting for CA review.
          </Text>
        </View>
      </View>

      {/* Actionable Missing Information Banner */}
      {missingItems.length > 0 && (
        <MissingInfoBanner items={missingItems} onResolve={onEditStep} />
      )}

      {/* 1. Filing & Taxpayer Details Card */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={styles.cardHeaderLeft}>
            <Ionicons name="person-outline" size={18} color="#083B75" />
            <Text style={styles.cardHeaderTitle}>Filing & Taxpayer Details</Text>
          </View>
          <TouchableOpacity
            style={styles.editLink}
            activeOpacity={0.7}
            onPress={() => onEditStep(0)}
            accessibilityRole="button"
            accessibilityLabel="Edit Filing & Taxpayer Details"
          >
            <Ionicons name="pencil" size={13} color={BrandColors.PRIMARY_ORANGE} />
            <Text style={styles.editLinkText}>Edit</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>Assessment Year</Text>
          <Text style={styles.detailValueBold}>AY {personalInfo.assessmentYear || "2026-27"}</Text>
        </View>

        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>Return Type</Text>
          <Text style={styles.detailValueBold}>{filingTypeText}</Text>
        </View>

        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>Applicable Form</Text>
          <Text style={styles.detailValueBold}>{determinedForm.form || "ITR-1 (Sahaj)"}</Text>
        </View>

        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>Full Name</Text>
          <Text style={styles.detailValue}>{personalInfo.name || "Client"}</Text>
        </View>

        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>PAN Number</Text>
          <Text style={styles.detailValue}>{personalInfo.pan || "Not provided"}</Text>
        </View>

        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>Residential Status</Text>
          <Text style={styles.detailValue}>{personalInfo.residentialStatus || "Resident"}</Text>
        </View>
      </View>

      {/* 2. Declared Income Breakdown Card */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={styles.cardHeaderLeft}>
            <Ionicons name="wallet-outline" size={18} color="#083B75" />
            <Text style={styles.cardHeaderTitle}>Declared Income Breakdown</Text>
          </View>
          <TouchableOpacity
            style={styles.editLink}
            activeOpacity={0.7}
            onPress={() => onEditStep(1)}
            accessibilityRole="button"
            accessibilityLabel="Edit Declared Income Breakdown"
          >
            <Ionicons name="pencil" size={13} color={BrandColors.PRIMARY_ORANGE} />
            <Text style={styles.editLinkText}>Edit</Text>
          </TouchableOpacity>
        </View>

        {visibleIncomeRows.length > 0 ? (
          <View style={styles.reconciliationTable}>
            {visibleIncomeRows.map((row) => (
              <View key={row.id}>
              <View style={styles.reconciliationRow}>
                <View style={styles.reconciliationColLeft}>
                  <Text style={styles.reconciliationTitle}>{row.title}</Text>
                  <Text style={styles.reconciliationSub}>{row.sub}</Text>
                </View>

                <View style={styles.reconciliationColRight}>
                  {row.amount && (
                    <Text style={styles.reconciliationAmount}>{row.amount}</Text>
                  )}
                  <View
                    style={
                      row.tagType === "verified"
                        ? styles.tagVerified
                        : row.tagType === "warning"
                        ? styles.tagWarning
                        : styles.tagImported
                    }
                  >
                    <Ionicons
                      name={
                        row.tagType === "verified"
                          ? "checkmark-circle"
                          : row.tagType === "warning"
                          ? "alert-circle"
                          : "document-text"
                      }
                      size={11}
                      color={
                        row.tagType === "verified"
                          ? "#166534"
                          : row.tagType === "warning"
                          ? "#B45309"
                          : "#083B75"
                      }
                    />
                    <Text
                      style={
                        row.tagType === "verified"
                          ? styles.tagVerifiedText
                          : row.tagType === "warning"
                          ? styles.tagWarningText
                          : styles.tagImportedText
                      }
                    >
                      {row.tagText}
                    </Text>
                  </View>
                </View>
              </View>
              {row.details.length > 0 && (
                <View style={styles.incomeDetailBlock}>
                  {row.details.map((d) => (
                    <View key={d.label} style={styles.incomeDetailRow}>
                      <Text style={styles.incomeDetailLabel}>{d.label}</Text>
                      <Text style={styles.incomeDetailValue}>{d.value}</Text>
                    </View>
                  ))}
                </View>
              )}
              </View>
            ))}
          </View>
        ) : (
          <View style={styles.emptyDocsBox}>
            <Text style={styles.emptyDocsText}>No income sources declared yet</Text>
          </View>
        )}
      </View>

      {/* 3. Refund Bank Account Details Card */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={styles.cardHeaderLeft}>
            <Ionicons name="card-outline" size={18} color="#083B75" />
            <Text style={styles.cardHeaderTitle}>Refund Bank Account</Text>
          </View>
          <TouchableOpacity
            style={styles.editLink}
            activeOpacity={0.7}
            onPress={() => onEditStep(0, "bank")}
            accessibilityRole="button"
            accessibilityLabel="Edit Refund Bank Account"
          >
            <Ionicons name="pencil" size={13} color={BrandColors.PRIMARY_ORANGE} />
            <Text style={styles.editLinkText}>Edit</Text>
          </TouchableOpacity>
        </View>

        {bankDetails.bankName ? (
          <View style={styles.bankInfoCard}>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Bank Name</Text>
              <Text style={styles.detailValueBold}>{bankDetails.bankName}</Text>
            </View>

            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Account Number</Text>
              <Text style={styles.detailValue}>{maskedBankNumber}</Text>
            </View>

            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>IFSC Code</Text>
              <Text style={styles.detailValue}>{bankDetails.ifscCode || "Not provided"}</Text>
            </View>

            <View style={styles.bankBadgeRow}>
              <View style={styles.primaryRefundBadge}>
                <Ionicons name="checkmark-circle" size={12} color="#166534" />
                <Text style={styles.primaryRefundBadgeText}>
                  Primary Account for Income Tax Refund
                </Text>
              </View>
            </View>
          </View>
        ) : (
          <View style={styles.emptyDocsBox}>
            <Text style={styles.emptyDocsText}>No refund bank account selected</Text>
          </View>
        )}
      </View>

      {/* 4. Uploaded & Verified Documents Card */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={styles.cardHeaderLeft}>
            <Text style={styles.cardHeaderTitle}>Uploaded Documents</Text>
          </View>
          <TouchableOpacity
            style={styles.editLink}
            activeOpacity={0.7}
            onPress={() => onEditStep(2)}
            accessibilityRole="button"
            accessibilityLabel="Edit Uploaded Documents"
          >
            <Ionicons name="pencil" size={13} color={BrandColors.PRIMARY_ORANGE} />
            <Text style={styles.editLinkText}>Edit</Text>
          </TouchableOpacity>
        </View>

        {verifiedOrUploadedDocs.length > 0 ? (
          <View style={styles.uploadedList}>
            {verifiedOrUploadedDocs.map((doc) => (
              <View key={doc.id} style={styles.uploadedItemRow}>
                <View style={styles.docCheckIcon}>
                  <Ionicons name="checkmark-circle" size={18} color="#059669" />
                </View>
                <View style={styles.docNameCol}>
                  <Text style={styles.docItemName} numberOfLines={1}>{doc.name}</Text>
                </View>
                <TouchableOpacity
                  style={styles.eyeIconBox}
                  activeOpacity={0.7}
                  onPress={() => setPreviewDoc(doc)}
                  accessibilityRole="button"
                  accessibilityLabel={`Preview ${doc.name}`}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Ionicons
                    name="eye-outline"
                    size={18}
                    color={BrandColors.PRIMARY_BLUE}
                  />
                </TouchableOpacity>
              </View>
            ))}
          </View>
        ) : (
          <View style={styles.emptyDocsBox}>
            <Text style={styles.emptyDocsText}>No documents uploaded yet</Text>
          </View>
        )}
      </View>

      {/* 5. Declaration Checkbox */}
      <TouchableOpacity
        activeOpacity={0.8}
        style={styles.declarationBox}
        onPress={() => onToggleDeclaration(!declarationAccepted)}
      >
        <Ionicons
          name={declarationAccepted ? "checkbox" : "square-outline"}
          size={22}
          color={declarationAccepted ? BrandColors.PRIMARY_ORANGE : "#64748B"}
        />
        <Text style={styles.declarationText}>
          I confirm that the income details, refund bank account, and documents provided are correct and complete to the best of my knowledge.
        </Text>
      </TouchableOpacity>

      {/* Submit Button */}
      <TouchableOpacity
        activeOpacity={0.85}
        disabled={isSubmitting}
        style={[styles.submitButton, isSubmitting && styles.submitButtonDisabled]}
        onPress={handleSubmitPress}
      >
        {isSubmitting ? (
          <ActivityIndicator size="small" color="#FFFFFF" />
        ) : (
          <>
            <Ionicons name="paper-plane-outline" size={18} color="#FFFFFF" />
            <Text style={styles.submitButtonText}>Submit for CA Review</Text>
          </>
        )}
      </TouchableOpacity>
      {/* Full-Screen Document Preview Modal */}
      <GstViewDocumentModal
        visible={Boolean(previewDoc)}
        title={previewDoc?.name || "Document Preview"}
        fileUri={previewDoc?.fileUri}
        fileName={previewDoc?.fileName}
        fileSize={previewDoc?.fileSize}
        fileTypeLabel={
          (previewDoc as unknown as Record<string, unknown>)?.fileTypeLabel as string | undefined ||
          previewDoc?.fileName?.split(".").pop()?.toUpperCase()
        }
        mimeType={previewDoc?.mimeType}
        onClose={() => setPreviewDoc(null)}
      />
    </View>
  );
};
