import type { StoreApi } from "zustand";
import { removeEmoji } from "@/shared/utils/emojiFilter";
import { toSingleLine } from "../../utils/textInput";
import type { LoansStoreState } from "../../store/loansStore.types";
import { PROJECT_FINANCE_DOCUMENT_IDS, getProjectFinanceDocuments } from "../constants/projectFinanceDocuments";
import {
  createInitialProjectFinanceFormData,
  type ProjectFinanceFormData,
} from "../types/projectFinance.types";
import { validateProjectFinanceForm } from "../validation/projectFinanceValidation";

/**
 * Fields the customer types into. Only these are filtered: dropdown choices must be stored
 * exactly as listed (many contain "/", "&" or an en dash) or they stop matching their option.
 */
const FREE_TEXT_FIELDS = new Set<keyof ProjectFinanceFormData>([
  "projectName",
  "projectCategoryOther",
  "projectDescription",
  "projectLocation",
  "fundingPurposeOther",
  "fundUtilization",
  "companyName",
]);

/** Letters, digits and single spaces only: emoji and symbols are removed as they are typed. */
const stripDisallowed = (text: string): string =>
  toSingleLine(removeEmoji(text).replace(/[^\p{L}\p{M}\p{N} ]/gu, ""));

const normalizeValue = (field: keyof ProjectFinanceFormData, value: string): string => {
  if (field === "companyRegistrationNumber") {
    return removeEmoji(value).replace(/[^A-Za-z0-9]/g, "").toUpperCase();
  }
  return FREE_TEXT_FIELDS.has(field) ? stripDisallowed(value) : value;
};

export type ProjectFinanceActionKeys =
  | "setProjectFinanceField"
  | "validateProjectFinanceForm"
  | "clearProjectFinanceErrors"
  | "resetProjectFinanceFormData";

export function createProjectFinanceActions(
  set: StoreApi<LoansStoreState>["setState"],
  get: StoreApi<LoansStoreState>["getState"]
): Pick<LoansStoreState, ProjectFinanceActionKeys> {
  return {
    setProjectFinanceField: (field, value) =>
      set((state) => {
        const normalized = (
          typeof value === "string" ? normalizeValue(field, value) : value
        ) as ProjectFinanceFormData[typeof field];
        const projectFinanceFormData = {
          ...state.projectFinanceFormData,
          [field]: normalized,
        };
        const projectFinanceErrors = { ...state.projectFinanceErrors };
        delete projectFinanceErrors[field];

        // A dependent answer is cleared when the answer it depends on changes.
        if (field === "projectStatus") {
          projectFinanceFormData.projectStage = "";
          delete projectFinanceErrors.projectStage;
        }
        if (field === "projectCategory" && value !== "Other") {
          projectFinanceFormData.projectCategoryOther = "";
          delete projectFinanceErrors.projectCategoryOther;
        }
        if (field === "fundingPurpose" && value !== "Other") {
          projectFinanceFormData.fundingPurposeOther = "";
          delete projectFinanceErrors.fundingPurposeOther;
        }
        if (field === "applicantType" && value !== "Business") {
          projectFinanceFormData.companyName = "";
          projectFinanceFormData.companyConstitution = "";
          projectFinanceFormData.companyRegistrationNumber = "";
          delete projectFinanceErrors.companyName;
          delete projectFinanceErrors.companyConstitution;
          delete projectFinanceErrors.companyRegistrationNumber;

          // The business-only document no longer applies: drop it.
          const applicable = new Set(
            getProjectFinanceDocuments(projectFinanceFormData).map((item) => item.id)
          );
          const isStale = (id: string) =>
            id === PROJECT_FINANCE_DOCUMENT_IDS.businessRegistration && !applicable.has(id);
          return {
            projectFinanceFormData,
            projectFinanceErrors,
            uploadedDocuments: Object.fromEntries(
              Object.entries(state.uploadedDocuments).filter(([id]) => !isStale(id))
            ),
          };
        }

        return { projectFinanceFormData, projectFinanceErrors };
      }),

    validateProjectFinanceForm: () => {
      const { isValid, errors } = validateProjectFinanceForm(get().projectFinanceFormData);
      set({ projectFinanceErrors: errors });
      return isValid;
    },

    clearProjectFinanceErrors: () => set({ projectFinanceErrors: {} }),

    resetProjectFinanceFormData: () =>
      set({
        projectFinanceFormData: createInitialProjectFinanceFormData(),
        projectFinanceErrors: {},
      }),
  };
}
