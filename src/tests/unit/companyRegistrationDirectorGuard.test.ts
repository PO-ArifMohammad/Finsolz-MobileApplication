import test from 'node:test';
import assert from 'node:assert/strict';

import {
  validatePromotersNavigationGuard,
  isDirectorDirty,
  trimDirectorData,
  type ActiveDirectorDraftState,
} from '../../modules/company-registration/validation/directorGuard';
import { validateRegistrationStep } from '../../modules/company-registration/validation/companyStepValidation';
import { useCompanyRegistrationStore } from '../../modules/company-registration/store/companyRegistrationSlice';
import { getInitialDraft } from '../../modules/company-registration/store/initialDraft';
import type { DirectorInfo } from '../../modules/company-registration/types/director.types';
import type { CompanyRegistrationDraft } from '../../modules/company-registration/types/registration.types';

const createValidDirector = (id: string, name: string, pan: string, phone: string, email: string): DirectorInfo => ({
  id,
  name,
  pan,
  dob: '15-08-1990',
  fatherName: 'Raj Malhotra',
  gender: 'Male',
  nationality: 'Indian',
  occupation: 'Business',
  educationalQualification: 'Post Graduate',
  designation: 'Director',
  category: 'Professional',
  email,
  phone,
  isResidentInIndia: true,
  sameAsPermanentAddress: true,
});

test('1. Valid saved directors allow Continue navigation', () => {
  const draft = getInitialDraft();
  draft.company.companyType = 'Private Limited';
  draft.directors = [
    createValidDirector('dir-1', 'Vikram Malhotra', 'ABCPE1234F', '9876543210', 'vikram@gmail.com'),
    createValidDirector('dir-2', 'Pooja Malhotra', 'BCDPF2345G', '9876543211', 'pooja@gmail.com'),
  ];

  const result = validatePromotersNavigationGuard({ draft });
  assert.equal(result.canNavigate, true);
  assert.equal(result.firstInvalidDirectorId, null);
  assert.equal(result.hasUnsavedChanges, false);
  assert.deepEqual(result.fieldErrors, {});
});

test('2. Bug 1: Continue blocks invalid saved director records and identifies first invalid director', () => {
  const draft = getInitialDraft();
  draft.company.companyType = 'Private Limited';
  draft.directors = [
    createValidDirector('dir-1', 'Vikram Malhotra', 'ABCPE1234F', '9876543210', 'vikram@gmail.com'),
    {
      ...createValidDirector('dir-2', '', 'INVALIDPAN', '123', 'invalid-email'),
      dob: '15-08-2020', // Under 18
    },
  ];

  const result = validatePromotersNavigationGuard({ draft });
  assert.equal(result.canNavigate, false);
  assert.equal(result.firstInvalidDirectorId, 'dir-2');
  assert.equal(result.fieldErrors['dir_dir-2_name'], 'Full name is required.');
  assert.equal(result.fieldErrors['dir_dir-2_pan'], 'Enter a valid 10-character PAN, for example ABCPE1234F.');
  assert.equal(result.fieldErrors['dir_dir-2_phone'], 'Mobile number must start with 6, 7, 8, or 9.');
  assert.equal(result.fieldErrors['dir_dir-2_email'], 'Please enter a valid email address.');
  assert.equal(result.fieldErrors['dir_dir-2_dob'], 'You must be at least 18 years old to proceed.');
});

test('3. Statutory minimum promoter count prevents navigation', () => {
  const draft = getInitialDraft();
  draft.company.companyType = 'Private Limited';
  draft.directors = [createValidDirector('dir-1', 'Vikram Malhotra', 'ABCPE1234F', '9876543210', 'vikram@gmail.com')];

  const result = validatePromotersNavigationGuard({ draft });
  assert.equal(result.canNavigate, false);
  assert.equal(result.fieldErrors.directorsCount, 'At least 2 promoter(s) are required for Private Limited.');
});

test('4. Unsaved new director blocks Continue navigation with inline errors', () => {
  const draft = getInitialDraft();
  draft.company.companyType = 'Private Limited';
  draft.directors = [
    createValidDirector('dir-1', 'Vikram Malhotra', 'ABCPE1234F', '9876543210', 'vikram@gmail.com'),
    { id: 'dir-new', name: '', pan: '', dob: '', email: '', phone: '', designation: '' } as DirectorInfo,
  ];

  const activeDraft: ActiveDirectorDraftState = {
    id: 'dir-new',
    formData: { id: 'dir-new', name: 'Rahul', pan: 'AB', email: 'rahul@', phone: '98', designation: 'Director' } as DirectorInfo,
    isDirty: true,
  };

  const result = validatePromotersNavigationGuard({ draft, activeDirectorDraft: activeDraft });
  assert.equal(result.canNavigate, false);
  assert.equal(result.hasUnsavedChanges, true);
  assert.equal(result.hasInvalidUnsavedEdits, true);
  assert.equal(result.firstInvalidDirectorId, 'dir-new');
  assert.equal(result.fieldErrors['dir_dir-new_pan'], 'Enter a valid 10-character PAN, for example ABCPE1234F.');
  assert.equal(result.fieldErrors['dir_dir-new_email'], 'Please enter a valid email address.');
});

test('5. Bug 3: Invalid unsaved edits on saved director are blocked, inline errors shown, saved record unchanged', () => {
  const draft = getInitialDraft();
  draft.company.companyType = 'Private Limited';
  const savedDir1 = createValidDirector('dir-1', 'Vikram Malhotra', 'ABCPE1234F', '9876543210', 'vikram@gmail.com');
  const savedDir2 = createValidDirector('dir-2', 'Pooja Malhotra', 'BCDPF2345G', '9876543211', 'pooja@gmail.com');
  draft.directors = [savedDir1, savedDir2];

  // User opened Director 1 and entered emoji in name and invalid domain suffix in email
  const activeDraft: ActiveDirectorDraftState = {
    id: 'dir-1',
    formData: {
      ...savedDir1,
      name: 'Vikram😊 Malhotra',
      email: 'vikram@gmail.comhshsh',
    },
    isDirty: true,
  };

  const result = validatePromotersNavigationGuard({ draft, activeDirectorDraft: activeDraft });

  // 1. Navigation is blocked
  assert.equal(result.canNavigate, false);
  // 2. Unsaved edits are detected and flagged invalid
  assert.equal(result.hasUnsavedChanges, true);
  assert.equal(result.hasInvalidUnsavedEdits, true);
  // 3. Targets Director 1
  assert.equal(result.firstInvalidDirectorId, 'dir-1');
  // 4. Sets appropriate inline errors
  assert.equal(result.fieldErrors['dir_dir-1_name'], 'Please remove unsupported special characters.');
  assert.equal(result.fieldErrors['dir_dir-1_email'], 'Please enter a valid email address.');
  // 5. CRITICAL: The saved director record in draft remains pristine and unchanged
  assert.equal(draft.directors[0].name, 'Vikram Malhotra');
  assert.equal(draft.directors[0].email, 'vikram@gmail.com');
});

test('6. Bug 2: Valid unsaved edits require save before navigation', () => {
  const draft = getInitialDraft();
  draft.company.companyType = 'Private Limited';
  const savedDir1 = createValidDirector('dir-1', 'Vikram Malhotra', 'ABCPE1234F', '9876543210', 'vikram@gmail.com');
  const savedDir2 = createValidDirector('dir-2', 'Pooja Malhotra', 'BCDPF2345G', '9876543211', 'pooja@gmail.com');
  draft.directors = [savedDir1, savedDir2];

  // User made valid edits to designation and phone
  const activeDraft: ActiveDirectorDraftState = {
    id: 'dir-1',
    formData: {
      ...savedDir1,
      designation: 'Managing Director',
      phone: '9811122233',
    },
    isDirty: true,
  };

  const result = validatePromotersNavigationGuard({ draft, activeDirectorDraft: activeDraft });
  // Cannot silently navigate away with pending edits
  assert.equal(result.canNavigate, false);
  assert.equal(result.hasUnsavedChanges, true);
  assert.equal(result.hasInvalidUnsavedEdits, false);
  assert.equal(result.unsavedDirectorId, 'dir-1');
  assert.ok(result.trimmedActiveData);
  assert.equal(result.trimmedActiveData.designation, 'Managing Director');
  assert.equal(result.trimmedActiveData.phone, '9811122233');
});

test('7. saveActiveDirectorDraft in store updates draft cleanly and enables Continue navigation', () => {
  const store = useCompanyRegistrationStore.getState();
  store.resetRegistration();

  const savedDir1 = createValidDirector('dir-1', 'Vikram Malhotra', 'ABCPE1234F', '9876543210', 'vikram@gmail.com');
  const savedDir2 = createValidDirector('dir-2', 'Pooja Malhotra', 'BCDPF2345G', '9876543211', 'pooja@gmail.com');
  store.setCompanyType('Private Limited');
  store.addDirector(savedDir1);
  store.addDirector(savedDir2);

  // Set active unsaved valid edits
  store.setActiveDirectorDraft({
    id: 'dir-1',
    formData: {
      ...savedDir1,
      designation: 'Managing Director',
    },
    isDirty: true,
  });

  // Verify saveActiveDirectorDraft succeeds
  const savedSuccess = useCompanyRegistrationStore.getState().saveActiveDirectorDraft();
  assert.equal(savedSuccess, true);

  const updatedDraft = useCompanyRegistrationStore.getState().draft;
  assert.equal(updatedDraft.directors[0].designation, 'Managing Director');
  assert.equal(useCompanyRegistrationStore.getState().activeDirectorDraft, null);

  // Now Continue guard succeeds
  const guardResult = validatePromotersNavigationGuard({ draft: updatedDraft });
  assert.equal(guardResult.canNavigate, true);
});

test('8. saveActiveDirectorDraft with invalid data fails, prevents save, and sets field errors', () => {
  const store = useCompanyRegistrationStore.getState();
  store.resetRegistration();

  const savedDir1 = createValidDirector('dir-1', 'Vikram Malhotra', 'ABCPE1234F', '9876543210', 'vikram@gmail.com');
  store.setCompanyType('Private Limited');
  store.addDirector(savedDir1);

  // Set invalid active draft with emoji
  store.setActiveDirectorDraft({
    id: 'dir-1',
    formData: {
      ...savedDir1,
      name: 'Vikram🌸 Malhotra',
    },
    isDirty: true,
  });

  const savedSuccess = useCompanyRegistrationStore.getState().saveActiveDirectorDraft();
  assert.equal(savedSuccess, false);

  // Store error is set and saved director name is untouched
  const currentErrors = useCompanyRegistrationStore.getState().fieldErrors;
  assert.equal(currentErrors['dir_dir-1_name'], 'Please remove unsupported special characters.');
  assert.equal(useCompanyRegistrationStore.getState().draft.directors[0].name, 'Vikram Malhotra');
});

test('9. validateRegistrationStep(3, draft, activeDirectorDraft) integration matches centralized guard', () => {
  const draft = getInitialDraft();
  draft.company.companyType = 'Private Limited';
  draft.directors = [
    createValidDirector('dir-1', 'Vikram Malhotra', 'ABCPE1234F', '9876543210', 'vikram@gmail.com'),
    createValidDirector('dir-2', 'Pooja Malhotra', 'BCDPF2345G', '9876543211', 'pooja@gmail.com'),
  ];

  const activeDraft: ActiveDirectorDraftState = {
    id: 'dir-1',
    formData: { ...draft.directors[0], name: 'Vikram😊' },
    isDirty: true,
  };

  const stepResult = validateRegistrationStep(3, draft, activeDraft);
  assert.equal(stepResult.valid, false);
  assert.equal(stepResult.firstInvalidDirectorId, 'dir-1');
  assert.equal(stepResult.hasUnsavedChanges, true);
  assert.equal(stepResult.fieldErrors['dir_dir-1_name'], 'Please remove unsupported special characters.');
});

test('10. isDirectorDirty detects dirty form vs clean form', () => {
  const dir = createValidDirector('dir-1', 'Vikram Malhotra', 'ABCDE1234F', '9876543210', 'vikram@gmail.com');
  assert.equal(isDirectorDirty(dir, { ...dir }), false);
  assert.equal(isDirectorDirty(dir, { ...dir, name: 'Vikram' }), true);
  assert.equal(isDirectorDirty(undefined, { ...dir }), true);
  assert.equal(isDirectorDirty(undefined, { id: 'dir-1', name: '' } as DirectorInfo), false);
});
