/**
 * Revised ITR — Complete Step 3 Field Validation for All Three Revision Reasons
 *
 * Comprehensive tests for:
 * 1. Missed Income Scenario (Salary/Business, Taxable, Other Income bounds, 2 decimals, Indian commas, required fields)
 * 2. Wrong Deduction Scenario (80C: 1.5L, 80D: 1L, Home Loan: 2L exact bounds, no clamping/snapping, at least one deduction)
 * 3. Incorrect Bank Details Scenario (Bank Account: 9-18 digits only, no decimals/commas, not all zeros; IFSC: 11-char regex, auto-uppercase)
 * 4. Decimal & Real-time Keystroke/Paste Validation (trailing dot preservation, 3rd decimal rejection, integer paise math)
 * 5. Backend Payload Cleanliness (raw numeric strings without formatting, proper nullification)
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  validateSingleField,
  validateAllRevisedFields,
  buildIsolatedPayload,
  REVISED_FIELD_RULES,
} from "../../modules/itr/revisedItr/utils/revisedFieldValidation";
import {
  validateAmountInput,
  parsePaise,
  formatIndianAmount,
  parseIndianAmount,
} from "@/shared/formatters/currencyFormatter";

describe("Revised ITR Step 3 Validation — Complete Multi-Scenario Test Suite", () => {
  // ─── 1. Income Correction — Missed Income ───────────────────────────────────
  describe("Scenario 1: Missed Income / Income Correction", () => {
    it("enforces Salary / Business Income requirements", () => {
      // Required
      const errEmpty = validateSingleField("salaryBusinessIncome", "", "missed_income");
      assert.strictEqual(errEmpty, "Salary / Business income is required.");

      // Valid amounts
      const errValid = validateSingleField("salaryBusinessIncome", "850000", "missed_income");
      assert.strictEqual(errValid, undefined);

      const errDecimals = validateSingleField("salaryBusinessIncome", "850000.50", "missed_income");
      assert.strictEqual(errDecimals, undefined);

      // Exceeds business maximum (₹10 Crores)
      const errExcess = validateSingleField("salaryBusinessIncome", "100000001", "missed_income");
      assert.ok(errExcess && errExcess.includes("cannot exceed ₹10,00,00,000"));

      // Real-time input validation
      const config = REVISED_FIELD_RULES.missed_income.salaryBusinessIncome!;
      const validTyping = validateAmountInput("8,50,000.75", {
        maxAmount: config.maxAmount,
        allowDecimals: config.allowDecimals,
        maxDecimals: config.maxDecimals,
      });
      assert.strictEqual(validTyping.isValid, true);
      assert.strictEqual(validTyping.raw, "850000.75");
    });

    it("enforces Taxable Income requirements", () => {
      // Required
      const errEmpty = validateSingleField("taxableIncome", "", "missed_income");
      assert.strictEqual(errEmpty, "Taxable income is required.");

      // 0 is valid for taxable income
      const errZero = validateSingleField("taxableIncome", "0", "missed_income");
      assert.strictEqual(errZero, undefined);

      // Valid amount
      const errValid = validateSingleField("taxableIncome", "720000", "missed_income");
      assert.strictEqual(errValid, undefined);

      // Exceeds maximum (₹10 Crores)
      const errExcess = validateSingleField("taxableIncome", "100000001", "missed_income");
      assert.ok(errExcess && errExcess.includes("cannot exceed ₹10,00,00,000"));
    });

    it("enforces Other Income requirements as a mandatory field with cap", () => {
      // Required
      const errEmpty = validateSingleField("otherIncome", "", "missed_income");
      assert.strictEqual(errEmpty, "Other income is required.");

      // Valid amount
      const errValid = validateSingleField("otherIncome", "50000.25", "missed_income");
      assert.strictEqual(errValid, undefined);

      // Exceeds maximum (₹5 Crores)
      const errExcess = validateSingleField("otherIncome", "50000001", "missed_income");
      assert.ok(errExcess && errExcess.includes("cannot exceed ₹5,00,00,000"));
    });

    it("validates all required fields for Missed Income before Continue", () => {
      const errMissing = validateAllRevisedFields({}, "missed_income");
      assert.ok(errMissing.salaryBusinessIncome);
      assert.ok(errMissing.taxableIncome);
      assert.ok(errMissing.otherIncome);

      const errComplete = validateAllRevisedFields(
        { salaryBusinessIncome: "1200000", taxableIncome: "1050000", otherIncome: "50000" },
        "missed_income"
      );
      assert.strictEqual(Object.keys(errComplete).length, 0);
    });
  });

  // ─── 2. Deduction Correction — Wrong Deduction ─────────────────────────────
  describe("Scenario 2: Wrong Deduction / Deduction Correction", () => {
    const config80C = REVISED_FIELD_RULES.wrong_deduction.sec80c!;
    const config80D = REVISED_FIELD_RULES.wrong_deduction.sec80d!;
    const configHL = REVISED_FIELD_RULES.wrong_deduction.homeLoanInterest!;

    it("strictly enforces Section 80C maximum of ₹1,50,000 with exact boundary checks", () => {
      // ₹1,49,999.99 – Allow
      const res1 = validateAmountInput("1,49,999.99", {
        maxAmount: config80C.maxAmount,
        allowDecimals: true,
        maxDecimals: 2,
      });
      assert.strictEqual(res1.isValid, true);
      assert.strictEqual(res1.raw, "149999.99");

      // ₹1,50,000.00 – Allow
      const res2 = validateAmountInput("1,50,000.00", {
        maxAmount: config80C.maxAmount,
        allowDecimals: true,
        maxDecimals: 2,
      });
      assert.strictEqual(res2.isValid, true);
      assert.strictEqual(res2.raw, "150000.00");

      // ₹1,50,000.01 – Reject
      const res3 = validateAmountInput("1,50,000.01", {
        maxAmount: config80C.maxAmount,
        allowDecimals: true,
        maxDecimals: 2,
      });
      assert.strictEqual(res3.isValid, false);
      assert.strictEqual(res3.reason, "exceeds_max");
    });

    it("does NOT snap or clamp values to maximum when typing exceeds limit", () => {
      // User entered 25,369 then pressed 4 -> 253694 exceeds 150000
      const res = validateAmountInput("25,3694", {
        maxAmount: 150000,
        allowDecimals: true,
        maxDecimals: 2,
      });
      assert.strictEqual(res.isValid, false);
      assert.strictEqual(res.reason, "exceeds_max");
      // The invalid input is rejected; it must NOT return "150000"
      assert.notStrictEqual(res.raw, "150000");
    });

    it("strictly enforces Section 80D maximum of ₹1,00,000 with exact boundary checks", () => {
      // ₹99,999.99 – Allow
      const res1 = validateAmountInput("99,999.99", {
        maxAmount: config80D.maxAmount,
        allowDecimals: true,
        maxDecimals: 2,
      });
      assert.strictEqual(res1.isValid, true);
      assert.strictEqual(res1.raw, "99999.99");

      // ₹1,00,000.00 – Allow
      const res2 = validateAmountInput("1,00,000.00", {
        maxAmount: config80D.maxAmount,
        allowDecimals: true,
        maxDecimals: 2,
      });
      assert.strictEqual(res2.isValid, true);
      assert.strictEqual(res2.raw, "100000.00");

      // ₹1,00,000.01 – Reject
      const res3 = validateAmountInput("1,00,000.01", {
        maxAmount: config80D.maxAmount,
        allowDecimals: true,
        maxDecimals: 2,
      });
      assert.strictEqual(res3.isValid, false);
      assert.strictEqual(res3.reason, "exceeds_max");
    });

    it("strictly enforces Home Loan Interest maximum of ₹2,00,000 with exact boundary checks", () => {
      // ₹1,99,999.99 – Allow
      const res1 = validateAmountInput("1,99,999.99", {
        maxAmount: configHL.maxAmount,
        allowDecimals: true,
        maxDecimals: 2,
      });
      assert.strictEqual(res1.isValid, true);
      assert.strictEqual(res1.raw, "199999.99");

      // ₹2,00,000.00 – Allow
      const res2 = validateAmountInput("2,00,000.00", {
        maxAmount: configHL.maxAmount,
        allowDecimals: true,
        maxDecimals: 2,
      });
      assert.strictEqual(res2.isValid, true);
      assert.strictEqual(res2.raw, "200000.00");

      // ₹2,00,000.01 – Reject
      const res3 = validateAmountInput("2,00,000.01", {
        maxAmount: configHL.maxAmount,
        allowDecimals: true,
        maxDecimals: 2,
      });
      assert.strictEqual(res3.isValid, false);
      assert.strictEqual(res3.reason, "exceeds_max");
    });

    it("requires all deduction fields and taxable income before Continue", () => {
      // Missing fields
      const errNone = validateAllRevisedFields({}, "wrong_deduction");
      assert.ok(errNone.sec80c);
      assert.ok(errNone.sec80d);
      assert.ok(errNone.homeLoanInterest);
      assert.ok(errNone.taxableIncome);

      // Valid all deductions & taxable income
      const errValid = validateAllRevisedFields(
        {
          sec80c: "150000",
          sec80d: "50000",
          homeLoanInterest: "180000",
          taxableIncome: "500000",
        },
        "wrong_deduction"
      );
      assert.strictEqual(Object.keys(errValid).length, 0);
    });

    it("requires all fields as mandatory when revision reason is 'other'", () => {
      const errOther = validateAllRevisedFields({}, "other");
      assert.ok(errOther.salaryBusinessIncome);
      assert.ok(errOther.otherIncome);
      assert.ok(errOther.taxableIncome);
      assert.ok(errOther.sec80c);
      assert.ok(errOther.sec80d);
      assert.ok(errOther.homeLoanInterest);
      assert.ok(errOther.bankAccount);
      assert.ok(errOther.ifsc);

      const errValid = validateAllRevisedFields(
        {
          salaryBusinessIncome: "1000000",
          otherIncome: "50000",
          taxableIncome: "850000",
          sec80c: "150000",
          sec80d: "50000",
          homeLoanInterest: "180000",
          bankAccount: "123456789012",
          ifsc: "SBIN0001234",
        },
        "other"
      );
      assert.strictEqual(Object.keys(errValid).length, 0);
    });
  });

  // ─── 3. Bank Details Correction — Incorrect Bank Details ────────────────────
  describe("Scenario 3: Incorrect Bank Details / Bank Details Correction", () => {
    it("validates Bank Account Number strictly (9–18 digits only)", () => {
      // Required
      const errEmpty = validateSingleField("bankAccount", "", "incorrect_bank");
      assert.strictEqual(errEmpty, "Bank account for refund is required.");

      // Too short (< 9 digits)
      const errShort = validateSingleField("bankAccount", "12345678", "incorrect_bank");
      assert.ok(errShort && errShort.includes("between 9 and 18 digits"));

      // Exactly 9 digits
      const errMin = validateSingleField("bankAccount", "123456789", "incorrect_bank");
      assert.strictEqual(errMin, undefined);

      // Exactly 18 digits
      const errMax = validateSingleField("bankAccount", "123456789012345678", "incorrect_bank");
      assert.strictEqual(errMax, undefined);

      // Too long (> 18 digits)
      const errLong = validateSingleField("bankAccount", "1234567890123456789", "incorrect_bank");
      assert.ok(errLong && errLong.includes("between 9 and 18 digits"));

      // Rejects non-digits (letters / special characters)
      const errAlpha = validateSingleField("bankAccount", "12345678A9", "incorrect_bank");
      assert.strictEqual(errAlpha, "Bank account must contain digits only.");

      // Rejects decimals or commas
      const errDecimal = validateSingleField("bankAccount", "12345678.90", "incorrect_bank");
      assert.strictEqual(errDecimal, "Bank account must contain digits only.");

      // Rejects all zeros
      const errZeros = validateSingleField("bankAccount", "000000000", "incorrect_bank");
      assert.strictEqual(errZeros, "Bank account cannot be all zeros.");
    });

    it("validates IFSC Code strictly (11-char pattern: 4 letters, 0, 6 alphanumeric)", () => {
      // Required
      const errEmpty = validateSingleField("ifsc", "", "incorrect_bank");
      assert.strictEqual(errEmpty, "IFSC Code is required.");

      // Valid IFSC
      const errValid = validateSingleField("ifsc", "SBIN0001234", "incorrect_bank");
      assert.strictEqual(errValid, undefined);

      // Valid IFSC lowercase auto-converted
      const errValidLower = validateSingleField("ifsc", "sbin0001234", "incorrect_bank");
      assert.strictEqual(errValidLower, undefined);

      // Invalid 5th character (must be '0')
      const errNonZero5th = validateSingleField("ifsc", "SBIN1001234", "incorrect_bank");
      assert.ok(errNonZero5th && errNonZero5th.includes("valid 11-character IFSC"));

      // Invalid length (< 11 chars)
      const errTooShort = validateSingleField("ifsc", "SBIN000123", "incorrect_bank");
      assert.ok(errTooShort && errTooShort.includes("valid 11-character IFSC"));

      // Invalid length (> 11 chars)
      const errTooLong = validateSingleField("ifsc", "SBIN00012345", "incorrect_bank");
      assert.ok(errTooLong && errTooLong.includes("valid 11-character IFSC"));

      // Invalid prefix (first 4 must be letters)
      const errNumPrefix = validateSingleField("ifsc", "12340001234", "incorrect_bank");
      assert.ok(errNumPrefix && errNumPrefix.includes("valid 11-character IFSC"));
    });

    it("validates both bank details before Continue", () => {
      const errMissing = validateAllRevisedFields({}, "incorrect_bank");
      assert.ok(errMissing.bankAccount);
      assert.ok(errMissing.ifsc);

      const errValid = validateAllRevisedFields(
        { bankAccount: "9876543210123", ifsc: "HDFC0000123" },
        "incorrect_bank"
      );
      assert.strictEqual(Object.keys(errValid).length, 0);
    });
  });

  // ─── 4. Decimal & Keystroke Real-Time Mechanics ─────────────────────────────
  describe("Decimal & Keystroke Real-Time Mechanics", () => {
    it("preserves trailing decimal while typing", () => {
      const res = validateAmountInput("1,250.", {
        allowDecimals: true,
        maxDecimals: 2,
      });
      assert.strictEqual(res.isValid, true);
      assert.strictEqual(res.raw, "1250.");
      assert.strictEqual(formatIndianAmount(res.raw, true), "1,250.");
    });

    it("allows up to 2 decimal places and rejects a 3rd decimal place immediately", () => {
      // 1 decimal place
      const res1 = validateAmountInput("1,250.5", {
        allowDecimals: true,
        maxDecimals: 2,
      });
      assert.strictEqual(res1.isValid, true);
      assert.strictEqual(res1.raw, "1250.5");

      // 2 decimal places
      const res2 = validateAmountInput("1,250.50", {
        allowDecimals: true,
        maxDecimals: 2,
      });
      assert.strictEqual(res2.isValid, true);
      assert.strictEqual(res2.raw, "1250.50");

      // 3 decimal places -> REJECTED
      const res3 = validateAmountInput("1,250.500", {
        allowDecimals: true,
        maxDecimals: 2,
      });
      assert.strictEqual(res3.isValid, false);
      assert.strictEqual(res3.reason, "excess_decimals");
    });

    it("rejects multiple decimal points", () => {
      const res = validateAmountInput("1,250.50.", {
        allowDecimals: true,
      });
      assert.strictEqual(res.isValid, false);
      assert.strictEqual(res.reason, "multiple_decimals");
    });

    it("handles paise conversion without floating point drift", () => {
      // 150000.01 * 100 in float can produce 15000001.000000002
      // parsePaise must return exact integer 15000001
      assert.strictEqual(parsePaise("150000.01"), 15000001);
      assert.strictEqual(parsePaise("150000.00"), 15000000);
      assert.strictEqual(parsePaise("149999.99"), 14999999);
      assert.strictEqual(parsePaise("0.50"), 50);
      assert.strictEqual(parsePaise("0.05"), 5);
      assert.strictEqual(parsePaise("0"), 0);
    });

    it("formats integer part with Indian commas without affecting fractional decimals", () => {
      assert.strictEqual(formatIndianAmount("150000.50", true), "1,50,000.50");
      assert.strictEqual(formatIndianAmount("25369.25", true), "25,369.25");
      assert.strictEqual(formatIndianAmount("10000000.00", true), "1,00,00,000.00");
    });

    it("parses formatted input cleanly into raw numeric strings", () => {
      assert.strictEqual(parseIndianAmount("1,50,000.50", true), "150000.50");
      assert.strictEqual(parseIndianAmount("₹ 1,50,000.00", true), "150000.00");
      assert.strictEqual(parseIndianAmount("25,369", false), "25369");
    });
  });

  // ─── 5. Backend Payload Cleanliness ─────────────────────────────────────────
  describe("Backend Payload Cleanliness & Column Nullification", () => {
    it("submits raw numeric strings without commas for Missed Income and nulls other columns", () => {
      const payload = buildIsolatedPayload(
        "missed_income",
        {
          salaryBusinessIncome: "1250000.50",
          taxableIncome: "1100000",
          otherIncome: "50000",
          sec80c: "150000", // stale from prior step
          bankAccount: "123456789012", // stale from prior step
        },
        "RITR12345"
      );

      assert.strictEqual(payload.revisedItrId, "RITR12345");
      assert.strictEqual(payload.salaryBusinessIncome, "1250000.50");
      assert.strictEqual(payload.taxableIncome, "1100000");
      assert.strictEqual(payload.otherIncome, "50000");
      // Other scenario columns must be null
      assert.strictEqual(payload.deduction80C, null);
      assert.strictEqual(payload.deduction80D, null);
      assert.strictEqual(payload.homeLoanInterest, null);
      assert.strictEqual(payload.bankAccountForRefund, null);
      assert.strictEqual(payload.ifscCode, null);
    });

    it("submits raw numeric strings without commas for Wrong Deduction and nulls other columns", () => {
      const payload = buildIsolatedPayload(
        "wrong_deduction",
        {
          sec80c: "150000.00",
          sec80d: "75000",
          homeLoanInterest: "180000",
          taxableIncome: "650000",
          salaryBusinessIncome: "1250000", // stale
        },
        "RITR12345"
      );

      assert.strictEqual(payload.deduction80C, "150000.00");
      assert.strictEqual(payload.deduction80D, "75000");
      assert.strictEqual(payload.homeLoanInterest, "180000");
      assert.strictEqual(payload.taxableIncome, "650000");
      // Income and bank must be null
      assert.strictEqual(payload.salaryBusinessIncome, null);
      assert.strictEqual(payload.otherIncome, null);
      assert.strictEqual(payload.bankAccountForRefund, null);
      assert.strictEqual(payload.ifscCode, null);
    });

    it("submits clean bank account & IFSC for Incorrect Bank and nulls other columns", () => {
      const payload = buildIsolatedPayload(
        "incorrect_bank",
        {
          bankAccount: "9876543210123",
          ifsc: "SBIN0001234",
          sec80c: "150000", // stale
          salaryBusinessIncome: "1000000", // stale
        },
        "RITR12345"
      );

      assert.strictEqual(payload.bankAccountForRefund, "9876543210123");
      assert.strictEqual(payload.ifscCode, "SBIN0001234");
      // Income and deductions must be null
      assert.strictEqual(payload.salaryBusinessIncome, null);
      assert.strictEqual(payload.otherIncome, null);
      assert.strictEqual(payload.deduction80C, null);
      assert.strictEqual(payload.deduction80D, null);
      assert.strictEqual(payload.homeLoanInterest, null);
      assert.strictEqual(payload.taxableIncome, null);
    });
  });
});
