import React, { useCallback, useRef } from "react";
import { getContinueLabel, CONTINUE_TO_DOCUMENTS_LABEL } from "../../../constants/continueLabels";
import { View, Text, TouchableOpacity, ActivityIndicator } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { KeyboardAwareScrollView } from "@/shared/components/KeyboardAwareFormLayout";
import { FormErrorScrollProvider, useFormErrorScroll } from "@/shared/components/FormErrorScroll";
import { KeyboardStickyFooter } from "@/shared/components/KeyboardStickyFooter";
import { LoanFlowHeader } from "@/modules/loans/components/LoanFlowHeader";
import { useLoansStore } from "@/modules/loans/store/loansStore";
import { LoanTypeSelector } from "../../components/LoanTypeSelector";
import { CommonBusinessProfileSection } from "../../components/CommonBusinessProfileSection";
import { DynamicBusinessLoanSection } from "../../components/DynamicBusinessLoanSection";
import { DynamicWorkingCapitalSection } from "../../components/DynamicWorkingCapitalSection";
import { styles } from "./BusinessLoanScreen.styles";

interface BusinessLoanScreenProps {
  onBackToKyc: () => void;
  onContinue: () => void;
  /** Opened from Review → Edit: no back button, "Update & Continue". */
  isEditMode?: boolean;
  /** Reached again with Back after being completed once: "Update & Continue", back stays. */
  isRevisit?: boolean;
}

export const BusinessLoanScreen: React.FC<BusinessLoanScreenProps> = ({
  onBackToKyc,
  onContinue,
  isEditMode = false,
  isRevisit = false,
}) => {
  const continueLabel = getContinueLabel(
    isEditMode || isRevisit,
    CONTINUE_TO_DOCUMENTS_LABEL
  );
  const insets = useSafeAreaInsets();

  const selectedCategory = useLoansStore((state) => state.selectedCategory);
  const businessFormData = useLoansStore((state) => state.businessFormData);
  const businessErrors = useLoansStore((state) => state.businessErrors);
  const isSavingDraft = useLoansStore((state) => state.isSavingDraft);

  const setLoanType = useLoansStore((state) => state.setLoanType);
  const setBusinessProfileField = useLoansStore(
    (state) => state.setBusinessProfileField
  );
  const setBusinessLoanField = useLoansStore(
    (state) => state.setBusinessLoanField
  );
  const setWorkingCapitalField = useLoansStore(
    (state) => state.setWorkingCapitalField
  );
  const validateBusinessForm = useLoansStore(
    (state) => state.validateBusinessForm
  );
  const validateBusinessField = useLoansStore(
    (state) => state.validateBusinessField
  );
  const { scrollRef, scrollToFirstError, contextValue } = useFormErrorScroll();
  // Blocks a second tap while the first save is still starting.
  const continueInFlight = useRef(false);

  // Continue is always available: tapping it validates every field, shows each problem under
  // its field, and only moves on when the whole form is valid.
  const handleContinuePress = useCallback(async () => {
    if (continueInFlight.current || isSavingDraft) return;
    if (!validateBusinessForm()) {
      // Bring the first field with a problem into view.
      scrollToFirstError(useLoansStore.getState().businessErrors);
      return;
    }
    continueInFlight.current = true;
    try {
      await onContinue();
    } finally {
      continueInFlight.current = false;
    }
  }, [validateBusinessForm, onContinue, isSavingDraft, scrollToFirstError]);

  return (
    <View style={styles.container}>
      <LoanFlowHeader
        title={selectedCategory?.title ?? "Business Loan"}
        currentStep={1}
        totalSteps={3}
        subtitle="Business Details"
        isEditMode={isEditMode}
        onBack={onBackToKyc}
      />

      <KeyboardAwareScrollView
        ref={scrollRef}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <FormErrorScrollProvider value={contextValue}>
        <LoanTypeSelector
          selectedType={businessFormData.loanType}
          onSelectType={setLoanType}
        />

        <CommonBusinessProfileSection
          data={businessFormData.businessProfile}
          errors={businessErrors}
          onChangeField={setBusinessProfileField}
          onBlurField={validateBusinessField}
        />

        {businessFormData.loanType === "business-loan" ? (
          <DynamicBusinessLoanSection
            data={businessFormData.businessLoan}
            errors={businessErrors}
            onChangeField={setBusinessLoanField}
            onBlurField={validateBusinessField}
          />
        ) : (
          <DynamicWorkingCapitalSection
            data={businessFormData.workingCapital}
            errors={businessErrors}
            onChangeField={setWorkingCapitalField}
            onBlurField={validateBusinessField}
          />
        )}
        </FormErrorScrollProvider>
      </KeyboardAwareScrollView>

      <KeyboardStickyFooter
        style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) + 4 }]}
      >
        <TouchableOpacity
          style={[
            styles.continueButton,
            isSavingDraft && styles.continueButtonDisabled,
          ]}
          disabled={isSavingDraft}
          activeOpacity={0.8}
          onPress={handleContinuePress}
          accessibilityRole="button"
          accessibilityLabel={continueLabel}
        >
          {isSavingDraft ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <>
              <Text style={styles.continueButtonText}>
                {continueLabel}
              </Text>
            </>
          )}
        </TouchableOpacity>
      </KeyboardStickyFooter>
    </View>
  );
};

export default BusinessLoanScreen;
