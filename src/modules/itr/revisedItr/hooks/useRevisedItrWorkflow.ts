/**
 * Hook: useRevisedItrWorkflow
 * Centralized workflow orchestrator for Revised ITR flow.
 * Modeled directly on the robust GST Filing workflow (`useGstFiling`).
 *
 * Manages:
 * - currentStep: 1 to 5
 * - isEditMode: boolean (editing from Step 5 Review)
 * - Single UniversalDraftModal at top-level
 * - Android BackHandler & gesture back
 * - One-time draft hydration & persistence
 */

import { useState, useEffect, useCallback, useRef } from "react";
import { BackHandler } from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useApplicationStore } from "@/store/applicationStore";
import { getActiveCustomerMobile } from "@/store/applicationStorage";
import { useRevisedProgressStore } from "../store/revisedProgressStore";
import { useUniversalDraftGuard } from "@/shared/hooks/useUniversalDraftGuard";
import { PostSubmissionConfig } from "@/modules/itr/components/submission/CommonPostSubmissionScreen";

export interface RevisedItrWorkflow {
  currentStep: number;
  setCurrentStep: (step: number) => void;
  isEditMode: boolean;
  setIsEditMode: (val: boolean) => void;
  isSubmitting: boolean;
  setIsSubmitting: (val: boolean) => void;
  submissionConfig: PostSubmissionConfig | null;
  submittedAppId: string | null;
  handleSubmissionSuccess: (config: PostSubmissionConfig, appId: string) => void;
  handleBack: () => void;
  handleEditStep: (stepNumber: number) => void;
  handleContinueToNext: (reasonChanged?: boolean | { forceSequential?: boolean }) => void;
  handleFinishEditing: () => void;
  showDraftModal: boolean;
  handleSaveAndExit: () => Promise<void>;
  handleDiscardAndExit: () => Promise<void>;
  handleCancel: () => void;
  openDraftModal: () => void;
  hasAnyDataEntered: () => boolean;
}

export function useRevisedItrWorkflow(): RevisedItrWorkflow {
  const router = useRouter();
  const params = useLocalSearchParams<{
    step?: string;
    isEditing?: string;
    resume?: string;
  }>();

  const [currentStep, setCurrentStep] = useState<number>(() => {
    if (params.step) {
      const parsed = parseInt(params.step, 10);
      if (!isNaN(parsed) && parsed >= 1 && parsed <= 5) return parsed;
    }
    // Check in-memory draft directly on mount to open saved step immediately
    const activeDraft: any = useApplicationStore.getState().revisedItrDraft;
    const initialStep = activeDraft?.step || (activeDraft?.formData && activeDraft.formData.step);
    if (initialStep && initialStep >= 1 && initialStep <= 5) {
      return initialStep;
    }
    return 1;
  });
  const [isEditMode, setIsEditMode] = useState<boolean>(() => params.isEditing === "true");
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submissionConfig, setSubmissionConfig] = useState<PostSubmissionConfig | null>(null);
  const [submittedAppId, setSubmittedAppId] = useState<string | null>(null);

  const isSubmitted = useRevisedProgressStore((s) => s.isSubmitted);
  const saveRevisedItrDraft = useApplicationStore((state) => state.saveRevisedItrDraft);
  const clearRevisedItrDraft = useApplicationStore((state) => state.clearRevisedItrDraft);

  // Check if any data has been entered
  const hasAnyDataEntered = useCallback((): boolean => {
    const store = useRevisedProgressStore.getState();
    const hasAck = Boolean(store.acknowledgementNumber && store.acknowledgementNumber.trim().length > 0);
    const hasAy = Boolean(store.assessmentYear && store.assessmentYear.trim().length > 0);
    const hasReason = Boolean(store.revisionReason && store.revisionReason.trim().length > 0);
    const hasOtherReason = Boolean(store.otherReasonText && store.otherReasonText.trim().length > 0);
    const hasForm = Boolean(
      store.formData &&
        Object.values(store.formData).some((v) => typeof v === "string" && v.trim().length > 0)
    );
    const hasDocs = Boolean(
      store.documents &&
        store.documents.some((d) => Boolean(d.fileUri || d.status === "uploaded"))
    );
    const hasBackend = Boolean(store.revisedItrId);
    return hasAck || hasAy || hasReason || hasOtherReason || hasForm || hasDocs || hasBackend;
  }, []);

  const onSaveDraft = useCallback(async () => {
    const store = useRevisedProgressStore.getState();
    const draftPayload = {
      id: "revised-itr-draft",
      step: currentStep,
      acknowledgementNumber: store.acknowledgementNumber,
      assessmentYear: store.assessmentYear,
      revisionReason: store.revisionReason,
      otherReasonText: store.otherReasonText,
      formData: store.formData ? { ...store.formData } : undefined,
      documents: store.documents ? [...store.documents] : undefined,
      revisedItrId: store.revisedItrId,
      revisionReasonId: store.revisionReasonId,
      detailsId: store.detailsId,
      documentId: store.documentId,
      maxStepReached: Math.max(store.maxStepReached, currentStep),
      updatedAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    saveRevisedItrDraft(draftPayload as any);

    try {
      const cleanMobile = getActiveCustomerMobile();
      if (cleanMobile) {
        await AsyncStorage.setItem(
          `@finsolz_draft_${cleanMobile}_revised-itr`,
          JSON.stringify(draftPayload)
        );
      }
    } catch {
      // Non-blocking storage fallback
    }
  }, [currentStep, saveRevisedItrDraft]);

  const onDiscardDraft = useCallback(async () => {
    clearRevisedItrDraft();
    useRevisedProgressStore.getState().reset();
    try {
      const cleanMobile = getActiveCustomerMobile();
      if (cleanMobile) {
        await AsyncStorage.removeItem(`@finsolz_draft_${cleanMobile}_revised-itr`);
      }
    } catch {
      // Non-blocking removal fallback
    }
  }, [clearRevisedItrDraft]);

  // Unified Draft Guard at root level
  const {
    showDraftModal,
    openDraftModal,
    handleSaveAndExit,
    handleDiscardAndExit,
    handleCancel,
    markSubmitted,
  } = useUniversalDraftGuard({
    isSubmitted: () => isSubmitted || currentStep > 5,
    isDirty: () => !isSubmitted && hasAnyDataEntered(),
    onSaveDraft,
    onDiscardDraft,
  });

  const handleSubmissionSuccess = useCallback(
    (config: PostSubmissionConfig, appId: string) => {
      markSubmitted();
      setSubmittedAppId(appId);
      setSubmissionConfig(config);
      setCurrentStep(6);
    },
    [markSubmitted]
  );

  // Step navigation helper: advances forward or returns to review if in edit mode.
  // If reasonChanged is true (or forceSequential), the user changed their revision reason
  // and must proceed sequentially through Step 3 and Step 4 before returning to Review.
  const handleContinueToNext = useCallback((reasonChanged?: boolean | { forceSequential?: boolean }) => {
    const isReasonChanged = typeof reasonChanged === "boolean" ? reasonChanged : Boolean(reasonChanged?.forceSequential);

    if (isReasonChanged) {
      setIsEditMode(false);
      setCurrentStep(3);
      return;
    }

    if (isEditMode) {
      setIsEditMode(false);
      setCurrentStep(5);
    } else {
      setCurrentStep((prev) => Math.min(prev + 1, 5));
    }
  }, [isEditMode]);

  const handleFinishEditing = useCallback(() => {
    setIsEditMode(false);
    setCurrentStep(5);
  }, []);

  // Back button handling
  const handleBack = useCallback(() => {
    // Step 6 (Submitted screen): back navigates cleanly to Home
    if (currentStep === 6) {
      router.replace("/(main)/home" as any);
      return;
    }

    // Edit mode (editing from review): header back returns to the Review screen
    if (isEditMode) {
      setIsEditMode(false);
      setCurrentStep(5);
      return;
    }

    // Steps 2 to 5: header back goes to the previous step (the phone's own back shows Save to Draft)
    if (currentStep > 1) {
      setCurrentStep((prev) => prev - 1);
      return;
    }

    // currentStep === 1: exiting flow — prompt if unsaved data exists
    if (hasAnyDataEntered()) {
      openDraftModal();
    } else {
      if (router.canGoBack()) {
        router.back();
      } else {
        router.replace("/service/itr");
      }
    }
  }, [currentStep, isEditMode, hasAnyDataEntered, openDraftModal, router]);

  const handleEditStep = useCallback((stepNumber: number) => {
    setIsEditMode(true);
    setCurrentStep(stepNumber);
  }, []);

  // Hardware Back / Swipe Back gesture handling (Android)
  useEffect(() => {
    const onBackPress = () => {
      // Step 6 (Submitted screen): back navigates to Home
      if (currentStep === 6) {
        router.replace("/(main)/home" as any);
        return true;
      }

      // Step 5 (Review Screen), Edit mode, or any step with entered data:
      // Trigger the universal Save to Draft card with the 3 options
      if (currentStep === 5 || isEditMode || hasAnyDataEntered()) {
        openDraftModal();
        return true;
      }

      if (router.canGoBack()) {
        router.back();
      } else {
        router.replace("/service/itr");
      }
      return true;
    };

    const sub = BackHandler.addEventListener("hardwareBackPress", onBackPress);
    return () => sub.remove();
  }, [currentStep, isEditMode, hasAnyDataEntered, openDraftModal, router]);

  // One-time draft restoration on mount
  const hasRestoredRef = useRef(false);

  useEffect(() => {
    if (hasRestoredRef.current) return;
    hasRestoredRef.current = true;

    const restoreDraft = async () => {
      // Check in-memory applicationStore draft or AsyncStorage draft
      let activeDraft: any = useApplicationStore.getState().revisedItrDraft;

      if (!activeDraft) {
        try {
          const cleanMobile = getActiveCustomerMobile();
          if (cleanMobile) {
            const raw = await AsyncStorage.getItem(`@finsolz_draft_${cleanMobile}_revised-itr`);
            if (raw) {
              activeDraft = JSON.parse(raw);
            }
          }
        } catch {
          // ignore error
        }
      }

      if (!activeDraft) return;

      // Extract the actual draft object (handling both raw draftPayload and wrapped { formData: draftPayload })
      let draftData: any = activeDraft;
      if (activeDraft.formData && typeof activeDraft.formData === "object" && activeDraft.formData.step) {
        draftData = activeDraft.formData;
      }

      if (draftData) {
        const store = useRevisedProgressStore.getState();
        if (draftData.acknowledgementNumber) {
          store.setAcknowledgementNumber(draftData.acknowledgementNumber);
        }
        if (draftData.assessmentYear) {
          store.setAssessmentYear(draftData.assessmentYear);
        }
        if (draftData.revisionReason) {
          store.setRevisionReason(draftData.revisionReason);
        }
        if (draftData.otherReasonText) {
          store.setOtherReasonText(draftData.otherReasonText);
        }
        if (draftData.formData) {
          store.replaceFormData(draftData.formData);
        }
        if (draftData.documents) {
          store.setDocuments(draftData.documents);
        }
        store.setBackendIds({
          revisedItrId: draftData.revisedItrId,
          revisionReasonId: draftData.revisionReasonId,
          detailsId: draftData.detailsId,
          documentId: draftData.documentId,
        });
        if (draftData.maxStepReached) {
          store.setMaxStepReached(draftData.maxStepReached);
        }

        // Auto-resume to saved step if no explicit route step passed
        const targetStep = draftData.step || draftData.maxStepReached;
        if (!params.step && targetStep && targetStep >= 1 && targetStep <= 5) {
          setCurrentStep(targetStep);
        }
      }
    };

    void restoreDraft();
  }, [params.step, params.isEditing]);

  return {
    currentStep,
    setCurrentStep,
    isEditMode,
    setIsEditMode,
    isSubmitting,
    setIsSubmitting,
    submissionConfig,
    submittedAppId,
    handleSubmissionSuccess,
    handleBack,
    handleEditStep,
    handleContinueToNext,
    handleFinishEditing,
    showDraftModal,
    handleSaveAndExit,
    handleDiscardAndExit,
    handleCancel,
    openDraftModal,
    hasAnyDataEntered,
  };
}
