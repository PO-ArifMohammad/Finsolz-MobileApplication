import { useEffect, useRef, useCallback } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useLocalSearchParams } from "expo-router";
import { useUniversalDraftGuard } from "@/shared/hooks/useUniversalDraftGuard";
import { useApplicationStore } from "@/store/applicationStore";
import { getActiveCustomerMobile, removeDraftRecord, persistDraftRecord } from "@/store/applicationStorage";
import { useCompanyRegistrationStore } from "../store/companyRegistrationSlice";
import { sanitizeCompanyDraft } from "../validation/companyValidationUtils";
import type { CompanyRegistrationDraft } from "../types/registration.types";
import type { ApplicationDocument } from "@/types/domain";
import { logger } from "@/core/logging/logger";

export function useCompanyRegistrationDraftGuard() {
  const params = useLocalSearchParams<{ step?: string; resume?: string }>();
  const draft = useCompanyRegistrationStore((s) => s.draft);
  const editingStep = useCompanyRegistrationStore((s) => s.editingStep);
  const setDraft = useCompanyRegistrationStore((s) => s.setDraft);
  const setStep = useCompanyRegistrationStore((s) => s.setStep);
  const setRegistrationId = useCompanyRegistrationStore((s) => s.setRegistrationId);
  const clearEditingStep = useCompanyRegistrationStore((s) => s.clearEditingStep);
  const clearAllFieldErrors = useCompanyRegistrationStore((s) => s.clearAllFieldErrors);
  const resetRegistration = useCompanyRegistrationStore((s) => s.resetRegistration);
  const saveActiveDirectorDraft = useCompanyRegistrationStore((s) => s.saveActiveDirectorDraft);
  const saveCompanyRegistrationDraft = useApplicationStore((s) => s.saveCompanyRegistrationDraft);
  const clearCompanyRegistrationDraft = useApplicationStore((s) => s.clearCompanyRegistrationDraft);

  const hasRestoredDraftRef = useRef(false);

  useEffect(() => {
    if (hasRestoredDraftRef.current) return;
    hasRestoredDraftRef.current = true;

    const restoreDraft = async () => {
      const current = useCompanyRegistrationStore.getState().draft;
      const isExplicitResume = params.resume === 'true' || Boolean(params.step);
      if (!isExplicitResume && (current.currentStep > 0 || Boolean(current.company.companyType))) {
        return;
      }

      const queryStep = params.step ? parseInt(params.step, 10) : undefined;
      const validQueryStep =
        typeof queryStep === "number" && !isNaN(queryStep) && queryStep >= 0 && queryStep < 7
          ? queryStep
          : undefined;

      // 1. Check in-memory zustandDraft from applicationStore
      const zustandDraft = useApplicationStore.getState().companyRegistrationDraft;
      if (zustandDraft?.formData) {
        const fd = zustandDraft.formData as unknown as CompanyRegistrationDraft;
        if (fd.status !== "Submitted") {
          const targetStep =
            validQueryStep ??
            (typeof zustandDraft.step === "number" ? zustandDraft.step : (fd.currentStep ?? 0));
          const sanitized = sanitizeCompanyDraft({ ...fd, currentStep: targetStep });
          const restoredRegId = (fd as CompanyRegistrationDraft & { registrationId?: string }).registrationId;
          setDraft(sanitized);
          if (restoredRegId) {
            setRegistrationId(restoredRegId);
          }
          if (targetStep > 0 && targetStep < 7) {
            setStep(targetStep);
          }
          return;
        }
      }

      // 2. Check AsyncStorage draft
      const clean = getActiveCustomerMobile();
      try {
        const raw =
          (clean ? await AsyncStorage.getItem(`@finsolz_draft_${clean}_company-registration`) : null) ||
          (await AsyncStorage.getItem("@finsolz_draft__company-registration"));
        if (raw) {
          const parsed = JSON.parse(raw) as {
            formData?: Record<string, unknown>;
            step?: number;
            stepIndex?: number;
          };
          if (parsed.formData) {
            const fd = parsed.formData as unknown as CompanyRegistrationDraft;
            if (fd.status !== "Submitted") {
              const targetStep =
                validQueryStep ??
                (typeof parsed.step === "number"
                  ? parsed.step
                  : typeof parsed.stepIndex === "number"
                  ? parsed.stepIndex
                  : (fd.currentStep ?? 0));
              const sanitized = sanitizeCompanyDraft({ ...fd, currentStep: targetStep });
              const restoredRegId = (fd as CompanyRegistrationDraft & { registrationId?: string }).registrationId;
              setDraft(sanitized);
              if (restoredRegId) {
                setRegistrationId(restoredRegId);
              }
              if (targetStep > 0 && targetStep < 7) {
                setStep(targetStep);
              }
            }
          }
        }
      } catch (err) {
        logger.warn("[useCompanyRegistrationDraftGuard] Failed to restore draft from AsyncStorage:", {
          error: err,
        });
      }
    };

    void restoreDraft();
  }, [params.step, params.resume, setDraft, setStep, setRegistrationId]);

  const hasAnyDataEntered = useCallback((): boolean => {
    const state = useCompanyRegistrationStore.getState();
    const d = state.draft;
    const isEditing = state.editingStep !== null;
    return (
      isEditing ||
      d.currentStep === 6 ||
      d.currentStep > 0 ||
      Boolean(d.company.companyType) ||
      Boolean(d.company.primaryActivity) ||
      Boolean(d.company.proposedName1) ||
      Boolean(d.company.registeredAddressLine) ||
      Boolean(d.directors && d.directors.length > 0) ||
      Boolean(d.company.authorizedCapital && d.company.authorizedCapital > 0) ||
      Boolean(d.documents && d.documents.some((doc) => doc.status === "Uploaded" || doc.fileUri))
    );
  }, []);

  const draftGuard = useUniversalDraftGuard({
    isDirty: hasAnyDataEntered,
    onSaveDraft: async () => {
      const activeDraft = useCompanyRegistrationStore.getState().activeDirectorDraft;
      if (activeDraft?.formData) {
        saveActiveDirectorDraft();
      }
      const currentDraft = useCompanyRegistrationStore.getState().draft;
      const currentRegId = useCompanyRegistrationStore.getState().registrationId;
      const currentEditingStep = useCompanyRegistrationStore.getState().editingStep;
      clearEditingStep();
      const targetStep = currentDraft.currentStep;
      const sanitized = sanitizeCompanyDraft(currentDraft);
      const serializedForm = {
        ...sanitized,
        ...(currentRegId ? { registrationId: currentRegId } : {}),
        ...(currentEditingStep !== null ? { editingStep: currentEditingStep } : {}),
      };

      saveCompanyRegistrationDraft({
        step: targetStep,
        stepIndex: targetStep,
        formData: serializedForm as unknown as Record<string, unknown>,
        documents: (sanitized.documents || []) as unknown as ApplicationDocument[],
        updatedAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      });

      const clean = getActiveCustomerMobile();
      await persistDraftRecord(clean, "company-registration", {
        serviceKey: "company-registration",
        serviceName: "Company Incorporation",
        category: "BUSINESS",
        step: targetStep,
        stepIndex: targetStep,
        formData: serializedForm,
        documents: sanitized.documents || [],
        updatedAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      });
    },
    onDiscardDraft: async () => {
      clearEditingStep();
      clearAllFieldErrors();
      resetRegistration();
      clearCompanyRegistrationDraft();

      const clean = getActiveCustomerMobile();
      if (clean) {
        await removeDraftRecord(clean, "company-registration");
      }
      try {
        if (clean) {
          await AsyncStorage.removeItem(`@finsolz_draft_${clean}_company-registration`);
        }
        await AsyncStorage.removeItem("@finsolz_draft__company-registration");
      } catch (err) {
        logger.warn("[useCompanyRegistrationDraftGuard] Failed to discard AsyncStorage draft:", {
          error: err,
        });
      }
    },
    isSubmitted: () => {
      const d = useCompanyRegistrationStore.getState().draft;
      return d.status === "Submitted" || d.currentStep === 7;
    },
    discardDestination: "/(main)/home",
    saveDestination: "/(main)/home",
  });

  return {
    ...draftGuard,
    hasAnyDataEntered,
    clearCompanyRegistrationDraft,
  };
}
