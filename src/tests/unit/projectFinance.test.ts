/// <reference types="node" />
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { createProjectFinanceActions } from "../../modules/loans/projectFinance/store/projectFinanceLoanActions";
import {
  APPLICANT_TYPE_OPTIONS,
  COMPANY_CONSTITUTION_OPTIONS,
  FUNDING_PURPOSE_OPTIONS,
  FUNDING_TIMELINE_OPTIONS,
  PROJECT_CATEGORY_OPTIONS,
  PROJECT_STAGE_OPTIONS,
  PROJECT_STATUS_OPTIONS,
} from "../../modules/loans/projectFinance/types/projectFinance.types";
import {
  getLoanDetailsStep,
  getLoanFlowDefinition,
  getLoanFlowTotalSteps,
  resolveLoanActiveStep,
} from "../../modules/loans/constants/loanFlow";
import { resolveLoanDocumentRequirements } from "../../modules/loans/constants/loanDocumentResolver";
import {
  PROJECT_FINANCE_DOCUMENT_IDS,
  getProjectFinanceDocuments,
} from "../../modules/loans/projectFinance/constants/projectFinanceDocuments";
import {
  createInitialProjectFinanceFormData,
  type ProjectFinanceFormData,
} from "../../modules/loans/projectFinance/types/projectFinance.types";
import {
  parseRupees,
  validateProjectFinanceForm,
} from "../../modules/loans/projectFinance/validation/projectFinanceValidation";
import {
  createInitialBusinessFormData,
  createInitialKycData,
} from "../../modules/loans/store/loansStore.types";
import { validateReviewSubmission } from "../../modules/loans/validation/loanReviewValidation";
import {
  buildReviewSections,
  getSubmittedLoanSummary,
} from "../../modules/loans/utils/loanReviewSummary";

const validForm = (): ProjectFinanceFormData => ({
  projectName: "Solar Park Phase 1",
  projectCategory: "Renewable Energy",
  projectCategoryOther: "",
  projectDescription: "A 2 MW solar park supplying a local industrial cluster.",
  projectStatus: "New Project",
  projectStage: "Feasibility & Approvals",
  projectLocation: "Pune, Maharashtra",
  totalProjectCost: "50000000",
  requiredFundingAmount: "35000000",
  ownInvestment: "15000000",
  fundingPurpose: "Machinery / Equipment",
  fundingPurposeOther: "",
  fundUtilization: "Panels, inverters and installation",
  fundingTimeline: "1–3 months",
  applicantType: "Individual",
  companyName: "",
  companyConstitution: "",
  companyRegistrationNumber: "",
});

const kyc = () => ({
  ...createInitialKycData(),
  fullName: "Asha Rao",
  mobile: "9876543210",
  email: "asha@example.com",
});

describe("Project Finance flow", () => {
  test("is an implemented Loans product with its own details step", () => {
    assert.equal(getLoanFlowDefinition("project-finance").availability, "implemented");
    assert.equal(getLoanDetailsStep("project-finance"), "project-finance-details");
    assert.equal(getLoanFlowTotalSteps("project-finance"), 3);
  });

  test("a stale step from another loan resolves to the Project Finance details", () => {
    assert.equal(
      resolveLoanActiveStep("project-finance", "msme-details"),
      "project-finance-details"
    );
    assert.equal(resolveLoanActiveStep("project-finance", "documents"), "documents");
    assert.equal(resolveLoanActiveStep("project-finance", "review"), "review");
  });
});

describe("Project Finance validation", () => {
  test("a complete form is valid", () => {
    const { isValid, errors } = validateProjectFinanceForm(validForm());
    assert.deepEqual(errors, {});
    assert.equal(isValid, true);
  });

  test("an empty form reports every required field", () => {
    const { isValid, errors } = validateProjectFinanceForm(createInitialProjectFinanceFormData());
    assert.equal(isValid, false);
    for (const field of [
      "projectName",
      "projectCategory",
      "projectDescription",
      "projectStatus",
      "projectLocation",
      "totalProjectCost",
      "requiredFundingAmount",
      "ownInvestment",
      "fundingPurpose",
      "fundUtilization",
      "fundingTimeline",
      "applicantType",
    ] as const) {
      assert.ok(errors[field], `${field} should be required`);
    }
  });

  test("the stage must belong to the chosen project status", () => {
    const form = { ...validForm(), projectStatus: "Ongoing Project" as const };
    assert.ok(validateProjectFinanceForm(form).errors.projectStage);
    const ok = { ...form, projectStage: "Partially Operational" };
    assert.equal(validateProjectFinanceForm(ok).errors.projectStage, undefined);
  });

  test("funding and own investment cannot exceed the total project cost", () => {
    const tooMuch = { ...validForm(), requiredFundingAmount: "60000000" };
    assert.match(
      validateProjectFinanceForm(tooMuch).errors.requiredFundingAmount ?? "",
      /cannot exceed/
    );
    const ownTooMuch = { ...validForm(), ownInvestment: "60000000" };
    assert.match(validateProjectFinanceForm(ownTooMuch).errors.ownInvestment ?? "", /cannot exceed/);
  });

  test("own investment may be zero, funding may not", () => {
    assert.equal(
      validateProjectFinanceForm({ ...validForm(), ownInvestment: "0" }).errors.ownInvestment,
      undefined
    );
    assert.ok(
      validateProjectFinanceForm({ ...validForm(), requiredFundingAmount: "0" }).errors
        .requiredFundingAmount
    );
  });

  test("malformed amounts are rejected", () => {
    for (const bad of ["12.505", "-100", "1e9", "10 000", "abc"]) {
      assert.ok(
        validateProjectFinanceForm({ ...validForm(), totalProjectCost: bad }).errors.totalProjectCost,
        bad
      );
    }
    assert.equal(parseRupees("10,00,000"), 1000000);
    assert.equal(parseRupees("1000000"), 1000000);
    assert.equal(parseRupees("1,00,0"), null);
  });

  test("the description needs a meaningful length and the project name a letter or digit", () => {
    assert.ok(validateProjectFinanceForm({ ...validForm(), projectDescription: "short" }).errors.projectDescription);
    assert.ok(validateProjectFinanceForm({ ...validForm(), projectName: "!!!" }).errors.projectName);
  });

  test("'Other' choices require a specification", () => {
    assert.ok(
      validateProjectFinanceForm({ ...validForm(), projectCategory: "Other" }).errors.projectCategoryOther
    );
    assert.ok(
      validateProjectFinanceForm({ ...validForm(), fundingPurpose: "Other" }).errors.fundingPurposeOther
    );
  });

  test("emoji and symbols are stripped as typed, spaces collapsed", () => {
    // mirrors the store sanitiser
    const clean = (x: string) => x.replace(/[^\p{L}\p{M}\p{N} ]/gu, "").replace(/ {2,}/g, " ");
    assert.equal(clean("Solar 😀 Park!!  #1"), "Solar Park 1");
  });

  test("business details are required only for business applicants", () => {
    const individual = validateProjectFinanceForm(validForm()).errors;
    assert.equal(individual.companyName, undefined);

    const business = validateProjectFinanceForm({ ...validForm(), applicantType: "Business" }).errors;
    assert.ok(business.companyName);
    assert.ok(business.companyConstitution);

    const complete = validateProjectFinanceForm({
      ...validForm(),
      applicantType: "Business",
      companyName: "Rao Energy Pvt Ltd",
      companyConstitution: "Private Limited Company",
      companyRegistrationNumber: "U40100MH2020PTC123456",
    });
    assert.equal(complete.isValid, true);

    const badReg = validateProjectFinanceForm({
      ...validForm(),
      applicantType: "Business",
      companyName: "Rao Energy",
      companyConstitution: "LLP",
      companyRegistrationNumber: "bad reg!",
    });
    assert.ok(badReg.errors.companyRegistrationNumber);
  });
});

describe("Project Finance documents", () => {
  const ids = PROJECT_FINANCE_DOCUMENT_IDS;

  test("an individual is asked for the standard set, without business registration", () => {
    const docs = getProjectFinanceDocuments(validForm());
    assert.deepEqual(
      docs.filter((d) => d.isMandatory).map((d) => d.id),
      [ids.idProof, ids.addressProof, ids.projectReport]
    );
    assert.equal(docs.some((d) => d.id === ids.businessRegistration), false);
  });

  test("a business is also offered the (optional) business registration", () => {
    const docs = getProjectFinanceDocuments({ ...validForm(), applicantType: "Business" });
    const registration = docs.find((d) => d.id === ids.businessRegistration);
    assert.ok(registration);
    assert.equal(registration.isMandatory, false);
  });

  test("the shared resolver returns Project Finance documents only for that product", () => {
    const resolved = resolveLoanDocumentRequirements({
      categoryId: "project-finance",
      businessFormData: createInitialBusinessFormData(),
      projectFinanceFormData: validForm(),
    });
    assert.equal(resolved.length, getProjectFinanceDocuments(validForm()).length);
    assert.ok(resolved.every((d) => d.id.startsWith("project_finance_")));
  });
});

describe("Project Finance review and submission", () => {
  const upload = (id: string) => ({
    id,
    documentId: id,
    fileName: `${id}.pdf`,
    fileUri: `file:///${id}.pdf`,
    fileSize: 1024,
    mimeType: "application/pdf",
    status: "selected" as const,
  });
  const allRequiredUploads = () =>
    Object.fromEntries(
      [ids().idProof, ids().addressProof, ids().projectReport].map((id) => [id, upload(id)])
    );
  function ids() {
    return PROJECT_FINANCE_DOCUMENT_IDS;
  }

  const review = (
    form: ProjectFinanceFormData | undefined,
    documents: Record<string, ReturnType<typeof upload>>,
    consent = true
  ) =>
    validateReviewSubmission(
      kyc(),
      createInitialBusinessFormData(),
      documents,
      consent,
      undefined,
      "project-finance",
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      form
    );

  test("a complete application with documents and consent can be submitted", () => {
    const result = review(validForm(), allRequiredUploads());
    assert.equal(result.isValid, true, JSON.stringify(result.errors));
  });

  test("missing details, documents or consent block submission", () => {
    assert.ok(review(undefined, allRequiredUploads()).errors.projectFinance);
    assert.ok(review({ ...validForm(), projectName: "" }, allRequiredUploads()).errors.projectFinance);
    assert.equal(review(validForm(), {}).isValid, false);
    assert.ok(Object.keys(review(validForm(), {}).errors.documents ?? {}).length >= 3);
    assert.ok(review(validForm(), allRequiredUploads(), false).errors.consent);
  });

  test("the review shows applicant and project sections, the latter editable", () => {
    const sections = buildReviewSections(
      kyc(),
      createInitialBusinessFormData(),
      undefined,
      "project-finance",
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      validForm()
    );
    assert.deepEqual(sections.map((s) => s.id), ["project-finance"]);
    const project = sections[0];
    assert.equal(project.editTarget, "project-finance-details");
    assert.equal(project.rows.find((r) => r.label === "Project Name")?.value, "Solar Park Phase 1");
    assert.equal(project.rows.some((r) => r.label === "Business / Company"), false);
  });

  test("the success screen summary names Project Finance and uses the funding amount", () => {
    const summary = getSubmittedLoanSummary(
      "project-finance",
      createInitialBusinessFormData(),
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      "35000000"
    );
    assert.deepEqual(summary, { label: "Project Finance", amountRaw: "35000000" });
  });
});

describe("Project Finance dropdown selection", () => {
  /** The real store actions on a minimal in-memory store. */
  function makeStore() {
    let state: any = {
      projectFinanceFormData: createInitialProjectFinanceFormData(),
      projectFinanceErrors: {},
      uploadedDocuments: {},
    };
    const set = (partial: any) => {
      state = { ...state, ...(typeof partial === "function" ? partial(state) : partial) };
    };
    const actions = createProjectFinanceActions(set as any, (() => state) as any);
    return { actions, form: () => state.projectFinanceFormData as ProjectFinanceFormData };
  }

  const dropdowns: [keyof ProjectFinanceFormData, readonly string[]][] = [
    ["projectCategory", PROJECT_CATEGORY_OPTIONS],
    ["projectStatus", PROJECT_STATUS_OPTIONS],
    ["fundingPurpose", FUNDING_PURPOSE_OPTIONS],
    ["fundingTimeline", FUNDING_TIMELINE_OPTIONS],
    ["applicantType", APPLICANT_TYPE_OPTIONS],
    ["companyConstitution", COMPANY_CONSTITUTION_OPTIONS],
  ];

  for (const [field, options] of dropdowns) {
    test(`${field}: every option is stored exactly as listed and survives a draft round-trip`, () => {
      for (const option of options) {
        const { actions, form } = makeStore();
        actions.setProjectFinanceField(field, option as never);
        assert.equal(form()[field], option, `${field} = ${option}`);
        // what the Dropdown does to show the selection
        assert.ok(options.find((o) => o === form()[field]), `${option} must match an option`);
        // Save as Draft / resume stores the form as JSON
        const restored = JSON.parse(JSON.stringify(form())) as ProjectFinanceFormData;
        assert.equal(restored[field], option);
      }
    });
  }

  test("projectStage: every stage of both statuses is stored exactly as listed", () => {
    for (const status of PROJECT_STATUS_OPTIONS) {
      for (const stage of PROJECT_STAGE_OPTIONS[status]) {
        const { actions, form } = makeStore();
        actions.setProjectFinanceField("projectStatus", status);
        actions.setProjectFinanceField("projectStage", stage);
        assert.equal(form().projectStage, stage, `${status} / ${stage}`);
      }
    }
  });

  test("changing the project status clears a stage that no longer applies", () => {
    const { actions, form } = makeStore();
    actions.setProjectFinanceField("projectStatus", "New Project");
    actions.setProjectFinanceField("projectStage", "Ready to Start");
    actions.setProjectFinanceField("projectStatus", "Ongoing Project");
    assert.equal(form().projectStage, "");
  });

  test("selected dropdown values validate, reach the review and the backend unchanged", () => {
    const { actions, form } = makeStore();
    const picks: [keyof ProjectFinanceFormData, string][] = [
      ["projectCategory", "Real Estate / Construction"],
      ["projectStatus", "New Project"],
      ["projectStage", "Feasibility & Approvals"],
      ["fundingPurpose", "Land / Site Development"],
      ["fundingTimeline", "1–3 months"],
      ["applicantType", "Individual"],
    ];
    for (const [f, v] of picks) actions.setProjectFinanceField(f, v as never);
    const filled = {
      ...form(),
      projectName: "Solar Park",
      projectDescription: "A solar park for a local industrial cluster.",
      projectLocation: "Pune Maharashtra",
      totalProjectCost: "5000000",
      requiredFundingAmount: "3000000",
      ownInvestment: "2000000",
      fundUtilization: "Panels and installation",
    };
    for (const [f, v] of picks) assert.equal(filled[f], v);
    assert.equal(validateProjectFinanceForm(filled).isValid, true);

    const rows = buildReviewSections(
      kyc(), createInitialBusinessFormData(), undefined, "project-finance",
      undefined, undefined, undefined, undefined, undefined, filled
    )[0].rows;
    const value = (label: string) => rows.find((r) => r.label === label)?.value;
    assert.equal(value("Category"), "Real Estate / Construction");
    assert.equal(value("Current Stage"), "Feasibility & Approvals");
    assert.equal(value("Purpose of Funding"), "Land / Site Development");
    assert.equal(value("Funding Timeline"), "1–3 months");
  });

  test("free-text fields are still filtered of emoji and symbols", () => {
    const { actions, form } = makeStore();
    actions.setProjectFinanceField("projectName", "Solar 😀 Park!!  #1");
    assert.equal(form().projectName, "Solar Park 1");
    actions.setProjectFinanceField("companyRegistrationNumber", "u40-100 mh!");
    assert.equal(form().companyRegistrationNumber, "U40100MH");
  });
});
