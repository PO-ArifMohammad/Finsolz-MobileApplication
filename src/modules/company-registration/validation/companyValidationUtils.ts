import type { CompanyRegistrationDraft } from '../types/registration.types';
import {
  sanitizeAlphabeticInput,
  sanitizeAlphabeticOnBlur,
  sanitizeCompanyNameInput,
  sanitizeCompanyNameOnBlur,
  sanitizeBusinessActivityInput,
  sanitizeBusinessActivityOnBlur,
  sanitizeNicCode,
  sanitizeAddressInput,
  sanitizeAddressOnBlur,
  sanitizeEmailInput,
  sanitizeEmailOnBlur,
  sanitizeIndianMobileInput,
  sanitizePinCodeInput,
  processEmailChange,
  processIndianMobileChange,
  processDinChange,
  isPotentiallyValidTldPrefix,
} from '@/shared/validators/nameValidator';
import {
  processCapitalAmountChange,
  sanitizeCapitalOnBlur,
  validateCapitalNumeric,
  DEFAULT_AUTH_CAPITAL_LIMITS,
  DEFAULT_FACE_VALUE_LIMITS,
} from '@/shared/validators/capitalValidator';

export {
  sanitizeAlphabeticInput,
  sanitizeAlphabeticOnBlur,
  sanitizeCompanyNameInput,
  sanitizeCompanyNameOnBlur,
  sanitizeBusinessActivityInput,
  sanitizeBusinessActivityOnBlur,
  sanitizeNicCode,
  sanitizeAddressInput,
  sanitizeAddressOnBlur,
  sanitizeEmailInput,
  sanitizeEmailOnBlur,
  sanitizeIndianMobileInput,
  sanitizePinCodeInput,
  processEmailChange,
  processIndianMobileChange,
  processDinChange,
  isPotentiallyValidTldPrefix,
  processCapitalAmountChange,
  sanitizeCapitalOnBlur,
  validateCapitalNumeric,
  DEFAULT_AUTH_CAPITAL_LIMITS,
  DEFAULT_FACE_VALUE_LIMITS,
};

/**
 * Sanitizes an entire CompanyRegistrationDraft (for draft restoration, store persistence, and API submission):
 * - Normalizes proposed company names to max 100 characters, allowed company chars.
 * - Normalizes business activities to max 500 characters.
 * - Trims trailing whitespace from stored values.
 * - Restricts NIC code to exactly digits (up to 5).
 * - Restricts numeric and phone/pincode fields.
 * - Cleans and validates emails, mobile numbers, PIN code, and address.
 */
export function sanitizeCompanyDraft(draft: CompanyRegistrationDraft): CompanyRegistrationDraft {
  if (!draft) return draft;

  const sanitizedCompany = {
    ...draft.company,
    proposedName1: sanitizeCompanyNameOnBlur(draft.company.proposedName1, 100),
    proposedName2: sanitizeCompanyNameOnBlur(draft.company.proposedName2, 100),
    primaryActivity: sanitizeBusinessActivityOnBlur(draft.company.primaryActivity, 500),
    secondaryActivity: draft.company.secondaryActivity
      ? sanitizeBusinessActivityOnBlur(draft.company.secondaryActivity, 500)
      : '',
    nicCode: sanitizeNicCode(draft.company.nicCode),
    registeredAddressLine: draft.company.registeredAddressLine
      ? sanitizeAddressOnBlur(draft.company.registeredAddressLine, 100)
      : '',
    registeredCity: sanitizeAlphabeticOnBlur(draft.company.registeredCity, 30),
    registeredDistrict: draft.company.registeredDistrict
      ? sanitizeAlphabeticOnBlur(draft.company.registeredDistrict, 30)
      : '',
    registeredState: sanitizeAlphabeticOnBlur(draft.company.registeredState, 30),
    registeredPincode: sanitizePinCodeInput(draft.company.registeredPincode),
    companyEmail: sanitizeEmailOnBlur(draft.company.companyEmail),
    companyMobile: sanitizeIndianMobileInput(draft.company.companyMobile),
  };

  const sanitizedDirectors = (draft.directors || []).map((dir) => ({
    ...dir,
    name: sanitizeAlphabeticOnBlur(dir.name, 30),
    designation: dir.designation ? sanitizeAlphabeticOnBlur(dir.designation, 30) : '',
    email: sanitizeEmailOnBlur(dir.email),
    phone: sanitizeIndianMobileInput(dir.phone),
    din: dir.din ? dir.din.replace(/\D/g, '').slice(0, 8) : '',
    pan: dir.pan ? dir.pan.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10) : '',
  }));

  const sanitizedNominee = draft.opcNominee
    ? {
        ...draft.opcNominee,
        name: sanitizeAlphabeticOnBlur(draft.opcNominee.name, 30),
        relationship: draft.opcNominee.relationship
          ? sanitizeAlphabeticOnBlur(draft.opcNominee.relationship, 30)
          : '',
        email: sanitizeEmailOnBlur(draft.opcNominee.email),
        phone: sanitizeIndianMobileInput(draft.opcNominee.phone),
        aadhaar: draft.opcNominee.aadhaar ? draft.opcNominee.aadhaar.replace(/\D/g, '').slice(0, 12) : '',
        pan: draft.opcNominee.pan ? draft.opcNominee.pan.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10) : '',
      }
    : draft.opcNominee;

  return {
    ...draft,
    company: sanitizedCompany,
    directors: sanitizedDirectors,
    opcNominee: sanitizedNominee,
  };
}
