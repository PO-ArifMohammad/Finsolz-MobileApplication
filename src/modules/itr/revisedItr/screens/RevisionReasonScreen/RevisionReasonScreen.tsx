import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from "react-native";
import { FocusAwareStatusBar } from "@/shared/components/FocusAwareStatusBar";
import { useRouter, useLocalSearchParams } from "expo-router";
import { useRevisedProgressStore } from "../../store/revisedProgressStore";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { RevisedItrApiService } from "../../services/RevisedItrApiService";
import { RevisedItrHeader } from "../../components/common";
import { RevisionReasonCard } from "../../components/reason";
import { UniversalDraftModal } from "@/shared/components/UniversalDraftModal";
import { useRevisedItrDraft } from "../../hooks/useRevisedItrDraft";
import { REVISION_REASONS } from "../../mock/revisedItrData";
import { RevisionReasonId } from "../../types/revisedItr.types";
import { buildIsolatedPayload } from "../../utils/revisedFieldValidation";
import { removeEmoji } from "@/modules/gst/utils/gstEmojiFilter";
import {
  styles,
  getContainerInsetsStyle,
  getScrollContentInsetsStyle,
} from "./RevisionReasonScreen.styles";

import { KeyboardAwareScrollView } from "@/shared/components/KeyboardAwareFormLayout";
export interface RevisionReasonScreenProps {
  onContinue?: (reasonChanged?: boolean) => void;
  onBack?: () => void;
  isEditMode?: boolean;
}

export const RevisionReasonScreen: React.FC<RevisionReasonScreenProps> = ({
  onContinue,
  onBack,
  isEditMode = false,
}) => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const storedReason = useRevisedProgressStore((s) => s.revisionReason);
  const setRevisionReason = useRevisedProgressStore((s) => s.setRevisionReason);
  const storedOtherReasonText = useRevisedProgressStore((s) => s.otherReasonText);
  const setStoreOtherReasonText = useRevisedProgressStore((s) => s.setOtherReasonText);
  const setDocuments = useRevisedProgressStore((s) => s.setDocuments);
  const replaceFormData = useRevisedProgressStore((s) => s.replaceFormData);

  const params = useLocalSearchParams<{
    acknowledgementNumber?: string;
    assessmentYear?: string;
    isEditing?: string;
    otherReasonText?: string;
  }>();

  const isWorkflowControlled = Boolean(onContinue || onBack);

  const draftGuard = useRevisedItrDraft({
    step: 2,
    acknowledgementNumber: params.acknowledgementNumber,
    assessmentYear: params.assessmentYear,
    isEditing: params.isEditing === "true" || isEditMode,
    enabled: !isWorkflowControlled,
  });

  const [selectedReason, setSelectedReason] =
    useState<RevisionReasonId | null>((storedReason as RevisionReasonId) || null);
  const [otherReasonText, setOtherReasonText] = useState<string>(
    storedOtherReasonText || params.otherReasonText || ""
  );
  const [otherError, setOtherError] = useState<string | null>(null);

  // Sync if stored text is restored/hydrated
  useEffect(() => {
    if (storedOtherReasonText && !otherReasonText) {
      setOtherReasonText(storedOtherReasonText);
    }
  }, [storedOtherReasonText]);

  const handleOtherTextChange = (val: string) => {
    // 1. Remove emojis
    let cleaned = removeEmoji(val);
    // 2. Allow only alphanumeric characters and spaces (strip all special characters)
    cleaned = cleaned.replace(/[^a-zA-Z0-9\s]/g, "");
    // 3. Prevent leading spaces
    cleaned = cleaned.replace(/^\s+/, "");
    // 4. Collapse consecutive spaces into a single space
    cleaned = cleaned.replace(/\s{2,}/g, " ");
    // 5. Enforce 500 characters max limit
    if (cleaned.length > 500) {
      cleaned = cleaned.slice(0, 500);
    }

    setOtherReasonText(cleaned);
    setStoreOtherReasonText(cleaned);
    if (otherError) setOtherError(null);
  };

  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const { revisedItrId, revisionReasonId, detailsId, setBackendIds, setMaxStepReached } = useRevisedProgressStore();

  const mapReasonToEnum = (id: string) => {
    if (id === "incorrect_bank") return "INCORRECT_BANK_DETAILS";
    return id.toUpperCase();
  };

  // POST Method - Normal Flow (Continue)
  const handleContinue = async () => {
    if (!selectedReason) {
      Alert.alert("Reason Required", "Please select a reason for revision to proceed.");
      return;
    }

    if (selectedReason === "other" && !otherReasonText.trim()) {
      setOtherError("Please specify the reason for revision.");
      return;
    }

    setOtherError(null);

    const reasonChanged = Boolean(storedReason && selectedReason !== storedReason);

    if (reasonChanged) {
      setDocuments(null);
      replaceFormData(null);
      setRevisionReason(selectedReason);

      // If details were already saved in the database for the previous reason,
      // null out old figures immediately so the backend database columns are cleaned
      if (detailsId) {
        const emptyPayload = buildIsolatedPayload(selectedReason, {}, revisedItrId);
        try {
          await RevisedItrApiService.updateRevisedDetails(detailsId, emptyPayload);
        } catch (err) {
          console.warn("[RevisionReasonScreen] Failed to reset details on reason change:", err);
        }
      }
    } else if (!storedReason) {
      setRevisionReason(selectedReason);
    }

    if (!revisedItrId) {
      Alert.alert("Error", "Missing revised ITR ID. Please start from Step 1.");
      return;
    }

    try {
      setIsSubmitting(true);
      const cleanOtherText = selectedReason === "other" ? otherReasonText.trim() : undefined;
      setStoreOtherReasonText(cleanOtherText || null);

      const payload = {
        revisedItrId: revisedItrId,
        reason: mapReasonToEnum(selectedReason),
        otherReason: cleanOtherText,
      };

      if (revisionReasonId) {
        await RevisedItrApiService.updateRevisionReason(revisionReasonId, payload);
      } else {
        const response = await RevisedItrApiService.saveRevisionReason(payload);
        if (response && response.revisionReasonId) {
          setBackendIds({ revisionReasonId: response.revisionReasonId });
        }
      }
      setMaxStepReached(3);

      if (onContinue) {
        onContinue(reasonChanged);
      } else {
        // Navigate to Screen 3: Update Changed Details
        router.push({
          pathname: "/service/revised-itr-update" as any,
          params: {
            acknowledgementNumber: params.acknowledgementNumber,
            assessmentYear: params.assessmentYear || "AY 2025–26",
            revisionReason: selectedReason,
            otherReasonText: cleanOtherText,
          },
        });
      }
    } catch (e) {
      console.error("Error saving revision reason:", e);
      Alert.alert("Error", "Failed to save revision reason.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // PUT Method - Editing Flow (Update & Continue)
  const handleUpdateAndContinue = async () => {
    if (!selectedReason) {
      Alert.alert("Reason Required", "Please select a reason for revision to proceed.");
      return;
    }

    if (selectedReason === "other" && !otherReasonText.trim()) {
      setOtherError("Please specify the reason for revision.");
      return;
    }

    setOtherError(null);

    const reasonChanged = Boolean(storedReason && selectedReason !== storedReason);

    if (reasonChanged) {
      setDocuments(null);
      replaceFormData(null);
      setRevisionReason(selectedReason);

      // If details were already saved in the database for the previous reason,
      // null out old figures immediately so the backend database columns are cleaned
      if (detailsId) {
        const emptyPayload = buildIsolatedPayload(selectedReason, {}, revisedItrId);
        try {
          await RevisedItrApiService.updateRevisedDetails(detailsId, emptyPayload);
        } catch (err) {
          console.warn("[RevisionReasonScreen] Failed to reset details on reason change:", err);
        }
      }
    } else if (!storedReason) {
      setRevisionReason(selectedReason);
    }

    try {
      setIsSubmitting(true);
      const cleanOtherText = selectedReason === "other" ? otherReasonText.trim() : undefined;
      setStoreOtherReasonText(cleanOtherText || null);

      const payload = {
        revisedItrId: revisedItrId,
        reason: mapReasonToEnum(selectedReason),
        otherReason: cleanOtherText,
      };

      if (revisionReasonId) {
        await RevisedItrApiService.updateRevisionReason(revisionReasonId, payload);
      } else {
        const response = await RevisedItrApiService.saveRevisionReason(payload);
        if (response && response.revisionReasonId) {
          setBackendIds({ revisionReasonId: response.revisionReasonId });
        }
      }

      if (onContinue) {
        onContinue(reasonChanged);
      } else {
        // When reason is updated from review edit flow, continue forward to Step 3 (and then Step 4)
        // to add/confirm details and documents for that specific reason.
        router.push({
          pathname: "/service/revised-itr-update" as any,
          params: {
            acknowledgementNumber: params.acknowledgementNumber,
            assessmentYear: params.assessmentYear || "AY 2026-27",
            revisionReason: selectedReason,
            otherReasonText: cleanOtherText,
            isEditing: reasonChanged ? "false" : "true",
            fromReasonEdit: "true",
          },
        });
      }
    } catch (e) {
      console.error("Error updating revision reason:", e);
      Alert.alert("Error", "Failed to update revision reason.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <View style={[styles.container, getContainerInsetsStyle(insets.top)]}>
      <FocusAwareStatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />

      {/* Screen Header */}
      <RevisedItrHeader
        subtitle="Reason for Revision"
        currentStep={2}
        totalSteps={5}
        hideBackButton={Boolean(isEditMode || params.isEditing === "true")}
        onBack={() => {
          if (onBack) {
            onBack();
          } else {
            router.push({
              pathname: "/service/revised-itr" as any,
              params: {
                acknowledgementNumber: params.acknowledgementNumber,
                assessmentYear: params.assessmentYear,
              },
            });
          }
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
          <Text style={styles.pageTitle}>Choose Reason for Revision</Text>
          <Text style={styles.pageSubtitle}>
            Select the primary reason for revising your filed return.
          </Text>
        </View>

        {/* Reason Cards List */}
        {REVISION_REASONS.map((reason) => (
          <RevisionReasonCard
            key={reason.id}
            item={reason}
            isSelected={selectedReason === reason.id}
            onSelect={(id) => {
              setSelectedReason(id);
              if (id !== "other") {
                setOtherReasonText("");
                setStoreOtherReasonText(null);
              }
              if (otherError) setOtherError(null);
            }}
          />
        ))}

        {/* Free Text Input if "Other Reason" Selected */}
        {selectedReason === "other" && (
          <View style={styles.otherInputGroup}>
            <View style={styles.labelRow}>
              <Text style={styles.otherInputLabel}>
                Specify your reason for revision <Text style={styles.requiredStar}>*</Text>
              </Text>
              <Text style={styles.charCount}>{otherReasonText.length}/500</Text>
            </View>
            <TextInput
              style={[
                styles.otherTextInput,
                otherError ? styles.inputError : null,
              ]}
              placeholder="Enter description (alphanumeric and spaces only)"
              placeholderTextColor="#94A3B8"
              multiline
              numberOfLines={3}
              maxLength={500}
              value={otherReasonText}
              onChangeText={handleOtherTextChange}
            />
            {otherError ? (
              <Text style={styles.errorText}>{otherError}</Text>
            ) : null}
          </View>
        )}

        {/* Action Button — In Scroll Flow */}
        <View style={styles.buttonWrapper}>
          {Boolean(isWorkflowControlled ? isEditMode : (isEditMode || params.isEditing === "true")) ? (
            /* Separate Button 1: Update & Continue (PUT Method) */
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={handleUpdateAndContinue}
              style={[
                styles.continueButton,
                (!selectedReason || isSubmitting) && { opacity: 0.6 },
              ]}
              disabled={isSubmitting || !selectedReason}
            >
              {isSubmitting ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={styles.continueButtonText}>Update & Continue</Text>
              )}
            </TouchableOpacity>
          ) : (
            /* Separate Button 2: Continue (POST Method) */
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={handleContinue}
              style={[
                styles.continueButton,
                (!selectedReason || isSubmitting) && { opacity: 0.6 },
              ]}
              disabled={isSubmitting || !selectedReason}
            >
              {isSubmitting ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={styles.continueButtonText}>Continue</Text>
              )}
            </TouchableOpacity>
          )}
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

export default RevisionReasonScreen;

