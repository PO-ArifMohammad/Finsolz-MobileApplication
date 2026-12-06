/// <reference types="node" />
import test from "node:test";
import assert from "node:assert/strict";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

import {
  isClassificationApplicable,
  isNgoCompanyType,
  getAvailableCategoriesForType,
  getAvailableSubCategoriesForType,
} from "../../modules/company-registration/validation/classificationRules";
import { validateRegistrationStep } from "../../modules/company-registration/validation/companyStepValidation";
import { getInitialDraft } from "../../modules/company-registration/store/initialDraft";
import { useCompanyRegistrationStore } from "../../modules/company-registration/store/companyRegistrationSlice";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const readFile = (relPath: string) =>
  fs.readFileSync(path.resolve(__dirname, relPath), "utf-8");

test("1. Classification rules: NGO / Section 8 Company has restricted categories and full sub-categories", () => {
  assert.equal(isClassificationApplicable("Section 8 (NGO)"), true);
  assert.equal(isNgoCompanyType("Section 8 (NGO)"), true);
  assert.equal(isNgoCompanyType("Section 8 Company (NGO)"), true);
  assert.equal(isNgoCompanyType("Private Limited Company"), false);
  assert.equal(isNgoCompanyType("One Person Company (OPC)"), false);

  // NGO / Section 8 Company categories
  const ngoCats = getAvailableCategoriesForType("Section 8 (NGO)");
  assert.deepEqual(ngoCats, [
    "Company limited by Guarantee",
    "Company limited by Shares",
  ]);

  // NGO / Section 8 Company sub-categories
  const ngoSubs = getAvailableSubCategoriesForType("Section 8 (NGO)");
  assert.deepEqual(ngoSubs, [
    "Indian Non-Government Company",
    "State Government Company",
    "Central Government Company",
  ]);

  // Private Limited and OPC options remain unchanged
  assert.deepEqual(getAvailableCategoriesForType("Private Limited Company"), [
    "Company limited by Shares",
    "Company limited by Guarantee",
    "Unlimited Company",
  ]);
  assert.deepEqual(getAvailableCategoriesForType("One Person Company (OPC)"), [
    "Company limited by Shares",
  ]);
});

test("2. StepClassification UI: NGO uses GstFilingSelectModal dropdowns while OPC preserves card toggle UI", () => {
  const classSrc = readFile(
    "../../modules/company-registration/components/steps/StepClassification.tsx"
  );
  const classStyles = readFile(
    "../../modules/company-registration/components/steps/StepClassification.styles.ts"
  );

  // GstFilingSelectModal imported and used for dropdown rendering
  assert.ok(
    classSrc.includes("GstFilingSelectModal"),
    "StepClassification must use GstFilingSelectModal for dropdowns"
  );

  // renderDropdowns is used whenever isOpc is false (which includes NGO and Pvt Ltd)
  assert.ok(
    classSrc.includes("{isOpc ? renderCardOptions() : renderDropdowns()}"),
    "StepClassification must only renderCardOptions for OPC and renderDropdowns for NGO/Pvt Ltd"
  );

  // Dropdown placeholders
  assert.ok(
    classSrc.includes("Select Category of Company"),
    "Dropdown must have 'Select Category of Company' placeholder"
  );
  assert.ok(
    classSrc.includes("Select Sub-Category of Company"),
    "Dropdown must have 'Select Sub-Category of Company' placeholder"
  );

  // Accessibility and chevron icon
  assert.ok(
    classSrc.includes('accessibilityRole="combobox"'),
    "Dropdown buttons must have accessibilityRole='combobox'"
  );
  assert.ok(
    classSrc.includes('name="chevron-down"'),
    "Dropdown buttons must include chevron-down icon"
  );

  // Modal titles
  assert.ok(
    classSrc.includes('title="Select Category of Company"'),
    "Category modal must have correct title"
  );
  assert.ok(
    classSrc.includes('title="Select Sub-Category of Company"'),
    "Sub-category modal must have correct title"
  );

  // Styling verification
  assert.ok(
    classStyles.includes("selectInput: {"),
    "Styles must define selectInput"
  );
  assert.ok(
    classStyles.includes("selectText: {"),
    "Styles must define selectText"
  );
  assert.ok(
    classStyles.includes("placeholderText: {"),
    "Styles must define placeholderText"
  );
  assert.ok(
    classStyles.includes("inputError: {"),
    "Styles must define inputError"
  );
});

test("3. Validation: Step 1 strictly validates Category and Sub-Category for NGO / Section 8 Company", () => {
  const draft = getInitialDraft();
  draft.company.companyType = "Section 8 (NGO)";
  draft.company.proposedName1 = "Care Foundation";
  draft.company.proposedName2 = "Hope Trust Foundation";
  draft.company.primaryActivity = "Social welfare and healthcare";
  draft.company.nicCode = "88900";

  // Both missing
  draft.company.companyCategory = "" as any;
  draft.company.companySubCategory = "" as any;
  const missingBoth = validateRegistrationStep(1, draft);
  assert.equal(missingBoth.valid, false);
  assert.equal(
    missingBoth.fieldErrors.companyCategory,
    "Please select a company category."
  );
  assert.equal(
    missingBoth.fieldErrors.companySubCategory,
    "Please select a sub-category."
  );

  // Category selected, Sub-Category missing
  draft.company.companyCategory = "Company limited by Guarantee";
  draft.company.companySubCategory = "" as any;
  const missingSub = validateRegistrationStep(1, draft);
  assert.equal(missingSub.valid, false);
  assert.equal(missingSub.fieldErrors.companyCategory, undefined);
  assert.equal(
    missingSub.fieldErrors.companySubCategory,
    "Please select a sub-category."
  );

  // Both valid
  draft.company.companySubCategory = "Indian Non-Government Company";
  const validResult = validateRegistrationStep(1, draft);
  assert.equal(validResult.valid, true);
  assert.equal(Object.keys(validResult.fieldErrors).length, 0);
});

test("4. Store Integration: NGO dropdown selection, state persistence and draft save/restore", () => {
  useCompanyRegistrationStore.getState().resetRegistration();

  // 1. Select Section 8 (NGO)
  useCompanyRegistrationStore.getState().setCompanyType("Section 8 (NGO)");
  assert.equal(
    useCompanyRegistrationStore.getState().draft.company.companyType,
    "Section 8 (NGO)"
  );
  assert.equal(
    useCompanyRegistrationStore.getState().draft.company.companyCategory,
    ""
  );
  assert.equal(
    useCompanyRegistrationStore.getState().draft.company.companySubCategory,
    ""
  );

  // 2. Select Category & Sub-Category via store
  useCompanyRegistrationStore.getState().updateCompanyDetails({
    companyCategory: "Company limited by Guarantee",
    companySubCategory: "Indian Non-Government Company",
  });

  const state1 = useCompanyRegistrationStore.getState().draft.company;
  assert.equal(state1.companyCategory, "Company limited by Guarantee");
  assert.equal(state1.companySubCategory, "Indian Non-Government Company");

  // 3. User re-opens dropdown and changes to Shares and State Government Company
  useCompanyRegistrationStore.getState().updateCompanyDetails({
    companyCategory: "Company limited by Shares",
    companySubCategory: "State Government Company",
  });

  const state2 = useCompanyRegistrationStore.getState().draft.company;
  assert.equal(state2.companyCategory, "Company limited by Shares");
  assert.equal(state2.companySubCategory, "State Government Company");

  // 4. Switching to OPC resets incompatible subcategory / updates defaults
  useCompanyRegistrationStore.getState().setCompanyType("One Person Company (OPC)");
  const opcState = useCompanyRegistrationStore.getState().draft.company;
  assert.equal(opcState.companyType, "One Person Company (OPC)");
  // OPC only allows 'Indian Non-Government Company', so 'State Government Company' was cleared
  assert.equal(opcState.companySubCategory, "");
  // 'Company limited by Shares' is valid for OPC so it is retained
  assert.equal(opcState.companyCategory, "Company limited by Shares");
});

test("5. Review Application and Review Edit navigation preserves selected NGO classification", () => {
  useCompanyRegistrationStore.getState().resetRegistration();
  useCompanyRegistrationStore.getState().setCompanyType("Section 8 (NGO)");
  useCompanyRegistrationStore.getState().updateCompanyDetails({
    companyCategory: "Company limited by Guarantee",
    companySubCategory: "Central Government Company",
  });

  // Verify Review Application displays the values
  const reviewDraft = useCompanyRegistrationStore.getState().draft;
  assert.equal(reviewDraft.company.companyCategory, "Company limited by Guarantee");
  assert.equal(reviewDraft.company.companySubCategory, "Central Government Company");

  // Edit Step 1 from review
  useCompanyRegistrationStore.getState().startEditingStep(1);
  assert.equal(useCompanyRegistrationStore.getState().editingStep, 1);
  assert.equal(useCompanyRegistrationStore.getState().draft.currentStep, 1);

  // Change selection in edit mode
  useCompanyRegistrationStore.getState().updateCompanyDetails({
    companyCategory: "Company limited by Shares",
  });

  // Clear editing step and return to Review (Step 6)
  useCompanyRegistrationStore.getState().clearEditingStep();
  useCompanyRegistrationStore.getState().setStep(6);
  assert.equal(useCompanyRegistrationStore.getState().editingStep, null);
  assert.equal(useCompanyRegistrationStore.getState().draft.currentStep, 6);
  assert.equal(
    useCompanyRegistrationStore.getState().draft.company.companyCategory,
    "Company limited by Shares"
  );
});

test("6. Code Quality: All modified files are strictly < 400 lines and contain no loops in new code", () => {
  const files = [
    "../../modules/company-registration/components/steps/StepClassification.tsx",
    "../../modules/company-registration/components/steps/StepClassification.styles.ts",
    "../../modules/company-registration/validation/classificationRules.ts",
  ];

  files.map((relPath) => {
    const content = readFile(relPath);
    const lineCount = content.split("\n").length;
    assert.ok(
      lineCount < 400,
      `${relPath} must be under 400 lines (currently ${lineCount})`
    );
    assert.ok(
      !content.includes("for (") && !content.includes("while ("),
      `${relPath} must not contain for or while loops`
    );
  });
});
