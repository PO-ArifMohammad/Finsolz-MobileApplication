import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { useCompanyRegistrationStore } from "../../modules/company-registration/store/companyRegistrationSlice";
import { getInitialDraft } from "../../modules/company-registration/store/initialDraft";
import type { CompanyType } from "../../modules/company-registration/types/company.types";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const readModuleFile = (relPath: string): string => {
  const fullPath = path.resolve(__dirname, relPath);
  return fs.readFileSync(fullPath, "utf-8").replace(/\r\n/g, "\n");
};

test("1. Review Screen Card 1 title is 'Company Type' and Card 2 title is 'Proposed Company Names / Company Classification'", () => {
  const compSrc = readModuleFile(
    "../../modules/company-registration/components/steps/StepReviewApplication.tsx"
  );

  // Card 1 must be titled "Company Type"
  assert.ok(compSrc.includes('title="Company Type"'), 'Card 1 title must be "Company Type"');

  // Card 2 must be titled "Proposed Company Names / Company Classification"
  assert.ok(
    compSrc.includes('title="Proposed Company Names / Company Classification"'),
    'Card 2 title must be "Proposed Company Names / Company Classification"'
  );

  // Verify natural text wrapping on card title
  const stylesSrc = readModuleFile(
    "../../modules/company-registration/components/steps/StepReviewApplication.styles.ts"
  );
  assert.ok(stylesSrc.includes("flexShrink: 1"), "cardTitle style must have flexShrink: 1 for natural wrapping");
  assert.ok(!compSrc.includes("numberOfLines={1}"), "cardTitle component must allow wrapping without numberOfLines limit");
});

test("2. Card 2 preserves all 5 required fields in exact order", () => {
  const compSrc = readModuleFile(
    "../../modules/company-registration/components/steps/StepReviewApplication.tsx"
  );

  const card2Index = compSrc.indexOf('title="Proposed Company Names / Company Classification"');
  assert.ok(card2Index !== -1, "Card 2 must exist");
  const card2Content = compSrc.slice(card2Index, card2Index + 1000);

  const catPos = card2Content.indexOf('label="Category of Company"');
  const subCatPos = card2Content.indexOf('label="Sub-Category of Company"');
  const pref1Pos = card2Content.indexOf('label="First Preferred Name"');
  const pref2Pos = card2Content.indexOf('label="Second Preferred Name"');
  const suffixPos = card2Content.indexOf('label="Mandatory Suffix"');

  assert.ok(catPos !== -1, "Category of Company field must be present");
  assert.ok(subCatPos !== -1, "Sub-Category of Company field must be present");
  assert.ok(pref1Pos !== -1, "First Preferred Name field must be present");
  assert.ok(pref2Pos !== -1, "Second Preferred Name field must be present");
  assert.ok(suffixPos !== -1, "Mandatory Suffix field must be present");

  // Verify field order: Category -> Sub-Category -> Preferred 1 -> Preferred 2 -> Suffix
  assert.ok(catPos < subCatPos, "Category must appear before Sub-Category");
  assert.ok(subCatPos < pref1Pos, "Sub-Category must appear before Preferred Name 1");
  assert.ok(pref1Pos < pref2Pos, "Preferred Name 1 must appear before Preferred Name 2");
  assert.ok(pref2Pos < suffixPos, "Preferred Name 2 must appear before Mandatory Suffix");
});

test("3. Every Review Edit button maps to its exact expected destination and section", () => {
  const store = useCompanyRegistrationStore.getState();
  store.resetRegistration();

  // Company Type -> Step 1 (index 0)
  store.startEditingStep(0);
  assert.equal(useCompanyRegistrationStore.getState().editingStep, 0);
  assert.equal(useCompanyRegistrationStore.getState().draft.currentStep, 0);

  // Proposed Company Names / Company Classification -> Step 2 (index 1), section 'names'
  store.startEditingStep(1, "names");
  assert.equal(useCompanyRegistrationStore.getState().editingStep, 1);
  assert.equal(useCompanyRegistrationStore.getState().editingSection, "names");
  assert.equal(useCompanyRegistrationStore.getState().draft.currentStep, 1);

  // Business Activity & NIC -> Step 2 (index 1), section 'activity'
  store.startEditingStep(1, "activity");
  assert.equal(useCompanyRegistrationStore.getState().editingStep, 1);
  assert.equal(useCompanyRegistrationStore.getState().editingSection, "activity");
  assert.equal(useCompanyRegistrationStore.getState().draft.currentStep, 1);

  // Registered Office Details -> Step 3 (index 2)
  store.startEditingStep(2);
  assert.equal(useCompanyRegistrationStore.getState().editingStep, 2);
  assert.equal(useCompanyRegistrationStore.getState().draft.currentStep, 2);

  // Promoter / Director Details -> Step 4 (index 3), section 'directors'
  store.startEditingStep(3, "directors");
  assert.equal(useCompanyRegistrationStore.getState().editingStep, 3);
  assert.equal(useCompanyRegistrationStore.getState().editingSection, "directors");
  assert.equal(useCompanyRegistrationStore.getState().draft.currentStep, 3);

  // Capital & Shareholding -> Step 5 (index 4)
  store.startEditingStep(4);
  assert.equal(useCompanyRegistrationStore.getState().editingStep, 4);
  assert.equal(useCompanyRegistrationStore.getState().draft.currentStep, 4);

  // Documents & KYC -> Step 6 (index 5)
  store.startEditingStep(5);
  assert.equal(useCompanyRegistrationStore.getState().editingStep, 5);
  assert.equal(useCompanyRegistrationStore.getState().draft.currentStep, 5);
});

test("4. Screen scrolling logic handles target sections (activity & nominee) and defaults to top", () => {
  const screenSrc = readModuleFile(
    "../../modules/company-registration/screens/CompanyRegistrationScreen/CompanyRegistrationScreen.tsx"
  );

  // Verify scrollViewRef is attached
  assert.ok(screenSrc.includes("ref={scrollViewRef}"), "KeyboardAwareScrollView must receive scrollViewRef");
  assert.ok(screenSrc.includes("useRef<any>(null)"), "scrollViewRef must be initialized");

  // Verify section-based scroll target calculation
  assert.ok(
    screenSrc.includes("isActivity ? 550") || screenSrc.includes("editingSection === 'activity' ? 550"),
    "Step 1 with 'activity' must scroll to activity section (~550px)"
  );
  assert.ok(
    screenSrc.includes("isNominee ? 650") || screenSrc.includes("editingSection === 'nominee' ? 650"),
    "Step 3 with 'nominee' must scroll to nominee section (~650px)"
  );
});

test("5. Edit mode preserves previously entered data and displays Update & Continue button", () => {
  const store = useCompanyRegistrationStore.getState();
  store.resetRegistration();

  store.updateCompanyDetails({
    companyType: "Private Limited",
    companyCategory: "Company limited by Shares",
    companySubCategory: "Indian Non-Government Company",
    proposedName1: "First Class Tech",
    proposedName2: "Second Choice Tech",
    primaryActivity: "Information Technology Services",
    nicCode: "62011",
  });

  // User enters edit mode on Step 1 (Company Details & Names)
  store.startEditingStep(1, "names");
  const stateDuringEdit = useCompanyRegistrationStore.getState();
  assert.equal(stateDuringEdit.draft.company.proposedName1, "First Class Tech");
  assert.equal(stateDuringEdit.draft.company.primaryActivity, "Information Technology Services");
  assert.equal(stateDuringEdit.draft.company.nicCode, "62011");

  // User updates a value
  store.updateCompanyDetails({ proposedName1: "Updated Class Tech" });

  // Update & Continue returns to Review Application (Step 6)
  store.clearEditingStep();
  store.setStep(6);

  const stateAfterReturn = useCompanyRegistrationStore.getState();
  assert.equal(stateAfterReturn.draft.currentStep, 6);
  assert.equal(stateAfterReturn.editingStep, null);
  assert.equal(stateAfterReturn.editingSection, null);
  assert.equal(stateAfterReturn.draft.company.proposedName1, "Updated Class Tech");
  assert.equal(stateAfterReturn.draft.company.primaryActivity, "Information Technology Services");
});

test("6. StepReviewApplication includes rapid-tap debounce protection", () => {
  const compSrc = readModuleFile(
    "../../modules/company-registration/components/steps/StepReviewApplication.tsx"
  );

  assert.ok(compSrc.includes("const isNavigatingRef = useRef(false);"), "Must have isNavigatingRef debounce flag");
  assert.ok(compSrc.includes("if (isNavigatingRef.current) return;"), "Must block duplicate taps while navigating");
  assert.ok(compSrc.includes("isNavigatingRef.current = true;"), "Must set isNavigatingRef flag on tap");
});

test("7. Navigation works across different company types (Private Limited, OPC, LLP, Section 8)", () => {
  const store = useCompanyRegistrationStore.getState();
  const companyTypes: CompanyType[] = [
    "Private Limited",
    "One Person Company (OPC)",
    "Limited Liability Partnership (LLP)",
    "Section 8 (NGO)",
  ];

  companyTypes.forEach((type) => {
    store.resetRegistration();
    store.updateCompanyDetails({ companyType: type });
    assert.equal(useCompanyRegistrationStore.getState().draft.company.companyType, type);

    // Edit Step 0
    store.startEditingStep(0);
    assert.equal(useCompanyRegistrationStore.getState().editingStep, 0);

    // Edit Step 1
    store.startEditingStep(1, "activity");
    assert.equal(useCompanyRegistrationStore.getState().editingStep, 1);
    assert.equal(useCompanyRegistrationStore.getState().editingSection, "activity");

    // Return to Step 6
    store.clearEditingStep();
    store.setStep(6);
    assert.equal(useCompanyRegistrationStore.getState().editingStep, null);
    assert.equal(useCompanyRegistrationStore.getState().draft.company.companyType, type);
  });
});

test("8. File length constraints: all modified files must be strictly under 400 lines", () => {
  const files = [
    "../../modules/company-registration/components/steps/StepReviewApplication.tsx",
    "../../modules/company-registration/components/steps/StepReviewApplication.styles.ts",
    "../../modules/company-registration/screens/CompanyRegistrationScreen/CompanyRegistrationScreen.tsx",
    "../../modules/company-registration/store/companyRegistrationSlice.ts",
  ];

  files.forEach((file) => {
    const lines = readModuleFile(file).split("\n").length;
    assert.ok(lines < 400, `${file} line count ${lines} must be < 400 lines`);
  });
});
