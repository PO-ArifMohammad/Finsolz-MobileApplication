import { create } from "zustand";
import { createBusinessLoanActions } from "../businessWorkingCapital/store/businessLoanActions";
import { createPersonalActions } from "../personalLoan/store/personalLoanActions";
import { createPropertyActions } from "../property/store/propertyLoanActions";
import { createVehicleLoanActions } from "../vehicle/store/vehicleLoanActions";
import { createMachineryLoanActions } from "../machinery/store/machineryLoanActions";
import { createMsmeLoanActions } from "../msme/store/msmeLoanActions";
import { createProjectFinanceActions } from "../projectFinance/store/projectFinanceLoanActions";
import { createHomeLoanActions } from "../homeLoan/store/homeLoanActions";
import { createNavigationKycActions } from "./loansNavigationKycActions";
import { createDraftUploadActions } from "./loansDraftUploadActions";
import { createReviewActions } from "./loansReviewActions";
import { createLoanFieldValidationActions } from "./loanFieldValidationActions";
import {
  createInitialLoansDataState,
  type LoansStoreState,
  type LoanStep,
} from "./loansStore.types";

export type { LoanStep, LoansStoreState };

export const useLoansStore = create<LoansStoreState>((set, get) => ({
  ...createInitialLoansDataState(),
  ...createNavigationKycActions(set, get),
  ...createBusinessLoanActions(set, get),
  ...createPersonalActions(set, get),
  ...createPropertyActions(set, get),
  ...createVehicleLoanActions(set, get),
  ...createMachineryLoanActions(set, get),
  ...createMsmeLoanActions(set, get),
  ...createProjectFinanceActions(set, get),
  ...createHomeLoanActions(set, get),
  ...createDraftUploadActions(set, get),
  ...createLoanFieldValidationActions(set, get),

  ...createReviewActions(set, get),
  resetAll: () => set(createInitialLoansDataState()),
}));
