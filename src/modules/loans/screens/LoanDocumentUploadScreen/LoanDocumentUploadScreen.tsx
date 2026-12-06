import React, { useCallback, useMemo } from "react";
import { getContinueLabel, CONTINUE_TO_REVIEW_LABEL } from "../../constants/continueLabels";
import { resolveLoanDocumentRequirements } from "../../constants/loanDocumentResolver";
import { ActivityIndicator, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { BrandColors } from "@/shared/theme";
import {
  KeyboardAwareScrollView,
} from "@/shared/components/KeyboardAwareFormLayout";
import { KeyboardStickyFooter } from "@/shared/components/KeyboardStickyFooter";
import { LoanFlowHeader } from "../../components/LoanFlowHeader";
import { GstDocumentCard } from "@/modules/gst/components/GstDocumentCard";
import { useLoansStore } from "../../store/loansStore";
import { useLoanDocumentUpload } from "../../hooks/useLoanDocumentUpload";
import { getLoanFlowTotalSteps } from "../../constants/loanFlow";
import { getLoanDocumentProgress } from "../../validation/loanDocumentsValidation";
import { formatFileSize } from "../../utils/formatFileSize";
import { DocumentProgressSummary } from "../../components/DocumentProgressSummary";
import type { LoanDocumentRequirement } from "../../types/loanReview.types";
import { styles } from "./LoanDocumentUploadScreen.styles";

interface LoanDocumentUploadScreenProps {
  onBackToBusinessDetails: () => void;
  /** Called once every required document is uploaded; leads to Review. */
  onContinue: () => void;
  /** Opened from Review → Edit: no back button, "Update & Continue". */
  isEditMode?: boolean;
  /** Reached again with Back after being completed once: "Update & Continue", back stays. */
  isRevisit?: boolean;
}

export const LoanDocumentUploadScreen: React.FC<LoanDocumentUploadScreenProps> = ({
  onBackToBusinessDetails,
  onContinue,
  isEditMode = false,
  isRevisit = false,
}) => {
  const insets = useSafeAreaInsets();
  const selectedCategory = useLoansStore((state) => state.selectedCategory);
  const businessFormData = useLoansStore((state) => state.businessFormData);
  const personalFormData = useLoansStore((state) => state.personalFormData);
  const homeLoanFormData = useLoansStore((state) => state.homeLoanFormData);
  const propertyFormData = useLoansStore((state) => state.propertyFormData);
  const vehicleFormData = useLoansStore((state) => state.vehicleFormData);
  const machineryFormData = useLoansStore((state) => state.machineryFormData);
  const msmeFormData = useLoansStore((state) => state.msmeFormData);
  const projectFinanceFormData = useLoansStore((state) => state.projectFinanceFormData);
  const isPropertyLoan =
    selectedCategory?.id === "home-loan" ||
    selectedCategory?.id === "property-loan";
  const isSavingDraft = useLoansStore((state) => state.isSavingDraft);

  const requirements = useMemo(
    () =>
      resolveLoanDocumentRequirements({
        categoryId: selectedCategory?.id,
        businessFormData,
        personalFormData,
        homeLoanFormData,
        propertyFormData,
        vehicleFormData,
        machineryFormData,
        msmeFormData,
        projectFinanceFormData,
      }),
    [
      selectedCategory?.id,
      businessFormData,
      personalFormData,
      homeLoanFormData,
      propertyFormData,
      vehicleFormData,
      machineryFormData,
      msmeFormData,
      projectFinanceFormData,
    ]
  );
  const upload = useLoanDocumentUpload(requirements);
  const progress = useMemo(
    () => getLoanDocumentProgress(requirements, upload.uploadedDocuments),
    [requirements, upload.uploadedDocuments]
  );

  const handleContinue = useCallback(() => {
    if (progress.isComplete) onContinue();
  }, [progress.isComplete, onContinue]);

  const required = requirements.filter((req) => req.isMandatory);
  const optional = requirements.filter((req) => !req.isMandatory);

  // The same document card as the Projects and GST screens: upload, view, change and remove.
  const renderCard = (requirement: LoanDocumentRequirement) => {
    const stored = upload.uploadedDocuments[requirement.id];
    return (
      <View key={requirement.id} style={styles.cardGap}>
        <GstDocumentCard
          item={{
            id: requirement.id,
            name: requirement.name,
            subtitle: requirement.description,
            required: requirement.isMandatory,
            fileUri: stored?.fileUri,
            fileName: stored?.fileName,
            fileSize: stored ? formatFileSize(stored.fileSize) : undefined,
            mimeType: stored?.mimeType,
            iconName: requirement.icon,
            iconBg: "#FFF1E8",
            iconColor: BrandColors.PRIMARY_ORANGE,
            errorMessage: upload.errors[requirement.id],
          }}
          maxSizeBytes={requirement.maxSizeBytes}
          onUploadSuccess={(_id, asset) => upload.attachFile(requirement, asset)}
          onUploadError={(_id, message) => upload.reportError(requirement.id, message)}
          onRemove={() => upload.removeDocument(requirement.id)}
        />
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <LoanFlowHeader
        title={isPropertyLoan ? "Upload your documents" : "Upload Documents"}
        currentStep={2}
        totalSteps={
          selectedCategory ? getLoanFlowTotalSteps(selectedCategory.id) : 3
        }
        subtitle={isPropertyLoan ? "Property Documents" : "Documents"}
        isEditMode={isEditMode}
        onBack={onBackToBusinessDetails}
      />

      <KeyboardAwareScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.introBody}>
          Upload clear PDF, JPG or PNG files, up to 10 MB each.
        </Text>

        <DocumentProgressSummary progress={progress} />

        <Text style={styles.groupTitle}>Required documents</Text>
        {required.map(renderCard)}

        {optional.length > 0 ? (
          <>
            <Text style={styles.groupTitle}>Optional documents</Text>
            {optional.map(renderCard)}
          </>
        ) : null}
      </KeyboardAwareScrollView>

      <KeyboardStickyFooter
        style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) + 4 }]}
      >
        {!progress.isComplete ? (
          <Text style={styles.footerHint}>
            Upload the {progress.missingRequiredIds.length} pending required{" "}
            {progress.missingRequiredIds.length === 1 ? "document" : "documents"} to continue.
          </Text>
        ) : null}
        <TouchableOpacity
          style={[
            styles.continueButton,
            (!progress.isComplete || isSavingDraft) && styles.continueButtonDisabled,
          ]}
          disabled={!progress.isComplete || isSavingDraft}
          onPress={handleContinue}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityState={{ disabled: !progress.isComplete || isSavingDraft }}
          accessibilityLabel={
            isEditMode
              ? "Update and return to review"
              : isRevisit
              ? "Update and continue to review"
              : "Continue to review"
          }
        >
          {isSavingDraft ? (
            <ActivityIndicator size="small" color={BrandColors.WHITE} />
          ) : (
            <>
              <Text style={styles.continueText}>
                {getContinueLabel(isEditMode || isRevisit, CONTINUE_TO_REVIEW_LABEL)}
              </Text>
            </>
          )}
        </TouchableOpacity>
      </KeyboardStickyFooter>
    </View>
  );
};

export default LoanDocumentUploadScreen;
