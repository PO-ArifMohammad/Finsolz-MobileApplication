import type { CompanyRegistrationDraft } from "../types/registration.types";
import { companySchema, isOpcCompanyType, getMinRequiredPromoters } from "./companySchema";
import { directorSchema, validateOpcNominee } from "./directorSchema";
import {
  validatePromotersNavigationGuard,
  type ActiveDirectorDraftState,
} from "./directorGuard";
import {
  validateAllocatedShares,
  formatTotalAllocationExcessError,
  validateFaceValueAgainstCapital,
  computeAuthorisedShares,
} from "@/shared/validators/capitalValidator";

export interface StepValidationResult {
  valid: boolean;
  /** Errors to show; may be empty even when `valid` is false. */
  fieldErrors: Record<string, string>;
  firstInvalidDirectorId?: string | null;
  hasUnsavedChanges?: boolean;
}

export const MANDATORY_DOCUMENT_ERROR_MAP: Record<string, string> = {
  'doc-pan': 'Please upload PAN Card.',
  'doc-aadhaar': 'Please upload Identity / Address Proof.',
  'doc-address': 'Please upload Office Address Proof.',
  'doc-utility': 'Please upload Office Utility Bill.',
  'doc-noc': 'Please upload Owner NOC.',
};

/** Rules that must pass before the registration wizard leaves `step`. */
export const validateRegistrationStep = (
  step: number,
  draft: CompanyRegistrationDraft,
  activeDirectorDraft?: ActiveDirectorDraftState | null
): StepValidationResult => {
  // Step 0: Company Type Selection
  if (step === 0) {
    if (!draft.company.companyType) {
      return { valid: false, fieldErrors: { companyType: 'Please select a Company Type to proceed.' } };
    }
  }

  // Step 1: Combined Details (Classification, Activity, Names)
  if (step === 1) {
    const { valid, fieldErrors } = companySchema.validateStep(1, draft.company);
    if (!valid) {
      return { valid: false, fieldErrors };
    }
  }

  // Step 2: Registered Office Details
  if (step === 2) {
    const { valid, fieldErrors } = companySchema.validateStep(2, draft.company);
    if (!valid) {
      return { valid: false, fieldErrors };
    }
  }

  // Step 3: Promoter / Director Details (Centralized Guard)
  if (step === 3) {
    const guardResult = validatePromotersNavigationGuard({ draft, activeDirectorDraft });
    return {
      valid: guardResult.canNavigate,
      fieldErrors: guardResult.fieldErrors,
      firstInvalidDirectorId: guardResult.firstInvalidDirectorId,
      hasUnsavedChanges: guardResult.hasUnsavedChanges,
    };
  }

  // Step 4: Shareholding & Capital
  if (step === 4) {
    const { valid, fieldErrors } = companySchema.validateStep(4, draft.company);
    const combinedErrors: Record<string, string> = { ...fieldErrors };
    const faceValue = Number(draft.company.faceValuePerShare) || 0;
    const authCapital = Number(draft.company.authorizedCapital) || 0;
    const totalAuthShares = computeAuthorisedShares(authCapital, faceValue);
    const isOpc = isOpcCompanyType(draft.company.companyType);

    const fvExceedsErr = validateFaceValueAgainstCapital(faceValue, authCapital);
    if (fvExceedsErr) {
      combinedErrors.faceValuePerShare = fvExceedsErr;
    }

    if (!isOpc) {
      let hasMissingAllocation = false;
      const totalSubscribed = draft.directors.reduce((sum, d) => {
        const val = d.numberOfShares;
        if (val === undefined || val === null || String(val).trim() === '') {
          return sum;
        }
        return sum + (Number(val) || 0);
      }, 0);

      draft.directors.map((d) => {
        const val = d.numberOfShares;
        const errKey = `dir_${d.id}_shares`;
        if (val === undefined || val === null || String(val).trim() === '') {
          hasMissingAllocation = true;
          combinedErrors[errKey] = 'Please enter allocated shares for this shareholder.';
        } else {
          const err = validateAllocatedShares(val, totalAuthShares, true);
          if (err) {
            combinedErrors[errKey] = err;
          }
        }
        return d;
      });

      if (!hasMissingAllocation && totalSubscribed <= 0) {
        combinedErrors.shareholdingTotal = 'Please allocate shares to at least one promoter/shareholder.';
      } else if (totalAuthShares > 0 && totalSubscribed > totalAuthShares) {
        combinedErrors.shareholdingTotal =
          formatTotalAllocationExcessError(totalSubscribed, totalAuthShares) ||
          'Total subscribed shares cannot exceed total authorised shares of the company.';
      }
    }

    if (!valid || Object.keys(combinedErrors).length > 0) {
      return { valid: false, fieldErrors: combinedErrors };
    }
  }

  // Step 5: Documents & KYC Checklist
  if (step === 5) {
    const docErrors: Record<string, string> = {};
    const standardRequiredIds = ['doc-pan', 'doc-aadhaar', 'doc-address', 'doc-utility'];
    standardRequiredIds.map((id) => {
      const doc = draft.documents.find((d) => d.id === id);
      if (!doc || doc.status !== 'Uploaded') {
        docErrors[id] = MANDATORY_DOCUMENT_ERROR_MAP[id] || 'Please upload this required document.';
      }
    });
    const isNocRequired = draft.company.premisesOwnership === 'Rented' || draft.company.premisesOwnership === 'Leased';
    if (isNocRequired) {
      const nocDoc = draft.documents.find((d) => d.id === 'doc-noc');
      if (!nocDoc || nocDoc.status !== 'Uploaded') {
        docErrors['doc-noc'] = MANDATORY_DOCUMENT_ERROR_MAP['doc-noc'] || 'Please upload Owner NOC.';
      }
    }
    if (Object.keys(docErrors).length > 0) {
      return { valid: false, fieldErrors: docErrors };
    }
  }

  // Step 6: Linked Registrations
  if (step === 6) {
    const { valid, fieldErrors } = companySchema.validateStep(6, draft.company, draft.linkedRegistrations);
    if (!valid) {
      return { valid: false, fieldErrors };
    }
  }

  return { valid: true, fieldErrors: {} };
};
