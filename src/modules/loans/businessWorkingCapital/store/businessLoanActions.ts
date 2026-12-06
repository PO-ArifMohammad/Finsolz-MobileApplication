import type { StoreApi } from "zustand";
import { removeEmoji } from "@/shared/utils/emojiFilter";
import { validateBusinessLoanForm } from "../validation/businessLoanValidation";
import {
  createInitialBusinessFormData,
  type LoansStoreState,
} from "../../store/loansStore.types";

type BusinessActionKeys =
  | "setLoanType"
  | "setBusinessProfileField"
  | "setBusinessLoanField"
  | "setWorkingCapitalField"
  | "validateBusinessForm"
  | "validateBusinessField"
  | "clearBusinessErrors"
  | "resetBusinessFormData";

const BUSINESS_LOAN_ERROR_MAP: Record<string, string> = {
  loanAmount: "businessLoanAmount",
  purpose: "businessLoanPurpose",
  purposeOther: "businessLoanPurposeOther",
  purposeDescription: "businessLoanDescription",
  projectCost: "businessLoanProjectCost",
};

const WORKING_CAPITAL_ERROR_MAP: Record<string, string> = {
  loanAmount: "workingCapitalAmount",
  purpose: "workingCapitalPurpose",
  purposeOther: "workingCapitalPurposeOther",
  purposeDescription: "workingCapitalDescription",
  monthlySales: "monthlySales",
  monthlyExpenses: "monthlyExpenses",
};

/** Business & Working Capital Loan form actions of the loans store. */
export function createBusinessLoanActions(
  set: StoreApi<LoansStoreState>["setState"],
  get: StoreApi<LoansStoreState>["getState"]
): Pick<LoansStoreState, BusinessActionKeys> {
  return {
    setLoanType: (type) =>
      set((state) => {
        const uploadedDocuments = { ...state.uploadedDocuments };
        if (state.businessFormData.loanType !== type) {
          delete uploadedDocuments.bank_statement;
        }
        return {
          businessFormData: { ...state.businessFormData, loanType: type },
          uploadedDocuments,
          businessErrors: {},
        };
      }),

    setBusinessProfileField: (field, value) =>
      set((state) => {
        const cleanValue = (typeof value === "string" ? removeEmoji(value) : value) as typeof value;
        const nextErrors = { ...state.businessErrors };
        delete nextErrors[field as string];
        const uploadedDocuments = { ...state.uploadedDocuments };
        if (
          field === "isGstRegistered" &&
          state.businessFormData.businessProfile.isGstRegistered !== value
        ) {
          delete uploadedDocuments.gst_certificate;
        }
        return {
          businessFormData: {
            ...state.businessFormData,
            businessProfile: {
              ...state.businessFormData.businessProfile,
              [field]: cleanValue,
            },
          },
          uploadedDocuments,
          businessErrors: nextErrors,
        };
      }),

    setBusinessLoanField: (field, value) =>
      set((state) => {
        const cleanValue = (typeof value === "string" ? removeEmoji(value) : value) as typeof value;
        const nextErrors = { ...state.businessErrors };
        const errorKey = BUSINESS_LOAN_ERROR_MAP[field];
        if (errorKey) delete nextErrors[errorKey];
        return {
          businessFormData: {
            ...state.businessFormData,
            businessLoan: {
              ...state.businessFormData.businessLoan,
              [field]: cleanValue,
            },
          },
          businessErrors: nextErrors,
        };
      }),

    setWorkingCapitalField: (field, value) =>
      set((state) => {
        const cleanValue = (typeof value === "string" ? removeEmoji(value) : value) as typeof value;
        const nextErrors = { ...state.businessErrors };
        const errorKey = WORKING_CAPITAL_ERROR_MAP[field];
        if (errorKey) delete nextErrors[errorKey];
        return {
          businessFormData: {
            ...state.businessFormData,
            workingCapital: {
              ...state.businessFormData.workingCapital,
              [field]: cleanValue,
            },
          },
          businessErrors: nextErrors,
        };
      }),

    validateBusinessForm: () => {
      const { isValid, errors } = validateBusinessLoanForm(get().businessFormData);
      set({ businessErrors: errors });
      return isValid;
    },

    validateBusinessField: (errorKey) => {
      const { errors } = validateBusinessLoanForm(get().businessFormData);
      set((state) => {
        const next = { ...state.businessErrors };
        if (errors[errorKey]) next[errorKey] = errors[errorKey];
        else delete next[errorKey];
        return { businessErrors: next };
      });
    },

    clearBusinessErrors: () => set({ businessErrors: {} }),

    resetBusinessFormData: () =>
      set({
        businessFormData: createInitialBusinessFormData(),
        businessErrors: {},
      }),
  };
}
