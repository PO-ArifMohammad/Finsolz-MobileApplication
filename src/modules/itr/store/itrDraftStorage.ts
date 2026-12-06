import AsyncStorage from "@react-native-async-storage/async-storage";
import { useAuthStore } from "@/store/authStore";
import { useApplicationStore } from "@/store/applicationStore";
import { addDraftToIndex, removeDraftFromIndex } from "@/shared/hooks/useServiceDraft";
import { logger } from "@/core/logging/logger";
import { getInitialFormData } from "./itrInitialState";
import {
  recalculateItrForm,
  deepMergeItrFormData,
  buildApplicationDraftPayload,
} from "./itrStoreHelpers";
import type { ItrFilingFormData } from "../itr-filing/types/itrFiling.types";

export interface ItrDraftState {
  id: string;
  stepIndex: number;
  maxStepReached?: number;
  formData: ItrFilingFormData;
  updatedAt: string;
}

export const getCleanMobile = (): string => {
  const auth = useAuthStore.getState();
  const rawMobile =
    auth.customer?.mobile ||
    auth.authenticatedUser?.mobileNumber ||
    auth.mobileNumber ||
    "user";
  return String(rawMobile).replace(/\D/g, "") || "user";
};

export interface ItrDraftOperationsState {
  currentStep: number;
  maxStepReached: number;
  formData: ItrFilingFormData;
  itrDraft: ItrDraftState | null;
  _draftCleared: boolean;
  _storageCleanFailed: boolean;
}

export const executeSaveItrDraft = async (
  get: () => ItrDraftOperationsState,
  set: (partial: Partial<ItrDraftOperationsState>) => void
): Promise<void> => {
  const { currentStep, maxStepReached, formData, itrDraft: existingDraft } = get();
  const draft: ItrDraftState = {
    id: existingDraft?.id || "itr-draft",
    stepIndex: currentStep,
    maxStepReached,
    formData,
    updatedAt: new Date().toISOString(),
  };
  set({ itrDraft: draft, _draftCleared: false, _storageCleanFailed: false });
  const clean = getCleanMobile();

  const storagePayload = {
    id: draft.id,
    serviceKey: "itr-filing",
    serviceName: "ITR Filing",
    category: "ITR",
    step: currentStep,
    stepIndex: currentStep,
    maxStepReached,
    formData,
    documents: formData.documents,
    updatedAt: draft.updatedAt,
  };
  await AsyncStorage.setItem(
    `@finsolz_draft_${clean}_itr-filing`,
    JSON.stringify(storagePayload)
  );

  try {
    await addDraftToIndex(clean, "itr-filing");
  } catch (indexErr) {
    logger.warn("[ITRStore] Failed to update draft index", {
      error: indexErr instanceof Error ? indexErr.message : String(indexErr),
    });
  }

  try {
    const payload = buildApplicationDraftPayload(
      draft.id,
      currentStep,
      formData,
      draft.updatedAt
    );
    useApplicationStore.getState().saveItrDraft(payload);
  } catch (appStoreErr) {
    logger.warn("[ITRStore] Failed to sync applicationStore draft", {
      error: appStoreErr instanceof Error ? appStoreErr.message : String(appStoreErr),
    });
  }
};

export const executeRestoreItrDraft = async (
  get: () => ItrDraftOperationsState,
  set: (partial: Partial<ItrDraftOperationsState>) => void
): Promise<boolean> => {
  if (get()._draftCleared) return false;
  try {
    const clean = getCleanMobile();
    const raw = await AsyncStorage.getItem(`@finsolz_draft_${clean}_itr-filing`);
    const draftData = raw
      ? (JSON.parse(raw) as Partial<ItrDraftState> & {
          step?: number;
          filingData?: Partial<ItrFilingFormData>;
        })
      : get().itrDraft;
    if (!draftData) return false;
    const restoredStep =
        typeof draftData.stepIndex === "number"
          ? draftData.stepIndex
          : typeof draftData.step === "number"
            ? draftData.step
            : 0;

    const parsedMaxStep =
      typeof draftData.maxStepReached === "number"
        ? draftData.maxStepReached
        : restoredStep >= 3
          ? 3
          : restoredStep;
    const restoredMaxStep = Math.max(restoredStep, parsedMaxStep);

    const restoredFormData = draftData.formData || draftData.filingData;
    if (restoredFormData) {
      const merged = deepMergeItrFormData(getInitialFormData(), restoredFormData);
      const recalculated = recalculateItrForm(merged);
      set({
        currentStep: restoredStep,
        maxStepReached: restoredMaxStep,
        formData: recalculated,
        itrDraft: {
          id: draftData.id || "itr-draft",
          stepIndex: restoredStep,
          maxStepReached: restoredMaxStep,
          formData: recalculated,
          updatedAt: draftData.updatedAt || new Date().toISOString(),
        },
      });
      return true;
    }
    return false;
  } catch {
    return false;
  }
};

export const executeClearItrDraft = async (
  set: (partial: Partial<ItrDraftOperationsState>) => void
): Promise<void> => {
  set({ itrDraft: null, _draftCleared: true, _storageCleanFailed: false });
  const clean = getCleanMobile();
  useApplicationStore.getState().clearItrDraft();
  const results = await Promise.allSettled([
    removeDraftFromIndex(clean, "itr-filing"),
    AsyncStorage.removeItem(`@finsolz_draft_${clean}_itr-filing`),
  ]);
  if (results[1].status === "rejected") {
    set({ _storageCleanFailed: true });
    logger.warn(
      "[ITRStore] Draft AsyncStorage removal failed; restoration guard stays active",
      {
        reason:
          results[1].reason instanceof Error
            ? results[1].reason.message
            : String(results[1].reason),
      }
    );
  }
};
