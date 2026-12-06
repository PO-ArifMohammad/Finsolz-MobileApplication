import type { StoreApi } from "zustand";
import { normalizeDecimalMoneyInput } from "../../utils/moneyInput";
import { validateHomeLoanRequirementForm } from "../validation/homeLoanValidation";
import type { HomeLoanRequirementFormData } from "../types/homeLoan.types";
import {
  createInitialHomeLoanFormData,
  type LoansStoreState,
} from "../../store/loansStore.types";

type HomeLoanActionKeys =
  | "setHomeLoanField"
  | "validateHomeLoanForm"
  | "clearHomeLoanErrors"
  | "resetHomeLoanFormData";

const HOME_LOAN_MONEY_FIELDS = new Set<keyof HomeLoanRequirementFormData>([
  "loanAmount",
  "requestedAmount",
  "approximatePropertyValue",
  "propertyValue",
]);

const MIRRORED_HOME_FIELDS: Partial<
  Record<keyof HomeLoanRequirementFormData, keyof HomeLoanRequirementFormData>
> = {
  loanAmount: "requestedAmount",
  requestedAmount: "loanAmount",
  approximatePropertyValue: "propertyValue",
  propertyValue: "approximatePropertyValue",
};

/** Home Loan requirement form actions of the loans store. */
export function createHomeLoanActions(
  set: StoreApi<LoansStoreState>["setState"],
  get: StoreApi<LoansStoreState>["getState"]
): Pick<LoansStoreState, HomeLoanActionKeys> {
  return {
    setHomeLoanField: (field, value) =>
      set((state) => {
        const nextErrors = { ...state.homeLoanErrors };
        delete nextErrors[field];
        const cleanValue = (
          HOME_LOAN_MONEY_FIELDS.has(field) && typeof value === "string"
            ? normalizeDecimalMoneyInput(value)
            : value
        ) as typeof value;
        const updated = {
          ...state.homeLoanFormData,
          [field]: cleanValue,
        };
        const mirrorField = MIRRORED_HOME_FIELDS[field];
        if (mirrorField) {
          (updated as Record<string, unknown>)[mirrorField] = cleanValue;
          delete nextErrors[mirrorField];
        }
        return {
          homeLoanFormData: updated,
          homeLoanErrors: nextErrors,
        };
      }),

    validateHomeLoanForm: () => {
      const { isValid, errors } = validateHomeLoanRequirementForm(
        get().homeLoanFormData
      );
      set({ homeLoanErrors: errors });
      return isValid;
    },

    clearHomeLoanErrors: () => set({ homeLoanErrors: {} }),

    resetHomeLoanFormData: () =>
      set({
        homeLoanFormData: createInitialHomeLoanFormData(),
        homeLoanErrors: {},
      }),
  };
}
