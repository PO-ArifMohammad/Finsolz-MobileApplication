import AsyncStorage from "@react-native-async-storage/async-storage";
import { useApplicationStore } from "@/store/applicationStore";
import { getActiveCustomerMobile } from "@/store/applicationStorage";
import { useLoansStore, type LoanStep } from "./loansStore";
import type { LoansStoreState } from "./loansStore.types";

/** Form field of the loans store that holds each loan category's details. */
const FORM_KEY_BY_CATEGORY: Record<string, keyof LoansStoreState> = {
  "business-loan": "businessFormData",
  "personal-loan": "personalFormData",
  "home-loan": "homeLoanFormData",
  "property-loan": "propertyFormData",
  "vehicle-loan": "vehicleFormData",
  "machinery-loan": "machineryFormData",
  "msme-loan": "msmeFormData",
  "project-finance": "projectFinanceFormData",
};

const STEP_INDEX: Partial<Record<LoanStep, number>> = { documents: 1, review: 2 };

export interface LoanDraftSnapshot {
  categoryId: string;
  activeStep: LoanStep;
  completedSteps: LoanStep[];
  currentDraftId: string | null;
  kycData: LoansStoreState["kycData"];
  formKey: keyof LoansStoreState;
  form: unknown;
  uploadedDocuments: LoansStoreState["uploadedDocuments"];
}

/** Saves the open application so it can be resumed from Loans, Home and My Applications. */
export function saveLocalLoanDraft(): void {
  const state = useLoansStore.getState();
  const category = state.selectedCategory;
  const formKey = category && FORM_KEY_BY_CATEGORY[category.id];
  if (!category || !formKey) return;

  const snapshot: LoanDraftSnapshot = {
    categoryId: category.id,
    activeStep: state.activeStep,
    completedSteps: state.completedSteps,
    currentDraftId: state.currentDraftId,
    kycData: state.kycData,
    formKey,
    form: state[formKey],
    uploadedDocuments: state.uploadedDocuments,
  };
  useApplicationStore.getState().saveLoanDraft(category.id, category.title, {
    step: STEP_INDEX[state.activeStep] ?? 0,
    formData: snapshot as unknown as Record<string, unknown>,
    updatedAt: new Date().toISOString(),
  });
}

export function clearLocalLoanDraft(categoryId?: string | null): void {
  if (categoryId) useApplicationStore.getState().clearLoanDraft(categoryId);
}

export async function loadLocalLoanDraft(
  categoryId: string
): Promise<LoanDraftSnapshot | null> {
  try {
    const cleanId = categoryId.replace(/^loan-/, "");
    const raw = await AsyncStorage.getItem(
      `@finsolz_draft_${getActiveCustomerMobile()}_loan-${cleanId}`
    );
    const snapshot = raw ? (JSON.parse(raw)?.formData as LoanDraftSnapshot | undefined) : undefined;
    return snapshot && snapshot.categoryId === cleanId && snapshot.formKey ? snapshot : null;
  } catch {
    return null;
  }
}

/** Puts a saved draft back into the loans store (after the category is selected). */
export function applyLoanDraft(snapshot: LoanDraftSnapshot): void {
  const state = useLoansStore.getState();
  useLoansStore.setState({
    kycData: { ...state.kycData, ...snapshot.kycData },
    [snapshot.formKey]: snapshot.form,
    uploadedDocuments: snapshot.uploadedDocuments ?? {},
    completedSteps: snapshot.completedSteps ?? [],
    currentDraftId: snapshot.currentDraftId ?? null,
    activeStep: snapshot.activeStep,
    returnToReview: false,
  } as Partial<LoansStoreState>);
}

/** Selects a loan and restores its saved draft, if any. */
export async function openLoanWithDraft(productId: string): Promise<void> {
  const snapshot = await loadLocalLoanDraft(productId);
  const selected = useLoansStore.getState().selectLoanProduct(productId);
  if (selected && snapshot) applyLoanDraft(snapshot);
}
