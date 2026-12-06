/// <reference types="node" />
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  DECIMAL_AMOUNT_FORMAT_MESSAGE,
  MAX_AMOUNT_MESSAGE,
  formatDecimalMoneyDisplay,
  normalizeDecimalMoneyInput,
  parseDecimalAmount,
} from "../../modules/loans/utils/moneyInput";
import {
  DESCRIPTION_PUNCTUATION,
  SHORT_TEXT_PUNCTUATION,
  sanitizeFreeText,
} from "../../modules/loans/utils/textInput";
import { validateBusinessLoanForm } from "../../modules/loans/businessWorkingCapital/validation/businessLoanValidation";
import { createInitialBusinessFormData } from "../../modules/loans/store/loansStore.types";

const termLoan = (overrides: Partial<ReturnType<typeof createInitialBusinessFormData>["businessLoan"]> = {}) => {
  const form = createInitialBusinessFormData();
  form.businessProfile = {
    ...form.businessProfile,
    businessName: "Apex Enterprises",
    constitution: "Proprietorship",
    businessActivity: "Trading",
    establishmentDate: "15-06-2018",
    businessAddress: "Plot 12 Main Road Pune",
    pincode: "411001",
  };
  form.businessLoan = {
    ...form.businessLoan,
    loanAmount: "1000000",
    purpose: "Business Expansion",
    purposeDescription: "Expand the second showroom",
    ...overrides,
  };
  return form;
};
const errorsFor = (o = {}) => validateBusinessLoanForm(termLoan(o)).errors;

describe("BUG_Loan_0009 / 0014: amounts take at most two decimal places", () => {
  test("typing or pasting extra decimals drops them instead of accepting them", () => {
    assert.equal(normalizeDecimalMoneyInput("9.5558283"), "9.55");
    assert.equal(normalizeDecimalMoneyInput("150000.5678"), "150000.56");
    assert.equal(normalizeDecimalMoneyInput("1,50,000.999"), "150000.99");
  });

  test("normal input keeps its value while typing", () => {
    assert.equal(normalizeDecimalMoneyInput(""), "");
    assert.equal(normalizeDecimalMoneyInput("150000"), "150000");
    assert.equal(normalizeDecimalMoneyInput("1,50,000"), "150000");
    assert.equal(normalizeDecimalMoneyInput("9."), "9.");
    assert.equal(normalizeDecimalMoneyInput("9.5"), "9.5");
    assert.equal(normalizeDecimalMoneyInput(".5"), "0.5");
    assert.equal(normalizeDecimalMoneyInput("007"), "7");
    assert.equal(normalizeDecimalMoneyInput("₹ 25,000.50"), "25000.50");
  });

  test("anything that is not an amount is kept as typed so validation can explain it", () => {
    for (const bad of ["abc", "12a", "1e9", "-5", "1.2.3", "5@000", "😀"]) {
      assert.equal(normalizeDecimalMoneyInput(bad), bad, bad);
    }
  });

  test("parseDecimalAmount accepts whole rupees and up to two decimals only", () => {
    assert.equal(parseDecimalAmount("150000"), 150000);
    assert.equal(parseDecimalAmount("150000.5"), 150000.5);
    assert.equal(parseDecimalAmount("150000.50"), 150000.5);
    assert.equal(parseDecimalAmount("150000.505"), null);
    assert.equal(parseDecimalAmount("9."), null);
    assert.equal(parseDecimalAmount("abc"), null);
    assert.equal(parseDecimalAmount(""), null);
  });

  test("display groups the whole part the Indian way and keeps the paise", () => {
    assert.equal(formatDecimalMoneyDisplay("1000000"), "10,00,000");
    assert.equal(formatDecimalMoneyDisplay("1000000.5"), "10,00,000.5");
    assert.equal(formatDecimalMoneyDisplay("1000000.50"), "10,00,000.50");
    assert.equal(formatDecimalMoneyDisplay("9."), "9.");
    assert.equal(formatDecimalMoneyDisplay("0.5"), "0.5");
    assert.equal(formatDecimalMoneyDisplay(""), "");
    assert.equal(formatDecimalMoneyDisplay("abc"), "abc");
  });

  test("loan amount: two decimals are valid; more than two, or at the minimum boundary, behave", () => {
    assert.equal(errorsFor({ loanAmount: "25000.50" }).businessLoanAmount, undefined);
    assert.equal(errorsFor({ loanAmount: "25000" }).businessLoanAmount, undefined);
    assert.equal(errorsFor({ loanAmount: "24999.99" }).businessLoanAmount, "Minimum loan amount is ₹25,000");
    assert.equal(errorsFor({ loanAmount: "9.5558283" }).businessLoanAmount, DECIMAL_AMOUNT_FORMAT_MESSAGE);
  });

  test("project cost: two decimals are valid; more than two is rejected", () => {
    const base = { purpose: "Equipment Purchase" as const };
    assert.equal(errorsFor({ ...base, projectCost: "150000.56" }).businessLoanProjectCost, undefined);
    assert.equal(errorsFor({ ...base, projectCost: "150000.5678" }).businessLoanProjectCost, DECIMAL_AMOUNT_FORMAT_MESSAGE);
  });

  test("maximum, zero and empty", () => {
    assert.equal(errorsFor({ loanAmount: "9999999999999.99" }).businessLoanAmount, undefined);
    assert.equal(errorsFor({ loanAmount: "10000000000000" }).businessLoanAmount, MAX_AMOUNT_MESSAGE);
    assert.equal(errorsFor({ loanAmount: "10000000000000.5" }).businessLoanAmount, MAX_AMOUNT_MESSAGE);
    assert.match(errorsFor({ loanAmount: "0" }).businessLoanAmount ?? "", /greater than zero/);
    assert.equal(errorsFor({ loanAmount: "" }).businessLoanAmount, "Loan amount is required");
  });
});

describe("BUG_Loan_0015: a clear project cost message", () => {
  const withCost = (projectCost: string) => errorsFor({ purpose: "Equipment Purchase", projectCost });

  test("invalid or unsupported amounts get a message that explains the expected format", () => {
    for (const bad of ["abc", "1e9", "-5", "1.2.3", "5@000", "😀", "150000.5678", "50 000"]) {
      assert.equal(withCost(bad).businessLoanProjectCost, DECIMAL_AMOUNT_FORMAT_MESSAGE, bad);
    }
    assert.match(DECIMAL_AMOUNT_FORMAT_MESSAGE, /2 decimal places/);
    assert.match(DECIMAL_AMOUNT_FORMAT_MESSAGE, /150000/);
  });

  test("empty, zero and too-large each have their own message; a valid cost clears the error", () => {
    assert.match(withCost("").businessLoanProjectCost ?? "", /required/);
    assert.match(withCost("0").businessLoanProjectCost ?? "", /greater than zero/);
    assert.equal(withCost("99999999999999").businessLoanProjectCost, MAX_AMOUNT_MESSAGE);
    assert.equal(withCost("150000.50").businessLoanProjectCost, undefined, "correcting the value clears the error");
  });

  test("the project cost is only checked when the purpose needs it", () => {
    assert.equal(errorsFor({ purpose: "Inventory Purchase", projectCost: "abc" }).businessLoanProjectCost, undefined);
  });
});

describe("BUG_Loan_0010: Specify Loan Purpose", () => {
  const other = (purposeOther: string) => errorsFor({ purpose: "Other", purposeOther }).businessLoanPurposeOther;

  test("typing removes emoji and unsupported symbols and collapses spaces", () => {
    assert.equal(sanitizeFreeText("Tech 😀 upgrade", SHORT_TEXT_PUNCTUATION), "Tech upgrade");
    assert.equal(sanitizeFreeText("Tech @#$ upgrade", SHORT_TEXT_PUNCTUATION), "Tech upgrade");
    assert.equal(sanitizeFreeText("Tech      upgrade", SHORT_TEXT_PUNCTUATION), "Tech upgrade");
    assert.equal(sanitizeFreeText("   leading", SHORT_TEXT_PUNCTUATION), "leading");
    assert.equal(sanitizeFreeText("Branch Acquisition (Pune)", SHORT_TEXT_PUNCTUATION), "Branch Acquisition (Pune)");
    assert.equal(sanitizeFreeText("शाखा विस्तार", SHORT_TEXT_PUNCTUATION), "शाखा विस्तार");
  });

  test("valid answers pass", () => {
    for (const ok of ["Branch Acquisition", "Tech upgrade, Phase-2", "R&D lab (new)", "Abc", "शाखा विस्तार"]) {
      assert.equal(other(ok), undefined, ok);
    }
  });

  test("empty, a single character and too short are rejected", () => {
    assert.equal(other(""), "Please specify loan purpose");
    assert.equal(other("   "), "Please specify loan purpose");
    assert.match(other("A") ?? "", /at least 3 characters/);
    assert.match(other("ab") ?? "", /at least 3 characters/);
  });

  test("emoji and unsupported special characters are rejected even if they reach validation", () => {
    for (const bad of ["Tech 😀", "Tech @ upgrade", "Tech #1", "Tech <b>", "Tech*"]) {
      assert.match(other(bad) ?? "", /can only contain letters, numbers/, bad);
    }
  });

  test("unnecessary spaces and runs of symbols are rejected", () => {
    assert.match(other("Tech  upgrade") ?? "", /consecutive spaces/);
    assert.match(other("Tech--upgrade") ?? "", /consecutive symbols/);
    assert.match(other("Tech,, upgrade") ?? "", /consecutive symbols/);
    assert.match(other("---") ?? "", /consecutive symbols|include letters/);
    assert.match(other("1234") ?? "", /include letters/);
  });

  test("too long is rejected", () => {
    assert.match(other("a".repeat(61)) ?? "", /up to 60 characters/);
    assert.equal(other("a".repeat(60)), undefined);
  });
});

describe("BUG_Loan_0011: Brief Purpose Description", () => {
  const desc = (purposeDescription: string) => errorsFor({ purposeDescription }).businessLoanDescription;

  test("typing removes emoji and symbols but keeps sensible punctuation", () => {
    assert.equal(sanitizeFreeText("Expand 😀 showroom!!", DESCRIPTION_PUNCTUATION), "Expand showroom!!");
    assert.equal(sanitizeFreeText("Buy CNC machines (2 units): 50% advance.", DESCRIPTION_PUNCTUATION), "Buy CNC machines (2 units): 50% advance.");
    assert.equal(sanitizeFreeText("Plan <script>alert(1)</script>", DESCRIPTION_PUNCTUATION), "Plan scriptalert(1)/script");
    assert.equal(sanitizeFreeText("two   spaces", DESCRIPTION_PUNCTUATION), "two spaces");
  });

  test("valid descriptions with normal punctuation pass", () => {
    for (const ok of [
      "Expand the second showroom",
      "Buy CNC machines (2 units), 50% advance & balance on delivery.",
      "Working stock for Diwali season: more inventory needed",
      "Hello",
    ]) {
      assert.equal(desc(ok), undefined, ok);
    }
  });

  test("empty and too short are rejected", () => {
    assert.equal(desc(""), "Brief purpose description is required");
    assert.match(desc("a") ?? "", /at least 5 characters/);
    assert.match(desc("abcd") ?? "", /at least 5 characters/);
  });

  test("emoji and invalid character sequences are rejected", () => {
    assert.match(desc("Expand showroom 😀") ?? "", /can only contain letters, numbers/);
    assert.match(desc("Expand @#$ showroom") ?? "", /can only contain letters, numbers/);
    assert.match(desc("Expand showroom!!") ?? "", /consecutive symbols/);
    assert.match(desc("Expand showroom ,,, now") ?? "", /consecutive symbols/);
    assert.match(desc("Expand  showroom") ?? "", /consecutive spaces/);
    assert.match(desc("!!!!!!") ?? "", /consecutive symbols|include letters/);
    assert.match(desc("12345678") ?? "", /include letters/);
  });

  test("the length limit holds", () => {
    assert.equal(desc("a".repeat(300)), undefined);
    assert.match(desc("a".repeat(301)) ?? "", /up to 300 characters/);
  });
});

describe("Module 2 does not disturb the rest of the form", () => {
  test("a complete Business Term Loan with decimals and punctuation is valid", () => {
    const form = termLoan({
      loanAmount: "1250000.75",
      purpose: "Equipment Purchase",
      projectCost: "1500000.25",
      purposeDescription: "Buy CNC machines (2 units), 50% advance.",
    });
    assert.deepEqual(validateBusinessLoanForm(form).errors, {});
  });

  test("a whole-rupee amount, as before, is still valid", () => {
    assert.deepEqual(validateBusinessLoanForm(termLoan()).errors, {});
  });

  test("working capital amounts also take up to two decimals, no more", () => {
    const form = termLoan();
    form.loanType = "working-capital";
    form.workingCapital = {
      ...form.workingCapital,
      loanAmount: "500000.5",
      purpose: "Payroll",
      purposeDescription: "Cover payroll",
      monthlySales: "800000.25",
      monthlyExpenses: "500000",
    };
    assert.equal(validateBusinessLoanForm(form).errors.workingCapitalAmount, undefined);
    form.workingCapital.loanAmount = "500000.505";
    assert.equal(validateBusinessLoanForm(form).errors.workingCapitalAmount, DECIMAL_AMOUNT_FORMAT_MESSAGE);
  });
});
