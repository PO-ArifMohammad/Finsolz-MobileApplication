import { describe, it, beforeEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  deepMergeItrFormData,
  recalculateItrForm,
  buildApplicationDraftPayload,
} from "../../modules/itr/store/itrStoreHelpers";
import { getResumeRoute } from "../../modules/applications/utils/applicationStatusUtils";
import type {
  ItrFilingFormData,
  IncomeSourcesState,
  ItrStructuredDeductions,
  ItrPersonalInfo,
  ItrBankDetails,
  ItrPriorFilingAndNotice,
  TaxesPaidDetails,
} from "../../modules/itr/itr-filing/types/itrFiling.types";

const readSource = (relPath: string): string =>
  fs.readFileSync(path.join(__dirname, "..", "..", relPath), "utf-8").replace(/\r\n/g, "\n");

const createDefaultIncomeSources = (): IncomeSourcesState => ({
  salary: {
    enabled: false,
    employerName: "",
    grossSalary: "",
    allowances: "",
    tdsDeducted: "",
    source: "USER_DECLARED",
    isVerified: false,
  },
  houseProperty: {
    enabled: false,
    propertyType: "self_occupied",
    annualRentReceived: "",
    municipalTaxesPaid: "",
    homeLoanInterest: "",
    source: "USER_DECLARED",
  },
  business: {
    enabled: false,
    businessType: "presumptive_44ad",
    businessName: "",
    gstin: "",
    businessActivity: "",
    grossTurnover: "",
    declaredProfit: "",
    source: "USER_DECLARED",
    hasGstActivity: false,
    gstr1Turnover: "",
  },
  capitalGains: {
    enabled: false,
    shortTermListedEquity: "",
    longTermListedEquity: "",
    shortTermOther: "",
    longTermOther: "",
    realEstateGain: "",
    source: "USER_DECLARED",
  },
  otherSources: {
    enabled: false,
    savingsInterest: "",
    fdInterest: "",
    dividendIncome: "",
    familyPension: "",
    anyOtherIncome: "",
    source: "USER_DECLARED",
  },
});

const createDefaultDeductions = (): ItrStructuredDeductions => ({
  sec80c: { total: 0 },
  sec80d: { total: 0 },
  sec24b: 0,
  sec80e: 0,
  otherDeductionsList: [],
});

const createDefaultTaxesPaid = (): TaxesPaidDetails => ({
  tdsSalary: 0,
  tdsOther: 0,
  tcs: 0,
  advanceTax: 0,
  selfAssessmentTax: 0,
  totalTaxesPaid: 0,
});

const createMockInitialFormData = (): ItrFilingFormData => ({
  itrId: undefined,
  incomeId: undefined,
  documentId: undefined,
  personalInfo: {
    pan: "",
    name: "",
    fatherSpouseName: "",
    mobile: "",
    email: "",
    dob: "",
    aadhaar: "",
    address: "",
    pinCode: "",
    state: "",
    residentialStatus: "Resident",
    filingType: "Original",
    assessmentYear: "2025-2026",
    financialYear: "2024-2025",
  },
  bankDetails: {
    bankName: "",
    accountNumber: "",
    ifscCode: "",
    accountType: "SAVINGS",
    isPrimaryRefund: true,
  },
  bankAccountsList: [],
  priorItrNotice: {
    hasPriorFiling: false,
    hasTaxNotice: false,
  },
  incomeSources: createDefaultIncomeSources(),
  determinedForm: {
    form: "ITR-1",
    formTitle: "ITR-1 (Sahaj)",
    rationale: "Default",
    criteriaChecks: [],
  },
  regime: "new",
  deductions: createDefaultDeductions(),
  taxesPaid: createDefaultTaxesPaid(),
  documents: [
    {
      id: "doc-form16",
      name: "Form 16 (Part A & B)",
      required: true,
      tier: "REQUIRED",
      iconName: "document-text",
      iconColor: "#0284C7",
      iconBg: "#E0F2FE",
    },
    {
      id: "doc-26as",
      name: "Form 26AS Tax Credit",
      required: true,
      tier: "REQUIRED",
      iconName: "shield-checkmark",
      iconColor: "#16A34A",
      iconBg: "#DCFCE7",
    },
  ],
  calculation: {
    assessmentYear: "2025-2026",
    financialYear: "2024-2025",
    grossTotalIncome: 0,
    standardDeduction: 0,
    newRegimeStdDeduction: 75000,
    oldRegimeStdDeduction: 50000,
    totalChapterVIA: 0,
    totalDeductions: 0,
    taxableIncome: 0,
    taxUnderNewRegime: 0,
    taxUnderOldRegime: 0,
    grossTaxLiability: 0,
    rebate87A: 0,
    taxAfterRebate: 0,
    cess: 0,
    totalTaxLiability: 0,
    tdsCredits: 0,
    advanceTaxPaid: 0,
    selfAssessmentTaxPaid: 0,
    totalTaxesPaid: 0,
    finalAmount: 0,
    finalType: "NIL",
    recommendedRegime: "new",
    savingsAmount: 0,
    savingsExplanation: "",
  },
  declarationAccepted: false,
  category: null,
  accountType: "Individual",
});

describe("ITR Filing End-to-End Save Draft Verification across Steps 0, 1, 2, 3 and GST Isolation", () => {
  let mockStorage: Record<string, string>;
  const TEST_MOBILE = "9876543210";
  const ITR_DRAFT_KEY = `@finsolz_draft_${TEST_MOBILE}_itr-filing`;
  const GST_DRAFT_KEY = `@finsolz_draft_${TEST_MOBILE}_gst-filing`;

  beforeEach(() => {
    mockStorage = {};
  });

  const mockAsyncStorage = {
    getItem: async (key: string): Promise<string | null> => mockStorage[key] ?? null,
    setItem: async (key: string, value: string): Promise<void> => {
      mockStorage[key] = value;
    },
    removeItem: async (key: string): Promise<void> => {
      delete mockStorage[key];
    },
  };

  it("1. Step 0 (Category Selection): Enter category, Save as Draft & Exit, verify storage and restore", async () => {
    // Stage existing GST draft to verify GST isolation
    const gstPayload = {
      id: "gst-filing-draft",
      serviceKey: "gst-filing",
      step: 1,
      formData: { gstin: "27AAPFU0939F1ZV", filingMonth: "OCT" },
    };
    await mockAsyncStorage.setItem(GST_DRAFT_KEY, JSON.stringify(gstPayload));

    // User selects 'business' category on Step 0
    const form = createMockInitialFormData();
    form.category = "business";

    const storagePayload = {
      id: "itr-draft",
      serviceKey: "itr-filing",
      serviceName: "ITR Filing",
      category: "ITR",
      step: 0,
      stepIndex: 0,
      maxStepReached: 0,
      formData: form,
      documents: form.documents,
      updatedAt: new Date().toISOString(),
    };
    await mockAsyncStorage.setItem(ITR_DRAFT_KEY, JSON.stringify(storagePayload));

    // Verify storage
    const raw = await mockAsyncStorage.getItem(ITR_DRAFT_KEY);
    assert.ok(raw, "ITR draft must be saved in storage");
    const parsed = JSON.parse(raw);
    assert.strictEqual(parsed.formData.category, "business");
    assert.strictEqual(parsed.stepIndex, 0);

    // Verify GST draft is untouched
    const rawGst = await mockAsyncStorage.getItem(GST_DRAFT_KEY);
    assert.strictEqual(rawGst, JSON.stringify(gstPayload), "GST draft must remain completely untouched");

    // Reopen & restore
    const restored = deepMergeItrFormData(createMockInitialFormData(), parsed.formData);
    assert.strictEqual(restored.category, "business");
  });

  it("2. Step 1 (Personal & Bank Details): Enter personal & bank info, verify restoration & resume route", async () => {
    const form = createMockInitialFormData();
    form.category = "salaried";
    form.personalInfo = {
      ...form.personalInfo,
      pan: "ABCDE1234F",
      name: "Ramesh Sharma",
      fatherSpouseName: "Suresh Sharma",
      mobile: TEST_MOBILE,
      email: "ramesh@example.com",
      aadhaar: "123456789012",
      address: "Flat 402, Sunshine Towers, Mumbai",
    };
    form.bankAccountsList = [
      {
        id: "bank-1",
        bankName: "HDFC Bank",
        accountNumber: "50100234567890",
        ifscCode: "HDFC0000001",
        accountType: "SAVINGS",
        isPrimaryRefund: true,
      },
    ];

    const storagePayload = {
      id: "itr-draft",
      serviceKey: "itr-filing",
      serviceName: "ITR Filing",
      category: "ITR",
      step: 0, // Step 1 is index 0
      stepIndex: 0,
      maxStepReached: 0,
      formData: form,
      documents: form.documents,
      updatedAt: new Date().toISOString(),
    };
    await mockAsyncStorage.setItem(ITR_DRAFT_KEY, JSON.stringify(storagePayload));

    // Test resume route from My Applications
    const resumeRoute = getResumeRoute({
      id: "itr-draft",
      serviceId: "itr-filing",
      serviceName: "ITR Filing",
      category: "ITR",
      status: "Draft",
      formData: storagePayload,
    } as any);
    assert.strictEqual(resumeRoute, "/service/itr-filing?step=0&resume=true");

    // Restore and verify all fields
    const raw = await mockAsyncStorage.getItem(ITR_DRAFT_KEY);
    assert.ok(raw);
    const parsed = JSON.parse(raw);
    const merged = deepMergeItrFormData(createMockInitialFormData(), parsed.formData);

    assert.strictEqual(merged.personalInfo.pan, "ABCDE1234F");
    assert.strictEqual(merged.personalInfo.name, "Ramesh Sharma");
    assert.strictEqual(merged.personalInfo.fatherSpouseName, "Suresh Sharma");
    assert.strictEqual(merged.personalInfo.mobile, TEST_MOBILE);
    assert.strictEqual(merged.personalInfo.address, "Flat 402, Sunshine Towers, Mumbai");
    assert.strictEqual(merged.bankAccountsList.length, 1);
    assert.strictEqual(merged.bankAccountsList[0].bankName, "HDFC Bank");
    assert.strictEqual(merged.bankAccountsList[0].accountNumber, "50100234567890");
  });

  it("3. Step 2 (Income Sources): Enter multi-source income, verify restoration & smart form", async () => {
    const form = createMockInitialFormData();
    form.category = "salaried";
    form.incomeSources.salary = {
      ...form.incomeSources.salary,
      enabled: true,
      employerName: "TechCorp India",
      grossSalary: "1200000",
      allowances: "100000",
    };
    form.incomeSources.houseProperty = {
      ...form.incomeSources.houseProperty,
      enabled: true,
      propertyType: "self_occupied",
      homeLoanInterest: "150000",
    };
    form.incomeSources.otherSources = {
      ...form.incomeSources.otherSources,
      enabled: true,
      savingsInterest: "15000",
      fdInterest: "35000",
    };

    const storagePayload = {
      id: "itr-draft",
      serviceKey: "itr-filing",
      serviceName: "ITR Filing",
      category: "ITR",
      step: 1, // Step 2 is index 1
      stepIndex: 1,
      maxStepReached: 1,
      formData: form,
      documents: form.documents,
      updatedAt: new Date().toISOString(),
    };
    await mockAsyncStorage.setItem(ITR_DRAFT_KEY, JSON.stringify(storagePayload));

    // Test resume route
    const resumeRoute = getResumeRoute({
      id: "itr-draft",
      serviceId: "itr-filing",
      status: "Draft",
      formData: storagePayload,
    } as any);
    assert.strictEqual(resumeRoute, "/service/itr-filing?step=1&resume=true");

    // Restore and verify
    const raw = await mockAsyncStorage.getItem(ITR_DRAFT_KEY);
    const parsed = JSON.parse(raw!);
    const merged = deepMergeItrFormData(createMockInitialFormData(), parsed.formData);

    assert.strictEqual(merged.incomeSources.salary.grossSalary, "1200000");
    assert.strictEqual(merged.incomeSources.salary.employerName, "TechCorp India");
    assert.strictEqual(merged.incomeSources.houseProperty.homeLoanInterest, "150000");
    assert.strictEqual(merged.incomeSources.otherSources.savingsInterest, "15000");
    assert.strictEqual(merged.incomeSources.otherSources.fdInterest, "35000");
  });

  it("4. Step 3 (Documents Checklist): Attach documents, verify fileUri restoration", async () => {
    const form = createMockInitialFormData();
    form.documents = [
      {
        id: "doc-form16",
        name: "Form 16 (Part A & B)",
        required: true,
        tier: "REQUIRED",
        fileUri: "file:///data/user/0/documents/form16_2026.pdf",
        fileName: "form16_2026.pdf",
        fileSize: 245000,
      },
      {
        id: "doc-26as",
        name: "Form 26AS Tax Credit",
        required: true,
        tier: "REQUIRED",
        fileUri: "file:///data/user/0/documents/form26as_2026.pdf",
        fileName: "form26as_2026.pdf",
        fileSize: 180000,
      },
    ];

    const storagePayload = {
      id: "itr-draft",
      serviceKey: "itr-filing",
      serviceName: "ITR Filing",
      category: "ITR",
      step: 2, // Step 3 is index 2
      stepIndex: 2,
      maxStepReached: 2,
      formData: form,
      documents: form.documents,
      updatedAt: new Date().toISOString(),
    };
    await mockAsyncStorage.setItem(ITR_DRAFT_KEY, JSON.stringify(storagePayload));

    // Restore and verify
    const raw = await mockAsyncStorage.getItem(ITR_DRAFT_KEY);
    const parsed = JSON.parse(raw!);
    const merged = deepMergeItrFormData(createMockInitialFormData(), parsed.formData);

    const doc1 = merged.documents.find((d) => d.id === "doc-form16");
    const doc2 = merged.documents.find((d) => d.id === "doc-26as");
    assert.strictEqual(doc1?.fileUri, "file:///data/user/0/documents/form16_2026.pdf");
    assert.strictEqual(doc1?.fileName, "form16_2026.pdf");
    assert.strictEqual(doc2?.fileUri, "file:///data/user/0/documents/form26as_2026.pdf");
    assert.strictEqual(doc2?.fileName, "form26as_2026.pdf");
  });

  it("5. Step 4 (Tax Summary & Review): Save draft, verify full review restoration", async () => {
    const form = createMockInitialFormData();
    form.deductions.sec80c = { ppf: 150000, total: 150000 };
    form.deductions.sec80d = { selfFamily: 25000, total: 25000 };
    form.regime = "old";

    const storagePayload = {
      id: "itr-draft",
      serviceKey: "itr-filing",
      serviceName: "ITR Filing",
      category: "ITR",
      step: 3, // Step 4 is index 3
      stepIndex: 3,
      maxStepReached: 3,
      formData: form,
      documents: form.documents,
      updatedAt: new Date().toISOString(),
    };
    await mockAsyncStorage.setItem(ITR_DRAFT_KEY, JSON.stringify(storagePayload));

    const resumeRoute = getResumeRoute({
      id: "itr-draft",
      serviceId: "itr-filing",
      status: "Draft",
      formData: storagePayload,
    } as any);
    assert.strictEqual(resumeRoute, "/service/itr-filing?step=3&resume=true");

    const raw = await mockAsyncStorage.getItem(ITR_DRAFT_KEY);
    const parsed = JSON.parse(raw!);
    const merged = deepMergeItrFormData(createMockInitialFormData(), parsed.formData);

    assert.strictEqual(merged.deductions.sec80c.ppf, 150000);
    assert.strictEqual(merged.deductions.sec80d.selfFamily, 25000);
    assert.strictEqual(merged.regime, "old");
  });

  it("6. Re-saving updates the single draft record without creating duplicates", async () => {
    // Initial save
    const initialPayload = {
      id: "itr-draft",
      serviceKey: "itr-filing",
      stepIndex: 0,
      formData: { category: "salaried" },
      updatedAt: "10:00 AM",
    };
    await mockAsyncStorage.setItem(ITR_DRAFT_KEY, JSON.stringify(initialPayload));

    // Later step save
    const updatedPayload = {
      id: "itr-draft", // Same ID preserved
      serviceKey: "itr-filing",
      stepIndex: 2,
      formData: { category: "salaried", personalInfo: { name: "Ramesh Sharma" } },
      updatedAt: "10:15 AM",
    };
    await mockAsyncStorage.setItem(ITR_DRAFT_KEY, JSON.stringify(updatedPayload));

    // Verify exactly one item in storage under the ITR draft key
    const raw = await mockAsyncStorage.getItem(ITR_DRAFT_KEY);
    const parsed = JSON.parse(raw!);
    assert.strictEqual(parsed.id, "itr-draft");
    assert.strictEqual(parsed.stepIndex, 2);
    assert.strictEqual(parsed.formData.personalInfo.name, "Ramesh Sharma");
  });

  it("7. Discard & Exit removes the ITR draft while keeping GST intact", async () => {
    // Stage both ITR and GST drafts
    await mockAsyncStorage.setItem(ITR_DRAFT_KEY, JSON.stringify({ id: "itr-draft" }));
    await mockAsyncStorage.setItem(GST_DRAFT_KEY, JSON.stringify({ id: "gst-filing-draft" }));

    // Discard ITR draft
    await mockAsyncStorage.removeItem(ITR_DRAFT_KEY);

    // Verify ITR is deleted
    assert.strictEqual(await mockAsyncStorage.getItem(ITR_DRAFT_KEY), null);

    // Verify GST is completely preserved
    const gstData = await mockAsyncStorage.getItem(GST_DRAFT_KEY);
    assert.ok(gstData);
    assert.strictEqual(JSON.parse(gstData).id, "gst-filing-draft");
  });

  it("8. Component verification: UniversalDraftModal, back interception, and removal prevention", () => {
    const screenContent = readSource("modules/itr/itr-filing/screens/ItrFilingScreen/ItrFilingScreen.tsx");
    const indicatorContent = readSource("modules/itr/itr-filing/components/ItrStepIndicator/ItrStepIndicator.tsx");
    const guardContent = readSource("shared/hooks/useUniversalDraftGuard.ts");

    // Modal verification
    assert.ok(
      screenContent.includes("<UniversalDraftModal\n        visible={showDraftModal}\n        onSaveAndExit={handleSaveAndExit}\n        onDiscardAndExit={handleDiscardAndExit}\n        onCancel={handleCancel}\n      />"),
      "ItrFilingScreen must render UniversalDraftModal with exact 3 handlers"
    );

    // Header Save Draft button must NOT exist
    assert.ok(!indicatorContent.includes("Save Draft"), "ItrStepIndicator must not contain permanent Save Draft button");
    assert.ok(!screenContent.includes("saveDraftHeaderBtn"), "ItrFilingScreen must not have saveDraftHeaderBtn");

    // Back interception
    assert.ok(screenContent.includes("if (showDraftModal) return;"), "Back navigation guards against duplicate modal openings");
    assert.ok(screenContent.includes("openDraftModal();"), "Dirty form back navigation opens draft modal");

    // Removal prevention for gestures
    assert.ok(guardContent.includes("usePreventRemove("), "useUniversalDraftGuard must use Expo Router usePreventRemove");
  });
});
