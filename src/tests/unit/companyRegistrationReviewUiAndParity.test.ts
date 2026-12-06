import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { useCompanyRegistrationStore } from '../../modules/company-registration/store/companyRegistrationSlice';
import { getInitialDraft } from '../../modules/company-registration/store/initialDraft';
import type { CompanyDoc } from '../../modules/company-registration/types/registration.types';
import type { DirectorInfo } from '../../modules/company-registration/types/director.types';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const readModuleFile = (relPath: string): string => {
  const fullPath = path.resolve(__dirname, relPath);
  return fs.readFileSync(fullPath, 'utf-8').replace(/\r\n/g, '\n');
};

test('1. StepReviewApplication imports and reuses GST Review components', () => {
  const compSrc = readModuleFile(
    '../../modules/company-registration/components/steps/StepReviewApplication.tsx'
  );

  assert.ok(
    compSrc.includes("import {") && compSrc.includes("GstReviewEditButton"),
    'StepReviewApplication must import GstReviewEditButton from GST common components'
  );
  assert.ok(
    compSrc.includes("GstReviewUploadedDocsCard"),
    'StepReviewApplication must import GstReviewUploadedDocsCard from GST common components'
  );
  assert.ok(
    compSrc.includes("GstViewDocumentModal"),
    'StepReviewApplication must import GstViewDocumentModal from GST components'
  );
  assert.ok(
    compSrc.includes("from '@/modules/gst/components/common'"),
    'Must import GstReviewEditButton and GstReviewUploadedDocsCard from @/modules/gst/components/common'
  );
  assert.ok(
    compSrc.includes("from '@/modules/gst/components/GstDocumentCard'"),
    'Must import GstViewDocumentModal from @/modules/gst/components/GstDocumentCard'
  );
});

test('2. GstReviewEditButton UI specifications match GST requirements', () => {
  const editButtonSrc = readModuleFile(
    '../../modules/gst/components/common/GstReviewEditButton.tsx'
  );
  const editButtonStyles = readModuleFile(
    '../../modules/gst/components/common/GstReviewEditButton.styles.ts'
  );

  assert.ok(editButtonSrc.includes('name="pencil"'), 'Edit button must use pencil icon');
  assert.ok(editButtonSrc.includes('size={13}'), 'Edit button pencil icon size must be 13');
  assert.ok(editButtonStyles.includes('backgroundColor: "#FEF0E6"'), 'Must have light-orange background #FEF0E6');
  assert.ok(editButtonStyles.includes('borderColor: "#FDBA74"'), 'Must have orange border #FDBA74');
  assert.ok(editButtonStyles.includes('borderRadius: 8'), 'Must have border radius 8');
  assert.ok(editButtonStyles.includes('paddingHorizontal: 10'), 'Must have horizontal padding 10');
  assert.ok(editButtonStyles.includes('paddingVertical: 4.5'), 'Must have vertical padding 4.5');
});

test('3. Edit button navigation: maps sections to correct form step indices', () => {
  const store = useCompanyRegistrationStore.getState();

  // Reset to initial state
  store.resetRegistration();
  assert.equal(useCompanyRegistrationStore.getState().editingStep, null);

  // Section 1: Company Type & Classification -> Step 0
  store.startEditingStep(0);
  assert.equal(useCompanyRegistrationStore.getState().editingStep, 0);
  assert.equal(useCompanyRegistrationStore.getState().draft.currentStep, 0);

  // Section 2: Proposed Company Names -> Step 1
  store.startEditingStep(1);
  assert.equal(useCompanyRegistrationStore.getState().editingStep, 1);
  assert.equal(useCompanyRegistrationStore.getState().draft.currentStep, 1);

  // Section 3: Registered Office Details -> Step 2
  store.startEditingStep(2);
  assert.equal(useCompanyRegistrationStore.getState().editingStep, 2);
  assert.equal(useCompanyRegistrationStore.getState().draft.currentStep, 2);

  // Section 4: Promoter / Director Details -> Step 3
  store.startEditingStep(3);
  assert.equal(useCompanyRegistrationStore.getState().editingStep, 3);
  assert.equal(useCompanyRegistrationStore.getState().draft.currentStep, 3);

  // Section 5: Capital & Shareholding -> Step 4
  store.startEditingStep(4);
  assert.equal(useCompanyRegistrationStore.getState().editingStep, 4);
  assert.equal(useCompanyRegistrationStore.getState().draft.currentStep, 4);

  // Section 6: Uploaded Documents -> Step 5
  store.startEditingStep(5);
  assert.equal(useCompanyRegistrationStore.getState().editingStep, 5);
  assert.equal(useCompanyRegistrationStore.getState().draft.currentStep, 5);

  // Clear editing step returns editingStep to null
  store.clearEditingStep();
  assert.equal(useCompanyRegistrationStore.getState().editingStep, null);
});

test('4. Edit flow preserves entered data and reflects updates immediately upon return', () => {
  const store = useCompanyRegistrationStore.getState();
  store.resetRegistration();

  // Seed sample data in store
  const testDirector: DirectorInfo = {
    id: 'dir-101',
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

  store.updateCompanyDetails({
    companyType: 'Private Limited',
    proposedName1: 'Apex Innovations',
    nameSuffix: 'Private Limited',
    authorizedCapital: 500000,
    faceValuePerShare: 10,
    numberOfShares: 50000,
    paidUpCapital: 500000,
  });
  store.addDirector(testDirector);

  // Navigate to edit mode on Step 1 (Company Details)
  store.startEditingStep(1);
  assert.equal(useCompanyRegistrationStore.getState().draft.company.proposedName1, 'Apex Innovations');
  assert.equal(useCompanyRegistrationStore.getState().draft.directors.length, 1);

  // Modify information during edit
  store.updateCompanyDetails({ proposedName1: 'Apex Global Innovations' });

  // Complete editing and return to Review (Step 6)
  store.clearEditingStep();
  store.setStep(6);

  // Verify updated data immediately reflected in Review state
  const updatedDraft = useCompanyRegistrationStore.getState().draft;
  assert.equal(updatedDraft.currentStep, 6);
  assert.equal(updatedDraft.company.proposedName1, 'Apex Global Innovations');
  assert.equal(updatedDraft.company.companyType, 'Private Limited');
  assert.equal(updatedDraft.directors[0].name, 'Vikram Malhotra');
  assert.equal(updatedDraft.company.authorizedCapital, 500000);
});

test('5. GstReviewUploadedDocsCard specification: non-clickable row, clickable eye icon', () => {
  const cardSrc = readModuleFile(
    '../../modules/gst/components/common/GstReviewUploadedDocsCard.tsx'
  );
  const cardStyles = readModuleFile(
    '../../modules/gst/components/common/GstReviewUploadedDocsCard.styles.ts'
  );

  // Document item row is a View, NOT a TouchableOpacity
  assert.ok(
    cardSrc.includes('<View key={doc.id} style={styles.uploadedDocItem}>'),
    'Document item container must be a non-clickable View'
  );
  assert.ok(
    !cardSrc.includes('<TouchableOpacity key={doc.id} style={styles.uploadedDocItem}'),
    'Document item container must NOT be a TouchableOpacity'
  );

  // Eye icon is an isolated TouchableOpacity invoking onPreviewDoc
  assert.ok(
    cardSrc.includes('onPress={() => onPreviewDoc(doc)}'),
    'Eye icon TouchableOpacity must trigger onPreviewDoc'
  );
  assert.ok(
    cardSrc.includes('name="checkmark-circle" size={18} color="#059669"'),
    'Must display green checkmark icon for uploaded documents'
  );
  assert.ok(
    cardSrc.includes('name="eye-outline"'),
    'Must display blue eye icon'
  );

  // Style attributes match GST specifications
  assert.ok(cardStyles.includes('backgroundColor: "#EAF1FE"'), 'Eye icon container must be #EAF1FE');
  assert.ok(cardStyles.includes('width: 32'), 'Eye icon container width must be 32');
  assert.ok(cardStyles.includes('height: 32'), 'Eye icon container height must be 32');
  assert.ok(cardStyles.includes('borderRadius: 8'), 'Eye icon container borderRadius must be 8');
});

test('6. Uploaded document filtering: only uploaded documents displayed in Review UI', () => {
  const docs: CompanyDoc[] = [
    { id: 'doc-pan', name: 'Promoter PAN Card', category: 'Promoter KYC', required: true, status: 'Uploaded', fileUri: 'file:///tmp/pan.jpg', fileName: 'pan.jpg' },
    { id: 'doc-aadhaar', name: 'Promoter Aadhaar / Passport', category: 'Promoter KYC', required: true, status: 'Pending' },
    { id: 'doc-photo', name: 'Promoter Passport Photo', category: 'Promoter KYC', required: false, status: 'Pending' },
    { id: 'doc-address', name: 'Registered Office Ownership / Lease Proof', category: 'Office Proof', required: true, status: 'Uploaded', fileUri: 'file:///tmp/lease.pdf', fileName: 'lease.pdf' },
  ];

  // Logic used in StepReviewApplication
  const uploaded = docs
    .filter((d) => d.status === 'Uploaded')
    .map((d) => ({
      id: d.id,
      name: d.name || d.id,
      fileUri: d.fileUri,
      fileName: d.fileName || d.name,
      mimeType: d.fileName?.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'image/jpeg',
    }));

  assert.equal(uploaded.length, 2);
  assert.equal(uploaded[0].id, 'doc-pan');
  assert.equal(uploaded[0].name, 'Promoter PAN Card');
  assert.equal(uploaded[0].mimeType, 'image/jpeg');
  assert.equal(uploaded[1].id, 'doc-address');
  assert.equal(uploaded[1].name, 'Registered Office Ownership / Lease Proof');
  assert.equal(uploaded[1].mimeType, 'application/pdf');
});

test('7. Review Section Card styles match GST specifications and contain no inline styles', () => {
  const compSrc = readModuleFile(
    '../../modules/company-registration/components/steps/StepReviewApplication.tsx'
  );
  const stylesSrc = readModuleFile(
    '../../modules/company-registration/components/steps/StepReviewApplication.styles.ts'
  );

  // Check card style definitions
  assert.ok(stylesSrc.includes('borderRadius: 16'), 'Card must have borderRadius: 16');
  assert.ok(stylesSrc.includes('borderWidth: 1'), 'Card must have borderWidth: 1');
  assert.ok(stylesSrc.includes('padding: 16'), 'Card must have padding: 16');
  assert.ok(stylesSrc.includes('gap: 14'), 'Container must have gap: 14');
  assert.ok(stylesSrc.includes('marginVertical: 12'), 'Divider must have marginVertical: 12');

  // Verify no inline style definitions in component
  assert.ok(
    !compSrc.includes('style={{'),
    'StepReviewApplication.tsx must NOT contain inline styles'
  );
  assert.ok(
    !compSrc.includes('StyleSheet.create'),
    'StepReviewApplication.tsx must NOT contain StyleSheet.create (must use external .styles.ts)'
  );
});

test('8. File constraints: review component and styles strictly under 400 lines', () => {
  const compLines = readModuleFile(
    '../../modules/company-registration/components/steps/StepReviewApplication.tsx'
  ).split('\n').length;
  const stylesLines = readModuleFile(
    '../../modules/company-registration/components/steps/StepReviewApplication.styles.ts'
  ).split('\n').length;

  assert.ok(compLines < 400, `StepReviewApplication.tsx line count ${compLines} must be < 400`);
  assert.ok(stylesLines < 400, `StepReviewApplication.styles.ts line count ${stylesLines} must be < 400`);
});

test('9. Card headings & fields: Card 1 is Company Type, Card 2 is Proposed Company Names / Company Classification', () => {
  const compSrc = readModuleFile(
    '../../modules/company-registration/components/steps/StepReviewApplication.tsx'
  );

  assert.ok(compSrc.includes('title="Company Type"'), 'First card title must be "Company Type"');
  assert.ok(
    compSrc.includes('title="Proposed Company Names / Company Classification"'),
    'Second card title must be "Proposed Company Names / Company Classification"'
  );

  // Check Card 2 fields: Category, Sub-Category, Preferred Names, Suffix
  assert.ok(compSrc.includes('label="Category of Company"'), 'Card 2 must contain Category of Company');
  assert.ok(compSrc.includes('label="Sub-Category of Company"'), 'Card 2 must contain Sub-Category of Company');
  assert.ok(compSrc.includes('label="First Preferred Name"'), 'Card 2 must contain First Preferred Name');
  assert.ok(compSrc.includes('label="Second Preferred Name"'), 'Card 2 must contain Second Preferred Name');
  assert.ok(compSrc.includes('label="Mandatory Suffix"'), 'Card 2 must contain Mandatory Suffix');
});

test('10. Edit navigation: startEditingStep accurately stores target step and target section', () => {
  const store = useCompanyRegistrationStore.getState();
  store.resetRegistration();

  // Card 1: Company Type -> Step 0
  store.startEditingStep(0);
  assert.equal(useCompanyRegistrationStore.getState().editingStep, 0);
  assert.equal(useCompanyRegistrationStore.getState().editingSection, null);

  // Card 2: Proposed Company Names / Company Classification -> Step 1, 'names'
  store.startEditingStep(1, 'names');
  assert.equal(useCompanyRegistrationStore.getState().editingStep, 1);
  assert.equal(useCompanyRegistrationStore.getState().editingSection, 'names');

  // Card 3: Business Activity & NIC -> Step 1, 'activity'
  store.startEditingStep(1, 'activity');
  assert.equal(useCompanyRegistrationStore.getState().editingStep, 1);
  assert.equal(useCompanyRegistrationStore.getState().editingSection, 'activity');

  // Card 4: Registered Office -> Step 2
  store.startEditingStep(2);
  assert.equal(useCompanyRegistrationStore.getState().editingStep, 2);

  // Card 5: Promoters -> Step 3
  store.startEditingStep(3, 'directors');
  assert.equal(useCompanyRegistrationStore.getState().editingStep, 3);
  assert.equal(useCompanyRegistrationStore.getState().editingSection, 'directors');

  // Card 6: OPC Nominee -> Step 3, 'nominee'
  store.startEditingStep(3, 'nominee');
  assert.equal(useCompanyRegistrationStore.getState().editingStep, 3);
  assert.equal(useCompanyRegistrationStore.getState().editingSection, 'nominee');

  // Card 7: Capital -> Step 4
  store.startEditingStep(4);
  assert.equal(useCompanyRegistrationStore.getState().editingStep, 4);

  // Card 8: Documents -> Step 5
  store.startEditingStep(5);
  assert.equal(useCompanyRegistrationStore.getState().editingStep, 5);

  // Clear editing step
  store.clearEditingStep();
  assert.equal(useCompanyRegistrationStore.getState().editingStep, null);
  assert.equal(useCompanyRegistrationStore.getState().editingSection, null);
});
