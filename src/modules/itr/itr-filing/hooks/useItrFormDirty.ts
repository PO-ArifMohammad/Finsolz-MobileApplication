import { useRef, useCallback } from "react";
import type { ItrFilingFormData } from "../types/itrFiling.types";

interface UseItrFormDirtyOptions {
  formData: ItrFilingFormData;
  isCategoryConfirmed: boolean;
  currentStep: number;
}

export function useItrFormDirty({
  formData,
  isCategoryConfirmed,
  currentStep,
}: UseItrFormDirtyOptions) {
  // Set to true only when the user explicitly taps a category card.
  // Never set by auto-populated profile data, so it is safe to use as the sole
  // dirty indicator for the category selection screen.
  const categorySelectedRef = useRef(false);
  const hasUserEditedRef = useRef(false);

  const markUserEdited = useCallback(() => {
    hasUserEditedRef.current = true;
  }, []);

  const markCategorySelected = useCallback(() => {
    categorySelectedRef.current = true;
    hasUserEditedRef.current = true;
  }, []);

  const isFormDirty = useCallback(() => {
    // The category selection screen never offers Save to Draft: a selection there is not kept.
    if (!isCategoryConfirmed) return false;
    if (hasUserEditedRef.current || categorySelectedRef.current) return true;
    const p = formData.personalInfo;
    const hasAnyPersonal = Boolean(
      p.fatherSpouseName ||
        p.gender ||
        p.pan ||
        p.aadhaar ||
        p.name ||
        p.mobile ||
        p.email ||
        p.address ||
        p.residentialStatus ||
        p.filingType
    );
    const hasAnyBank = Boolean(
      formData.bankDetails?.accountNumber ||
        formData.bankDetails?.ifscCode ||
        formData.bankDetails?.bankName ||
        formData.bankAccountsList?.length > 0
    );
    const hasAnyIncome =
      (formData.calculation?.grossTotalIncome ?? 0) > 0 ||
      Boolean(formData.incomeSources?.salary?.grossSalary) ||
      Boolean(formData.incomeSources?.houseProperty?.annualRentReceived) ||
      Boolean(formData.incomeSources?.business?.grossTurnover) ||
      Boolean(formData.incomeSources?.otherSources?.savingsInterest);
    const hasAnyDocs = formData.documents.some((d) => Boolean(d.fileUri));
    return (
      hasAnyPersonal || hasAnyBank || hasAnyIncome || hasAnyDocs || currentStep > 0
    );
  }, [formData, isCategoryConfirmed, currentStep]);

  return {
    isFormDirty,
    markUserEdited,
    markCategorySelected,
  };
}
