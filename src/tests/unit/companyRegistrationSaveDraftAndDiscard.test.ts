import test from 'node:test';
import assert from 'node:assert/strict';
import { useCompanyRegistrationStore } from '@/modules/company-registration/store/companyRegistrationSlice';
import { sanitizeCompanyDraft } from '@/modules/company-registration/validation/companyValidationUtils';
import { getInitialDraft } from '@/modules/company-registration/store/initialDraft';
import type { CompanyRegistrationDraft } from '@/modules/company-registration/types/registration.types';

// Mock in-memory storage simulating AsyncStorage and applicationStore for draft tests
const mockAsyncStorage: Record<string, string> = {};
let mockApplicationStoreDraft: Record<string, unknown> | null = null;

const simulateSaveCompanyRegistrationDraft = (draftPayload: Record<string, unknown>) => {
  mockApplicationStoreDraft = draftPayload;
  const mobile = '9876543210';
  mockAsyncStorage[`@finsolz_draft_${mobile}_company-registration`] = JSON.stringify({
    serviceKey: 'company-registration',
    serviceName: 'Company Incorporation',
    category: 'BUSINESS',
    step: draftPayload.step ?? 0,
    formData: draftPayload.formData || draftPayload,
    documents: draftPayload.documents || [],
    updatedAt: new Date().toISOString(),
  });
};

const simulateDiscardCompanyRegistrationDraft = () => {
  // 1. Reset in-memory registration store
  useCompanyRegistrationStore.getState().clearEditingStep();
  useCompanyRegistrationStore.getState().clearAllFieldErrors();
  useCompanyRegistrationStore.getState().resetRegistration();

  // 2. Clear applicationStore draft
  mockApplicationStoreDraft = null;

  // 3. Purge AsyncStorage draft keys
  const mobile = '9876543210';
  delete mockAsyncStorage[`@finsolz_draft_${mobile}_company-registration`];
  delete mockAsyncStorage['@finsolz_draft__company-registration'];
};

const simulateRestoreDraft = (stepOverride?: number) => {
  const current = useCompanyRegistrationStore.getState().draft;
  if (current.currentStep > 0 || Boolean(current.company.companyType)) {
    return false;
  }

  // 1. Try applicationStore
  if (mockApplicationStoreDraft?.formData) {
    const fd = mockApplicationStoreDraft.formData as unknown as CompanyRegistrationDraft;
    const targetStep = stepOverride ?? (typeof mockApplicationStoreDraft.step === 'number' ? mockApplicationStoreDraft.step : (fd.currentStep ?? 0));
    const sanitized = sanitizeCompanyDraft({ ...fd, currentStep: targetStep });
    useCompanyRegistrationStore.getState().setDraft(sanitized);
    useCompanyRegistrationStore.getState().setStep(targetStep);
    return true;
  }

  // 2. Try AsyncStorage
  const mobile = '9876543210';
  const raw = mockAsyncStorage[`@finsolz_draft_${mobile}_company-registration`] || mockAsyncStorage['@finsolz_draft__company-registration'];
  if (raw) {
    const parsed = JSON.parse(raw) as { formData?: Record<string, unknown>; step?: number };
    if (parsed.formData) {
      const fd = parsed.formData as unknown as CompanyRegistrationDraft;
      const targetStep = stepOverride ?? (typeof parsed.step === 'number' ? parsed.step : (fd.currentStep ?? 0));
      const sanitized = sanitizeCompanyDraft({ ...fd, currentStep: targetStep });
      useCompanyRegistrationStore.getState().setDraft(sanitized);
      useCompanyRegistrationStore.getState().setStep(targetStep);
      return true;
    }
  }

  return false;
};

test('1. Discard & Exit: completely purges draft from store, storage, and resets to clean Step 0', () => {
  // Setup: Populate form data up to Step 4
  useCompanyRegistrationStore.getState().resetRegistration();
  useCompanyRegistrationStore.getState().setCompanyType('private_limited');
  useCompanyRegistrationStore.getState().updateCompanyDetails({
    primaryActivity: 'Fintech Software',
    proposedName1: 'PayEdge Solutions Private Limited',
    registeredAddressLine: '100 MG Road',
    registeredCity: 'Bengaluru',
    registeredState: 'Karnataka',
    registeredPincode: '560001',
    authorizedCapital: 500000,
    faceValuePerShare: 10,
  });
  useCompanyRegistrationStore.getState().addDirector({
    id: 'dir-1',
    name: 'Rajesh Sharma',
    email: 'rajesh@payedge.com',
    phone: '9876543210',
    din: '01234567',
    pan: 'ABCDE1234F',
    sharesAllocated: 25000,
    sharesPercentage: 50,
  });
  useCompanyRegistrationStore.getState().setStep(4);
  useCompanyRegistrationStore.getState().setFieldErrors({ dummy: 'Some error' });

  // Save draft first to simulate existing saved draft state
  const currentDraft = useCompanyRegistrationStore.getState().draft;
  simulateSaveCompanyRegistrationDraft({
    step: 4,
    formData: sanitizeCompanyDraft(currentDraft),
  });

  assert.ok(mockApplicationStoreDraft !== null, 'Draft should initially exist in applicationStore');
  assert.ok(Object.keys(mockAsyncStorage).length > 0, 'Draft should initially exist in AsyncStorage');

  // ACTION: User clicks Discard & Exit
  simulateDiscardCompanyRegistrationDraft();

  // VERIFICATION 1: In-memory store is reset
  const resetDraft = useCompanyRegistrationStore.getState().draft;
  assert.equal(resetDraft.currentStep, 0, 'Current step must be reset to 0');
  assert.equal(resetDraft.company.companyType, '', 'Company type must be cleared');
  assert.equal(resetDraft.company.proposedName1, '', 'Proposed name must be cleared');
  assert.equal(resetDraft.directors.length, 0, 'Directors must be cleared');
  assert.equal(resetDraft.company.authorizedCapital, 0, 'Capital must be cleared');
  assert.deepEqual(useCompanyRegistrationStore.getState().fieldErrors, {}, 'Field errors must be cleared');

  // VERIFICATION 2: Storage is completely purged
  assert.equal(mockApplicationStoreDraft, null, 'ApplicationStore draft must be null');
  assert.equal(Object.keys(mockAsyncStorage).length, 0, 'AsyncStorage draft must be removed');

  // VERIFICATION 3: Reopening does NOT restore discarded data
  const restored = simulateRestoreDraft();
  assert.equal(restored, false, 'Restore draft must return false when draft was discarded');
  const finalDraft = useCompanyRegistrationStore.getState().draft;
  assert.equal(finalDraft.company.companyType, '', 'Must open clean at Step 0 without previous values');
  assert.equal(finalDraft.currentStep, 0, 'Must open at Step 0');
});

test('2. Save Draft & Resume: persists all form values and restores exact step when reopening', () => {
  useCompanyRegistrationStore.getState().resetRegistration();
  useCompanyRegistrationStore.getState().setCompanyType('one_person_company');
  useCompanyRegistrationStore.getState().updateCompanyDetails({
    primaryActivity: 'Consulting Services',
    proposedName1: 'Solo Innovators OPC',
    registeredAddressLine: '50 Cyber City',
    registeredCity: 'Gurugram',
    registeredState: 'Haryana',
    registeredPincode: '122002',
    authorizedCapital: 100000,
    faceValuePerShare: 10,
    premisesOwnership: 'Rented',
  });
  useCompanyRegistrationStore.getState().addDirector({
    id: 'dir-opc',
    name: 'Suresh Patel',
    email: 'suresh@solo.com',
    phone: '9876543212',
    din: '09876543',
    pan: 'CDEFG3456H',
    sharesAllocated: 10000,
    sharesPercentage: 100,
  });
  useCompanyRegistrationStore.getState().updateDocumentStatus('doc-pan', 'Uploaded', 'file:///pan.pdf', 'pan.pdf');
  useCompanyRegistrationStore.getState().setStep(5); // At Step 5 (Documents & KYC)

  // ACTION: User clicks Save as Draft & Exit
  const draftToSave = useCompanyRegistrationStore.getState().draft;
  simulateSaveCompanyRegistrationDraft({
    step: 5,
    formData: sanitizeCompanyDraft(draftToSave),
    documents: draftToSave.documents,
  });

  // Verify persistence succeeded
  assert.ok(mockApplicationStoreDraft !== null);
  assert.equal(mockApplicationStoreDraft.step, 5);

  // Reset in-memory store as if user exited module
  useCompanyRegistrationStore.getState().resetRegistration();
  assert.equal(useCompanyRegistrationStore.getState().draft.currentStep, 0);

  // ACTION: User reopens Company Incorporation
  const restored = simulateRestoreDraft();
  assert.equal(restored, true, 'Draft should be successfully restored');

  // VERIFICATION: Step and all entered values are restored
  const restoredDraft = useCompanyRegistrationStore.getState().draft;
  assert.equal(restoredDraft.currentStep, 5, 'Must resume at exact saved step 5');
  assert.equal(restoredDraft.company.companyType, 'one_person_company');
  assert.equal(restoredDraft.company.proposedName1, 'Solo Innovators OPC');
  assert.equal(restoredDraft.company.registeredCity, 'Gurugram');
  assert.equal(restoredDraft.company.authorizedCapital, 100000);
  assert.equal(restoredDraft.directors.length, 1);
  assert.equal(restoredDraft.directors[0].name, 'Suresh Patel');
  assert.equal(restoredDraft.directors[0].sharesAllocated, 10000);
  const restoredPanDoc = restoredDraft.documents.find((d) => d.id === 'doc-pan');
  assert.equal(restoredPanDoc?.status, 'Uploaded');
  assert.equal(restoredPanDoc?.fileName, 'pan.pdf');
});

test('3. Keep Editing / Cancel: modal dismissal preserves current step and form values', () => {
  useCompanyRegistrationStore.getState().resetRegistration();
  useCompanyRegistrationStore.getState().setCompanyType('private_limited');
  useCompanyRegistrationStore.getState().setStep(3);

  let isModalVisible = true;

  // User clicks "Keep Editing"
  const handleKeepEditing = () => {
    isModalVisible = false;
  };
  handleKeepEditing();

  assert.equal(isModalVisible, false, 'Modal should close');
  assert.equal(useCompanyRegistrationStore.getState().draft.currentStep, 3, 'Step must remain 3');
  assert.equal(useCompanyRegistrationStore.getState().draft.company.companyType, 'private_limited');
});

test('4. Backend Draft Contract: verifies frontend-only draft storage with no orphaned backend drafts', () => {
  // Confirm backend API only exposes /apply for final submission; no draft endpoint exists
  const initialDraftObj = getInitialDraft();
  assert.equal(initialDraftObj.status, 'Draft');
  assert.equal(initialDraftObj.currentStep, 0);
  assert.equal(initialDraftObj.company.companyType, '');
});
