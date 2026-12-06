import type { DirectorInfo } from '../types/director.types';
import type { CompanyRegistrationDraft } from '../types/registration.types';
import { isOpcCompanyType, getMinRequiredPromoters } from './companySchema';
import { directorSchema, validateOpcNominee } from './directorSchema';
import {
  sanitizeAlphabeticOnBlur,
  sanitizeEmailOnBlur,
  sanitizeIndianMobileInput,
} from '@/shared/validators/nameValidator';

export interface ActiveDirectorDraftState {
  id: string;
  formData: DirectorInfo;
  isDirty?: boolean;
}

export interface DirectorNavigationGuardResult {
  canNavigate: boolean;
  firstInvalidDirectorId: string | null;
  fieldErrors: Record<string, string>;
  hasUnsavedChanges: boolean;
  hasInvalidUnsavedEdits: boolean;
  unsavedDirectorId: string | null;
  unsavedDirectorIndex: number;
  trimmedActiveData: DirectorInfo | null;
  errorMessage?: string;
}

export const trimDirectorData = (data: DirectorInfo): DirectorInfo => ({
  ...data,
  name: sanitizeAlphabeticOnBlur(data.name, 30),
  pan: (data.pan || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10),
  email: sanitizeEmailOnBlur(data.email),
  phone: sanitizeIndianMobileInput(data.phone),
  dob: (data.dob || '').trim(),
  designation: sanitizeAlphabeticOnBlur(data.designation, 30),
  din: (data.din || '').replace(/\D/g, '').slice(0, 8),
  hasDin: !!data.din?.trim(),
});

export const isDirectorDirty = (saved?: DirectorInfo, active?: DirectorInfo): boolean => {
  if (!active) return false;
  if (!saved) {
    const keysToCheck: (keyof DirectorInfo)[] = ['name', 'pan', 'dob', 'email', 'phone', 'designation', 'din'];
    return keysToCheck.some((k) => !!active[k]?.toString().trim());
  }
  const fields: (keyof DirectorInfo)[] = [
    'name', 'pan', 'dob', 'email', 'phone', 'designation', 'din', 'gender', 'occupation', 'fatherName',
  ];
  return fields.some((f) => (saved[f] || '') !== (active[f] || ''));
};

export const validatePromotersNavigationGuard = (params: {
  draft: CompanyRegistrationDraft;
  activeDirectorDraft?: ActiveDirectorDraftState | null;
}): DirectorNavigationGuardResult => {
  const { draft, activeDirectorDraft } = params;
  const isOpc = isOpcCompanyType(draft.company.companyType);

  const minRequired = getMinRequiredPromoters(draft.company.companyType);
  if (draft.directors.length < minRequired) {
    return {
      canNavigate: false,
      firstInvalidDirectorId: null,
      fieldErrors: {
        directorsCount: isOpc
          ? 'At least 1 promoter is required for One Person Company (OPC).'
          : `At least ${minRequired} promoter(s) are required for ${draft.company.companyType || 'incorporation'}.`,
      },
      hasUnsavedChanges: false,
      hasInvalidUnsavedEdits: false,
      unsavedDirectorId: null,
      unsavedDirectorIndex: -1,
      trimmedActiveData: null,
      errorMessage: isOpc
        ? 'At least one director or partner is required.'
        : `At least ${minRequired} promoter(s) are required.`,
    };
  }

  let hasUnsavedChanges = false;
  let hasInvalidUnsavedEdits = false;
  let unsavedDirectorId: string | null = null;
  let unsavedDirectorIndex = -1;
  let trimmedActiveData: DirectorInfo | null = null;
  const combinedErrors: Record<string, string> = {};

  if (activeDirectorDraft && activeDirectorDraft.formData) {
    const activeId = activeDirectorDraft.id;
    const activeIdx = draft.directors.findIndex((d) => d.id === activeId);
    const saved = draft.directors.find((d) => d.id === activeId);
    const isDirty = activeDirectorDraft.isDirty ?? isDirectorDirty(saved, activeDirectorDraft.formData);

    if (isDirty) {
      hasUnsavedChanges = true;
      unsavedDirectorId = activeId;
      unsavedDirectorIndex = activeIdx >= 0 ? activeIdx : 0;

      // Validate raw active edits directly to catch emojis, unsupported chars, and malformed inputs
      const activeValidation = directorSchema.validateDirector(activeDirectorDraft.formData, unsavedDirectorIndex);
      if (!activeValidation.valid) {
        hasInvalidUnsavedEdits = true;
        Object.assign(combinedErrors, activeValidation.fieldErrors);
        return {
          canNavigate: false,
          firstInvalidDirectorId: activeId,
          fieldErrors: combinedErrors,
          hasUnsavedChanges: true,
          hasInvalidUnsavedEdits: true,
          unsavedDirectorId: activeId,
          unsavedDirectorIndex,
          trimmedActiveData: null,
          errorMessage: `Please correct the errors in ${isOpc ? 'Sole Member / Director' : `Director #${unsavedDirectorIndex + 1}`} before proceeding.`,
        };
      }

      trimmedActiveData = trimDirectorData(activeDirectorDraft.formData);
    }
  }

  const firstInvalidDir = draft.directors.find((dir, idx) => {
    // If this director is currently the active unsaved draft and valid, skip old saved check
    if (activeDirectorDraft && dir.id === activeDirectorDraft.id && hasUnsavedChanges && !hasInvalidUnsavedEdits) {
      return false;
    }
    const val = directorSchema.validateDirector(dir, idx);
    if (!val.valid) {
      Object.assign(combinedErrors, val.fieldErrors);
      return true;
    }
    return false;
  });

  if (firstInvalidDir) {
    const invalidIdx = draft.directors.findIndex((d) => d.id === firstInvalidDir.id);
    return {
      canNavigate: false,
      firstInvalidDirectorId: firstInvalidDir.id,
      fieldErrors: combinedErrors,
      hasUnsavedChanges,
      hasInvalidUnsavedEdits,
      unsavedDirectorId,
      unsavedDirectorIndex,
      trimmedActiveData,
      errorMessage: `Please complete all required fields for ${isOpc ? 'Sole Member / Director' : `Director #${invalidIdx + 1}`}.`,
    };
  }

  if (isOpc) {
    const { valid: nomineeValid, fieldErrors: nomineeErrors } = validateOpcNominee(draft.opcNominee);
    if (!nomineeValid) {
      Object.assign(combinedErrors, nomineeErrors);
      return {
        canNavigate: false,
        firstInvalidDirectorId: null,
        fieldErrors: combinedErrors,
        hasUnsavedChanges,
        hasInvalidUnsavedEdits,
        unsavedDirectorId,
        unsavedDirectorIndex,
        trimmedActiveData,
        errorMessage: 'Please enter valid OPC Nominee details.',
      };
    }
  }

  if (hasUnsavedChanges && !hasInvalidUnsavedEdits) {
    return {
      canNavigate: false,
      firstInvalidDirectorId: null,
      fieldErrors: {},
      hasUnsavedChanges: true,
      hasInvalidUnsavedEdits: false,
      unsavedDirectorId,
      unsavedDirectorIndex,
      trimmedActiveData,
      errorMessage: `You have unsaved changes in ${isOpc ? 'Sole Member / Director' : `Director #${unsavedDirectorIndex + 1}`}.`,
    };
  }

  return {
    canNavigate: true,
    firstInvalidDirectorId: null,
    fieldErrors: {},
    hasUnsavedChanges: false,
    hasInvalidUnsavedEdits: false,
    unsavedDirectorId: null,
    unsavedDirectorIndex: -1,
    trimmedActiveData: null,
  };
};
