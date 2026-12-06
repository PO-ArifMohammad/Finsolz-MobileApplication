import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from "react-native";
import { FocusAwareStatusBar } from "@/shared/components/FocusAwareStatusBar";
import { useRevisedProgressStore } from "../../store/revisedProgressStore";
import { useRouter, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { RevisedItrApiService } from "../../services/RevisedItrApiService";
import { RevisedItrHeader, RevisedItrAckInfoIcon } from "../../components/common";
import { RevisedFormField } from "../../components/update";
import { UniversalDraftModal } from "@/shared/components/UniversalDraftModal";
import { useRevisedItrDraft } from "../../hooks/useRevisedItrDraft";
import { DEFAULT_REVISED_FORM_FIELDS } from "../../mock/revisedItrData";
import { RevisedFormFields } from "../../types/revisedItr.types";
import { formatIndianAmount } from "@/shared/formatters/currencyFormatter";
import {
  validateSingleField,
  validateAllRevisedFields,
  buildIsolatedPayload,
  REVISED_FIELD_RULES,
} from "../../utils/revisedFieldValidation";
import { verifyIfscCode } from "@/modules/gst/utils/ifscLookup";
import {
  styles,
  getContainerInsetsStyle,
  getScrollContentInsetsStyle,
} from "./UpdateRevisedDetailsScreen.styles";

import { KeyboardAwareScrollView } from "@/shared/components/KeyboardAwareFormLayout";
export interface UpdateRevisedDetailsScreenProps {
  onContinue?: () => void;
  onBack?: () => void;
  isEditMode?: boolean;
}

export const UpdateRevisedDetailsScreen: React.FC<UpdateRevisedDetailsScreenProps> = ({
  onContinue,
  onBack,
  isEditMode = false,
}) => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{
    acknowledgementNumber?: string;
    assessmentYear?: string;
    revisionReason?: string;
    otherReasonText?: string;
    revisedDetails?: string;
    isEditing?: string;
    fromReasonEdit?: string;
  }>();

  const isWorkflowControlled = Boolean(onContinue || onBack);
  const isDirectEditing = Boolean(
    isWorkflowControlled
      ? isEditMode
      : (params.isEditing === "true" || isEditMode) && params.fromReasonEdit !== "true"
  );
  const storeRevisionReason = useRevisedProgressStore((s) => s.revisionReason);
  const reason = (storeRevisionReason as string) || params.revisionReason || "missed_income";
  const originalValues: RevisedFormFields = DEFAULT_REVISED_FORM_FIELDS;

  const draftGuard = useRevisedItrDraft({
    step: 3,
    acknowledgementNumber: params.acknowledgementNumber,
    assessmentYear: params.assessmentYear,
    isEditing: Boolean(params.isEditing === "true" || isEditMode),
    enabled: !isWorkflowControlled,
  });

  const storeFormData = useRevisedProgressStore((s) => s.formData);
  const setStoreFormData = useRevisedProgressStore((s) => s.setFormData);

  const getInitialForm = (): RevisedFormFields => {
    if (!isWorkflowControlled && params.revisedDetails) {
      try {
        const parsed: unknown = JSON.parse(params.revisedDetails);
        if (parsed && typeof parsed === "object") return { ...DEFAULT_REVISED_FORM_FIELDS, ...(parsed as Partial<RevisedFormFields>) };
      } catch { }
    }
    return storeFormData ? { ...DEFAULT_REVISED_FORM_FIELDS, ...storeFormData } : DEFAULT_REVISED_FORM_FIELDS;
  };

  const [form, setForm] = useState<RevisedFormFields>(getInitialForm());

  const formRef = React.useRef(form);
  useEffect(() => {
    formRef.current = form;
  }, [form]);

  // Sync to store on unmount so navigation preserves draft safely
  useEffect(() => {
    return () => {
      setStoreFormData(formRef.current);
    };
  }, [setStoreFormData]);

  const [errors, setErrors] = useState<Partial<Record<keyof RevisedFormFields, string>>>({});
  const [ifscLoading, setIfscLoading] = useState(false);
  const [ifscVerified, setIfscVerified] = useState(false);
  const [ifscError, setIfscError] = useState<string | null>(null);
  const latestIfscRef = useRef<string>("");

  const handleIfscChange = useCallback(
    async (val: string) => {
      const clean = val.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 11);
      setForm((prev) => ({ ...prev, ifsc: clean }));
      latestIfscRef.current = clean;

      if (clean.length < 11) {
        setIfscLoading(false);
        setIfscVerified(false);
        setIfscError(null);
        const fieldError = validateSingleField("ifsc", clean, reason);
        setErrors((prev) => ({ ...prev, ifsc: fieldError }));
        return;
      }

      setIfscLoading(true);
      setIfscVerified(false);
      setIfscError(null);
      try {
        const res = await verifyIfscCode(clean);
        if (latestIfscRef.current !== clean) return;
        if (res.valid) {
          setIfscVerified(true);
          setIfscError(null);
          setErrors((prev) => {
            const next = { ...prev };
            delete next.ifsc;
            return next;
          });
        } else {
          setIfscVerified(false);
          setIfscError("Invalid IFSC code");
          setErrors((prev) => ({ ...prev, ifsc: "Invalid IFSC code" }));
        }
      } catch {
        if (latestIfscRef.current === clean) {
          setIfscVerified(false);
          setIfscError("Invalid IFSC code");
          setErrors((prev) => ({ ...prev, ifsc: "Invalid IFSC code" }));
        }
      } finally {
        if (latestIfscRef.current === clean) {
          setIfscLoading(false);
        }
      }
    },
    [reason],
  );

  const handleBlur = (field: keyof RevisedFormFields) => {
    setStoreFormData(form);
    const fieldError = validateSingleField(field, form[field], reason);
    setErrors((prev) => ({ ...prev, [field]: fieldError }));
  };

  const handleChange = (field: keyof RevisedFormFields, value: string) => {
    // Preserve pure raw numeric digits without commas; do not clamp or mutate input
    const cleanNumeric = value.replace(/,/g, "").trim();
    setForm((prev) => ({ ...prev, [field]: cleanNumeric }));
    const fieldError = validateSingleField(field, cleanNumeric, reason);
    setErrors((prev) => ({ ...prev, [field]: fieldError }));
  };

  const validate = (): boolean => {
    const newErrors = validateAllRevisedFields(form, reason);
    if (ifscLoading) {
      return false;
    }
    if (ifscError) {
      newErrors.ifsc = ifscError;
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const { revisedItrId, detailsId, setBackendIds, setMaxStepReached } = useRevisedProgressStore();

  // POST Method - Normal Flow (Continue)
  const handleContinue = async () => {
    setStoreFormData(form);
    if (!validate()) return;

    if (!revisedItrId) {
      Alert.alert("Error", "Missing revised ITR ID. Please start from Step 1.");
      return;
    }

    try {
      setIsSubmitting(true);
      const payload = buildIsolatedPayload(reason, form, revisedItrId);

      if (detailsId) {
        await RevisedItrApiService.updateRevisedDetails(detailsId, payload);
      } else {
        const response = await RevisedItrApiService.saveRevisedDetails(payload);
        if (response && response.detailsId) {
          setBackendIds({ detailsId: response.detailsId });
        }
      }
      setMaxStepReached(4);

      if (onContinue) {
        onContinue();
      } else {
        // Navigate to Screen 4: Upload Supporting Documents
        router.push({
          pathname: "/service/revised-itr-documents" as any,
          params: {
            acknowledgementNumber: params.acknowledgementNumber,
            assessmentYear: params.assessmentYear || "AY 2026-27",
            revisionReason: params.revisionReason,
            revisedDetails: JSON.stringify(form),
            fromReasonEdit: params.fromReasonEdit,
            isEditing: params.isEditing,
          },
        });
      }
    } catch (e) {
      console.error("Error saving revised details:", e);
      Alert.alert("Error", "Failed to save revised details.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // PUT Method - Editing Flow (Update & Continue)
  const handleUpdateAndContinue = async () => {
    setStoreFormData(form);
    if (!validate()) return;

    try {
      setIsSubmitting(true);
      const payload = buildIsolatedPayload(reason, form, revisedItrId);

      if (detailsId) {
        await RevisedItrApiService.updateRevisedDetails(detailsId, payload);
      } else {
        const response = await RevisedItrApiService.saveRevisedDetails(payload);
        if (response && response.detailsId) {
          setBackendIds({ detailsId: response.detailsId });
        }
      }

      if (onContinue) {
        onContinue();
      } else {
        // Redirect back to Review screen
        router.push({
          pathname: "/service/revised-itr-review" as any,
          params: {
            acknowledgementNumber: params.acknowledgementNumber,
            assessmentYear: params.assessmentYear || "AY 2026-27",
            revisionReason: params.revisionReason,
            revisedDetails: JSON.stringify(form),
          },
        });
      }
    } catch (e) {
      console.error("Error updating revised details:", e);
      Alert.alert("Error", "Failed to update revised details.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <View style={[styles.container, getContainerInsetsStyle(insets.top)]}>
      <FocusAwareStatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />

      {/* Screen Header */}
      <RevisedItrHeader
        subtitle="Update Revised Details"
        currentStep={3}
        totalSteps={5}
        hideBackButton={Boolean(isEditMode || params.isEditing === "true" || isDirectEditing)}
        onBack={() => {
          if (onBack) return onBack();
          router.push({
            pathname: "/service/revised-itr-reason" as any,
            params: { acknowledgementNumber: params.acknowledgementNumber, assessmentYear: params.assessmentYear },
          });
        }}
      />

      {/* Main Content */}
      <KeyboardAwareScrollView
        contentContainerStyle={[
          styles.scrollContent,
          getScrollContentInsetsStyle(insets.bottom),
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Title Section */}
        <View style={styles.titleSection}>
          <Text style={styles.pageTitle}>Update Revised Details</Text>
          <Text style={styles.pageSubtitle}>
            Enter the updated figures that require correction in your return.
          </Text>
        </View>

        {params.otherReasonText ? (
          <View style={styles.reasonNotice}>
            <Text style={styles.reasonNoticeText}>
              Reason: {params.otherReasonText}
            </Text>
          </View>
        ) : null}

        {/* 1. Missed Income Fields Card */}
        {(reason === "missed_income" || reason === "other") && (
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <View style={styles.cardHeaderLeft}>
                <Ionicons name="cash-outline" size={18} color="#083B75" />
                <Text style={styles.cardTitle}>Income Correction</Text>
                <RevisedItrAckInfoIcon
                  title="Income Correction Info"
                  text="Update your corrected salary, business, or other income figures. Taxable income will be recomputed accordingly."
                  style={styles.infoIconSpacing}
                />
              </View>
            </View>
            <Text style={styles.cardDescription}>
              Update the corrected income amounts for this assessment year.
            </Text>

            {/* Field 1: Salary / Business Income */}
            <RevisedFormField
              label="Salary / Business income"
              value={form.salaryBusinessIncome}
              originalValue={originalValues.salaryBusinessIncome ? `₹${formatIndianAmount(originalValues.salaryBusinessIncome)}` : undefined}
              onChangeText={(val) => handleChange("salaryBusinessIncome", val)}
              onBlur={() => handleBlur("salaryBusinessIncome")}
              maxAmount={REVISED_FIELD_RULES.missed_income.salaryBusinessIncome?.maxAmount ?? 100000000}
              allowDecimals
              maxDecimals={2}
              isMandatory
              isAmount
              placeholder="Enter revised income"
              error={errors.salaryBusinessIncome}
            />

            {/* Field 2: Taxable Income (Placed above Other Income as requested) */}
            <RevisedFormField
              label="Taxable income"
              value={form.taxableIncome}
              originalValue={originalValues.taxableIncome ? `₹${formatIndianAmount(originalValues.taxableIncome)}` : undefined}
              onChangeText={(val) => handleChange("taxableIncome", val)}
              onBlur={() => handleBlur("taxableIncome")}
              maxAmount={REVISED_FIELD_RULES.missed_income.taxableIncome?.maxAmount ?? 100000000}
              allowDecimals
              maxDecimals={2}
              isMandatory
              isAmount
              placeholder="Enter taxable income"
              error={errors.taxableIncome}
            />

            {/* Field 3: Other Income with Helper Description */}
            <RevisedFormField
              label="Other income"
              value={form.otherIncome}
              originalValue={originalValues.otherIncome ? `₹${formatIndianAmount(originalValues.otherIncome)}` : undefined}
              onChangeText={(val) => handleChange("otherIncome", val)}
              onBlur={() => handleBlur("otherIncome")}
              maxAmount={REVISED_FIELD_RULES.missed_income.otherIncome?.maxAmount ?? 50000000}
              allowDecimals
              maxDecimals={2}
              isMandatory
              isAmount
              placeholder="Enter revised other income"
              error={errors.otherIncome}
              helperText="Includes interest from savings/FD, dividend income, capital gains, gifts, or freelance income."
            />
          </View>
        )}

        {/* 2. Wrong Deduction Fields Card */}
        {(reason === "wrong_deduction" || reason === "other") && (
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <View style={styles.cardHeaderLeft}>
                <Ionicons name="document-text-outline" size={18} color="#083B75" />
                <Text style={styles.cardTitle}>Deduction Correction</Text>
                <RevisedItrAckInfoIcon
                  title="Deduction Correction Info"
                  text="Enter revised deductions under Chapter VI-A (80C, 80D, home loan interest) that were missed or wrongly claimed."
                  style={styles.infoIconSpacing}
                />
              </View>
            </View>
            <Text style={styles.cardDescription}>
              Enter the revised eligible deduction amounts under Chapter VI-A and Section 24.
            </Text>

            <RevisedFormField
              label="80C deduction"
              value={form.sec80c}
              originalValue={
                originalValues.sec80c
                  ? `₹${formatIndianAmount(originalValues.sec80c)}`
                  : undefined
              }
              onChangeText={(val) => handleChange("sec80c", val)}
              onBlur={() => handleBlur("sec80c")}
              maxAmount={REVISED_FIELD_RULES.wrong_deduction.sec80c?.maxAmount ?? 150000}
              allowDecimals
              maxDecimals={2}
              isMandatory
              isAmount
              placeholder="Enter amount"
              error={errors.sec80c}
              infoTooltip={{
                title: "80C Deduction Info",
                text: "Tax deductions up to ₹1,50,000 for investments in PPF, EPF, ELSS mutual funds, life insurance premiums, and NSC.",
              }}
            />

            <RevisedFormField
              label="80D deduction"
              value={form.sec80d}
              originalValue={
                originalValues.sec80d
                  ? `₹${formatIndianAmount(originalValues.sec80d)}`
                  : undefined
              }
              onChangeText={(val) => handleChange("sec80d", val)}
              onBlur={() => handleBlur("sec80d")}
              maxAmount={REVISED_FIELD_RULES.wrong_deduction.sec80d?.maxAmount ?? 100000}
              allowDecimals
              maxDecimals={2}
              isMandatory
              isAmount
              placeholder="Enter amount"
              error={errors.sec80d}
              infoTooltip={{
                title: "80D Deduction Info",
                text: "Tax deductions for medical insurance premiums paid for self, family (up to ₹25,000/₹50,000) and senior citizen parents.",
              }}
            />

            <RevisedFormField
              label="Home loan interest"
              value={form.homeLoanInterest}
              originalValue={
                originalValues.homeLoanInterest
                  ? `₹${formatIndianAmount(originalValues.homeLoanInterest)}`
                  : undefined
              }
              onChangeText={(val) => handleChange("homeLoanInterest", val)}
              onBlur={() => handleBlur("homeLoanInterest")}
              maxAmount={REVISED_FIELD_RULES.wrong_deduction.homeLoanInterest?.maxAmount ?? 200000}
              allowDecimals
              maxDecimals={2}
              isMandatory
              isAmount
              placeholder="Enter amount"
              error={errors.homeLoanInterest}
              infoTooltip={{
                title: "Home Loan Interest Info",
                text: "Tax deduction up to ₹2,00,000 for interest paid on home loan for a self-occupied property.",
              }}
            />

            {/* Taxable Income for Wrong Deduction */}
            {reason === "wrong_deduction" && (
              <RevisedFormField
                label="Taxable income"
                value={form.taxableIncome}
                originalValue={
                  originalValues.taxableIncome
                    ? `₹${formatIndianAmount(originalValues.taxableIncome)}`
                    : undefined
                }
                onChangeText={(val) => handleChange("taxableIncome", val)}
                onBlur={() => handleBlur("taxableIncome")}
                maxAmount={REVISED_FIELD_RULES.wrong_deduction.taxableIncome?.maxAmount ?? 100000000}
                allowDecimals
                maxDecimals={2}
                isMandatory
                isAmount
                placeholder="Enter taxable income"
                error={errors.taxableIncome}
              />
            )}
          </View>
        )}

        {/* 3. Incorrect Bank Fields Card */}
        {(reason === "incorrect_bank" || reason === "other") && (
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <View style={styles.cardHeaderLeft}>
                <Ionicons name="business-outline" size={18} color="#083B75" />
                <Text style={styles.cardTitle}>Bank Details Correction</Text>
                <RevisedItrAckInfoIcon
                  title="Bank Details Correction Info"
                  text="Provide the updated bank account number and IFSC where you wish to receive any approved income tax refund."
                  style={styles.infoIconSpacing}
                />
              </View>
            </View>
            <Text style={styles.cardDescription}>
              Provide the correct bank account details to receive your income tax refund.
            </Text>

            <RevisedFormField
              label="Bank account for refund"
              value={form.bankAccount}
              originalValue={originalValues.bankAccount}
              onChangeText={(val) => handleChange("bankAccount", val)}
              onBlur={() => handleBlur("bankAccount")}
              maxLength={18}
              keyboardType="numeric"
              isMandatory
              placeholder="Enter bank account number"
              error={errors.bankAccount}
            />

            <RevisedFormField
              label="IFSC Code"
              value={form.ifsc}
              originalValue={originalValues.ifsc}
              onChangeText={handleIfscChange}
              onBlur={() => handleBlur("ifsc")}
              maxLength={11}
              isMandatory
              autoCapitalize="characters"
              placeholder="Enter 11-character IFSC code"
              error={errors.ifsc || ifscError || undefined}
              statusHint={ifscLoading ? "Verifying IFSC code..." : undefined}
              rightIcon={
                ifscVerified && !ifscLoading && !ifscError && !errors.ifsc ? (
                  <Ionicons name="checkmark-circle" size={20} color="#16A34A" />
                ) : undefined
              }
            />
          </View>
        )}

        {/* Action Button — In Scroll Flow (Matching GST Filing) */}
        <View style={styles.buttonWrapper}>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={isDirectEditing ? handleUpdateAndContinue : handleContinue}
            style={styles.continueButton}
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.continueButtonText}>
                {isDirectEditing ? "Update & Continue" : "Continue"}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAwareScrollView>

      {/* Universal Draft Modal */}
      {!isWorkflowControlled && (
        <UniversalDraftModal
          visible={draftGuard.showDraftModal}
          onSaveAndExit={draftGuard.handleSaveAndExit}
          onDiscardAndExit={draftGuard.handleDiscardAndExit}
          onCancel={draftGuard.handleCancel}
          onKeepEditing={draftGuard.handleKeepEditing}
        />
      )}
    </View>
  );
};

export default UpdateRevisedDetailsScreen;
