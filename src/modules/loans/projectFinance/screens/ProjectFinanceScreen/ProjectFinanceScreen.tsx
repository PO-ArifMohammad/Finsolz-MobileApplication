import React, { useCallback } from "react";
import { Text, TouchableOpacity, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Dropdown } from "@/shared/components/Dropdown";
import { EmojiFreeTextInput } from "@/shared/components/Input";
import { KeyboardAwareScrollView } from "@/shared/components/KeyboardAwareFormLayout";
import { KeyboardStickyFooter } from "@/shared/components/KeyboardStickyFooter";
import { LoanFlowHeader } from "../../../components/LoanFlowHeader";
import { MoneyInputField } from "../../../components/MoneyInputField";
import { getContinueLabel, CONTINUE_TO_DOCUMENTS_LABEL } from "../../../constants/continueLabels";
import { getLoanFlowTotalSteps } from "../../../constants/loanFlow";
import { useLoansStore } from "../../../store/loansStore";
import {
  APPLICANT_TYPE_OPTIONS,
  COMPANY_CONSTITUTION_OPTIONS,
  FUNDING_PURPOSE_OPTIONS,
  FUNDING_TIMELINE_OPTIONS,
  PROJECT_CATEGORY_OPTIONS,
  PROJECT_STAGE_OPTIONS,
  PROJECT_STATUS_OPTIONS,
  type ApplicantType,
  type ProjectFinanceFormData,
  type ProjectStatus,
} from "../../types/projectFinance.types";
import {
  COMPANY_NAME_MAX_LENGTH,
  COMPANY_REGISTRATION_MAX_LENGTH,
  FUND_UTILIZATION_MAX_LENGTH,
  PROJECT_DESCRIPTION_MAX_LENGTH,
  PROJECT_LOCATION_MAX_LENGTH,
  PROJECT_NAME_MAX_LENGTH,
  PROJECT_OTHER_MAX_LENGTH,
} from "../../validation/projectFinanceValidation";
import { styles } from "./ProjectFinanceScreen.styles";
import { GSTIN_REGEX, useGstinVerification } from "@/shared/services/lookup/gstinLookup";

export interface ProjectFinanceScreenProps {
  onBackToKyc: () => void;
  onContinue: () => void;
  isEditMode?: boolean;
  isRevisit?: boolean;
}

type TextField = {
  [K in keyof ProjectFinanceFormData]: ProjectFinanceFormData[K] extends string ? K : never;
}[keyof ProjectFinanceFormData];

export const ProjectFinanceScreen: React.FC<ProjectFinanceScreenProps> = ({
  onBackToKyc,
  onContinue,
  isEditMode = false,
  isRevisit = false,
}) => {
  const insets = useSafeAreaInsets();
  const form = useLoansStore((state) => state.projectFinanceFormData);
  const errors = useLoansStore((state) => state.projectFinanceErrors);
  const blurField = useLoansStore((state) => state.validateLoanField);
  const setField = useLoansStore((state) => state.setProjectFinanceField);
  const validateForm = useLoansStore((state) => state.validateProjectFinanceForm);

  const regVal = (form.companyRegistrationNumber || "").trim().toUpperCase();
  const isRegGstin = form.applicantType === "Business" && GSTIN_REGEX.test(regVal);
  const { gstinVerifying, gstinVerified, gstinVerifyError } = useGstinVerification({
    gstin: regVal,
    enabled: isRegGstin,
  });

  const handleContinue = useCallback(() => {
    if (isRegGstin && (gstinVerifying || gstinVerifyError)) {
      return;
    }
    if (validateForm()) onContinue();
  }, [isRegGstin, gstinVerifying, gstinVerifyError, onContinue, validateForm]);

  const continueLabel = getContinueLabel(isEditMode || isRevisit, CONTINUE_TO_DOCUMENTS_LABEL);

  const renderTextField = (
    field: TextField,
    label: string,
    placeholder: string,
    maxLength: number,
    required: boolean,
    multiline = false
  ) => {
    const isRegField = field === "companyRegistrationNumber";
    const showRegTick = isRegField && isRegGstin && gstinVerified && !gstinVerifying && !gstinVerifyError && !errors[field];
    const regError = isRegField && isRegGstin ? gstinVerifyError : null;
    const fieldError = errors[field] || regError || undefined;

    return (
      <View style={styles.field} key={field}>
        <Text style={styles.label}>
          {label} {required ? <Text style={styles.required}>*</Text> : null}
        </Text>
        <View style={styles.inputWrapper}>
          <EmojiFreeTextInput
            style={[
              styles.input,
              showRegTick ? styles.inputWithRightIcon : null,
              multiline ? styles.multilineInput : null,
              fieldError ? styles.inputError : null,
            ]}
            value={form[field]}
            onChangeText={(value) => setField(field, value)}
            placeholder={placeholder}
            placeholderTextColor="#94A3B8"
            maxLength={maxLength}
            onBlur={() => blurField("projectFinance", field)}
            autoCapitalize={isRegField ? "characters" : "sentences"}
            autoCorrect={false}
            multiline={multiline}
            scrollEnabled={multiline}
            accessibilityLabel={label}
          />
          {showRegTick ? (
            <View style={styles.rightIconContainer} pointerEvents="none">
              <Ionicons name="checkmark-circle" size={20} color="#16A34A" />
            </View>
          ) : null}
        </View>
        {isRegField && isRegGstin && gstinVerifying ? (
          <Text style={styles.hintText}>Verifying GSTIN...</Text>
        ) : fieldError ? (
          <Text style={styles.errorText}>{fieldError}</Text>
        ) : null}
      </View>
    );
  };

  const stageOptions = form.projectStatus
    ? [...PROJECT_STAGE_OPTIONS[form.projectStatus]]
    : [];

  return (
    <View style={styles.container}>
      <LoanFlowHeader
        title="Project Finance"
        currentStep={1}
        totalSteps={getLoanFlowTotalSteps("project-finance")}
        subtitle="Project & Funding Details"
        isEditMode={isEditMode}
        onBack={onBackToKyc}
      />

      <KeyboardAwareScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Project Details</Text>
          {renderTextField(
            "projectName",
            "Project Name",
            "Enter project name",
            PROJECT_NAME_MAX_LENGTH,
            true
          )}
          <Dropdown
            label="Project Category"
            required
            options={[...PROJECT_CATEGORY_OPTIONS]}
            value={form.projectCategory}
            onSelect={(value) => setField("projectCategory", value)}
            placeholder="Select project category"
            error={errors.projectCategory}
          />
          {form.projectCategory === "Other"
            ? renderTextField(
                "projectCategoryOther",
                "Please specify project category",
                "Enter project category",
                PROJECT_OTHER_MAX_LENGTH,
                true
              )
            : null}
          {renderTextField(
            "projectDescription",
            "Project Description",
            "Describe the project",
            PROJECT_DESCRIPTION_MAX_LENGTH,
            true,
            true
          )}
          <Dropdown
            label="New or Ongoing Project"
            required
            options={[...PROJECT_STATUS_OPTIONS]}
            value={form.projectStatus}
            onSelect={(value) => setField("projectStatus", value as ProjectStatus)}
            placeholder="Select project status"
            error={errors.projectStatus}
          />
          <Dropdown
            label="Current Project Stage"
            required
            options={stageOptions}
            value={form.projectStage}
            onSelect={(value) => setField("projectStage", value)}
            placeholder={
              form.projectStatus ? "Select current stage" : "Select project status first"
            }
            disabled={!form.projectStatus}
            error={errors.projectStage}
          />
          {renderTextField(
            "projectLocation",
            "Project Location",
            "Enter city and state",
            PROJECT_LOCATION_MAX_LENGTH,
            true
          )}
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Funding Requirements</Text>
          <MoneyInputField
            label="Total Estimated Project Cost"
            required
            value={form.totalProjectCost}
            onChange={(value) => setField("totalProjectCost", value)}
            placeholder="Enter total project cost"
            error={errors.totalProjectCost}
            onBlur={() => blurField("projectFinance", "totalProjectCost")}
          />
          <MoneyInputField
            label="Required Funding Amount"
            required
            value={form.requiredFundingAmount}
            onChange={(value) => setField("requiredFundingAmount", value)}
            placeholder="Enter funding required"
            error={errors.requiredFundingAmount}
            onBlur={() => blurField("projectFinance", "requiredFundingAmount")}
          />
          <MoneyInputField
            label="Your Own Investment"
            required
            value={form.ownInvestment}
            onChange={(value) => setField("ownInvestment", value)}
            placeholder="Enter your investment (0 if none)"
            error={errors.ownInvestment}
            onBlur={() => blurField("projectFinance", "ownInvestment")}
          />
          <Dropdown
            label="Purpose of Funding"
            required
            options={[...FUNDING_PURPOSE_OPTIONS]}
            value={form.fundingPurpose}
            onSelect={(value) => setField("fundingPurpose", value)}
            placeholder="Select purpose"
            error={errors.fundingPurpose}
          />
          {form.fundingPurpose === "Other"
            ? renderTextField(
                "fundingPurposeOther",
                "Please specify purpose",
                "Enter purpose of funding",
                PROJECT_OTHER_MAX_LENGTH,
                true
              )
            : null}
          {renderTextField(
            "fundUtilization",
            "Expected Utilization of Funds",
            "How will the funds be used?",
            FUND_UTILIZATION_MAX_LENGTH,
            true,
            true
          )}
          <Dropdown
            label="Expected Funding Timeline"
            required
            options={[...FUNDING_TIMELINE_OPTIONS]}
            value={form.fundingTimeline}
            onSelect={(value) => setField("fundingTimeline", value)}
            placeholder="Select timeline"
            error={errors.fundingTimeline}
          />
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Applicant Details</Text>
          <Dropdown
            label="Applying as"
            required
            options={[...APPLICANT_TYPE_OPTIONS]}
            value={form.applicantType}
            onSelect={(value) => setField("applicantType", value as ApplicantType)}
            placeholder="Individual or business"
            error={errors.applicantType}
          />
          {form.applicantType === "Business" ? (
            <>
              {renderTextField(
                "companyName",
                "Business / Company Name",
                "Enter business name",
                COMPANY_NAME_MAX_LENGTH,
                true
              )}
              <Dropdown
                label="Business Constitution"
                required
                options={[...COMPANY_CONSTITUTION_OPTIONS]}
                value={form.companyConstitution}
                onSelect={(value) => setField("companyConstitution", value)}
                placeholder="Select constitution"
                error={errors.companyConstitution}
              />
              {renderTextField(
                "companyRegistrationNumber",
                "Registration Number (optional)",
                "Enter GSTIN number",
                COMPANY_REGISTRATION_MAX_LENGTH,
                false
              )}
            </>
          ) : null}
        </View>
      </KeyboardAwareScrollView>

      <KeyboardStickyFooter>
        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          <TouchableOpacity
            style={styles.continueButton}
            onPress={handleContinue}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={continueLabel}
          >
            <Text style={styles.continueButtonText}>{continueLabel}</Text>
          </TouchableOpacity>
        </View>
      </KeyboardStickyFooter>
    </View>
  );
};

export default ProjectFinanceScreen;
