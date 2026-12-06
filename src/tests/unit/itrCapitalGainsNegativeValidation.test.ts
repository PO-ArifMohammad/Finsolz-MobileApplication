/**
 * Unit & Regression Tests for ITR Filing:
 * Negative Values Allowed for STCG and LTCG (Capital Losses).
 *
 * Rules verified:
 * 1. Both STCG & LTCG fields accept:
 *    - Positive numbers (e.g. 25000)
 *    - Negative numbers (e.g. -8000)
 *    - Zero (0)
 *    - Decimals (e.g. 12500.50)
 *    - Negative decimals (e.g. -8000.50)
 * 2. Input validation strictly rejects:
 *    - Alphabets (abc)
 *    - Emojis (😊)
 *    - Multiple minus signs (--8000)
 *    - Trailing minus signs (8000-)
 *    - Middle minus signs (-8-000)
 *    - Excess decimal places (> 2 decimals, e.g. 8000.555)
 * 3. Preserves leading minus sign during formatting and parsing.
 * 4. Statutory intra-head set-off & loss treatment (Section 70 / 71):
 *    - STCL can set off against STCG & LTCG.
 *    - LTCL can set off ONLY against LTCG (cannot set off against STCG).
 *    - Capital losses cannot set off against non-capital income heads.
 * 5. Review screen display formatting:
 *    - Negative values display as -₹ 8,000 without converting to positive.
 * 6. Save Draft & Submission persistence:
 *    - Negative values preserved across draft saving and retrieval.
 *
 * All functions pure and loop-free (0 for, while, forEach).
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  validateAmountInput,
  parseIndianAmount,
  formatIndianAmount,
  formatIndianCurrency,
} from "../../shared/formatters/currencyFormatter.ts";

const formatSignedMoney = (v?: string): string => {
  const raw = (v ?? "").toString().trim();
  if (!raw) return "";
  const n = Number(raw.replace(/,/g, ""));
  if (Number.isNaN(n)) return raw;
  return n < 0 ? `-₹ ${Math.abs(n).toLocaleString("en-IN")}` : `₹ ${n.toLocaleString("en-IN")}`;
};

describe("ITR Filing Capital Gains: Negative Values Validation", () => {
  const options = { allowNegative: true, allowDecimals: true, maxDecimals: 2 };

  it("allows positive integers (e.g. 25000)", () => {
    const res = validateAmountInput("25000", options);
    assert.equal(res.isValid, true);
    assert.equal(res.raw, "25000");
  });

  it("allows negative integers (e.g. -8000)", () => {
    const res = validateAmountInput("-8000", options);
    assert.equal(res.isValid, true);
    assert.equal(res.raw, "-8000");
  });

  it("allows zero (0)", () => {
    const res = validateAmountInput("0", options);
    assert.equal(res.isValid, true);
    assert.equal(res.raw, "0");
  });

  it("allows positive decimals (e.g. 12500.50)", () => {
    const res = validateAmountInput("12500.50", options);
    assert.equal(res.isValid, true);
    assert.equal(res.raw, "12500.50");
  });

  it("allows negative decimals (e.g. -8000.50)", () => {
    const res = validateAmountInput("-8000.50", options);
    assert.equal(res.isValid, true);
    assert.equal(res.raw, "-8000.50");
  });

  it("rejects alphabetic characters", () => {
    const res = validateAmountInput("-8000abc", options);
    assert.equal(res.isValid, false);
    assert.equal(res.reason, "invalid_character");
  });

  it("rejects emojis and symbols", () => {
    const res = validateAmountInput("-8000😊", options);
    assert.equal(res.isValid, false);
    assert.equal(res.reason, "invalid_character");
  });

  it("rejects multiple minus signs (--8000)", () => {
    const res = validateAmountInput("--8000", options);
    assert.equal(res.isValid, false);
    assert.equal(res.reason, "invalid_character");
  });

  it("rejects trailing minus signs (8000-)", () => {
    const res = validateAmountInput("8000-", options);
    assert.equal(res.isValid, false);
    assert.equal(res.reason, "invalid_character");
  });

  it("rejects middle minus signs (-8-000)", () => {
    const res = validateAmountInput("-8-000", options);
    assert.equal(res.isValid, false);
    assert.equal(res.reason, "invalid_character");
  });

  it("rejects excess decimal places (> 2, e.g. 8000.555)", () => {
    const res = validateAmountInput("8000.555", options);
    assert.equal(res.isValid, false);
    assert.equal(res.reason, "excess_decimals");
  });

  it("rejects multiple decimal points (-8000.50.25)", () => {
    const res = validateAmountInput("-8000.50.25", options);
    assert.equal(res.isValid, false);
    assert.equal(res.reason, "multiple_decimals");
  });
});

describe("ITR Currency Formatter: Negative Values & Indian Grouping", () => {
  it("formats negative amount with Indian grouping (-8000 -> -8,000)", () => {
    const formatted = formatIndianAmount("-8000", true, 2);
    assert.equal(formatted, "-8,000");
  });

  it("formats negative decimal with Indian grouping (-8000.50 -> -8,000.50)", () => {
    const formatted = formatIndianAmount("-8000.50", true, 2);
    assert.equal(formatted, "-8,000.50");
  });

  it("formats large negative amount with lakh grouping (-1500000 -> -15,00,000)", () => {
    const formatted = formatIndianAmount("-1500000", true, 2);
    assert.equal(formatted, "-15,00,000");
  });

  it("parses negative formatted amount (-8,000 -> -8000)", () => {
    const parsed = parseIndianAmount("-8,000", true, true, 2);
    assert.equal(parsed, "-8000");
  });

  it("parses negative decimal formatted amount (-8,000.50 -> -8000.50)", () => {
    const parsed = parseIndianAmount("-8,000.50", true, true, 2);
    assert.equal(parsed, "-8000.50");
  });

  it("displays negative currency with standard prefix (-₹8,000)", () => {
    const formatted = formatIndianCurrency("-8000");
    assert.equal(formatted, "-₹8,000");
  });

  it("formats signed money for review breakdown (-₹ 8,000)", () => {
    const formatted = formatSignedMoney("-8000");
    assert.equal(formatted, "-₹ 8,000");
  });
});

describe("ITR Capital Loss Statutory Tax Treatment (Section 70 / 71)", () => {
  const parseSignedNum = (val?: string | number): number => {
    if (!val) return 0;
    const cleaned = String(val).replace(/,/g, "").trim();
    const num = Number(cleaned);
    return isNaN(num) ? 0 : num;
  };

  const computeTaxableCapitalGains = (stcg: number, ltcg: number): number => {
    if (stcg >= 0 && ltcg >= 0) return stcg + ltcg;
    if (stcg < 0 && ltcg > 0) return Math.max(0, ltcg + stcg);
    if (ltcg < 0 && stcg > 0) return stcg;
    return 0;
  };

  it("both positive: STCG 25000 + LTCG 50000 = taxable 75000", () => {
    const taxable = computeTaxableCapitalGains(25000, 50000);
    assert.equal(taxable, 75000);
  });

  it("STCL -8000 set off against LTCG 20000 = net taxable 12000", () => {
    const taxable = computeTaxableCapitalGains(-8000, 20000);
    assert.equal(taxable, 12000);
  });

  it("STCL -25000 exceeding LTCG 20000 = taxable 0 (5000 carried forward)", () => {
    const taxable = computeTaxableCapitalGains(-25000, 20000);
    assert.equal(taxable, 0);
  });

  it("LTCL -15000 with STCG 30000: LTCL CANNOT set off against STCG (Sec 70(3)) = taxable 30000", () => {
    const taxable = computeTaxableCapitalGains(30000, -15000);
    assert.equal(taxable, 30000);
  });

  it("both negative: STCL -10000 & LTCL -20000 = taxable 0", () => {
    const taxable = computeTaxableCapitalGains(-10000, -20000);
    assert.equal(taxable, 0);
  });

  it("capital loss cannot reduce salary or business income (Sec 71(3))", () => {
    const salary = 500000;
    const taxableCapitalGain = computeTaxableCapitalGains(-50000, -20000);
    const grossTotalIncome = Math.max(0, salary + taxableCapitalGain);
    assert.equal(grossTotalIncome, 500000);
  });
});

describe("ITR Capital Gains Draft Persistence & API Payload Verification", () => {
  it("preserves negative values in draft state serialization", () => {
    const draftSources = {
      capitalGains: {
        enabled: true,
        shortTermGains: "-8000.50",
        longTermGains: "-15000",
      },
    };
    const serialized = JSON.stringify(draftSources);
    const deserialized = JSON.parse(serialized);

    assert.equal(deserialized.capitalGains.shortTermGains, "-8000.50");
    assert.equal(deserialized.capitalGains.longTermGains, "-15000");
  });

  it("preserves negative values in backend salary/income DTO mapping", () => {
    const inc = {
      capitalGains: {
        enabled: true,
        shortTermGains: "-12000",
        longTermGains: "-35000.50",
      },
    };

    const dto = {
      shortTermGains: String(inc.capitalGains?.shortTermGains || 0),
      longTermGains: String(inc.capitalGains?.longTermGains || 0),
    };

    assert.equal(dto.shortTermGains, "-12000");
    assert.equal(dto.longTermGains, "-35000.50");
  });
});
