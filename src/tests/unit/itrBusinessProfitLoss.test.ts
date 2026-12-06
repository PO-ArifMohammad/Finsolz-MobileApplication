/**
 * ITR Step 2: Business / Profession has the same Profit / Loss outcome choice as Capital Gains.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const CR = String.fromCharCode(13);
const read = (rel: string) =>
  fs.readFileSync(new URL(`../../modules/itr/itr-filing/${rel}`, import.meta.url), "utf-8").split(CR).join("");

describe("Business profit / loss outcome", () => {
  const ui = read("components/Step2IncomeSources/components/Step2BusinessAndCapitalGains.tsx");
  const businessForm = ui.slice(ui.indexOf("export const BusinessIncomeForm"), ui.indexOf("interface CapitalGainsFormProps"));

  it("shows a mandatory Reporting Outcome selector with Profit and Loss options", () => {
    assert.ok(businessForm.includes("Reporting Outcome"));
    assert.ok(ui.includes("Business Profit") && ui.includes("Business Loss"));
    assert.ok(businessForm.includes("Declared Loss") && businessForm.includes("Declared Profit"));
    assert.ok(businessForm.includes("declaredLoss"));
  });

  it("validates the loss amount and only caps profit by turnover", () => {
    const v = read("components/Step2IncomeSources/utils/validateIncomeSources.ts");
    assert.ok(v.includes('profitOrLossType === "LOSS"') && v.includes("sources.business.declaredLoss"));
    assert.ok(v.includes("!isBusinessLoss && amount > turnover"));
  });

  it("sends a loss to the backend as a negative declared net profit", () => {
    const api = read("services/ItrApiService.ts");
    assert.ok(api.includes("`-${businessLossAmount}`"));
  });

  it("the tax calculator treats a loss as negative business income", () => {
    const calc = read("engine/itrTaxCalculator.ts");
    assert.ok(calc.includes("businessIncome = -parseNum(sources.business.declaredLoss)"));
  });

  it("the review screen shows the loss", () => {
    const review = read("components/Step5TaxSummaryReview/Step5IncomeBreakdownHelper.ts");
    assert.ok(review.includes('"Declared Loss"'));
  });
});
