/// <reference types="node" />
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const repoRoot = path.resolve(__dirname, "../../../../");
const readSource = (relPath: string): string => {
  const fullPath = path.resolve(repoRoot, relPath);
  return fs.readFileSync(fullPath, "utf-8").replace(/\r\n/g, "\n");
};

test("1. CompanyRegistrationScreen: BackHandler intercepts back-swipe and hardwareBackPress on all steps (Steps 1-7 and Review Edit)", () => {
  const screenContent = readSource(
    "mobile-app/src/modules/company-registration/screens/CompanyRegistrationScreen/CompanyRegistrationScreen.tsx"
  );

  // Must import BackHandler from react-native
  assert.ok(screenContent.includes("BackHandler"), "Must import BackHandler from react-native");

  // Must check if hasAnyDataEntered() to trigger openDraftModal()
  assert.match(
    screenContent,
    /if\s*\(hasAnyDataEntered\(\)\)\s*\{\s*openDraftModal\(\);\s*return\s+true;\s*\}/,
    "BackHandler must trigger openDraftModal() and return true across all steps when data is entered"
  );

  // Header back button must be hidden on Step 7 Review Application and Review Edit mode
  assert.match(
    screenContent,
    /onBack=\{isEditing\s*\|\|\s*currentStep\s*>=\s*6\s*\?\s*undefined\s*:\s*handleHeaderBack\}/,
    "onBack must be undefined on Review Application (currentStep >= 6) and Review Edit (isEditing)"
  );

  // handleHeaderBack must trigger openDraftModal() when data entered
  assert.match(
    screenContent,
    /if\s*\(hasAnyDataEntered\(\)\)\s*\{\s*openDraftModal\(\);/,
    "handleHeaderBack must trigger openDraftModal() when data entered"
  );
});

test("2. CompanyRegistrationScreen: Review Edit mode across all steps triggers Universal Save Draft modal on back swipe", () => {
  const screenContent = readSource(
    "mobile-app/src/modules/company-registration/screens/CompanyRegistrationScreen/CompanyRegistrationScreen.tsx"
  );

  // isEditing definition
  assert.match(
    screenContent,
    /const\s+isEditing\s*=\s*editingStep\s*!==\s*null\s*&&\s*editingStep\s*===\s*currentStep/,
    "isEditing must identify any step entered from Review Edit"
  );

  // Must guard duplicate modal when showDraftModal is already active
  assert.match(
    screenContent,
    /if\s*\(showDraftModal\)\s*return\s+true;/,
    "BackHandler must prevent duplicate modal triggers when showDraftModal is true"
  );
});

test("3. Step 8 (Submission Success): does not trigger Save Draft modal on back gesture", () => {
  const screenContent = readSource(
    "mobile-app/src/modules/company-registration/screens/CompanyRegistrationScreen/CompanyRegistrationScreen.tsx"
  );

  // currentStep === 7 must bypass draft modal
  assert.match(
    screenContent,
    /if\s*\(currentStep\s*===\s*7\)\s*return\s+false;/,
    "BackHandler must return false on currentStep === 7 (Submission Success) to bypass draft modal"
  );

  const guardContent = readSource(
    "mobile-app/src/modules/company-registration/hooks/useCompanyRegistrationDraftGuard.ts"
  );

  // isSubmitted callback must check currentStep === 7 and status === 'Submitted'
  assert.match(
    guardContent,
    /isSubmitted:\s*\(\)\s*=>\s*\{[\s\S]*?return\s+d\.status\s*===\s*['"]Submitted['"]\s*\|\|\s*d\.currentStep\s*===\s*7;/,
    "isSubmitted must return true when status is Submitted or currentStep === 7"
  );
});

test("4. useCompanyRegistrationDraftGuard: hasAnyDataEntered marks form dirty on Step 7 and in Review Edit mode", () => {
  const guardContent = readSource(
    "mobile-app/src/modules/company-registration/hooks/useCompanyRegistrationDraftGuard.ts"
  );

  // Subscribes to editingStep
  assert.match(
    guardContent,
    /const\s+editingStep\s*=\s*useCompanyRegistrationStore\(\(s\)\s*=>\s*s\.editingStep\);/,
    "Draft guard must subscribe to editingStep to re-evaluate guard reactively"
  );

  // hasAnyDataEntered includes isEditing and currentStep === 6
  assert.match(
    guardContent,
    /isEditing\s*\|\|\s*d\.currentStep\s*===\s*6/,
    "hasAnyDataEntered must consider form dirty when isEditing or on Step 7 Review Application"
  );
});

test("5. UniversalDraftModal: displays all 3 exact actions (Save as Draft, Discard & Exit, Keep Editing)", () => {
  const screenContent = readSource(
    "mobile-app/src/modules/company-registration/screens/CompanyRegistrationScreen/CompanyRegistrationScreen.tsx"
  );

  assert.ok(screenContent.includes("<UniversalDraftModal"), "Must render UniversalDraftModal");
  assert.ok(screenContent.includes("saveButtonText=\"Save as Draft & Exit\""), "Must have Save as Draft action");
  assert.ok(screenContent.includes("discardButtonText=\"Discard & Exit\""), "Must have Discard action");
  assert.ok(screenContent.includes("cancelButtonText=\"Keep Editing\""), "Must have Cancel/Keep Editing action");
  assert.ok(screenContent.includes("onSaveAndExit={handleSaveAndExit}"), "Must wire onSaveAndExit handler");
  assert.ok(screenContent.includes("onDiscardAndExit={handleDiscardAndExit}"), "Must wire onDiscardAndExit handler");
  assert.ok(screenContent.includes("onCancel={handleCancel}"), "Must wire onCancel handler");
});

test("6. Update & Continue: navigates directly to Step 6 Review without opening Save Draft modal", () => {
  const screenContent = readSource(
    "mobile-app/src/modules/company-registration/screens/CompanyRegistrationScreen/CompanyRegistrationScreen.tsx"
  );

  assert.match(
    screenContent,
    /clearEditingStep\(\);\s*setStep\(6\);/,
    "handleUpdateAndContinue must clear editing step and set step to 6 directly without router removal"
  );
});

test("7. Draft persistence: onSaveDraft persists editingStep and target step to AsyncStorage and applicationStore", () => {
  const guardContent = readSource(
    "mobile-app/src/modules/company-registration/hooks/useCompanyRegistrationDraftGuard.ts"
  );

  assert.match(
    guardContent,
    /saveCompanyRegistrationDraft\(\{[\s\S]*?step:\s*targetStep,[\s\S]*?stepIndex:\s*targetStep,/,
    "onSaveDraft must save targetStep to applicationStore"
  );

  assert.match(
    guardContent,
    /persistDraftRecord\(clean,\s*['"]company-registration['"],\s*\{[\s\S]*?step:\s*targetStep,/,
    "onSaveDraft must persist targetStep to AsyncStorage record"
  );
});

test("8. Architecture & CTO constraints: strict line limits (< 400 lines), zero loops, no inline styles", () => {
  const screenContent = readSource(
    "mobile-app/src/modules/company-registration/screens/CompanyRegistrationScreen/CompanyRegistrationScreen.tsx"
  );
  const guardContent = readSource(
    "mobile-app/src/modules/company-registration/hooks/useCompanyRegistrationDraftGuard.ts"
  );

  const screenLines = screenContent.split("\n").length;
  const guardLines = guardContent.split("\n").length;

  assert.ok(screenLines < 400, `CompanyRegistrationScreen.tsx must be < 400 lines (got ${screenLines})`);
  assert.ok(guardLines < 400, `useCompanyRegistrationDraftGuard.ts must be < 400 lines (got ${guardLines})`);

  assert.equal(/style=\{\{/.test(screenContent), false, "Zero inline styles in CompanyRegistrationScreen.tsx");
  assert.equal(/style=\{\{/.test(guardContent), false, "Zero inline styles in useCompanyRegistrationDraftGuard.ts");

  assert.equal(/\b(for|while)\s*\(/.test(screenContent), false, "Zero for/while loops in CompanyRegistrationScreen.tsx");
  assert.equal(/\b(for|while)\s*\(/.test(guardContent), false, "Zero for/while loops in useCompanyRegistrationDraftGuard.ts");
});
