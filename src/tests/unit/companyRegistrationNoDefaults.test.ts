/// <reference types="node" />
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { useCompanyRegistrationStore } from "../../modules/company-registration/store/companyRegistrationSlice";
import { getInitialDraft } from "../../modules/company-registration/store/initialDraft";
import { directorSchema, validateDesignation } from "../../modules/company-registration/validation/directorSchema";
import { validateRegistrationStep } from "../../modules/company-registration/validation/companyStepValidation";
import type { DirectorInfo } from "../../modules/company-registration/types/director.types";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const readModuleFile = (relPath: string): string => {
  const fullPath = path.resolve(__dirname, relPath);
  return fs.readFileSync(fullPath, "utf-8").replace(/\r\n/g, "\n");
};

test("1. Designation starts completely empty (no hardcoded 'Director' default)", () => {
  const store = useCompanyRegistrationStore.getState();
  store.resetRegistration();

  // Test OPC initialization
  store.setCompanyType("One Person Company (OPC)");
  const state = useCompanyRegistrationStore.getState();
  assert.equal(state.draft.directors.length, 1);
  assert.equal(state.draft.directors[0].designation, "", "OPC sole director designation must start empty");

  // Verify createBlankDirector in StepPromoters.tsx
  const stepPromotersContent = readModuleFile(
    "../../modules/company-registration/components/steps/StepPromoters.tsx"
  );
  assert.match(
    stepPromotersContent,
    /designation:\s*['"]['"]/,
    "createBlankDirector must initialize designation as empty string"
  );
  assert.doesNotMatch(
    stepPromotersContent,
    /designation:\s*['"]Director['"]/,
    "createBlankDirector must not hardcode 'Director'"
  );
});

test("2. Designation input has placeholder 'Select Designation' and shows inline error when empty", () => {
  const cardContent = readModuleFile(
    "../../modules/company-registration/components/steps/PromoterDirectorCard.tsx"
  );
  assert.match(
    cardContent,
    /placeholder=["']Select Designation["']/,
    "Designation input placeholder must be 'Select Designation'"
  );

  // Validate empty designation error
  const emptyErr = validateDesignation("", true);
  assert.equal(emptyErr, "Designation is required.");

  const whitespaceErr = validateDesignation("   ", true);
  assert.equal(whitespaceErr, "Designation is required.");

  // Valid designation
  const validErr = validateDesignation("Managing Director", true);
  assert.equal(validErr, null);
});

test("3. Director validation blocks save when designation is missing", () => {
  const incompleteDirector: Partial<DirectorInfo> = {
    id: "dir-1",
    name: "Aarav Sharma",
    pan: "ABCPE1234F",
    dob: "12-05-1990",
    email: "aarav@example.com",
    phone: "9876543210",
    designation: "",
  };

  const result = directorSchema.validateDirector(incompleteDirector, 0);
  assert.equal(result.valid, false);
  assert.equal(result.fieldErrors["dir_dir-1_designation"], "Designation is required.");

  // When designation is provided, validation succeeds
  const completeDirector: Partial<DirectorInfo> = {
    ...incompleteDirector,
    designation: "Director",
  };
  const completeResult = directorSchema.validateDirector(completeDirector, 0);
  assert.equal(completeResult.valid, true);
  assert.equal(completeResult.fieldErrors["dir_dir-1_designation"], undefined);
});

test("4. Step 4 validation checks designation in overall registration flow", () => {
  const draft = {
    ...getInitialDraft(),
    company: {
      ...getInitialDraft().company,
      companyType: "Private Limited" as const,
      proposedName1: "Finsolz Tech Private Limited",
    },
    directors: [
      {
        id: "dir-1",
        name: "Aarav Sharma",
        pan: "ABCPE1234F",
        dob: "12-05-1990",
        email: "aarav@example.com",
        phone: "9876543210",
        designation: "",
      },
      {
        id: "dir-2",
        name: "Priya Sharma",
        pan: "FGHPJ5678K",
        dob: "15-08-1992",
        email: "priya@example.com",
        phone: "9876543211",
        designation: "",
      },
    ],
  };

  const result = validateRegistrationStep(3, draft);
  assert.equal(result.valid, false);
  assert.equal(result.fieldErrors["dir_dir-1_designation"], "Designation is required.");
});

test("5. OPC Nominee inputs do not use mock placeholders", () => {
  const stepPromotersContent = readModuleFile(
    "../../modules/company-registration/components/steps/StepPromoters.tsx"
  );
  assert.doesNotMatch(
    stepPromotersContent,
    /placeholder=["']ABCDE1234F["']/,
    "Nominee PAN must not use sample PAN as placeholder"
  );
  assert.match(
    stepPromotersContent,
    /placeholder=["']10-character PAN["']/,
    "Nominee PAN should use standard descriptive placeholder"
  );
});

test("6. Initial draft documents start in Pending status with no uploaded files", () => {
  const draft = getInitialDraft();
  assert.ok(draft.documents.length > 0);
  const hasUploaded = draft.documents.some((d) => d.status === "Uploaded" || Boolean(d.fileUri || d.fileName));
  assert.equal(hasUploaded, false, "Initial draft must have 0 uploaded documents");
});

test("7. File length constraints: all modified files are strictly < 400 lines", () => {
  const filesToCheck = [
    "../../modules/company-registration/screens/CompanyRegistrationScreen/CompanyRegistrationScreen.tsx",
    "../../modules/company-registration/components/steps/PromoterDirectorCard.tsx",
    "../../modules/company-registration/components/steps/StepPromoters.tsx",
    "../../modules/company-registration/components/steps/StepReviewApplication.tsx",
    "../../modules/company-registration/components/steps/StepDocumentsKYC.tsx",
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
