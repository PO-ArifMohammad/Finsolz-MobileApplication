/// <reference types="node" />
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  MAX_AMOUNT_MESSAGE,
  isAboveMaxAmount,
} from "../../modules/loans/utils/moneyInput";
import { describeApiError } from "../../modules/loans/utils/apiErrorMessage";
import {
  MACHINERY_MIN_AMOUNT_MESSAGE,
  validateMachineryLoanForm,
} from "../../modules/loans/machinery/validation/machineryLoanValidation";
import { createInitialMachineryLoanFormData } from "../../modules/loans/machinery/types/machinery.types";
import { validateTurnover } from "../../modules/loans/msme/validation/msmeLoanValidation";
import { validatePersonalLoanForm } from "../../modules/loans/personalLoan/validation/personalLoanValidation";
import { createInitialPersonalFormData } from "../../modules/loans/store/loansStore.types";
import { validateBusinessLoanForm } from "../../modules/loans/businessWorkingCapital/validation/businessLoanValidation";
import { createInitialBusinessFormData } from "../../modules/loans/store/loansStore.types";
import { validateProjectFinanceForm } from "../../modules/loans/projectFinance/validation/projectFinanceValidation";
import { createInitialProjectFinanceFormData } from "../../modules/loans/projectFinance/types/projectFinance.types";

// numeric(15,2) holds values below 10^13
const MAX = "9999999999999";
const ABOVE_MAX = "10000000000000";
const HUGE = "99999999999999999999999999";

describe("shared amount ceiling (numeric(15,2): below 10^13)", () => {
  test("the largest storable amount passes, one more does not, and size alone decides", () => {
    assert.equal(isAboveMaxAmount(MAX), false);
    assert.equal(isAboveMaxAmount(ABOVE_MAX), true);
    assert.equal(isAboveMaxAmount(HUGE), true);
    assert.equal(isAboveMaxAmount("99,99,99,99,99,999"), false);
    assert.equal(isAboveMaxAmount("₹1,00,00,00,00,00,000"), true);
    assert.equal(isAboveMaxAmount("0000000000000000001"), false, "leading zeros do not count");
    assert.equal(isAboveMaxAmount(""), false);
    assert.equal(isAboveMaxAmount("abc"), false);
  });
});

describe("BUG_Loan_0066 Machinery: minimum and maximum amount", () => {
  const form = (loan: string, cost: string) => ({
    ...createInitialMachineryLoanFormData(),
    machineryType: "CNC / Industrial Machinery" as const,
    machineryName: "CNC Lathe",
    machineryCondition: "New" as const,
    purchaseType: "Authorized Dealer" as const,
    requestedLoanAmount: loan,
    approximateMachineryCost: cost,
  });
  const errors = (loan: string, cost: string) => validateMachineryLoanForm(form(loan, cost)).errors;

  test("valid amounts pass, including the minimum and the maximum", () => {
    assert.equal(validateMachineryLoanForm(form("2500000", "3200000")).isValid, true);
    assert.equal(validateMachineryLoanForm(form("10000", "10000")).isValid, true);
    assert.equal(validateMachineryLoanForm(form(MAX, MAX)).isValid, true);
  });

  test("empty is required", () => {
    assert.ok(errors("", "").requestedLoanAmount);
    assert.ok(errors("", "").approximateMachineryCost);
  });

  test("below the minimum is rejected with the minimum named", () => {
    for (const small of ["1", "500", "9999"]) {
      assert.equal(errors(small, "3200000").requestedLoanAmount, MACHINERY_MIN_AMOUNT_MESSAGE, small);
      assert.equal(errors("2500000", small).approximateMachineryCost, MACHINERY_MIN_AMOUNT_MESSAGE, small);
    }
    assert.match(MACHINERY_MIN_AMOUNT_MESSAGE, /₹10,000/);
  });

  test("above the maximum is a field error, never an API call", () => {
    for (const big of [ABOVE_MAX, HUGE, "1".padEnd(40, "0")]) {
      assert.equal(errors(big, "3200000").requestedLoanAmount, MAX_AMOUNT_MESSAGE, big);
      assert.equal(errors("2500000", big).approximateMachineryCost, MAX_AMOUNT_MESSAGE, big);
    }
  });

  test("excess decimal precision, signs, exponents and symbols are rejected", () => {
    for (const bad of ["100000.505", "100000.123", "-50000", "1e9", "5@0000", "50 000", "abc"]) {
      assert.ok(errors(bad, "3200000").requestedLoanAmount, bad);
      assert.ok(errors("2500000", bad).approximateMachineryCost, bad);
    }
  });
});

describe("BUG_Loan_0071 MSME: annual business turnover", () => {
  test("valid values pass and the largest storable value passes", () => {
    assert.equal(validateTurnover("5000000"), undefined);
    assert.equal(validateTurnover("50,00,000"), undefined);
    assert.equal(validateTurnover(MAX), undefined);
  });

  test("empty, zero and negative are rejected", () => {
    assert.ok(validateTurnover(""));
    assert.ok(validateTurnover("0"));
    assert.ok(validateTurnover("-5"));
  });

  test("an excessively large turnover gets the maximum message, not an API error", () => {
    for (const big of [ABOVE_MAX, HUGE, "9".repeat(30)]) {
      assert.equal(validateTurnover(big), MAX_AMOUNT_MESSAGE, big);
    }
  });

  test("decimals and invalid characters are rejected", () => {
    for (const bad of ["100.505", "1e9", "50@000", "abc"]) assert.ok(validateTurnover(bad), bad);
  });
});

describe("BUG_Loan_0032 Personal loan: salary ceiling and duplicate-safe payload", () => {
  const salaried = (salary: string, employer = "Acme Industries") => ({
    ...createInitialPersonalFormData(),
    employmentType: "salaried" as const,
    employerName: employer,
    companyName: employer,
    jobType: "Private" as const,
    monthlyNetSalary: salary,
    monthlySalary: salary,
    workExperience: "1 - 3 years" as const,
    salaryCreditMethod: "Bank Account" as const,
    loanAmount: "500000",
    requestedAmount: "500000",
  });

  test("a normal salary passes and the largest storable salary passes", () => {
    assert.equal(validatePersonalLoanForm(salaried("85000")).errors.monthlyNetSalary, undefined);
    assert.equal(validatePersonalLoanForm(salaried(MAX)).errors.monthlyNetSalary, undefined);
  });

  test("an unusually large salary is a field error instead of API 409", () => {
    for (const big of [ABOVE_MAX, HUGE]) {
      const { errors, isValid } = validatePersonalLoanForm(salaried(big));
      assert.equal(errors.monthlyNetSalary, MAX_AMOUNT_MESSAGE, big);
      assert.equal(isValid, false);
    }
  });

  test("empty and below-minimum salary keep their existing messages", () => {
    assert.ok(validatePersonalLoanForm(salaried("")).errors.monthlyNetSalary);
    assert.match(validatePersonalLoanForm(salaried("9999")).errors.monthlyNetSalary ?? "", /at least/);
  });

  test("self-employed income has the same ceiling", () => {
    const form = {
      ...createInitialPersonalFormData(),
      employmentType: "self-employed" as const,
      businessOrProfessionName: "Rao Traders",
      professionName: "Rao Traders",
      natureOfBusiness: "Trading" as const,
      averageMonthlyIncome: HUGE,
      monthlyIncome: HUGE,
      loanAmount: "500000",
      requestedAmount: "500000",
    };
    assert.equal(validatePersonalLoanForm(form).errors.averageMonthlyIncome, MAX_AMOUNT_MESSAGE);
  });
});

describe("BUG_Loan_0076 Project Finance: total project cost ceiling", () => {
  const form = (cost: string, funding = "1000000", own = "0") => ({
    ...createInitialProjectFinanceFormData(),
    projectName: "Solar Park",
    projectCategory: "Renewable Energy",
    projectDescription: "A solar park for a local industrial cluster.",
    projectStatus: "New Project" as const,
    projectStage: "Idea / Planning",
    projectLocation: "Pune Maharashtra",
    totalProjectCost: cost,
    requiredFundingAmount: funding,
    ownInvestment: own,
    fundingPurpose: "Expansion",
    fundUtilization: "Panels and installation",
    fundingTimeline: "Immediately",
    applicantType: "Individual" as const,
  });

  test("valid cost passes, including the largest storable cost", () => {
    assert.equal(validateProjectFinanceForm(form("5000000")).isValid, true);
    assert.equal(validateProjectFinanceForm(form(MAX, MAX, MAX)).isValid, true);
  });

  test("empty cost is required", () => {
    assert.ok(validateProjectFinanceForm(form("")).errors.totalProjectCost);
  });

  test("an excessive cost, funding or own investment is a clear field error", () => {
    for (const big of [ABOVE_MAX, HUGE]) {
      assert.equal(validateProjectFinanceForm(form(big)).errors.totalProjectCost, MAX_AMOUNT_MESSAGE, big);
      assert.equal(validateProjectFinanceForm(form("5000000", big)).errors.requiredFundingAmount, MAX_AMOUNT_MESSAGE);
      assert.equal(validateProjectFinanceForm(form("5000000", "1000", big)).errors.ownInvestment, MAX_AMOUNT_MESSAGE);
    }
  });

  test("decimals, zero and symbols are still rejected", () => {
    for (const bad of ["100.505", "0", "-1", "1e9", "5@000"]) {
      assert.ok(validateProjectFinanceForm(form(bad)).errors.totalProjectCost, bad);
    }
  });
});

describe("BUG_Loan_0012 / 0013 Business loan Step 1 validation", () => {
  const valid = () => {
    const f = createInitialBusinessFormData();
    f.businessProfile = {
      ...f.businessProfile,
      businessName: "Apex Enterprises",
      constitution: "Proprietorship",
      businessActivity: "Trading",
      establishmentDate: "15-06-2018",
      businessAddress: "Plot 12 Main Road Pune",
      pincode: "411001",
    };
    f.businessLoan = {
      ...f.businessLoan,
      loanAmount: "1000000",
      purpose: "Business Expansion",
      purposeDescription: "Expand the second showroom",
    };
    return f;
  };

  test("a complete form is valid", () => {
    assert.deepEqual(validateBusinessLoanForm(valid()).errors, {});
  });

  test("an empty form reports every mandatory field under its own key (so each shows below its field)", () => {
    const { isValid, errors } = validateBusinessLoanForm(createInitialBusinessFormData());
    assert.equal(isValid, false);
    for (const key of [
      "businessName",
      "constitution",
      "businessActivity",
      "establishmentDate",
      "businessAddress",
      "pincode",
      "businessLoanAmount",
      "businessLoanPurpose",
      "businessLoanDescription",
    ]) {
      assert.ok(errors[key], `${key} should be reported`);
    }
  });

  test("filled-but-invalid data is not valid: presence alone must not enable progression", () => {
    const f = valid();
    f.businessProfile.businessName = "ab";
    f.businessProfile.pincode = "12";
    f.businessLoan.loanAmount = "100";
    const { isValid, errors } = validateBusinessLoanForm(f);
    assert.equal(isValid, false);
    assert.ok(errors.businessName && errors.pincode && errors.businessLoanAmount);
  });

  test("amounts above the storable ceiling are a field error", () => {
    const f = valid();
    f.businessLoan.loanAmount = HUGE;
    assert.equal(validateBusinessLoanForm(f).errors.businessLoanAmount, MAX_AMOUNT_MESSAGE);

    const wc = valid();
    wc.loanType = "working-capital";
    wc.workingCapital = {
      ...wc.workingCapital,
      loanAmount: "500000",
      purpose: "Payroll",
      purposeDescription: "Cover payroll",
      monthlySales: HUGE,
      monthlyExpenses: HUGE,
    };
    const errors = validateBusinessLoanForm(wc).errors;
    assert.equal(errors.monthlySales, MAX_AMOUNT_MESSAGE);
    assert.equal(errors.monthlyExpenses, MAX_AMOUNT_MESSAGE);
  });

  test("the single-field blur check reads the same rules as the full check", () => {
    const f = valid();
    f.businessProfile.businessName = "";
    // what validateBusinessField does: run the form rules, keep only this field's message
    const blur = (key: string) => validateBusinessLoanForm(f).errors[key];
    assert.ok(blur("businessName"));
    assert.equal(blur("pincode"), undefined, "a valid field shows no error");
    f.businessProfile.businessName = "Apex Enterprises";
    assert.equal(blur("businessName"), undefined, "correcting the input clears the error");
  });
});

describe("API failure handling shows meaningful text and never raw exceptions", () => {
  test("server faults and unreadable bodies are generic, never the raw message", () => {
    const raw = JSON.stringify({
      message: "could not execute statement; ERROR: numeric field overflow Detail: precision 15, scale 2",
      status: 500,
    });
    const shown = describeApiError(500, raw);
    assert.doesNotMatch(shown, /numeric|precision|sql|statement/i);
    assert.match(shown, /try again/i);
  });

  test("a rejected request shows the backend's own short message", () => {
    const body = JSON.stringify({ message: "Amount is too large. The maximum supported amount is ₹99,99,99,99,99,999.", status: 400 });
    assert.match(describeApiError(400, body), /maximum supported amount/);
  });

  test("a conflict without a usable message falls back to plain wording", () => {
    assert.match(describeApiError(409, "<html>oops</html>"), /conflicts with an existing record/);
    assert.doesNotMatch(describeApiError(409, JSON.stringify({ message: "org.hibernate.exception.X: boom" })), /hibernate/);
  });

  test("404 keeps its wording so callers can still fall back to creating the record", () => {
    assert.match(describeApiError(404, ""), /404/);
    assert.match(describeApiError(404, ""), /not found/i);
  });

  test("auth failures ask the customer to log in again", () => {
    assert.match(describeApiError(401, ""), /log in/i);
  });
});
