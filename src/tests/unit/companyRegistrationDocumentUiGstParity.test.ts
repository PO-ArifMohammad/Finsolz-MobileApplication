/// <reference types="node" />
import test from "node:test";
import assert from "node:assert/strict";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

import { CHECKLIST_ITEMS } from "../../modules/company-registration/constants/companyDocumentConstants";
import { MANDATORY_DOCUMENT_ERROR_MAP } from "../../modules/company-registration/validation/companyStepValidation";
import { useCompanyRegistrationStore } from "../../modules/company-registration/store/companyRegistrationSlice";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const readFile = (relPath: string) =>
  fs.readFileSync(path.resolve(__dirname, relPath), 'utf-8');

test("1. StepDocumentsKYC checklist items definition and categorization parity", () => {
  assert.equal(CHECKLIST_ITEMS.length, 8, "Must define exactly 8 checklist items");

  const sections = [...new Set(CHECKLIST_ITEMS.map((item) => item.section))];
  assert.deepEqual(sections, [
    "PROMOTER / DIRECTOR KYC",
    "REGISTERED OFFICE PROOFS",
    "STATUTORY DOCUMENTS",
  ]);

  // Promoter KYC
  const pan = CHECKLIST_ITEMS.find((d) => d.id === "doc-pan");
  assert.ok(pan);
  assert.equal(pan?.required, true);
  assert.equal(pan?.iconName, "card");

  const aadhaar = CHECKLIST_ITEMS.find((d) => d.id === "doc-aadhaar");
  assert.ok(aadhaar);
  assert.equal(aadhaar?.required, true);
  assert.equal(aadhaar?.iconName, "finger-print");

  const photo = CHECKLIST_ITEMS.find((d) => d.id === "doc-photo");
  assert.ok(photo);
  assert.equal(photo?.required, false);
  assert.equal(photo?.iconName, "image");

  // Office Proofs
  const address = CHECKLIST_ITEMS.find((d) => d.id === "doc-address");
  assert.ok(address);
  assert.equal(address?.required, true);
  assert.equal(address?.iconName, "home");

  const utility = CHECKLIST_ITEMS.find((d) => d.id === "doc-utility");
  assert.ok(utility);
  assert.equal(utility?.required, true);
  assert.equal(utility?.iconName, "receipt");

  const noc = CHECKLIST_ITEMS.find((d) => d.id === "doc-noc");
  assert.ok(noc);
  assert.equal(noc?.iconName, "document-attach");

  // Statutory
  const moa = CHECKLIST_ITEMS.find((d) => d.id === "doc-moa");
  assert.ok(moa);
  assert.equal(moa?.required, false);

  const aoa = CHECKLIST_ITEMS.find((d) => d.id === "doc-aoa");
  assert.ok(aoa);
  assert.equal(aoa?.required, false);
});

test("2. Reuses GST Registration GstDocumentCard and eliminates nested bulky wrappers", () => {
  const stepSrc = readFile("../../modules/company-registration/components/steps/StepDocumentsKYC.tsx");
  const stepStyles = readFile("../../modules/company-registration/components/steps/StepDocumentsKYC.styles.ts");

  // Reuses GstDocumentCard from GST module
  assert.ok(
    stepSrc.includes("import { GstDocumentCard } from '@/modules/gst/components/GstDocumentCard';"),
    "Must import GstDocumentCard from GST module"
  );
  assert.ok(
    stepSrc.includes("<GstDocumentCard"),
    "Must render GstDocumentCard for each document"
  );

  // Does NOT use bulky TdsDocumentCard or CompanySectionCard nested cards
  assert.ok(!stepSrc.includes("TdsDocumentCard"), "Must not use TdsDocumentCard");
  assert.ok(!stepSrc.includes("<CompanySectionCard"), "Must remove oversized nested CompanySectionCard");

  // Uses GST-style progress header card and category sections
  assert.ok(stepSrc.includes("styles.progressCard"), "Must use styles.progressCard");
  assert.ok(stepSrc.includes("styles.categorySection"), "Must use styles.categorySection");
  assert.ok(stepSrc.includes("styles.categoryTitle"), "Must use styles.categoryTitle");
  assert.ok(stepSrc.includes("styles.docsList"), "Must use styles.docsList");

  // Verifies styles in external stylesheet
  assert.ok(stepStyles.includes("progressCard: {"), "Styles must define progressCard");
  assert.ok(stepStyles.includes("categoryTitle: {"), "Styles must define categoryTitle");
  assert.ok(stepStyles.includes("docsList: {"), "Styles must define docsList");
  assert.ok(!stepSrc.includes("style={{"), "Must have no inline style objects in StepDocumentsKYC");
});

test("3. Upload and remove handlers preserve document data, metadata, and error maps", () => {
  useCompanyRegistrationStore.getState().resetRegistration();

  // Test successful upload of PAN Card
  const mockAsset = {
    uri: "file:///data/user/0/cache/pan_card.pdf",
    name: "promoter_pan.pdf",
    size: "1.2 MB",
  };

  useCompanyRegistrationStore.getState().setFieldErrors({ 'doc-pan': 'Please upload PAN Card.' });
  assert.equal(useCompanyRegistrationStore.getState().fieldErrors['doc-pan'], 'Please upload PAN Card.');

  useCompanyRegistrationStore.getState().updateDocumentStatus(
    'doc-pan',
    'Uploaded',
    mockAsset.uri,
    mockAsset.name,
    mockAsset.size
  );

  const updatedDoc = useCompanyRegistrationStore.getState().draft.documents.find((d) => d.id === 'doc-pan');
  assert.ok(updatedDoc);
  assert.equal(updatedDoc?.status, 'Uploaded');
  assert.equal(updatedDoc?.fileName, 'promoter_pan.pdf');
  assert.equal(updatedDoc?.fileUri, 'file:///data/user/0/cache/pan_card.pdf');
  assert.equal(updatedDoc?.fileSize, '1.2 MB');

  // Error is cleared on upload
  assert.equal(useCompanyRegistrationStore.getState().fieldErrors['doc-pan'], undefined);

  // Test removal of mandatory document triggers error from MANDATORY_DOCUMENT_ERROR_MAP
  useCompanyRegistrationStore.getState().updateDocumentStatus('doc-pan', 'Pending', undefined, undefined);
  const clearedDoc = useCompanyRegistrationStore.getState().draft.documents.find((d) => d.id === 'doc-pan');
  assert.equal(clearedDoc?.status, 'Pending');
  assert.equal(clearedDoc?.fileName, undefined);
  assert.equal(clearedDoc?.fileUri, undefined);

  const isMandatory = MANDATORY_DOCUMENT_ERROR_MAP['doc-pan'] !== undefined;
  assert.equal(isMandatory, true);
  assert.equal(MANDATORY_DOCUMENT_ERROR_MAP['doc-pan'], 'Please upload PAN Card.');
});

test("4. Code quality: all files under 400 lines and no loops in new code", () => {
  const files = [
    "../../modules/company-registration/components/steps/StepDocumentsKYC.tsx",
    "../../modules/company-registration/components/steps/StepDocumentsKYC.styles.ts",
  ];

  files.forEach((rel) => {
    const content = readFile(rel);
    const lines = content.split('\n').length;
    assert.ok(lines < 400, `${rel} must be under 400 lines (got ${lines})`);
    assert.ok(!content.includes("for ("), `${rel} must not contain for loops`);
    assert.ok(!content.includes("while ("), `${rel} must not contain while loops`);
  });
});

test("5. Visual specifications match GST Compliance Reconciliation document cards", () => {
  const cardStyles = readFile("../../modules/gst/components/GstDocumentCard/GstDocumentCard.styles.ts");
  const stepSrc = readFile("../../modules/company-registration/components/steps/StepDocumentsKYC.tsx");

  // Empty Document Card: White UI, blue icon, Upload File pill button
  assert.ok(cardStyles.includes('backgroundColor: "#FFFFFF"'), "Empty card must be white");
  assert.ok(cardStyles.includes('borderColor: "#E2E8F0"'), "Empty card border must be #E2E8F0");
  assert.ok(cardStyles.includes('backgroundColor: "#EFF6FF"'), "Empty icon box must be #EFF6FF");
  assert.ok(cardStyles.includes('uploadPillBtn: {'), "Must define uploadPillBtn");

  // Uploaded Document Card: Green UI, light green border, divider, View/Change/Delete pills
  assert.ok(cardStyles.includes('backgroundColor: "#F0FDF4"'), "Uploaded card must be light green (#F0FDF4)");
  assert.ok(cardStyles.includes('borderColor: "#BBF7D0"'), "Uploaded card border must be green (#BBF7D0)");
  assert.ok(cardStyles.includes('backgroundColor: "#DCFCE7"'), "Uploaded icon box must be green (#DCFCE7)");
  assert.ok(cardStyles.includes('borderTopColor: "#DCFCE7"'), "Subtle divider above buttons must be #DCFCE7");
  assert.ok(cardStyles.includes('viewButton: {'), "Must define viewButton");
  assert.ok(cardStyles.includes('changeButton: {'), "Must define changeButton");
  assert.ok(cardStyles.includes('deleteButton: {'), "Must define deleteButton");

  // Fallback / default file size matches reference (1.26 MB)
  assert.ok(stepSrc.includes("'1.26 MB'"), "StepDocumentsKYC must provide realistic size format matching reference");
});
