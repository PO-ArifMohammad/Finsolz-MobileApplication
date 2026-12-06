import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { useCompanyRegistrationStore } from '../../modules/company-registration/store/companyRegistrationSlice';
import { getInitialDraft } from '../../modules/company-registration/store/initialDraft';
import type { DirectorInfo } from '../../modules/company-registration/types/director.types';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const readModuleFile = (relPath: string): string => {
  const fullPath = path.resolve(__dirname, relPath);
  return fs.readFileSync(fullPath, 'utf-8').replace(/\r\n/g, '\n');
};

test('1. PromoterDirectorCard: no Zustand store updates inside functional state updaters', () => {
  const cardSrc = readModuleFile(
    '../../modules/company-registration/components/steps/PromoterDirectorCard.tsx'
  );

  // setFormData must not use a functional callback containing setActiveDirectorDraft or setFieldErrors
  assert.ok(
    !cardSrc.includes('setFormData((prev) =>'),
    'PromoterDirectorCard must NOT call setFormData with a functional updater (prev => ...) that has side-effects'
  );
  assert.ok(
    !cardSrc.includes('setFormData(prev =>'),
    'PromoterDirectorCard must NOT call setFormData with a functional updater'
  );

  // Verify pure state update and direct event-driven activeDirectorDraft update
  assert.ok(
    cardSrc.includes('formDataRef.current = next;'),
    'Must update formDataRef.current directly'
  );
  assert.ok(
    cardSrc.includes('setFormData(next);'),
    'Must perform pure setFormData(next)'
  );
  assert.ok(
    cardSrc.includes('setActiveDirectorDraft({ id: director.id, formData: next, isDirty: true });'),
    'Must update activeDirectorDraft safely outside render'
  );
});

test('2. PromoterDirectorCard: uses store clearFieldError directly to prevent stale closure loops', () => {
  const cardSrc = readModuleFile(
    '../../modules/company-registration/components/steps/PromoterDirectorCard.tsx'
  );

  assert.ok(
    cardSrc.includes('clearFieldErrorInStore(full);') || cardSrc.includes('clearFieldErrorInStore'),
    'PromoterDirectorCard must use the store atomic clearFieldError'
  );
});

test('3. Typing into promoter/director fields updates activeDirectorDraft independently', () => {
  const store = useCompanyRegistrationStore.getState();
  store.resetRegistration();

  const director1: DirectorInfo = {
    id: 'dir-1',
    name: 'Vikram Malhotra',
    pan: 'ABCPE1234F',
    dob: '15-08-1990',
    gender: 'Male',
    nationality: 'Indian',
    occupation: 'Business',
    designation: 'Director',
    category: 'General',
    email: 'vikram@example.com',
    phone: '9876543210',
    isResidentInIndia: true,
    sameAsPermanentAddress: true,
  };

  const director2: DirectorInfo = {
    id: 'dir-2',
    name: 'Pooja Malhotra',
    pan: 'BCDPF2345G',
    dob: '20-10-1992',
    gender: 'Female',
    nationality: 'Indian',
    occupation: 'Business',
    designation: 'Director',
    category: 'General',
    email: 'pooja@example.com',
    phone: '9876543211',
    isResidentInIndia: true,
    sameAsPermanentAddress: true,
  };

  store.addDirector(director1);
  store.addDirector(director2);

  // Simulate editing director 1
  store.setActiveDirectorDraft({
    id: 'dir-1',
    formData: { ...director1, name: 'Vikram Malhotra Updated' },
    isDirty: true,
  });

  const activeDraft = useCompanyRegistrationStore.getState().activeDirectorDraft;
  assert.ok(activeDraft);
  assert.equal(activeDraft.id, 'dir-1');
  assert.equal(activeDraft.formData.name, 'Vikram Malhotra Updated');
  assert.equal(activeDraft.isDirty, true);

  // Director 2 remains intact in draft
  const currentDirectors = useCompanyRegistrationStore.getState().draft.directors;
  assert.equal(currentDirectors[1].name, 'Pooja Malhotra');

  // Save active draft
  const saved = useCompanyRegistrationStore.getState().saveActiveDirectorDraft();
  assert.equal(saved, true);
  assert.equal(useCompanyRegistrationStore.getState().activeDirectorDraft, null);
  assert.equal(
    useCompanyRegistrationStore.getState().draft.directors[0].name,
    'Vikram Malhotra Updated'
  );
});

test('4. File constraints: PromoterDirectorCard and StepPromoters are strictly under 400 lines', () => {
  const cardLines = readModuleFile(
    '../../modules/company-registration/components/steps/PromoterDirectorCard.tsx'
  ).split('\n').length;
  const stepLines = readModuleFile(
    '../../modules/company-registration/components/steps/StepPromoters.tsx'
  ).split('\n').length;

  assert.ok(cardLines < 400, `PromoterDirectorCard.tsx lines (${cardLines}) must be < 400`);
  assert.ok(stepLines < 400, `StepPromoters.tsx lines (${stepLines}) must be < 400`);
});

test('5. StepPromoters: zero undeclared fieldErrors references and all nominee errors use getNomineeError', () => {
  const stepSrc = readModuleFile(
    '../../modules/company-registration/components/steps/StepPromoters.tsx'
  );

  // Must not reference undefined fieldErrors directly in JSX or handlers (no bare `fieldErrors.` without object prefix)
  assert.ok(
    !stepSrc.includes('!!fieldErrors.') && !stepSrc.includes('!fieldErrors.') && !stepSrc.includes(' fieldErrors.'),
    'StepPromoters.tsx must NOT access undeclared fieldErrors variable directly'
  );
  assert.ok(
    !stepSrc.includes('!fieldErrors[') && !stepSrc.includes(' fieldErrors['),
    'StepPromoters.tsx must NOT index undeclared fieldErrors directly'
  );
  assert.ok(
    !stepSrc.includes('entries(fieldErrors)'),
    'StepPromoters.tsx must NOT pass undeclared fieldErrors to Object.entries'
  );

  // Nominee inputs must use getNomineeError
  assert.ok(
    stepSrc.includes("getNomineeError('nominee_name')"),
    'Nominee name input must use getNomineeError'
  );
  assert.ok(
    stepSrc.includes("getNomineeError('nominee_pan')"),
    'Nominee pan input must use getNomineeError'
  );
  assert.ok(
    stepSrc.includes("getNomineeError('nominee_email')"),
    'Nominee email input must use getNomineeError'
  );
  assert.ok(
    stepSrc.includes("getNomineeError('nominee_phone')"),
    'Nominee phone input must use getNomineeError'
  );
  assert.ok(
    stepSrc.includes("getNomineeError('nominee_dob')"),
    'Nominee dob input must use getNomineeError'
  );
});
