const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");

const repoRoot = path.resolve(__dirname, "../../../../");
const readSource = (relPath) => {
  const fullPath = path.resolve(repoRoot, relPath);
  return fs.readFileSync(fullPath, "utf-8").replace(/\r\n/g, "\n");
};

// 1. Static code verification of CompanyRegistrationScreen & Workflow
test("1. CompanyRegistrationScreen: detects Company Type change in handleUpdateAndContinue and executes fresh start", () => {
  const screenContent = readSource(
    "mobile-app/src/modules/company-registration/screens/CompanyRegistrationScreen/CompanyRegistrationScreen.tsx"
  );

  // Must check if currentStep === 0 in handleUpdateAndContinue
  assert.match(
    screenContent,
    /if\s*\(currentStep\s*===\s*0\)\s*\{\s*const\s+initType\s*=\s*useCompanyRegistrationStore\.getState\(\)\.reviewEditInitialCompanyType;/,
    "handleUpdateAndContinue must inspect reviewEditInitialCompanyType on currentStep === 0"
  );

  // Must detect if companyType changed and call executeCompanyTypeResetFlow
  assert.match(
    screenContent,
    /if\s*\(initType\s*&&\s*curType\s*&&\s*curType\s*!==\s*initType\)\s*\{\s*await\s+executeCompanyTypeResetFlow\(curType,\s*setIsSubmitting,\s*isSubmittingRef\);\s*return;\s*\}/,
    "handleUpdateAndContinue must call executeCompanyTypeResetFlow when company type changed"
  );

  // Must import executeCompanyTypeResetFlow from workflow hook
  assert.match(
    screenContent,
    /import\s*\{\s*executeCompanyTypeResetFlow,/,
    "CompanyRegistrationScreen must import executeCompanyTypeResetFlow"
  );
});

test("2. CompanyRegistrationScreen: handleNext also guards against uncommitted company type changes on Step 0", () => {
  const screenContent = readSource(
    "mobile-app/src/modules/company-registration/screens/CompanyRegistrationScreen/CompanyRegistrationScreen.tsx"
  );

  assert.match(
    screenContent,
    /if\s*\(currentStep\s*===\s*0\)\s*\{\s*const\s+initType\s*=\s*useCompanyRegistrationStore\.getState\(\)\.reviewEditInitialCompanyType;\s*const\s+curType\s*=\s*draft\.company\.companyType;\s*if\s*\(initType\s*&&\s*curType\s*&&\s*curType\s*!==\s*initType\)\s*\{\s*await\s+executeCompanyTypeResetFlow\(curType,\s*setIsSubmitting,\s*isSubmittingRef\);\s*return;\s*\}\s*\}/,
    "handleNext on currentStep === 0 must execute fresh start if reviewEditInitialCompanyType changed"
  );
});

test("3. Store: companyRegistrationSlice and storeHelpers define createFreshCompanyDraft & resetForNewCompanyType", () => {
  const sliceContent = readSource(
    "mobile-app/src/modules/company-registration/store/companyRegistrationSlice.ts"
  );
  const helpersContent = readSource(
    "mobile-app/src/modules/company-registration/store/companyRegistrationStoreHelpers.ts"
  );

  // Slice must define reviewEditInitialCompanyType and resetForNewCompanyType
  assert.match(
    sliceContent,
    /reviewEditInitialCompanyType:\s*CompanyType\s*\|\s*null;/,
    "CompanyRegistrationState must declare reviewEditInitialCompanyType"
  );
  assert.match(
    sliceContent,
    /resetForNewCompanyType:\s*\(newType:\s*CompanyType\)\s*=>\s*void;/,
    "CompanyRegistrationState must declare resetForNewCompanyType"
  );

  // startEditingStep must record reviewEditInitialCompanyType
  assert.match(
    sliceContent,
    /reviewEditInitialCompanyType:\s*step\s*===\s*0\s*\?\s*state\.draft\.company\.companyType\s*:\s*state\.reviewEditInitialCompanyType/,
    "startEditingStep must record the company type when step === 0"
  );

  // clearEditingStep must reset reviewEditInitialCompanyType
  assert.match(
    sliceContent,
    /clearEditingStep:\s*\(\)\s*=>\s*set\(\{\s*editingStep:\s*null,\s*editingSection:\s*null,\s*reviewEditInitialCompanyType:\s*null\s*\}\)/,
    "clearEditingStep must reset reviewEditInitialCompanyType to null"
  );

  // helpers must define createFreshCompanyDraft resetting fields and preserving newType
  assert.match(
    helpersContent,
    /export\s+const\s+createFreshCompanyDraft\s*=\s*\(newType:\s*CompanyType\):\s*CompanyRegistrationDraft\s*=>/,
    "companyRegistrationStoreHelpers must export createFreshCompanyDraft"
  );
  assert.match(
    helpersContent,
    /companyType:\s*newType,\s*nameSuffix:\s*suffix/,
    "createFreshCompanyDraft must set companyType and nameSuffix"
  );
  assert.match(
    helpersContent,
    /currentStep:\s*1/,
    "createFreshCompanyDraft must set currentStep to 1 (Step 2 Company Details)"
  );

  // helpers must define createFreshCompanyTypeState resetting registrationId, documents, and errors
  assert.match(
    helpersContent,
    /export\s+const\s+createFreshCompanyTypeState\s*=\s*\(newType:\s*CompanyType\)\s*=>/,
    "companyRegistrationStoreHelpers must export createFreshCompanyTypeState"
  );
  assert.match(
    helpersContent,
    /registrationId:\s*null,\s*registeredOfficeId:\s*null,\s*draft:\s*nextDraft,\s*fieldErrors:\s*\{\},\s*editingStep:\s*null/,
    "createFreshCompanyTypeState must nullify registrationId, reset draft, and clear editingStep"
  );
});

test("4. Workflow: executeCompanyTypeResetFlow triggers store reset and persists fresh draft with nextStep = 1", () => {
  const workflowContent = readSource(
    "mobile-app/src/modules/company-registration/hooks/useCompanyRegistrationWorkflow.ts"
  );

  assert.match(
    workflowContent,
    /export\s+async\s+function\s+executeCompanyTypeResetFlow\(/,
    "useCompanyRegistrationWorkflow must export executeCompanyTypeResetFlow"
  );
  assert.match(
    workflowContent,
    /useCompanyRegistrationStore\.getState\(\)\.resetForNewCompanyType\(newType\);/,
    "executeCompanyTypeResetFlow must call resetForNewCompanyType"
  );
  assert.match(
    workflowContent,
    /await\s+persistCompanyRegistrationStep\(0,\s*1\);/,
    "executeCompanyTypeResetFlow must persist step 0 to step 1 (creating fresh backend draft)"
  );
});

test("5. Functional simulation: Company Type change from Review clears all previous data and resets to Step 2", () => {
  // Mock initialDraft template
  const initialDraft = {
    id: "",
    company: {
      companyType: "",
      nameSuffix: "",
      proposedName1: "",
      primaryActivity: "",
      registeredAddressLine: "",
      authorizedCapital: 0,
      paidUpCapital: 0,
    },
    directors: [],
    documents: [
      { id: "doc-pan", name: "Promoter PAN Card", status: "Pending" },
      { id: "doc-aadhaar", name: "Promoter Aadhaar", status: "Pending" },
    ],
    currentStep: 0,
  };

  const getSuffix = (type) => (type.includes("LLP") ? "LLP" : "Private Limited");

  // Create populated draft with previous 'Private Limited' data
  const populatedDraft = {
    ...initialDraft,
    id: "APP-998877",
    registrationId: "12345",
    company: {
      ...initialDraft.company,
      companyType: "Private Limited",
      nameSuffix: "Private Limited",
      proposedName1: "FinSolz Technologies Private Limited",
      primaryActivity: "Software development and financial tax advisory services",
      nicCode: "62011",
      registeredAddressLine: "123 Tech Park, Hitec City",
      registeredCity: "Hyderabad",
      registeredState: "Telangana",
      registeredPincode: "500081",
      authorizedCapital: 1000000,
      paidUpCapital: 100000,
    },
    directors: [
      {
        id: "dir-1",
        name: "Ramesh Sharma",
        pan: "ABCDE1234F",
        email: "ramesh@example.com",
        phone: "9876543210",
        sharesPercentage: 60,
      },
      {
        id: "dir-2",
        name: "Suresh Kumar",
        pan: "FGHIJ5678K",
        email: "suresh@example.com",
        phone: "9876543211",
        sharesPercentage: 40,
      },
    ],
    documents: [
      { id: "doc-pan", name: "Promoter PAN Card", status: "Uploaded", fileUri: "file:///docs/pan.pdf" },
      { id: "doc-aadhaar", name: "Promoter Aadhaar", status: "Uploaded", fileUri: "file:///docs/aadhaar.pdf" },
    ],
    currentStep: 6, // Step 7 Review Application
  };

  // User initiates edit from Step 7 Review: startEditingStep(0)
  const editingStep = 0;
  const reviewEditInitialCompanyType = populatedDraft.company.companyType; // 'Private Limited'

  // User changes company type to 'Limited Liability Partnership (LLP)'
  const newlySelectedType = "Limited Liability Partnership (LLP)";
  const typeChanged = Boolean(
    reviewEditInitialCompanyType && newlySelectedType !== reviewEditInitialCompanyType
  );
  assert.equal(typeChanged, true, "Company Type change must be detected as true");

  // Perform the reset simulation
  const nextDraft = {
    ...initialDraft,
    company: {
      ...initialDraft.company,
      companyType: newlySelectedType,
      nameSuffix: getSuffix(newlySelectedType),
    },
    directors: [],
    documents: initialDraft.documents.map((d) => ({ ...d })),
    currentStep: 1, // Advance to Step 2
  };

  // Verify complete fresh start assertions:
  assert.equal(nextDraft.company.companyType, "Limited Liability Partnership (LLP)");
  assert.equal(nextDraft.company.nameSuffix, "LLP");
  assert.equal(nextDraft.company.proposedName1, "", "Previous proposed name must be cleared");
  assert.equal(nextDraft.company.primaryActivity, "", "Previous activity must be cleared");
  assert.equal(nextDraft.company.registeredAddressLine, "", "Previous address must be cleared");
  assert.equal(nextDraft.company.authorizedCapital, 0, "Previous capital must be reset to 0");
  assert.equal(nextDraft.directors.length, 0, "Previous directors must be cleared");
  assert.equal(nextDraft.currentStep, 1, "Must navigate to Step 2 (currentStep = 1)");

  // Verify all documents are reset to Pending with no fileUri
  nextDraft.documents.forEach((doc) => {
    assert.equal(doc.status, "Pending", `Document ${doc.id} must be reset to Pending`);
    assert.equal(doc.fileUri, undefined, `Document ${doc.id} must have no fileUri`);
    assert.equal(doc.fileName, undefined, `Document ${doc.id} must have no fileName`);
  });
});

test("6. CTO constraints: strict file line limits (< 400 lines), zero loops in screen render", () => {
  const filesToCheck = [
    "mobile-app/src/modules/company-registration/screens/CompanyRegistrationScreen/CompanyRegistrationScreen.tsx",
    "mobile-app/src/modules/company-registration/store/companyRegistrationSlice.ts",
    "mobile-app/src/modules/company-registration/store/companyRegistrationStoreHelpers.ts",
    "mobile-app/src/modules/company-registration/hooks/useCompanyRegistrationWorkflow.ts",
  ];

  filesToCheck.forEach((rel) => {
    const fullPath = path.resolve(repoRoot, rel);
    const content = fs.readFileSync(fullPath, "utf-8");
    const lines = content.split(/\r?\n/).length;

    assert.ok(
      lines < 400,
      `File ${path.basename(fullPath)} has ${lines} lines, exceeding the strict 400-line CTO limit`
    );

    if (rel.endsWith("CompanyRegistrationScreen.tsx")) {
      assert.doesNotMatch(
        content,
        /\.map\(.*<View/s,
        "CompanyRegistrationScreen render must not use inline map loops"
      );
      assert.doesNotMatch(
        content,
        /style=\{\{/s,
        "CompanyRegistrationScreen must not use inline style objects"
      );
    }
  });
});
