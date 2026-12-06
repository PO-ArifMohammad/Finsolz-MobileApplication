/// <reference types="node" />
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import {
  DECIMAL_AMOUNT_FORMAT_MESSAGE,
  MAX_AMOUNT_MESSAGE,
  decimalAmountProblem,
  formatDecimalMoneyDisplay,
  normalizeDecimalMoneyInput,
  roundToPaise,
} from "../../modules/loans/utils/moneyInput";

const loansRoot = path.resolve(__dirname, "../../modules/loans");
const read = (p: string) => fs.readFileSync(path.join(loansRoot, p), "utf8");

describe("amounts accept at most two digits after the decimal point (e.g. 99.99)", () => {
  test("the reported case: 99.9999999 becomes 99.99 as it is typed", () => {
    assert.equal(normalizeDecimalMoneyInput("99.9999999"), "99.99");
    assert.equal(formatDecimalMoneyDisplay(normalizeDecimalMoneyInput("99.9999999")), "99.99");
  });

  test("typing character by character never shows more than two decimals", () => {
    let shown = "";
    for (const typed of "1234.56789".split("")) shown = normalizeDecimalMoneyInput(shown + typed);
    assert.equal(shown, "1234.56");
  });

  test("whole amounts, one decimal and two decimals are kept", () => {
    for (const ok of ["99", "99.5", "99.99", "0.5", "100000.00"]) {
      assert.equal(decimalAmountProblem(normalizeDecimalMoneyInput(ok)), null, ok);
    }
  });

  test("pasted text with more decimals, and any other junk, is never accepted as an amount", () => {
    for (const bad of ["99.999", "99.9999999", "1.2.3", "abc", "9e9", "-5", "50 000", "5@0", "99."]) {
      assert.equal(decimalAmountProblem(bad), DECIMAL_AMOUNT_FORMAT_MESSAGE, bad);
    }
  });

  test("empty, zero and over-large amounts have their own messages", () => {
    assert.equal(decimalAmountProblem(""), "Enter an amount");
    assert.equal(decimalAmountProblem("0"), "Enter an amount greater than zero");
    assert.equal(decimalAmountProblem("0.00"), "Enter an amount greater than zero");
    assert.equal(decimalAmountProblem("9999999999999.99"), null);
    assert.equal(decimalAmountProblem("10000000000000"), MAX_AMOUNT_MESSAGE);
    assert.equal(decimalAmountProblem("99999999999999999999.5"), MAX_AMOUNT_MESSAGE);
  });

  test("paise are sent exactly: no float noise, no rounding to whole rupees", () => {
    assert.equal(roundToPaise(0.1 + 0.2), 0.3);
    assert.equal(roundToPaise(1234.5), 1234.5);
    assert.equal(roundToPaise(99.99), 99.99);
  });
});

describe("every loan money field is wired for two decimals (nothing was missed)", () => {
  test("the shared money input caps decimals and offers a decimal keypad", () => {
    const field = read("components/MoneyInputField/MoneyInputField.tsx");
    assert.match(field, /normalizeDecimalMoneyInput/);
    assert.match(field, /formatDecimalMoneyDisplay/);
    assert.match(field, /decimal-pad/);
  });

  test("the Personal loan amount alone stays whole rupees, because the backend stores it that way", () => {
    assert.match(read("personalLoan/components/PersonalIncomeSections/PersonalLoanAmountCard.tsx"), /allowDecimals=\{false\}/);
    for (const f of ["PersonalSalariedSection.tsx", "PersonalSelfEmployedSection.tsx"]) {
      assert.doesNotMatch(read(`personalLoan/components/PersonalIncomeSections/${f}`), /allowDecimals=\{false\}/, f);
    }
  });

  test("Business term loan and working capital inputs cap decimals too", () => {
    for (const f of ["DynamicBusinessLoanSection", "DynamicWorkingCapitalSection"]) {
      const src = read(`businessWorkingCapital/components/${f}/${f}.tsx`);
      assert.match(src, /normalizeDecimalMoneyInput/, f);
      assert.match(src, /formatDecimalMoneyDisplay/, f);
      assert.doesNotMatch(src, /normalizeMoneyInput\(/, f);
    }
  });

  test("the home and property stores clean amounts with the decimal rule", () => {
    assert.match(read("homeLoan/store/homeLoanActions.ts"), /normalizeDecimalMoneyInput/);
    assert.match(read("property/store/propertyLoanActions.ts"), /normalizeDecimalMoneyInput/);
  });

  test("no loan validator still rejects paise as 'whole rupees' (apart from the Personal loan amount)", () => {
    for (const f of [
      "machinery/validation/machineryLoanValidation.ts",
      "vehicle/validation/vehicleLoanValidation.ts",
      "homeLoan/validation/homeLoanValidation.ts",
      "property/validation/propertyLoanValidation.ts",
      "msme/validation/msmeLoanValidation.ts",
      "projectFinance/validation/projectFinanceValidation.ts",
      "businessWorkingCapital/validation/businessLoanValidation.ts",
    ]) {
      assert.doesNotMatch(read(f), /whole rupees without paise|whole-rupee amount/i, f);
    }
  });

  test("the API services send paise instead of rounding them away", () => {
    const expectations: Record<string, RegExp[]> = {
      "services/machineryLoanApiService.ts": [/roundToPaise\(rawLoanAmount\)/, /roundToPaise\(rawCost\)/],
      "services/vehicleLoanApiService.ts": [/roundToPaise\(rawLoanAmount\)/, /roundToPaise\(rawVehiclePrice\)/],
      "services/homeLoanApiService.ts": [/roundToPaise\(rawLoanAmount\)/, /roundToPaise\(rawPropValue\)/],
      "services/propertyLoanApiService.ts": [/roundToPaise\(rawLoanAmount\)/],
      "services/msmeLoanApiService.ts": [/roundToPaise\(rawTurnover\)/],
    };
    for (const [file, patterns] of Object.entries(expectations)) {
      const src = read(file);
      for (const p of patterns) assert.match(src, p, `${file} ${p}`);
      assert.doesNotMatch(src, /Math\.round\((rawLoanAmount|rawCost|rawVehiclePrice|rawPropValue|rawTurnover)\)/, file);
    }
    // the personal loan amount is a whole number in the backend, so it is still rounded
    assert.match(read("services/personalLoanApiService.ts"), /Math\.round\(rawAmount\)/);
  });
});
