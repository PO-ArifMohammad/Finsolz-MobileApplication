import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  validateGstinFull,
  validateGstinLive,
  isValidGstin,
} from "../../modules/gst/utils/gstValidation";
import { validateGstin as sharedValidateGstin } from "../../shared/validators/gstValidators";
import { validateGstinInput } from "../../modules/gst/gst-amendment/utils/gstAmendmentValidation";
import { validateGstin as filingValidateGstin } from "../../modules/gst/gst-filing/utils/gstFilingValidation";
import { validateComplianceForm, ComplianceFormData } from "../../modules/gst/validation/complianceSchema";

// Structurally valid GSTINs with various 15th characters (proving checksum is NOT validated):
const STRUCTURALLY_VALID_GSTINS = [
  "27AAPFU0939F1ZV", // Valid structure (P = individual, 14th = Z, 15th = V)
  "27AAPFU0939F1Z0", // Valid structure with numeric 15th char (checksum calculation would produce V, but passes!)
  "07AAAPZ1234A1Z5", // Valid structure with arbitrary 15th char '5'
  "07AAAPZ1234A1Z6", // Valid structure
  "27AABCU9603R1Z0", // Valid structure with 15th char '0' (checksum would be N, but passes!)
  "27AABCU9603R1ZN", // Valid structure
  "19AAACR5055K1ZB", // Valid structure with 15th char 'B' (checksum would be 4, but passes!)
  "22AABCP1234F1Z5", // Valid structure
  "29AABCG1234F1Z5", // Valid structure
];

describe("Global GSTIN Validation (Without Checksum Validation)", () => {
  describe("1. Structurally valid GSTINs without checksum verification", () => {
    STRUCTURALLY_VALID_GSTINS.forEach((gstin) => {
      it(`accepts structurally valid GSTIN ${gstin} regardless of checksum`, () => {
        assert.strictEqual(validateGstinFull(gstin), null);
        assert.strictEqual(validateGstinLive(gstin), null);
        assert.strictEqual(isValidGstin(gstin), true);
        assert.strictEqual(sharedValidateGstin(gstin, true), null);
        assert.strictEqual(filingValidateGstin(gstin, true), null);
        const amendRes = validateGstinInput(gstin);
        assert.strictEqual(amendRes.isValid, true);
      });
    });

    it("automatically normalizes lowercase input to uppercase", () => {
      assert.strictEqual(validateGstinFull("27aapfu0939f1zv"), null);
      assert.strictEqual(validateGstinLive("27aapfu0939f1zv"), null);
    });
  });

  describe("2. Specific positional validation error messages", () => {
    it("reports incomplete GSTIN (< 15 characters)", () => {
      assert.strictEqual(
        validateGstinFull("27AAPFU0939F1Z"),
        "Please enter a valid 15-character GSTIN."
      );
      assert.strictEqual(
        validateGstinFull(""),
        "Please enter a valid 15-character GSTIN."
      );
    });

    it("reports incomplete / length error for > 15 characters", () => {
      assert.strictEqual(
        validateGstinFull("27AAPFU0939F1ZVX"),
        "Please enter a valid 15-character GSTIN."
      );
    });

    it("validates position 1–2: Invalid state code", () => {
      assert.strictEqual(
        validateGstinFull("99AAPFU0939F1ZV"),
        "Invalid GSTIN: Please enter a valid state code in the first two characters."
      );
      assert.strictEqual(
        validateGstinLive("99"),
        "Invalid GSTIN: Please enter a valid state code in the first two characters."
      );
    });

    it("validates positions 3–12: Invalid PAN structure", () => {
      // Digits at PAN alphabet prefix
      assert.strictEqual(
        validateGstinFull("27A1PFU0939F1ZV"),
        "Invalid GSTIN: PAN format is incorrect."
      );
      // Invalid PAN holder category (e.g. 'D' is not in ABCFGHJLPT)
      assert.strictEqual(
        validateGstinFull("27AAPDU0939F1ZV"),
        "Invalid GSTIN: PAN format is incorrect."
      );
      // Letters at numeric sequence
      assert.strictEqual(
        validateGstinFull("27AAPFU093AF1ZV"),
        "Invalid GSTIN: PAN format is incorrect."
      );
      // Digits at PAN check char
      assert.strictEqual(
        validateGstinFull("27AAPFU093911ZV"),
        "Invalid GSTIN: PAN format is incorrect."
      );
    });

    it("validates position 13: Invalid entity number (1–9 or A–Z, not 0)", () => {
      assert.strictEqual(
        validateGstinFull("27AAPFU0939F0ZV"),
        "Invalid GSTIN: Please check the 13th character."
      );
      assert.strictEqual(
        validateGstinLive("27AAPFU0939F0"),
        "Invalid GSTIN: Please check the 13th character."
      );
    });

    it("validates position 14: Invalid default character (must be Z)", () => {
      assert.strictEqual(
        validateGstinFull("27AAPFU0939F1AV"),
        "Invalid GSTIN: The 14th character must be Z."
      );
      assert.strictEqual(
        validateGstinLive("27AAPFU0939F1A"),
        "Invalid GSTIN: The 14th character must be Z."
      );
    });

    it("validates position 15: Invalid 15th character (must be A-Z or 0-9)", () => {
      assert.strictEqual(
        validateGstinFull("27AAPFU0939F1Z!"),
        "Invalid GSTIN: Please check the 15th character."
      );
      assert.strictEqual(
        validateGstinLive("27AAPFU0939F1Z!"),
        "Invalid GSTIN: Please check the 15th character."
      );
    });
  });

  describe("3. First detected error precedence", () => {
    it("reports the first position failure when multiple positions are invalid", () => {
      // Invalid state code (99) AND invalid 13th char (0)
      assert.strictEqual(
        validateGstinFull("99AAPFU0939F0ZV"),
        "Invalid GSTIN: Please enter a valid state code in the first two characters."
      );
    });
  });

  describe("4. Integration across GST modules without checksum validation", () => {
    it("GST Compliance: accepts structurally valid GSTIN with non-matching checksum", () => {
      const validForm: ComplianceFormData = {
        gstin: "27AAPFU0939F1Z0", // Arbitrary 15th char '0'
        financialYear: "2024-25",
        requestType: "Reconciliation Support",
        purchaseDoc: { uri: "test", name: "doc.pdf", sizeFormatted: "1 MB", size: 1024 },
        salesDoc: { uri: "test", name: "doc.pdf", sizeFormatted: "1 MB", size: 1024 },
        gstr2bRef: "",
        reconciliationRemarks: "",
        noticeNumber: "",
        noticeIssueDate: "",
        replyDueDate: "",
        noticeDoc: null,
        noticeRemarks: "",
      };
      const res = validateComplianceForm(validForm);
      assert.strictEqual(res.isValid, true);
      assert.strictEqual(res.errors.gstin, undefined);
    });

    it("GST Compliance: rejects invalid state code with specific message", () => {
      const form: ComplianceFormData = {
        gstin: "99AAPFU0939F1ZV",
        financialYear: "2024-25",
        requestType: "Reconciliation Support",
        purchaseDoc: { uri: "test", name: "doc.pdf", sizeFormatted: "1 MB", size: 1024 },
        salesDoc: { uri: "test", name: "doc.pdf", sizeFormatted: "1 MB", size: 1024 },
        gstr2bRef: "",
        reconciliationRemarks: "",
        noticeNumber: "",
        noticeIssueDate: "",
        replyDueDate: "",
        noticeDoc: null,
        noticeRemarks: "",
      };
      const res = validateComplianceForm(form);
      assert.strictEqual(res.isValid, false);
      assert.strictEqual(
        res.errors.gstin,
        "Invalid GSTIN: Please enter a valid state code in the first two characters."
      );
    });

    it("GST Amendment: validateGstinInput passes structurally valid GSTIN", () => {
      const res = validateGstinInput("27AAPFU0939F1Z0");
      assert.deepStrictEqual(res, { isValid: true });
    });

    it("GST Filing: filingValidateGstin passes structurally valid GSTIN", () => {
      const err = filingValidateGstin("27AAPFU0939F1Z0");
      assert.strictEqual(err, null);
    });
  });
});
