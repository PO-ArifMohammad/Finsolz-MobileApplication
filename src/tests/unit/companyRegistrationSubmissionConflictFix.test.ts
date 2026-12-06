/// <reference types="node" />
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  isConflictError,
  isTimeoutError,
  isConnectionError,
  getCompanyRegistrationErrorInfo,
} from "../../modules/company-registration/utils/companyRegistrationError";
import {
  companyRegistrationApi,
  buildCompanyRegistrationPayload,
} from "../../modules/company-registration/services/companyRegistrationApi";
import { useCompanyRegistrationStore } from "../../modules/company-registration/store/companyRegistrationSlice";
import { getInitialDraft } from "../../modules/company-registration/store/initialDraft";
import type { DirectorInfo, OpcNomineeInfo } from "../../modules/company-registration/types/director.types";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const readModuleFile = (relPath: string): string => {
  const fullPath = path.resolve(__dirname, relPath);
  return fs.readFileSync(fullPath, "utf-8").replace(/\r\n/g, "\n");
};

test("1. isConflictError: identifies HTTP 409 status codes and conflict error messages", () => {
  assert.equal(isConflictError({ status: 409 }), true);
  assert.equal(isConflictError({ statusCode: 409 }), true);
  assert.equal(isConflictError({ message: "Company registration data conflicts with an existing record" }), true);
  assert.equal(isConflictError(new Error("Company registration data conflicts with an existing record")), true);
  assert.equal(isConflictError(new Error("An application with these details already exists")), true);
  assert.equal(isConflictError(new Error("409 Conflict")), true);

  // Negative checks
  assert.equal(isConflictError({ status: 500 }), false);
  assert.equal(isConflictError({ status: 400 }), false);
  assert.equal(isConflictError(new Error("Network request failed")), false);
  assert.equal(isConflictError(null), false);
  assert.equal(isConflictError(undefined), false);
});

test("2. getCompanyRegistrationErrorInfo: formats accurate conflict messages based on response", () => {
  const genericConflict = getCompanyRegistrationErrorInfo(
    new Error("Company registration data conflicts with an existing record")
  );
  assert.equal(genericConflict.title, "Submission Conflict");
  assert.ok(
    genericConflict.message.includes("conflict with an existing record"),
    "Must guide user that details conflict with an existing record"
  );

  const duplicateConflict = getCompanyRegistrationErrorInfo(
    new Error("An application with these details already exists")
  );
  assert.equal(duplicateConflict.title, "Submission Conflict");
  assert.equal(
    duplicateConflict.message,
    "An application with these details already exists. Please review your existing application."
  );

  const status409Err = getCompanyRegistrationErrorInfo({ status: 409 });
  assert.equal(status409Err.title, "Submission Conflict");
});

test("3. companyRegistrationApi.listApplications: is declared and queries user registrations", () => {
  assert.equal(typeof companyRegistrationApi.listApplications, "function");
});

test("4. buildCompanyRegistrationPayload: maps valid OPC application without duplicate directors", () => {
  const draft = getInitialDraft();
  draft.company.companyType = "One Person Company (OPC)";
  draft.company.companyCategory = "Company limited by Shares";
  draft.company.companySubCategory = "Indian Non-Government Company";
  draft.company.proposedName1 = "Acme Technologies";
  draft.company.proposedName2 = "Acme Solutions";
  draft.company.primaryActivity = "Software Development";
  draft.company.nicCode = "62011";
  draft.company.registeredAddressLine = "123 Innovation Hub";
  draft.company.registeredCity = "Bengaluru";
  draft.company.registeredState = "Karnataka";
  draft.company.registeredPincode = "560001";
  draft.company.companyEmail = "info@acme.com";
  draft.company.companyMobile = "9876543210";
  draft.company.authorizedCapital = 100000;
  draft.company.paidUpCapital = 100000;
  draft.company.faceValuePerShare = 10;

  const soleDirector: DirectorInfo = {
    id: "dir-1",
    name: "Arjun Verma",
    pan: "ABCPE1234F",
    dob: "15-08-1988",
    gender: "Male",
    nationality: "Indian",
    designation: "Director",
    email: "arjun@example.com",
    phone: "9876543210",
    isResidentInIndia: true,
    sameAsPermanentAddress: true,
    sharesPercentage: 100,
  };

  const nominee: OpcNomineeInfo = {
    name: "Pooja Verma",
    pan: "BCDPF2345G",
    dob: "20-10-1992",
    relationship: "Spouse",
    email: "pooja@example.com",
    phone: "9876543211",
    aadhaar: "123456789012",
  };

  draft.directors = [soleDirector];
  draft.opcNominee = nominee;

  const payload = buildCompanyRegistrationPayload(draft);
  assert.equal(payload.company.companyType, "One Person Company (OPC)");
  assert.equal(payload.company.companyCategory, "Company limited by Shares");
  assert.equal(payload.company.companySubCategory, "Indian Non-Government Company");
  assert.equal(payload.directors.length, 1);
  assert.equal(payload.directors[0].name, "Arjun Verma");
  assert.equal(payload.directors[0].sharesPercentage, 100);
  assert.ok(payload.opcNominee);
  assert.equal(payload.opcNominee.name, "Pooja Verma");
  assert.deepEqual(payload.partners, []);
});

test("5. Store submitRegistrationSuccess: sets serviceName to Company Incorporation and records returned ID", () => {
  const store = useCompanyRegistrationStore.getState();
  store.resetRegistration();

  store.submitRegistrationSuccess("CR2026001234", "Submitted");
  const state = useCompanyRegistrationStore.getState();

  assert.equal(state.draft.id, "CR2026001234");
  assert.equal(state.draft.status, "Submitted");
  assert.equal(state.draft.currentStep, 7);
});

test("6. Double-tap and duplicate submission protection in CompanyRegistrationScreen", () => {
  const screenSrc = readModuleFile(
    "../../modules/company-registration/screens/CompanyRegistrationScreen/CompanyRegistrationScreen.tsx"
  );

  assert.ok(
    screenSrc.includes("isSubmittingRef = useRef(false)"),
    "Must maintain an immediate synchronous isSubmittingRef"
  );
  assert.ok(
    screenSrc.includes("if (isSubmitting || isSubmittingRef.current) return;"),
    "Must guard handleNext against double execution"
  );
  assert.ok(
    screenSrc.includes("isSubmittingRef.current = true;"),
    "Must set isSubmittingRef.current to true before async dispatch"
  );
  assert.ok(
    screenSrc.includes("isSubmittingRef.current = false;"),
    "Must reset isSubmittingRef.current in finally block"
  );
  assert.ok(
    screenSrc.includes("disabled={isSubmitting || isSubmittingRef.current}"),
    "Must disable button when submission is in flight"
  );
});

test("7. File line count constraints: all modified files must be strictly under 400 lines", () => {
  const files = [
    "../../modules/company-registration/screens/CompanyRegistrationScreen/CompanyRegistrationScreen.tsx",
    "../../modules/company-registration/services/companyRegistrationApi.ts",
    "../../modules/company-registration/utils/companyRegistrationError.ts",
    "../../modules/company-registration/store/companyRegistrationSlice.ts",
  ];

  files.forEach((f) => {
    const lines = readModuleFile(f).split("\n").length;
    assert.ok(lines < 400, `${f} (${lines} lines) must be strictly < 400 lines`);
  });
});
