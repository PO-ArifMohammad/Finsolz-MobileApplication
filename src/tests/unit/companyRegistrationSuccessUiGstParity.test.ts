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

test("1. CompanyRegistrationScreen: renders 'Application Status' header on Step 7 matching GST", () => {
  const screenContent = readModuleFile(
    "../../modules/company-registration/screens/CompanyRegistrationScreen/CompanyRegistrationScreen.tsx"
  );

  // Check conditional rendering of header
  assert.match(
    screenContent,
    /currentStep\s*<\s*7\s*\?\s*\(\s*<LoanStepIndicator/,
    "LoanStepIndicator must be rendered only when currentStep < 7"
  );
  assert.match(
    screenContent,
    /<View\s+style=\{styles\.successHeaderBar\}>\s*<Text\s+style=\{styles\.successHeaderTitle\}>Application Status<\/Text>/,
    "Success header must render 'Application Status' without back button or step progress tracker"
  );
});

test("2. StepSubmissionSuccess: matches GST layout structure and copy", () => {
  const successContent = readModuleFile(
    "../../modules/company-registration/components/steps/StepSubmissionSuccess.tsx"
  );

  // Section 1 - Green Banner
  assert.match(successContent, /Application Submitted!/, "Must display 'Application Submitted!' banner title");
  assert.match(
    successContent,
    /Your company incorporation application has been successfully submitted with Finsolz\./,
    "Must display correct success banner subtitle"
  );
  assert.match(successContent, /Ionicons name="checkmark"/, "Must display checkmark icon in banner");

  // Section 2 - Dark Blue Hero Card
  assert.match(successContent, /APPLICATION ID/, "Must display APPLICATION ID header label");
  assert.match(successContent, /statusBadgeText/, "Must display status badge pill");
  assert.match(successContent, /<Text style=\{styles\.rowLabel\}>Company<\/Text>/, "Must display Company row");
  assert.match(successContent, /<Text style=\{styles\.rowLabel\}>Service<\/Text>/, "Must display Service row");
  assert.match(successContent, /Company Incorporation/, "Service value must be Company Incorporation");
  assert.match(successContent, /<Text style=\{styles\.rowLabel\}>Applied On<\/Text>/, "Must display Applied On row");

  // Section 3 - Exactly 3 Action Buttons matching GST
  assert.match(successContent, /Go to Home Dashboard/, "Button 1 must be Go to Home Dashboard");
  assert.match(successContent, /Track My Application/, "Button 2 must be Track My Application");
  assert.match(successContent, /Contact Support \/ CA/, "Button 3 must be Contact Support / CA");
  assert.match(successContent, /Ionicons name="home"/, "Home button must have home icon");
  assert.match(successContent, /Ionicons name="folder-outline"/, "Track button must have folder icon");
  assert.match(successContent, /Ionicons name="chatbubble-outline"/, "Support button must have chat icon");

  // Hardware Back press handling
  assert.match(
    successContent,
    /BackHandler\.addEventListener\(['"]hardwareBackPress['"],/,
    "Must handle hardware back to navigate home safely"
  );
});

test("3. StepSubmissionSuccess.styles: matches GST color palette, button dimensions, and card styling", () => {
  const stylesContent = readModuleFile(
    "../../modules/company-registration/components/steps/StepSubmissionSuccess.styles.ts"
  );

  // Green Banner styles
  assert.match(stylesContent, /backgroundColor:\s*['"]#ECFDF5['"]/, "Banner background must be #ECFDF5");
  assert.match(stylesContent, /borderColor:\s*['"]#A7F3D0['"]/, "Banner border must be #A7F3D0");
  assert.match(stylesContent, /backgroundColor:\s*['"]#10B981['"]/, "Icon circle background must be #10B981");

  // Hero Card styles
  assert.match(stylesContent, /backgroundColor:\s*['"]#083B75['"]/, "Hero card background must be dark blue #083B75");
  assert.match(stylesContent, /backgroundColor:\s*['"]#FEF3C7['"]/, "Status badge background must be #FEF3C7");
  assert.match(stylesContent, /color:\s*['"]#92400E['"]/, "Status badge text must be #92400E");

  // Button styles
  assert.match(stylesContent, /backgroundColor:\s*['"]#FF8A00['"]/, "Primary button must be orange #FF8A00");
  assert.match(stylesContent, /height:\s*52/, "Primary button height must be 52");
  assert.match(stylesContent, /backgroundColor:\s*['"]#EAF1FE['"]/, "Track button must be light blue #EAF1FE");
  assert.match(stylesContent, /height:\s*50/, "Track button height must be 50");
  assert.match(stylesContent, /height:\s*48/, "Support button height must be 48");
});

test("4. Navigation and state preservation: handles real application ID and routes accurately", () => {
  const store = useCompanyRegistrationStore.getState();
  store.resetRegistration();

  const testAppId = "CR-8921034";
  store.submitRegistrationSuccess(testAppId, "Submitted");

  const state = useCompanyRegistrationStore.getState();
  assert.equal(state.draft.currentStep, 7, "currentStep must advance to 7 on success");
  assert.equal(state.draft.id, testAppId, "draft.id must preserve submitted application ID");
  assert.equal(state.draft.status, "Submitted", "draft.status must preserve submitted status");
});

test("5. File length constraints: all modified files are strictly < 400 lines", () => {
  const filesToCheck = [
    "../../modules/company-registration/screens/CompanyRegistrationScreen/CompanyRegistrationScreen.tsx",
    "../../modules/company-registration/screens/CompanyRegistrationScreen/CompanyRegistrationScreen.styles.ts",
    "../../modules/company-registration/components/steps/StepSubmissionSuccess.tsx",
    "../../modules/company-registration/components/steps/StepSubmissionSuccess.styles.ts",
  ];

  filesToCheck.forEach((rel) => {
    const fullPath = path.resolve(__dirname, rel);
    const lines = fs.readFileSync(fullPath, "utf-8").split("\n").length;
    assert.ok(
      lines < 400,
      `File ${path.basename(fullPath)} has ${lines} lines, which exceeds 400 lines limit`
    );
  });
});
