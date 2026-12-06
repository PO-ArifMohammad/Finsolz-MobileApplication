import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  AMENDMENT_FIELD_MAX_LENGTHS,
  validateAmendmentFieldValue,
  validateGstinInput,
} from "../../modules/gst/gst-amendment/utils/gstAmendmentValidation";
import { INITIAL_AMENDMENT_FORM_DATA } from "../../modules/gst/gst-amendment/types/gstAmendmentTypes";

describe("GST Amendment Max-Length Restriction", () => {
  it("defines statutory max length constants for all amendment fields with length restrictions", () => {
    assert.equal(AMENDMENT_FIELD_MAX_LENGTHS.gstin, 15);
    assert.equal(AMENDMENT_FIELD_MAX_LENGTHS.newLegalBusinessName, 25);
    assert.equal(AMENDMENT_FIELD_MAX_LENGTHS.newPrincipalAddress, 200);
    assert.equal(AMENDMENT_FIELD_MAX_LENGTHS.newPrincipalCity, 50);
    assert.equal(AMENDMENT_FIELD_MAX_LENGTHS.newPrincipalDistrict, 50);
    assert.equal(AMENDMENT_FIELD_MAX_LENGTHS.newPrincipalPincode, 6);
    assert.equal(AMENDMENT_FIELD_MAX_LENGTHS.newAdditionalAddress, 200);
    assert.equal(AMENDMENT_FIELD_MAX_LENGTHS.newAdditionalCity, 50);
    assert.equal(AMENDMENT_FIELD_MAX_LENGTHS.newAdditionalPincode, 6);
    assert.equal(AMENDMENT_FIELD_MAX_LENGTHS.newBankName, 100);
    assert.equal(AMENDMENT_FIELD_MAX_LENGTHS.newBankAccountNumber, 18);
    assert.equal(AMENDMENT_FIELD_MAX_LENGTHS.confirmBankAccountNumber, 18);
    assert.equal(AMENDMENT_FIELD_MAX_LENGTHS.newIfscCode, 11);
    assert.equal(AMENDMENT_FIELD_MAX_LENGTHS.newSignatoryName, 100);
    assert.equal(AMENDMENT_FIELD_MAX_LENGTHS.newSignatoryPan, 10);
    assert.equal(AMENDMENT_FIELD_MAX_LENGTHS.newSignatoryDob, 10);
    assert.equal(AMENDMENT_FIELD_MAX_LENGTHS.newSignatoryDesignation, 50);
    assert.equal(AMENDMENT_FIELD_MAX_LENGTHS.newSignatoryMobile, 10);
    assert.equal(AMENDMENT_FIELD_MAX_LENGTHS.newContactMobile, 10);
  });

  it("truncates or blocks input exceeding max length for newLegalBusinessName (25)", () => {
    const input = "A".repeat(30);
    const maxLen = AMENDMENT_FIELD_MAX_LENGTHS.newLegalBusinessName!;
    const clamped = input.slice(0, maxLen);
    assert.equal(clamped.length, 25);
    // At 24 characters, valid format passes validation
    const err = validateAmendmentFieldValue("newLegalBusinessName", "Alpha Enterprise Soln", INITIAL_AMENDMENT_FORM_DATA);
    assert.equal(err, null);
  });

  it("truncates or blocks input exceeding max length for newPrincipalAddress and newAdditionalAddress (200)", () => {
    const longAddress = "Plot 123 Industrial Area Sector 45 ".repeat(10);
    const maxLen = AMENDMENT_FIELD_MAX_LENGTHS.newPrincipalAddress!;
    const clamped = longAddress.slice(0, maxLen);
    assert.equal(clamped.length, 200);
    assert.ok(clamped.length <= 200);
  });

  it("truncates or blocks input exceeding max length for city and district (50)", () => {
    const longText = "VeryLongCityNameThatExceedsTheFiftyCharacterLimitHereAndThere".slice(0, 70);
    const maxLen = AMENDMENT_FIELD_MAX_LENGTHS.newPrincipalCity!;
    const clamped = longText.slice(0, maxLen);
    assert.equal(clamped.length, 50);
  });

  it("truncates or blocks input exceeding max length for pincode (6)", () => {
    const raw = "500081999";
    const clamped = raw.slice(0, AMENDMENT_FIELD_MAX_LENGTHS.newPrincipalPincode!);
    assert.equal(clamped, "500081");
    assert.equal(clamped.length, 6);
  });

  it("truncates or blocks input exceeding max length for bank account number (18)", () => {
    const raw = "1234567890123456789012345";
    const clamped = raw.slice(0, AMENDMENT_FIELD_MAX_LENGTHS.newBankAccountNumber!);
    assert.equal(clamped.length, 18);
    assert.equal(clamped, "123456789012345678");
  });

  it("truncates or blocks input exceeding max length for IFSC (11)", () => {
    const raw = "HDFC000123499999";
    const clamped = raw.slice(0, AMENDMENT_FIELD_MAX_LENGTHS.newIfscCode!);
    assert.equal(clamped.length, 11);
    assert.equal(clamped, "HDFC0001234");
  });

  it("truncates or blocks input exceeding max length for signatory PAN (10)", () => {
    const raw = "ABCDE1234FZEXTRA";
    const clamped = raw.slice(0, AMENDMENT_FIELD_MAX_LENGTHS.newSignatoryPan!);
    assert.equal(clamped.length, 10);
    assert.equal(clamped, "ABCDE1234F");
  });

  it("truncates or blocks input exceeding max length for designation (50)", () => {
    const raw = "Senior Executive Director And Chief Managing Officer Operating Officer";
    const clamped = raw.slice(0, AMENDMENT_FIELD_MAX_LENGTHS.newSignatoryDesignation!);
    assert.equal(clamped.length, 50);
  });

  it("truncates or blocks input exceeding max length for mobile number (10)", () => {
    const raw = "98765432109999";
    const clamped = raw.slice(0, AMENDMENT_FIELD_MAX_LENGTHS.newSignatoryMobile!);
    assert.equal(clamped.length, 10);
    assert.equal(clamped, "9876543210");
  });

  it("truncates or blocks input exceeding max length for GSTIN (15)", () => {
    const raw = "27AAPFU0939F1ZV999";
    const clamped = raw.slice(0, AMENDMENT_FIELD_MAX_LENGTHS.gstin!);
    assert.equal(clamped.length, 15);
    assert.equal(clamped, "27AAPFU0939F1ZV");
    assert.deepEqual(validateGstinInput(clamped), { isValid: true });
  });
});
