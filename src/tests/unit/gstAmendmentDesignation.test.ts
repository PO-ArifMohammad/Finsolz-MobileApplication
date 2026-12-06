/// <reference types="node" />
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  validateAmendmentFieldValue,
  validateSectionForm,
} from "../../modules/gst/gst-amendment/utils/gstAmendmentValidation";
import { INITIAL_AMENDMENT_FORM_DATA } from "../../modules/gst/gst-amendment/types/gstAmendmentTypes";
import type { AmendmentFormData, SupportingDoc } from "../../modules/gst/gst-amendment/types/gstAmendmentTypes";

const FIELD = "newSignatoryDesignation" as const;
const EMPTY_FORM: AmendmentFormData = { ...INITIAL_AMENDMENT_FORM_DATA };

const validate = (value: string) =>
  validateAmendmentFieldValue(FIELD, value, EMPTY_FORM, true);

const VALID_SIGNATORY_FORM: AmendmentFormData = {
  ...INITIAL_AMENDMENT_FORM_DATA,
  newSignatoryName: "John Smith",
  newSignatoryPan: "ABCPF1234Z",
  newSignatoryDob: "01-01-1990",
  newSignatoryDesignation: "Proprietor",
  newSignatoryMobile: "9876543210",
  newSignatoryEmail: "john.smith@example.com",
};

const MOCK_DOC: SupportingDoc = { uri: "file://mock.pdf", name: "proof.pdf", size: "100 KB" };

describe("GST Amendment — Designation Validation (matches GST Registration)", () => {
  describe("Accepted designations", () => {
    it("Proprietor is accepted", () => {
      assert.equal(validate("Proprietor"), null);
    });

    it("Director is accepted", () => {
      assert.equal(validate("Director"), null);
    });

    it("Partner is accepted", () => {
      assert.equal(validate("Partner"), null);
    });

    it("Managing Director is accepted", () => {
      assert.equal(validate("Managing Director"), null);
    });

    it("Authorised Signatory is accepted", () => {
      assert.equal(validate("Authorised Signatory"), null);
    });

    it("Proprietor / Partner with slash is accepted", () => {
      assert.equal(validate("Proprietor / Partner"), null);
    });
  });

  describe("Rejected values", () => {
    it("empty designation is rejected", () => {
      const err = validate("");
      assert.ok(err, "Empty must be rejected");
    });

    it("whitespace-only is rejected", () => {
      const err = validate("   ");
      assert.ok(err, "Whitespace-only must be rejected");
    });

    it("numbers in designation are rejected", () => {
      assert.ok(validate("Director 1") !== null, "Digits must be rejected");
    });

    it("numbers-only is rejected", () => {
      assert.ok(validate("123") !== null, "Numbers-only must be rejected");
    });

    it("emoji is rejected", () => {
      assert.ok(validate("Director😀") !== null, "Emoji must be rejected");
    });

    it("more than 50 characters are rejected", () => {
      const longTitle = "A".repeat(51);
      assert.ok(validate(longTitle) !== null, "Over 50 chars must be rejected");
    });
  });

  describe("Review/Submit gate", () => {
    it("valid designation (Proprietor) allows proceeding to Review", () => {
      const { errors } = validateSectionForm(
        "authorised-signatories",
        VALID_SIGNATORY_FORM,
        MOCK_DOC
      );
      assert.equal(errors.newSignatoryDesignation, undefined, "No error for valid designation Proprietor");
    });

    it("invalid empty designation blocks proceed-to-Review", () => {
      const formInvalid: AmendmentFormData = { ...VALID_SIGNATORY_FORM, newSignatoryDesignation: "" };
      const { isValid, errors } = validateSectionForm("authorised-signatories", formInvalid, MOCK_DOC);
      assert.equal(isValid, false);
      assert.ok(errors.newSignatoryDesignation, "Designation error must be in errors object");
    });
  });
});
