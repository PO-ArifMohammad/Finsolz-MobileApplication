/// <reference types="node" />
import test from "node:test";
import assert from "node:assert/strict";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

import {
  isClassificationApplicable,
  getAvailableCategoriesForType,
  getAvailableSubCategoriesForType,
} from "../../modules/company-registration/validation/classificationRules";
import { companySchema } from "../../modules/company-registration/validation/companySchema";
import { validateRegistrationStep } from "../../modules/company-registration/validation/companyStepValidation";
import { getInitialDraft } from "../../modules/company-registration/store/initialDraft";
import { useCompanyRegistrationStore } from "../../modules/company-registration/store/companyRegistrationSlice";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const readFile = (relPath: string) =>
  fs.readFileSync(path.resolve(__dirname, relPath), 'utf-8');

test("1. Classification applicability correctly identifies corporate vs non-corporate structures", () => {
  // Corporate structures where classification applies
  assert.equal(isClassificationApplicable("Private Limited"), true);
  assert.equal(isClassificationApplicable("Public Limited"), true);
  assert.equal(isClassificationApplicable("One Person Company (OPC)"), true);
  assert.equal(isClassificationApplicable("Section 8 (NGO)"), true);

  // Non-corporate / partnership structures where MCA company classification does NOT apply
  assert.equal(isClassificationApplicable("Limited Liability Partnership (LLP)"), false);
  assert.equal(isClassificationApplicable("Sole Proprietorship"), false);

  // Categories & Sub-categories for each type
  assert.deepEqual(getAvailableCategoriesForType("Private Limited"), [
    "Company limited by Shares",
    "Company limited by Guarantee",
    "Unlimited Company",
  ]);
  assert.deepEqual(getAvailableSubCategoriesForType("Private Limited"), [
    "Indian Non-Government Company",
    "State Government Company",
    "Central Government Company",
  ]);

  assert.deepEqual(getAvailableCategoriesForType("One Person Company (OPC)"), [
    "Company limited by Shares",
  ]);
  assert.deepEqual(getAvailableSubCategoriesForType("One Person Company (OPC)"), [
    "Indian Non-Government Company",
  ]);

  assert.deepEqual(getAvailableCategoriesForType("Section 8 (NGO)"), [
    "Company limited by Guarantee",
    "Company limited by Shares",
  ]);

  assert.deepEqual(getAvailableCategoriesForType("Limited Liability Partnership (LLP)"), []);
  assert.deepEqual(getAvailableSubCategoriesForType("Limited Liability Partnership (LLP)"), []);
});

test("2. Validation does not force company classification on LLP but requires it for Private Limited & OPC", () => {
  const draft = getInitialDraft();

  // Test LLP: Category and Sub-category must NOT be required
  draft.company = {
    ...draft.company,
    companyType: "Limited Liability Partnership (LLP)",
    companyCategory: "" as any,
    companySubCategory: "" as any,
    proposedName1: "Alpha Beta Tech",
    proposedName2: "Alpha Solutions",
    primaryActivity: "Consulting Services",
    nicCode: "12345",
  };

  const llpResult = validateRegistrationStep(1, draft);
  assert.equal(llpResult.valid, true, "LLP must pass step 1 without companyCategory or companySubCategory");
  assert.equal(llpResult.fieldErrors.companyCategory, undefined);
  assert.equal(llpResult.fieldErrors.companySubCategory, undefined);

  // Test Private Limited: Category and Sub-category ARE required
  draft.company.companyType = "Private Limited";
  const pvtEmptyResult = validateRegistrationStep(1, draft);
  assert.equal(pvtEmptyResult.valid, false, "Private Limited must require companyCategory & companySubCategory");
  assert.equal(pvtEmptyResult.fieldErrors.companyCategory, "Please select a company category.");
  assert.equal(pvtEmptyResult.fieldErrors.companySubCategory, "Please select a sub-category.");

  // Test OPC: Category and Sub-category ARE required
  draft.company.companyType = "One Person Company (OPC)";
  const opcEmptyResult = validateRegistrationStep(1, draft);
  assert.equal(opcEmptyResult.valid, false, "OPC must require category when deselected");
  assert.equal(opcEmptyResult.fieldErrors.companyCategory, "Please select a company category.");
  assert.equal(opcEmptyResult.fieldErrors.companySubCategory, "Please select a sub-category.");
});

test("3. OPC Toggle Selection: First tap selects, second tap deselects, switching options works", () => {
  useCompanyRegistrationStore.getState().resetRegistration();
  useCompanyRegistrationStore.getState().setCompanyType("One Person Company (OPC)");

  const state = useCompanyRegistrationStore.getState();
  assert.equal(state.draft.company.companyCategory, "");
  assert.equal(state.draft.company.companySubCategory, "");

  // Simulate first tap on OPC Category (Select)
  useCompanyRegistrationStore.getState().updateCompanyDetails({ companyCategory: "Company limited by Shares" });
  assert.equal(useCompanyRegistrationStore.getState().draft.company.companyCategory, "Company limited by Shares");

  // Simulate second tap on same OPC Category (Deselect -> empty string)
  useCompanyRegistrationStore.getState().updateCompanyDetails({ companyCategory: "" as any });
  assert.equal(useCompanyRegistrationStore.getState().draft.company.companyCategory, "");

  // Simulate first tap on OPC Sub-Category (Select)
  useCompanyRegistrationStore.getState().updateCompanyDetails({ companySubCategory: "Indian Non-Government Company" });
  assert.equal(useCompanyRegistrationStore.getState().draft.company.companySubCategory, "Indian Non-Government Company");

  // Simulate second tap on same OPC Sub-Category (Deselect -> empty string)
  useCompanyRegistrationStore.getState().updateCompanyDetails({ companySubCategory: "" as any });
  assert.equal(useCompanyRegistrationStore.getState().draft.company.companySubCategory, "");

  // Validation blocks navigation when deselected
  const opcDraft = useCompanyRegistrationStore.getState().draft;
  opcDraft.company.proposedName1 = "Solo Venture";
  opcDraft.company.proposedName2 = "Solo Enterprise";
  opcDraft.company.primaryActivity = "Digital Services";
  opcDraft.company.nicCode = "54321";

  const validation = validateRegistrationStep(1, opcDraft);
  assert.equal(validation.valid, false);
  assert.equal(validation.fieldErrors.companyCategory, "Please select a company category.");
  assert.equal(validation.fieldErrors.companySubCategory, "Please select a sub-category.");
});

test("4. State Synchronization: Changing Company Type clears incompatible classification selections without default reapplication", () => {
  useCompanyRegistrationStore.getState().resetRegistration();

  // 1. Set to Private Limited with Unlimited Company and State Government Company
  useCompanyRegistrationStore.getState().setCompanyType("Private Limited");
  useCompanyRegistrationStore.getState().updateCompanyDetails({
    companyCategory: "Unlimited Company",
    companySubCategory: "State Government Company",
  });

  assert.equal(useCompanyRegistrationStore.getState().draft.company.companyCategory, "Unlimited Company");
  assert.equal(useCompanyRegistrationStore.getState().draft.company.companySubCategory, "State Government Company");

  // 2. Switch to OPC: "Unlimited Company" and "State Government Company" are incompatible
  useCompanyRegistrationStore.getState().setCompanyType("One Person Company (OPC)");
  assert.equal(
    useCompanyRegistrationStore.getState().draft.company.companyCategory,
    "",
    "Incompatible category must be cleared to empty string, not default"
  );
  assert.equal(
    useCompanyRegistrationStore.getState().draft.company.companySubCategory,
    "",
    "Incompatible sub-category must be cleared to empty string, not default"
  );

  // 3. Set to Section 8 with Company limited by Guarantee
  useCompanyRegistrationStore.getState().setCompanyType("Section 8 (NGO)");
  useCompanyRegistrationStore.getState().updateCompanyDetails({
    companyCategory: "Company limited by Guarantee",
    companySubCategory: "Indian Non-Government Company",
  });

  // 4. Switch to Private Limited: "Company limited by Guarantee" IS valid for Private Limited -> preserved!
  useCompanyRegistrationStore.getState().setCompanyType("Private Limited");
  assert.equal(
    useCompanyRegistrationStore.getState().draft.company.companyCategory,
    "Company limited by Guarantee",
    "Compatible category must be preserved"
  );
  assert.equal(
    useCompanyRegistrationStore.getState().draft.company.companySubCategory,
    "Indian Non-Government Company",
    "Compatible sub-category must be preserved"
  );

  // 5. Switch to LLP: Classification does not apply -> cleared!
  useCompanyRegistrationStore.getState().setCompanyType("Limited Liability Partnership (LLP)");
  assert.equal(useCompanyRegistrationStore.getState().draft.company.companyCategory, "");
  assert.equal(useCompanyRegistrationStore.getState().draft.company.companySubCategory, "");
});

test("5. StepClassification UI inspection: GST Filing dropdown component, accessibility, and no inline styles", () => {
  const classSrc = readFile('../../modules/company-registration/components/steps/StepClassification.tsx');
  const classStyles = readFile('../../modules/company-registration/components/steps/StepClassification.styles.ts');
  const reviewSrc = readFile('../../modules/company-registration/components/steps/StepReviewApplication.tsx');

  // Uses GST Filing Select Modal
  assert.ok(
    classSrc.includes('GstFilingSelectModal'),
    'StepClassification must use GstFilingSelectModal from GST Filing'
  );
  assert.ok(
    classSrc.includes('@/modules/gst/gst-filing/components/GstFilingPeriodStep/GstFilingSelectModal'),
    'Must import GstFilingSelectModal from GST Filing'
  );

  // Uses selectInput and selectText styling
  assert.ok(classSrc.includes('styles.selectInput'), 'StepClassification must use styles.selectInput');
  assert.ok(classSrc.includes('styles.selectText'), 'StepClassification must use styles.selectText');
  assert.ok(classSrc.includes('chevron-down'), 'Dropdown must use chevron-down icon');

  // Supports reopening dropdown modal
  assert.ok(classSrc.includes('setShowCategoryModal(true)'), 'Must support reopening Category modal');
  assert.ok(classSrc.includes('setShowSubCategoryModal(true)'), 'Must support reopening SubCategory modal');

  // Preserves OPC & NGO card option layout with toggle logic for OPC
  assert.ok(classSrc.includes('handleOpcCategoryToggle'), 'Must have handleOpcCategoryToggle for OPC');
  assert.ok(classSrc.includes('handleOpcSubCategoryToggle'), 'Must have handleOpcSubCategoryToggle for OPC');
  assert.ok(classSrc.includes('optionChipSelected'), 'Must use optionChipSelected for selected cards');

  // Guards LLP / non-applicable entities
  assert.ok(classSrc.includes('isClassificationApplicable'), 'Must guard with isClassificationApplicable');

  // Review Application synchronizes and guards classification display
  assert.ok(
    reviewSrc.includes('isClassificationApplicable(company.companyType)'),
    'Review Application must guard classification display with isClassificationApplicable'
  );

  // No inline style objects
  assert.ok(!classSrc.includes('style={{'), 'StepClassification must not have inline styles');

  // Dropdown style definitions match GST Filing reference
  assert.ok(classStyles.includes('selectInput: {'), 'Must define selectInput in styles');
  assert.ok(classStyles.includes('height: 50'), 'selectInput must be 50px height');
  assert.ok(classStyles.includes("borderColor: '#E2E8F0'"), 'selectInput must have #E2E8F0 border');
});

test("6. Code quality: all files under 400 lines and no loops in new code", () => {
  const filesToCheck = [
    '../../modules/company-registration/components/steps/StepClassification.tsx',
    '../../modules/company-registration/components/steps/StepClassification.styles.ts',
    '../../modules/company-registration/validation/classificationRules.ts',
    '../../modules/company-registration/validation/companySchema.ts',
    '../../modules/company-registration/store/companyRegistrationSlice.ts',
    '../../modules/company-registration/components/steps/StepReviewApplication.tsx',
  ];

  filesToCheck.forEach((file) => {
    const content = readFile(file);
    const lineCount = content.split('\n').length;
    assert.ok(lineCount < 400, `${file} must be under 400 lines (got ${lineCount})`);

    if (file.includes('StepClassification') || file.includes('classificationRules')) {
      assert.ok(!content.includes('for ('), `${file} must not contain for loops`);
      assert.ok(!content.includes('while ('), `${file} must not contain while loops`);
    }
  });
});
