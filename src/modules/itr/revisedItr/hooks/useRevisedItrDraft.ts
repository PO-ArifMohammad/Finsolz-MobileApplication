import { useEffect, useCallback, useRef } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useUniversalDraftGuard } from "@/shared/hooks/useUniversalDraftGuard";
import { useApplicationStore } from "@/store/applicationStore";
import { getActiveCustomerMobile } from "@/store/applicationStorage";
import { useRevisedProgressStore } from "../store/revisedProgressStore";

export interface UseRevisedItrDraftOptions {
  step: number;
  acknowledgementNumber?: string;
  assessmentYear?: string;
  isEditing?: boolean;
  enabled?: boolean;
}

export function useRevisedItrDraft({
  step,
  acknowledgementNumber,
  assessmentYear,
  isEditing = false,
  enabled = true,
}: UseRevisedItrDraftOptions) {
  const isSubmitted = useRevisedProgressStore((s) => s.isSubmitted);
  const resetStore = useRevisedProgressStore((s) => s.reset);
  const saveRevisedItrDraft = useApplicationStore((s) => s.saveRevisedItrDraft);
  const clearRevisedItrDraft = useApplicationStore((s) => s.clearRevisedItrDraft);

  const isDirty = useCallback(() => {
    if (isSubmitted || !enabled) return false;
    const store = useRevisedProgressStore.getState();
    const cleanAck = acknowledgementNumber || store.acknowledgementNumber || undefined;
    const cleanAy = assessmentYear || store.assessmentYear || undefined;
    const hasAck = Boolean(cleanAck?.trim());
    const hasAy = Boolean(cleanAy?.trim());
    const hasReason = Boolean(store.revisionReason);
    const hasForm = Boolean(
      store.formData &&
        Object.values(store.formData).some((v) => typeof v === "string" && v.trim().length > 0)
    );
    const hasDocs = Boolean(
      store.documents &&
        store.documents.some((d) => Boolean(d.fileUri || d.status === "uploaded"))
    );
    const hasBackend = Boolean(store.revisedItrId);

    return hasAck || hasAy || hasReason || hasForm || hasDocs || hasBackend;
  }, [acknowledgementNumber, assessmentYear, isSubmitted]);

  const onSaveDraft = useCallback(async () => {
    const store = useRevisedProgressStore.getState();
    const cleanAck = acknowledgementNumber || store.acknowledgementNumber || undefined;
    const cleanAy = assessmentYear || store.assessmentYear || undefined;
    const draftPayload = {
      step,
      acknowledgementNumber: cleanAck,
      assessmentYear: cleanAy,
      revisionReason: store.revisionReason || undefined,
      formData: store.formData ? { ...store.formData } : undefined,
      documents: store.documents ? [...store.documents] : undefined,
      revisedItrId: store.revisedItrId,
      revisionReasonId: store.revisionReasonId,
      detailsId: store.detailsId,
      documentId: store.documentId,
      maxStepReached: Math.max(store.maxStepReached, step),
      updatedAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    saveRevisedItrDraft({
      id: "revised-itr-draft",
      step,
      formData: draftPayload as unknown as Record<string, unknown>,
      updatedAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    });

    const mobile = getActiveCustomerMobile();
    try {
      await AsyncStorage.setItem(
        `@finsolz_draft_${mobile}_revised-itr`,
        JSON.stringify(draftPayload)
      );
    } catch {
      // Storage write error ignored
    }
  }, [step, acknowledgementNumber, assessmentYear, saveRevisedItrDraft]);

  const onDiscardDraft = useCallback(async () => {
    clearRevisedItrDraft();
    const mobile = getActiveCustomerMobile();
    try {
      await AsyncStorage.removeItem(`@finsolz_draft_${mobile}_revised-itr`);
    } catch {
      // Ignore
    }
    resetStore();
  }, [clearRevisedItrDraft, resetStore]);

  const draftGuard = useUniversalDraftGuard({
    isDirty,
    onSaveDraft,
    onDiscardDraft,
    isSubmitted: () => isSubmitted,
    saveDestination: "/service/itr",
    discardDestination: "/service/itr",
  });

  return {
    ...draftGuard,
    handleKeepEditing: draftGuard.handleCancel,
    clearRevisedItrDraft,
  };
}

export interface RevisedItrDraftRestoredData {
  acknowledgementNumber?: string;
  assessmentYear?: string;
  step?: number;
  revisionReason?: string;
  otherReasonText?: string;
  formData?: any;
  documents?: any[];
  revisedItrId?: string;
}

/**
 * Restores saved draft on initial mount of the Revised ITR flow.
 */
export function useRevisedItrDraftRestore(
  enabled: boolean,
  onRestore: (draft: RevisedItrDraftRestoredData) => void
) {
  const onRestoreRef = useRef(onRestore);
  onRestoreRef.current = onRestore;
  const hasRestoredRef = useRef(false);

  useEffect(() => {
    if (!enabled || hasRestoredRef.current) return;
    hasRestoredRef.current = true;

    const restore = async () => {
      const state = useRevisedProgressStore.getState();

      const zustandDraft = useApplicationStore.getState().revisedItrDraft;
      if (!zustandDraft) return;
      let draftData: any = zustandDraft?.formData;
      if (!draftData) {
        const mobile = getActiveCustomerMobile();
        try {
          const raw = await AsyncStorage.getItem(`@finsolz_draft_${mobile}_revised-itr`);
          if (raw) {
            const parsed = JSON.parse(raw);
            draftData = parsed.formData || parsed;
          }
        } catch {
          // Ignore parse errors
        }
      }

      if (draftData) {
        if (draftData.acknowledgementNumber) {
          state.setAcknowledgementNumber(draftData.acknowledgementNumber);
        }
        if (draftData.assessmentYear) {
          state.setAssessmentYear(draftData.assessmentYear);
        }
        if (draftData.revisionReason) {
          state.setRevisionReason(draftData.revisionReason);
        }
        if (draftData.formData) {
          state.setFormData(draftData.formData);
        }
        if (draftData.documents) {
          state.setDocuments(draftData.documents);
        }
        state.setBackendIds({
          revisedItrId: draftData.revisedItrId,
          revisionReasonId: draftData.revisionReasonId,
          detailsId: draftData.detailsId,
          documentId: draftData.documentId,
        });
        if (draftData.step) {
          state.setMaxStepReached(draftData.step);
        }
        onRestoreRef.current({
          acknowledgementNumber: draftData.acknowledgementNumber || state.acknowledgementNumber,
          assessmentYear: draftData.assessmentYear || state.assessmentYear,
          step: draftData.step || state.maxStepReached,
          revisionReason: draftData.revisionReason || state.revisionReason || undefined,
          formData: draftData.formData || state.formData,
          documents: draftData.documents || state.documents || undefined,
          revisedItrId: draftData.revisedItrId || state.revisedItrId,
        });
      } else if (state.acknowledgementNumber || state.assessmentYear || state.revisedItrId) {
        onRestoreRef.current({
          acknowledgementNumber: state.acknowledgementNumber,
          assessmentYear: state.assessmentYear,
          step: state.maxStepReached,
          revisionReason: state.revisionReason || undefined,
          formData: state.formData,
          documents: state.documents || undefined,
          revisedItrId: state.revisedItrId,
        });
      }
    };

    restore();
  }, [enabled]);
}
