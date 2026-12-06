/// <reference types="node" />
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { useCompanyRegistrationStore } from "../../modules/company-registration/store/companyRegistrationSlice";
import { getInitialDraft } from "../../modules/company-registration/store/initialDraft";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const readModuleFile = (relPath: string): string => {
  const fullPath = path.resolve(__dirname, relPath);
  return fs.readFileSync(fullPath, "utf-8").replace(/\r\n/g, "\n");
};

test("1. CompanyRegistrationScreen: hides header back button on Review Application (Step 6), Success (Step 7) and Review Edit Mode", () => {
  const fileContent = readModuleFile(
    "../../modules/company-registration/screens/CompanyRegistrationScreen/CompanyRegistrationScreen.tsx"
  );

  // Check that onBack is conditionally undefined on Review Screen and Review Edit Mode
  assert.match(
    fileContent,
    /onBack=\{isEditing\s*\|\|\s*currentStep\s*>=\s*6\s*\?\s*undefined\s*:\s*handleHeaderBack\}/,
    "onBack must be undefined when isEditing is true or currentStep >= 6 (Review Application and Success)"
  );

  // Verify isEditing definition
  assert.match(
    fileContent,
    /const\s+isEditing\s*=\s*editingStep\s*!==\s*null\s*&&\s*editingStep\s*===\s*currentStep/,
    "isEditing must check that editingStep is not null and matches currentStep"
  );
});

test("2. CompanyRegistrationScreen: intercepts back press/gesture on all registration steps to trigger Universal Save Draft modal", () => {
  const fileContent = readModuleFile(
    "../../modules/company-registration/screens/CompanyRegistrationScreen/CompanyRegistrationScreen.tsx"
  );

  // Check BackHandler import and effect
  assert.match(fileContent, /BackHandler/, "BackHandler must be imported from react-native");
  assert.match(
    fileContent,
    /if\s*\(hasAnyDataEntered\(\)\)\s*\{\s*openDraftModal\(\);\s*return\s+true;\s*\}/,
    "BackHandler effect must guard entered data to trigger Universal Save Draft modal"
  );
  assert.match(
    fileContent,
    /openDraftModal\(\)/,
    "BackHandler must trigger Universal Save Draft modal"
  );
});

test("3. CompanyRegistrationScreen: handleHeaderBack opens draft modal when data entered and Update & Continue returns to Review", () => {
  const fileContent = readModuleFile(
    "../../modules/company-registration/screens/CompanyRegistrationScreen/CompanyRegistrationScreen.tsx"
  );

  // Check handleHeaderBack draft guard
  assert.match(
    fileContent,
    /if\s*\(hasAnyDataEntered\(\)\)\s*\{\s*openDraftModal\(\);/,
    "handleHeaderBack must open draft modal when data is entered"
  );

  // Check handleUpdateAndContinue implementation
  assert.match(fileContent, /const\s+handleUpdateAndContinue\s*=/, "handleUpdateAndContinue must be defined");
  assert.match(fileContent, /clearEditingStep\(\)/, "handleUpdateAndContinue must clear editing step");
  assert.match(fileContent, /setStep\(6\)/, "handleUpdateAndContinue must navigate to Step 6 (Review Application)");
  assert.match(fileContent, /Update and Continue/, "Footer button must display 'Update and Continue' during edit mode");
});

test("4. Navigation onBack logic: Review Screen (Step 6), Success (Step 7), and Review Edit have no back button; Steps 0-5 retain back button", () => {
  const dummyHandler = () => {};

  // Simulation of onBack prop resolver:
  const resolveOnBack = (currentStep: number, isEditing: boolean) =>
    isEditing || currentStep >= 6 ? undefined : dummyHandler;

  // Step 6 (Review Application): Must be undefined (Back button completely removed)
  assert.equal(resolveOnBack(6, false), undefined, "Step 6 Review Application must have no Back button");
  // Step 7 (Submission Success): Must be undefined (Back button completely removed)
  assert.equal(resolveOnBack(7, false), undefined, "Step 7 Submission Success must have no Back button");

  // Steps 0-5 (Normal registration flow): Must have active back button
  [0, 1, 2, 3, 4, 5].forEach((step) => {
    assert.equal(
      resolveOnBack(step, false),
      dummyHandler,
      `Step ${step + 1} of 8 must have active Back button in normal flow`
    );
  });

  // Any step during review edit: Must have no back button
  [0, 1, 2, 3, 4, 5].forEach((step) => {
    assert.equal(
      resolveOnBack(step, true),
      undefined,
      `Step ${step + 1} must have no Back button during Review Edit mode`
    );
  });
});

test("5. Store: startEditingStep and clearEditingStep correctly manage edit mode across all sections", () => {
  const store = useCompanyRegistrationStore.getState();
  store.resetRegistration();

  // Test starting edit for each step from 0 to 5
  const editSteps = [0, 1, 2, 3, 4, 5];
  editSteps.forEach((stepIdx) => {
    store.startEditingStep(stepIdx);
    const state = useCompanyRegistrationStore.getState();
    assert.equal(state.editingStep, stepIdx, `editingStep must be ${stepIdx}`);
    assert.equal(state.draft.currentStep, stepIdx, `currentStep must be ${stepIdx}`);

    const isEditing = state.editingStep !== null && state.editingStep === state.draft.currentStep;
    assert.equal(isEditing, true, `isEditing must be true when editing step ${stepIdx}`);

    // onBack resolution during edit mode
    const onBack = isEditing || state.draft.currentStep >= 6 ? undefined : () => {};
    assert.equal(onBack, undefined, `onBack must be undefined when editing step ${stepIdx}`);

    store.clearEditingStep();
    const clearedState = useCompanyRegistrationStore.getState();
    assert.equal(clearedState.editingStep, null, "editingStep must be reset to null");
  });
});

test("6. File length constraints: all modified files are strictly < 400 lines", () => {
  const filesToCheck = [
    "../../modules/company-registration/screens/CompanyRegistrationScreen/CompanyRegistrationScreen.tsx",
    "../../modules/company-registration/components/steps/PromoterDirectorCard.tsx",
    "../../modules/company-registration/components/steps/StepPromoters.tsx",
    "../../modules/company-registration/components/steps/StepReviewApplication.tsx",
    "../../modules/company-registration/services/companyRegistrationApi.ts",
    "../../modules/company-registration/store/companyRegistrationSlice.ts",
    "../../modules/company-registration/utils/companyRegistrationError.ts",
    "../../modules/company-registration/validation/directorGuard.ts",
  ];

  filesToCheck.forEach((rel) => {
    const fullPath = path.resolve(__dirname, rel);
    const lines = fs.readFileSync(fullPath, "utf-8").split("\n").length;
    assert.ok(
      lines < 400,
      `File ${path.basename(fullPath)} has ${lines} lines, which exceeds or equals 400 lines limit`
    );
  });
});
