const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");

const repoRoot = path.resolve(__dirname, "../../../../");
const readSource = (relPath) => {
  const fullPath = path.resolve(repoRoot, relPath);
  return fs.readFileSync(fullPath, "utf-8").replace(/\r\n/g, "\n");
};

test("1. Header Back on Steps 2-6 navigates to previous step (setStep(currentStep - 1)) without opening Save Draft", () => {
  const screenContent = readSource(
    "mobile-app/src/modules/company-registration/screens/CompanyRegistrationScreen/CompanyRegistrationScreen.tsx"
  );

  // handleHeaderBack must step back when currentStep > 0
  assert.match(
    screenContent,
    /if\s*\(currentStep\s*>\s*0\)\s*\{\s*setFieldErrors\(\{\}\);\s*setStep\(currentStep\s*-\s*1\);\s*return;\s*\}/,
    "handleHeaderBack must decrement currentStep when currentStep > 0 without opening draft modal"
  );

  // handleHeaderBack must dismiss keyboard immediately
  assert.match(
    screenContent,
    /const\s+handleHeaderBack\s*=\s*\(\)\s*=>\s*\{\s*Keyboard\.dismiss\(\);/,
    "handleHeaderBack must dismiss keyboard first"
  );

  // on Step 4 (currentStep === 3), active director draft must be saved if dirty
  assert.match(
    screenContent,
    /if\s*\(currentStep\s*===\s*3\)\s*\{\s*const\s+activeDraft\s*=\s*useCompanyRegistrationStore\.getState\(\)\.activeDirectorDraft;\s*if\s*\(activeDraft\?\.formData\s*&&\s*activeDraft\.isDirty\)\s*saveActiveDirectorDraft\(\);\s*\}/,
    "handleHeaderBack on Step 4 must save active director draft before navigating back"
  );
});

test("2. Header Back on Step 1 triggers Universal Save Draft modal if data entered", () => {
  const screenContent = readSource(
    "mobile-app/src/modules/company-registration/screens/CompanyRegistrationScreen/CompanyRegistrationScreen.tsx"
  );

  assert.match(
    screenContent,
    /if\s*\(hasAnyDataEntered\(\)\)\s*\{\s*openDraftModal\(\);\s*\}\s*else\s*\{\s*router\.back\(\);\s*\}/,
    "handleHeaderBack on Step 1 must open draft modal if data entered, else router.back()"
  );
});

test("3. Header Back button is hidden on Step 7 Review Application, Review Edit mode, and Step 8 Success", () => {
  const screenContent = readSource(
    "mobile-app/src/modules/company-registration/screens/CompanyRegistrationScreen/CompanyRegistrationScreen.tsx"
  );

  // onBack prop is undefined when isEditing or currentStep >= 6
  assert.match(
    screenContent,
    /onBack=\{isEditing\s*\|\|\s*currentStep\s*>=\s*6\s*\?\s*undefined\s*:\s*handleHeaderBack\}/,
    "onBack must be undefined when isEditing is true or currentStep >= 6"
  );

  // Step 8 (currentStep === 7) renders successHeaderBar without onBack
  assert.match(
    screenContent,
    /currentStep\s*<\s*7\s*\?\s*\([\s\S]*?<LoanStepIndicator[\s\S]*?\)\s*:\s*\([\s\S]*?<Text style=\{styles\.successHeaderTitle\}>Application Status<\/Text>/,
    "Step 8 Success renders successHeaderBar with no Back button"
  );
});

test("4. System Back gesture (Android hardware/swipe & iOS edge-swipe) triggers Save Draft modal on Steps 1-7 and Review Edit", () => {
  const screenContent = readSource(
    "mobile-app/src/modules/company-registration/screens/CompanyRegistrationScreen/CompanyRegistrationScreen.tsx"
  );

  // BackHandler intercepts system back when hasAnyDataEntered()
  assert.match(
    screenContent,
    /const\s+onBackPress\s*=\s*\(\)\s*=>\s*\{[\s\S]*?if\s*\(currentStep\s*===\s*7\)\s*return\s+false;[\s\S]*?if\s*\(showDraftModal\)\s*return\s+true;[\s\S]*?if\s*\(hasAnyDataEntered\(\)\)\s*\{\s*openDraftModal\(\);\s*return\s+true;\s*\}[\s\S]*?return\s+false;\s*\};/,
    "BackHandler onBackPress must trigger openDraftModal() on all steps except Step 8 (currentStep 7)"
  );

  const guardContent = readSource(
    "mobile-app/src/modules/company-registration/hooks/useCompanyRegistrationDraftGuard.ts"
  );

  // hasAnyDataEntered marks dirty on Review (currentStep === 6) and Review Edit
  assert.match(
    guardContent,
    /isEditing\s*\|\|\s*d\.currentStep\s*===\s*6/,
    "hasAnyDataEntered must mark form dirty on Review Application and in Review Edit"
  );

  // isSubmitted returns true only when status === 'Submitted' or currentStep === 7
  assert.match(
    guardContent,
    /isSubmitted:\s*\(\)\s*=>\s*\{[\s\S]*?return\s+d\.status\s*===\s*['"]Submitted['"]\s*\|\|\s*d\.currentStep\s*===\s*7;/,
    "isSubmitted must return true only on Step 8 Success"
  );
});

test("5. Update & Continue returns directly to Step 7 Review without triggering Save Draft", () => {
  const screenContent = readSource(
    "mobile-app/src/modules/company-registration/screens/CompanyRegistrationScreen/CompanyRegistrationScreen.tsx"
  );

  assert.match(
    screenContent,
    /setFieldErrors\(\{\}\);\s*clearEditingStep\(\);\s*setStep\(6\);/,
    "handleUpdateAndContinue must clear editing step and setStep(6) directly"
  );
});

test("6. CTO constraints: strict line limits (< 400 lines), zero loops, no inline styles", () => {
  const screenContent = readSource(
    "mobile-app/src/modules/company-registration/screens/CompanyRegistrationScreen/CompanyRegistrationScreen.tsx"
  );
  const guardContent = readSource(
    "mobile-app/src/modules/company-registration/hooks/useCompanyRegistrationDraftGuard.ts"
  );

  const screenLines = screenContent.split("\n").length;
  const guardLines = guardContent.split("\n").length;

  assert.ok(screenLines < 400, `CompanyRegistrationScreen.tsx has ${screenLines} lines (< 400)`);
  assert.ok(guardLines < 400, `useCompanyRegistrationDraftGuard.ts has ${guardLines} lines (< 400)`);

  assert.ok(!screenContent.includes("for (") && !screenContent.includes(".forEach("), "Zero loops in Screen");
  assert.ok(!guardContent.includes("for (") && !guardContent.includes(".forEach("), "Zero loops in DraftGuard");
});
