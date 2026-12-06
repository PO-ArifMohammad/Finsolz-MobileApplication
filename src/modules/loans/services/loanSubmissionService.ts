import type { BusinessLoanFormData } from "../businessWorkingCapital/types/businessLoan.types";
import type { PersonalLoanFormData } from "../personalLoan/types/personalLoan.types";
import type { PropertyLoanFormData } from "../property/types/property.types";
import type { HomeLoanRequirementFormData } from "../homeLoan/types/homeLoan.types";
import type { LoanKycData } from "../types/loanKyc.types";
import type { LoanDocumentUpload } from "../types/loanReview.types";
import type { LoanCategoryId } from "../types/loanCategory.types";
import type { VehicleLoanFormData } from "../vehicle/types/vehicleLoan.types";
import type { MachineryLoanFormData } from "../machinery/types/machinery.types";
import type { MsmeLoanFormData } from "../msme/types/msmeLoan.types";
import type { ProjectFinanceFormData } from "../projectFinance/types/projectFinance.types";
import { businessLoanApiService } from "./businessLoanApiService";
import { personalLoanApiService } from "./personalLoanApiService";
import { homeLoanApiService } from "./homeLoanApiService";
import { propertyLoanApiService } from "./propertyLoanApiService";
import { vehicleLoanApiService } from "./vehicleLoanApiService";
import { machineryLoanApiService } from "./machineryLoanApiService";
import { msmeLoanApiService } from "./msmeLoanApiService";
import { projectFinanceLoanApiService } from "./projectFinanceLoanApiService";
import { logger } from "@/core/logging/logger";

export interface LoanSubmissionPayload {
  kycData: LoanKycData;
  businessFormData: BusinessLoanFormData;
  personalFormData?: PersonalLoanFormData;
  propertyFormData?: PropertyLoanFormData;
  homeLoanFormData?: HomeLoanRequirementFormData;
  vehicleFormData?: VehicleLoanFormData;
  machineryFormData?: MachineryLoanFormData;
  msmeFormData?: MsmeLoanFormData;
  projectFinanceFormData?: ProjectFinanceFormData;
  categoryId?: LoanCategoryId;
  documents: LoanDocumentUpload[];
  draftId?: string | null;
}

export interface LoanSubmissionResult {
  applicationId: string;
  submittedAt: string;
  /** False while the application exists only on this device. */
  isSyncedToServer: boolean;
}

/** The single boundary through which a completed application leaves the frontend. */
export interface LoanSubmissionService {
  submit: (payload: LoanSubmissionPayload) => Promise<LoanSubmissionResult>;
}

/**
 * Fallback used for loan categories not yet connected to backend APIs.
 * It records the submission locally and marks `isSyncedToServer: false`.
 */
export const localLoanSubmissionService: LoanSubmissionService = {
  submit: async () => {
    const now = new Date();
    return {
      applicationId: `TXE-LN-${now.getTime().toString().slice(-6)}`,
      submittedAt: now.toISOString(),
      isSyncedToServer: false,
    };
  },
};

/**
 * Unified Loan Submission Service routing applications to their respective backend services.
 */
export const defaultLoanSubmissionService: LoanSubmissionService = {
  submit: async (payload: LoanSubmissionPayload): Promise<LoanSubmissionResult> => {
    const category = payload.categoryId;

    // 1. Business Loan / Working Capital (Integrated with Spring Boot Backend)
    if (category === "business-loan" || !category) {
      try {
        logger.info("[LoanSubmissionService] Submitting Business Loan to backend API...", { draftId: payload.draftId });
        return await businessLoanApiService.submitApplication(payload, payload.draftId);
      } catch (err: any) {
        logger.error("[LoanSubmissionService] Business Loan backend submission failed:", { error: err });
        throw err;
      }
    }

    // 2. Personal Loan (Integrated with Spring Boot Backend)
    if (category === "personal-loan") {
      try {
        logger.info("[LoanSubmissionService] Submitting Personal Loan to backend API...", { draftId: payload.draftId });
        return await personalLoanApiService.submitApplication(payload, payload.draftId);
      } catch (err: any) {
        logger.error("[LoanSubmissionService] Personal Loan backend submission failed:", { error: err });
        throw err;
      }
    }

    // 3. Home Loan (Integrated with Spring Boot Backend)
    if (category === "home-loan") {
      try {
        logger.info("[LoanSubmissionService] Submitting Home Loan to backend API...", { draftId: payload.draftId });
        return await homeLoanApiService.submitApplication(payload, payload.draftId);
      } catch (err: any) {
        logger.error("[LoanSubmissionService] Home Loan backend submission failed:", { error: err });
        throw err;
      }
    }

    // 4. Property Loan (Integrated with Spring Boot Backend)
    if (category === "property-loan") {
      try {
        logger.info("[LoanSubmissionService] Submitting Property Loan to backend API...", { draftId: payload.draftId });
        return await propertyLoanApiService.submitApplication(payload, payload.draftId);
      } catch (err: any) {
        logger.error("[LoanSubmissionService] Property Loan backend submission failed:", { error: err });
        throw err;
      }
    }

    // 5. Vehicle Loan (Integrated with Spring Boot Backend)
    if (category === "vehicle-loan") {
      try {
        logger.info("[LoanSubmissionService] Submitting Vehicle Loan to backend API...", { draftId: payload.draftId });
        return await vehicleLoanApiService.submitApplication(payload, payload.draftId);
      } catch (err: any) {
        logger.error("[LoanSubmissionService] Vehicle Loan backend submission failed:", { error: err });
        throw err;
      }
    }

    // 6. Machinery Loan (Integrated with Spring Boot Backend)
    if (category === "machinery-loan") {
      try {
        logger.info("[LoanSubmissionService] Submitting Machinery Loan to backend API...", { draftId: payload.draftId });
        return await machineryLoanApiService.submitApplication(payload, payload.draftId);
      } catch (err: any) {
        logger.error("[LoanSubmissionService] Machinery Loan backend submission failed:", { error: err });
        throw err;
      }
    }

    // 7. MSME Loan (Integrated with Spring Boot Backend)
    if (category === "msme-loan") {
      try {
        logger.info("[LoanSubmissionService] Submitting MSME Loan to backend API...", { draftId: payload.draftId });
        return await msmeLoanApiService.submitApplication(payload, payload.draftId);
      } catch (err: any) {
        logger.error("[LoanSubmissionService] MSME Loan backend submission failed:", { error: err });
        throw err;
      }
    }

    // 8. Project Finance (Integrated with Spring Boot Backend)
    if (category === "project-finance") {
      try {
        logger.info("[LoanSubmissionService] Submitting Project Finance to backend API...", { draftId: payload.draftId });
        return await projectFinanceLoanApiService.submitApplication(payload, payload.draftId);
      } catch (err: any) {
        logger.error("[LoanSubmissionService] Project Finance backend submission failed:", { error: err });
        throw err;
      }
    }

    // Fallback for remaining loan categories to be integrated step-by-step
    logger.info(`[LoanSubmissionService] Category ${category} pending API integration; using local fallback.`);
    return localLoanSubmissionService.submit(payload);
  },
};

let activeService: LoanSubmissionService = defaultLoanSubmissionService;

export const getLoanSubmissionService = (): LoanSubmissionService => activeService;

/** Connects a real implementation (or a test double). */
export const setLoanSubmissionService = (service: LoanSubmissionService): void => {
  activeService = service;
};
