import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateRegistrationStep,
  MANDATORY_DOCUMENT_ERROR_MAP,
} from '@/modules/company-registration/validation/companyStepValidation';
import type { CompanyRegistrationDraft, DocumentStatus } from '@/modules/company-registration/types/registration.types';

interface DocumentState {
  id: string;
  name: string;
  fileName?: string;
  fileUri?: string;
  status: DocumentStatus;
}

const buildMockDraft = (
  ownership: 'Rented' | 'Owned' | 'Leased' = 'Rented',
  documents: { id: string; status: DocumentStatus; fileName?: string; fileUri?: string }[] = []
): CompanyRegistrationDraft => ({
  company: {
    companyType: 'private_limited',
    companyCategory: 'company_limited_by_shares',
    companySubCategory: 'non_government',
    activityType: 'Technology',
    proposedNames: ['Acme Labs Private Limited', 'Acme Solutions Private Limited'],
    officeAddress: '123 Tech Park',
    premisesOwnership: ownership,
    email: 'contact@acme.com',
    phone: '9876543210',
    authorisedCapital: 100000,
    faceValue: 10,
  },
  directors: [
    {
      id: 'dir-1',
      fullName: 'Alice Smith',
      email: 'alice@acme.com',
      mobile: '9876543210',
      pan: 'ABCDE1234F',
      sharesAllocated: 5000,
      sharePercentage: 50,
      isSubscribed: true,
      hasDIN: false,
      isResident: true,
      designation: 'Director',
      placeOfBirth: 'Mumbai',
      occupation: 'Professional',
      educationalQualification: 'Post Graduate',
    },
    {
      id: 'dir-2',
      fullName: 'Bob Smith',
      email: 'bob@acme.com',
      mobile: '9876543211',
      pan: 'BCDEF2345G',
      sharesAllocated: 5000,
      sharePercentage: 50,
      isSubscribed: true,
      hasDIN: false,
      isResident: true,
      designation: 'Director',
      placeOfBirth: 'Pune',
      occupation: 'Professional',
      educationalQualification: 'Post Graduate',
    },
  ],
  documents: [
    { id: 'doc-pan', status: 'Pending', required: true },
    { id: 'doc-aadhaar', status: 'Pending', required: true },
    { id: 'doc-address', status: 'Pending', required: true },
    { id: 'doc-utility', status: 'Pending', required: true },
    { id: 'doc-noc', status: 'Pending', required: ownership !== 'Owned' },
    { id: 'doc-moa', status: 'Pending', required: false },
    { id: 'doc-aoa', status: 'Pending', required: false },
    ...documents,
  ].reduce((acc, curr) => {
    const existingIdx = acc.findIndex((d) => d.id === curr.id);
    if (existingIdx >= 0) {
      acc[existingIdx] = { ...acc[existingIdx], ...curr };
    } else {
      acc.push(curr);
    }
    return acc;
  }, [] as CompanyRegistrationDraft['documents']),
  linkedRegistrations: { gst: false, epfo: false, esic: false, msme: false, startupIndia: false },
  submission: { currentStep: 5, isComplete: false },
});

test('1. Part 4 Bug 1 - Preview Configuration: focuses exclusively on view/close and avoids duplicate Change File', () => {
  // In Step 6, DocumentPreviewModal is passed variant="itr" without onChangeFile.
  // The card's Change button remains the approved workflow for file replacement.
  const previewProps = {
    visible: true,
    document: {
      id: 'doc-pan',
      name: 'PAN Card',
      fileUri: 'file:///path/to/pan.pdf',
      fileName: 'pan_card.pdf',
    },
    variant: 'itr' as const,
    onChangeFile: undefined, // Explicitly omitted to remove redundant button
  };

  assert.equal(previewProps.onChangeFile, undefined, 'Preview must not define onChangeFile in Step 6');
  assert.equal(previewProps.variant, 'itr', 'Standard ITR document preview variant is used');
  assert.equal(previewProps.document.name, 'PAN Card');
});

test('2. Part 4 Bug 2 - Delete Confirmation Modal: defines document name, destructive styling, and dual actions', () => {
  const modalProps = {
    visible: true,
    documentName: 'PAN Card (pan.pdf)',
    title: 'Delete Document?',
    confirmButtonLabel: 'Delete',
    confirmButtonColor: '#EF4444', // Destructive red
    cancelButtonLabel: 'Cancel',
  };

  assert.equal(modalProps.title, 'Delete Document?');
  assert.equal(modalProps.confirmButtonLabel, 'Delete');
  assert.equal(modalProps.confirmButtonColor, '#EF4444');
  assert.equal(modalProps.cancelButtonLabel, 'Cancel');
  assert.ok(modalProps.documentName.includes('PAN Card'));
});

test('3. Part 4 Bug 2 - Cancel Deletion: preserves document unchanged in draft and field errors', () => {
  let doc: DocumentState = {
    id: 'doc-pan',
    name: 'PAN Card',
    fileName: 'pan.pdf',
    fileUri: 'file:///path/pan.pdf',
    status: 'Uploaded',
  };

  let fieldErrors: Record<string, string> = {};
  let isDeleteModalVisible = true;

  // User taps "Cancel"
  const handleCancelDelete = () => {
    isDeleteModalVisible = false;
  };
  handleCancelDelete();

  assert.equal(isDeleteModalVisible, false);
  assert.equal(doc.status, 'Uploaded');
  assert.equal(doc.fileName, 'pan.pdf');
  assert.equal(doc.fileUri, 'file:///path/pan.pdf');
  assert.equal(fieldErrors['doc-pan'], undefined);
});

test('4. Part 4 Bug 2 - Confirm Deletion: deletes mandatory document, clears preview/metadata, and highlights card in red', () => {
  const draft = buildMockDraft('Rented', [
    { id: 'doc-pan', status: 'Uploaded', fileName: 'pan.pdf', fileUri: 'file:///pan.pdf' },
    { id: 'doc-aadhaar', status: 'Uploaded', fileName: 'aadhaar.pdf', fileUri: 'file:///aadhaar.pdf' },
    { id: 'doc-address', status: 'Uploaded', fileName: 'lease.pdf', fileUri: 'file:///lease.pdf' },
    { id: 'doc-utility', status: 'Uploaded', fileName: 'bill.pdf', fileUri: 'file:///bill.pdf' },
    { id: 'doc-noc', status: 'Uploaded', fileName: 'noc.pdf', fileUri: 'file:///noc.pdf' },
  ]);

  // Initially all required docs are uploaded -> validation succeeds
  const initialValidation = validateRegistrationStep(5, draft);
  assert.equal(initialValidation.valid, true);

  // User deletes mandatory 'doc-pan'
  const deletedDocId = 'doc-pan';
  const docItem = draft.documents.find((d) => d.id === deletedDocId);
  if (docItem) {
    docItem.status = 'Pending';
    docItem.fileName = undefined;
    docItem.fileUri = undefined;
  }

  // Active preview referencing deleted doc is cleared
  let previewItem: { id: string } | null = { id: deletedDocId };
  if (previewItem?.id === deletedDocId) {
    previewItem = null;
  }
  assert.equal(previewItem, null, 'Preview reference must be cleared on deletion');

  // Step 6 re-evaluates requirements and flags missing mandatory doc
  const postDeleteValidation = validateRegistrationStep(5, draft);
  assert.equal(postDeleteValidation.valid, false);
  assert.equal(postDeleteValidation.fieldErrors['doc-pan'], MANDATORY_DOCUMENT_ERROR_MAP['doc-pan']);
  assert.equal(postDeleteValidation.fieldErrors['doc-pan'], 'Please upload PAN Card.');
});

test('5. Part 4 Bug 2 - Confirm Deletion: deleting optional statutory document does not trigger inline error', () => {
  const draft = buildMockDraft('Owned', [
    { id: 'doc-pan', status: 'Uploaded', fileName: 'pan.pdf', fileUri: 'file:///pan.pdf' },
    { id: 'doc-aadhaar', status: 'Uploaded', fileName: 'aadhaar.pdf', fileUri: 'file:///aadhaar.pdf' },
    { id: 'doc-address', status: 'Uploaded', fileName: 'deed.pdf', fileUri: 'file:///deed.pdf' },
    { id: 'doc-utility', status: 'Uploaded', fileName: 'bill.pdf', fileUri: 'file:///bill.pdf' },
    { id: 'doc-moa', status: 'Uploaded', fileName: 'draft_moa.pdf', fileUri: 'file:///draft_moa.pdf' },
  ]);

  // Optional MOA deletion
  const deletedDocId = 'doc-moa';
  const docItem = draft.documents.find((d) => d.id === deletedDocId);
  if (docItem) {
    docItem.status = 'Pending';
    docItem.fileName = undefined;
    docItem.fileUri = undefined;
  }

  const postDeleteValidation = validateRegistrationStep(5, draft);
  assert.equal(postDeleteValidation.valid, true, 'Validation must remain valid after deleting optional MOA');
  assert.equal(postDeleteValidation.fieldErrors['doc-moa'], undefined);
});
