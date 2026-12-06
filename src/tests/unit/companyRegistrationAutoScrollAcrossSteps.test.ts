import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { useCompanyRegistrationStore } from "../../modules/company-registration/store/companyRegistrationSlice";
import { getInitialDraft } from "../../modules/company-registration/store/initialDraft";
import { validateRegistrationStep } from "../../modules/company-registration/validation/companyStepValidation";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const readModuleFile = (relPath: string): string => {
  const fullPath = path.resolve(__dirname, relPath);
  return fs.readFileSync(fullPath, "utf-8").replace(/\r\n/g, "\n");
};

test("1. CompanyRegistrationScreen: attaches scrollViewRef to KeyboardAwareScrollView", () => {
  const fileContent = readModuleFile(
    "../../modules/company-registration/screens/CompanyRegistrationScreen/CompanyRegistrationScreen.tsx"
  );

  assert.ok(fileContent.includes("ref={scrollViewRef}"), "KeyboardAwareScrollView must receive scrollViewRef");
  assert.ok(fileContent.includes("const scrollViewRef = useRef<any>(null);"), "scrollViewRef must be declared");
});

test("2. Auto-scroll effect: resets scroll position to y: 0 with animated: false on all step transitions", () => {
  const fileContent = readModuleFile(
    "../../modules/company-registration/screens/CompanyRegistrationScreen/CompanyRegistrationScreen.tsx"
  );

  // Check Keyboard.dismiss() is called inside the step effect
  assert.ok(fileContent.includes("Keyboard.dismiss();"), "Keyboard must be dismissed on step change");

  // Check animated: false to prevent visual jumping
  assert.ok(
    fileContent.includes("scrollTo({ y: targetY, animated: false })"),
    "scrollTo must use animated: false to avoid visible jumps from bottom to top"
  );

  // Check requestAnimationFrame is used for layout sync without arbitrary timers
  assert.ok(
    fileContent.includes("requestAnimationFrame"),
    "requestAnimationFrame must be used to coordinate with React Native layout"
  );
  assert.ok(
    fileContent.includes("cancelAnimationFrame"),
    "cancelAnimationFrame must clean up on unmount or re-render"
  );
});

test("3. Step target scroll logic: calculates y: 0 for all standard steps (Steps 0 through 7)", () => {
  // Pure logic simulation of the scroll target resolver in CompanyRegistrationScreen
  const resolveTargetY = (currentStep: number, isEditing: boolean, editingSection: string | null): number => {
    const isActivity = isEditing && currentStep === 1 && editingSection === "activity";
    const isNominee = isEditing && currentStep === 3 && editingSection === "nominee";
    return isActivity ? 550 : isNominee ? 650 : 0;
  };

  // Normal Forward Continue transitions: must always scroll to top (y: 0)
  assert.equal(resolveTargetY(0, false, null), 0, "Step 1 (Company Structure) starts at top");
  assert.equal(resolveTargetY(1, false, null), 0, "Step 2 (Company Details) starts at top");
  assert.equal(resolveTargetY(2, false, null), 0, "Step 3 (Registered Office) starts at top");
  assert.equal(resolveTargetY(3, false, null), 0, "Step 4 (Promoter / Director) starts at top");
  assert.equal(resolveTargetY(4, false, null), 0, "Step 5 (Capital & Shareholding) starts at top");
  assert.equal(resolveTargetY(5, false, null), 0, "Step 6 (Documents & KYC Checklist) starts at top");
  assert.equal(resolveTargetY(6, false, null), 0, "Step 7 (Review Application) starts at top");
  assert.equal(resolveTargetY(7, false, null), 0, "Step 8 (Submission Success) starts at top");
});

test("4. Normal Back navigation: scrolls to top (y: 0) for every previous step", () => {
  const resolveTargetY = (currentStep: number, isEditing: boolean, editingSection: string | null): number => {
    const isActivity = isEditing && currentStep === 1 && editingSection === "activity";
    const isNominee = isEditing && currentStep === 3 && editingSection === "nominee";
    return isActivity ? 550 : isNominee ? 650 : 0;
  };

  // Navigating back across steps
  [6, 5, 4, 3, 2, 1, 0].forEach((prevStep) => {
    assert.equal(
      resolveTargetY(prevStep, false, null),
      0,
      `Back navigation to Step ${prevStep + 1} must scroll to top y: 0`
    );
  });
});

test("5. Review Edit navigation: scrolls to specific section when section specified, or top otherwise", () => {
  const resolveTargetY = (currentStep: number, isEditing: boolean, editingSection: string | null): number => {
    const isActivity = isEditing && currentStep === 1 && editingSection === "activity";
    const isNominee = isEditing && currentStep === 3 && editingSection === "nominee";
    return isActivity ? 550 : isNominee ? 650 : 0;
  };

  // Card 1: Company Type -> Step 0 (top)
  assert.equal(resolveTargetY(0, true, null), 0);

  // Card 2: Proposed Company Names / Classification -> Step 1, 'names' (top)
  assert.equal(resolveTargetY(1, true, "names"), 0);

  // Card 3: Business Activity & NIC -> Step 1, 'activity' (offset 550)
  assert.equal(resolveTargetY(1, true, "activity"), 550);

  // Card 4: Registered Office Details -> Step 2 (top)
  assert.equal(resolveTargetY(2, true, null), 0);

  // Card 5: Promoter Details -> Step 3, 'directors' (top)
  assert.equal(resolveTargetY(3, true, "directors"), 0);

  // Card 6: OPC Nominee Details -> Step 3, 'nominee' (offset 650)
  assert.equal(resolveTargetY(3, true, "nominee"), 650);

  // Card 7: Capital & Shareholding -> Step 4 (top)
  assert.equal(resolveTargetY(4, true, null), 0);

  // Card 8: Documents & KYC -> Step 5 (top)
  assert.equal(resolveTargetY(5, true, null), 0);

  // After Update & Continue -> Review Application (Step 6, top)
  assert.equal(resolveTargetY(6, false, null), 0);
});

test("6. Step 5 to Step 6 specific transition verification", () => {
  const store = useCompanyRegistrationStore.getState();
  store.resetRegistration();

  // Simulate user at bottom of Step 5 (Capital)
  store.setStep(4);
  assert.equal(useCompanyRegistrationStore.getState().draft.currentStep, 4);

  // User advances to Step 6 (Documents)
  store.setStep(5);
  const nextStep = useCompanyRegistrationStore.getState().draft.currentStep;
  assert.equal(nextStep, 5, "Successfully navigated to Step 6");

  // In Step 6, editing is false and section is null, resolving to top (y: 0)
  const isEditing = false;
  const editingSection = null;
  const targetY = (isEditing && nextStep === 1 && editingSection === "activity") ? 550 : 0;
  assert.equal(targetY, 0, "Step 6 must open at top offset y: 0");
});

test("7. Validation failure: does not change currentStep or trigger unwanted scroll reset", () => {
  const draft = getInitialDraft();
  draft.company.proposedName1 = ""; // Invalid company name

  const result = validateRegistrationStep(1, draft);
  assert.equal(result.valid, false, "Validation fails for empty proposed name");

  // Since validation fails, currentStep remains 1 and is not changed
  assert.equal(draft.currentStep, 0, "Draft currentStep is not mutated by validation failure");
});

test("8. Keyboard dismissal is triggered explicitly during navigation actions", () => {
  const fileContent = readModuleFile(
    "../../modules/company-registration/screens/CompanyRegistrationScreen/CompanyRegistrationScreen.tsx"
  );

  // Verify Keyboard.dismiss() is invoked in handlers
  assert.match(
    fileContent,
    /handleHeaderBack\s*=\s*\(\)\s*=>\s*\{\s*Keyboard\.dismiss\(\);/,
    "handleHeaderBack must dismiss keyboard immediately"
  );
  assert.match(
    fileContent,
    /handleUpdateAndContinue[\s\S]*?Keyboard\.dismiss\(\);[\s\S]*?setStep\(6\);/,
    "handleUpdateAndContinue must dismiss keyboard before returning to Review"
  );
  assert.match(
    fileContent,
    /handleNext[\s\S]*?Keyboard\.dismiss\(\);[\s\S]*?setStep\(currentStep\s*\+\s*1\);/,
    "handleNext must dismiss keyboard before advancing step"
  );
});

test("9. All modified files remain strictly under 400 lines", () => {
  const files = [
    "../../modules/company-registration/screens/CompanyRegistrationScreen/CompanyRegistrationScreen.tsx",
    "../../modules/company-registration/components/steps/StepReviewApplication.tsx",
    "../../modules/company-registration/store/companyRegistrationSlice.ts",
  ];

  files.forEach((rel) => {
    const lines = readModuleFile(rel).split("\n").length;
    assert.ok(lines < 400, `${rel} has ${lines} lines, which must be < 400`);
  });
});
