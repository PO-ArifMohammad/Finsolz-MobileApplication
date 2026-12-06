import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  STRICT_ALPHA_NAME_REGEX,
  normalizeStrictAlphaName,
  finalizeStrictAlphaName,
  isValidStrictAlphaName,
  validateStrictAlphaField,
} from "../../modules/gst/utils/gstStrictAlphaValidation.ts";

describe("Strict Alphabetic Name Validation and Sanitization for GST Fields", () => {
  describe("1. Regex and Character Restrictions: ONLY English letters and single spaces between words", () => {
    it("allows valid single and multi-word alphabetic names", () => {
      const validNames = [
        "ABC Traders",
        "Sri Lakshmi Enterprises",
        "My Business Name",
        "HDFC Bank",
        "State Bank of India",
        "Rajesh Kumar",
        "Anushka",
      ];
      validNames.forEach((name) => {
        assert.equal(STRICT_ALPHA_NAME_REGEX.test(name), true, `Should accept: "${name}"`);
        assert.equal(isValidStrictAlphaName(name), true);
      });
    });

    it("blocks names containing numbers", () => {
      const numberNames = [
        "ABC123",
        "Business123",
        "Trade 456 Ltd",
        "123 Traders",
        "ABC 1",
      ];
      numberNames.forEach((name) => {
        assert.equal(STRICT_ALPHA_NAME_REGEX.test(name), false, `Should reject numbers: "${name}"`);
        assert.equal(isValidStrictAlphaName(name), false);
      });
    });

    it("blocks special characters, punctuation, and symbols: @ # $ % & * ! - _ + = / \\ . , : ; ( ) [ ] { }", () => {
      const specialCharNames = [
        "ABC@123",
        "Test&Business",
        "Name-Company",
        "Business_123",
        "ABC!!!",
        "Tata & Sons",
        "St. Mary Enterprise",
        "Alpha / Beta",
        "Co. Ltd.",
        "A (India) Pvt",
        "Name+More",
        "Business#1",
        "Tax$Free",
        "GST%Services",
        "Store*",
        "Shop:Main",
        "Branch;City",
        "Bank=Safe",
        "Holdings[India]",
        "Group{Asia}",
      ];
      specialCharNames.forEach((name) => {
        assert.equal(STRICT_ALPHA_NAME_REGEX.test(name), false, `Should reject special chars: "${name}"`);
        assert.equal(isValidStrictAlphaName(name), false);
      });
    });

    it("blocks emojis and unicode symbols", () => {
      const emojiNames = [
        "😀Business",
        "Trade🚀",
        "Shop✨Enterprises",
        "✨",
        "Business 🏢",
      ];
      emojiNames.forEach((name) => {
        assert.equal(STRICT_ALPHA_NAME_REGEX.test(name), false, `Should reject emojis: "${name}"`);
        assert.equal(isValidStrictAlphaName(name), false);
      });
    });

    it("blocks invalid spacing: leading, trailing, and consecutive spaces", () => {
      assert.equal(STRICT_ALPHA_NAME_REGEX.test(" ABC Traders"), false);
      assert.equal(STRICT_ALPHA_NAME_REGEX.test("ABC Traders "), false);
      assert.equal(STRICT_ALPHA_NAME_REGEX.test("ABC  Traders"), false);
      assert.equal(STRICT_ALPHA_NAME_REGEX.test("ABC   Traders"), false);
      assert.equal(STRICT_ALPHA_NAME_REGEX.test("   "), false);
      assert.equal(STRICT_ALPHA_NAME_REGEX.test(""), false);
    });
  });

  describe("2. Live Input Normalization & Pasted Text Sanitization", () => {
    it("strips special characters, symbols, numbers, and emojis on typing or pasting", () => {
      assert.equal(normalizeStrictAlphaName("ABC@123"), "ABC");
      assert.equal(normalizeStrictAlphaName("Test&Business"), "TestBusiness");
      assert.equal(normalizeStrictAlphaName("Name-Company"), "NameCompany");
      assert.equal(normalizeStrictAlphaName("Business_123"), "Business");
      assert.equal(normalizeStrictAlphaName("ABC!!!"), "ABC");
      assert.equal(normalizeStrictAlphaName("😀Business"), "Business");
      assert.equal(normalizeStrictAlphaName("Tata & Sons 123!"), "Tata Sons ");
    });

    it("strips leading spaces and collapses consecutive spaces while keeping single trailing space for typing", () => {
      assert.equal(normalizeStrictAlphaName("   ABC Traders"), "ABC Traders");
      assert.equal(normalizeStrictAlphaName("ABC    Traders"), "ABC Traders");
      assert.equal(normalizeStrictAlphaName("ABC Traders "), "ABC Traders ");
      assert.equal(normalizeStrictAlphaName("ABC Traders  "), "ABC Traders ");
    });

    it("finalizes trimmed value without leading or trailing spaces", () => {
      assert.equal(finalizeStrictAlphaName("  ABC Traders  "), "ABC Traders");
      assert.equal(finalizeStrictAlphaName("Sri  Lakshmi  Enterprises "), "Sri Lakshmi Enterprises");
      assert.equal(finalizeStrictAlphaName("😀Test&Business 123 "), "TestBusiness");
    });
  });

  describe("3. Field-level Validation Error Handling", () => {
    it("returns required message for empty values without showing character validation error", () => {
      assert.equal(validateStrictAlphaField("", "Legal Name"), "Legal Name is required");
      assert.equal(validateStrictAlphaField("   ", "Legal Name"), "Legal Name is required");
      assert.equal(validateStrictAlphaField(null, "Legal Name"), "Legal Name is required");
    });

    it("validates length limits and spacing errors", () => {
      assert.equal(validateStrictAlphaField("A", "Legal Name", 2, 100), "Legal Name must be at least 2 characters");
      assert.equal(validateStrictAlphaField("A".repeat(101), "Legal Name", 2, 100), "Legal Name cannot exceed 100 characters");
      assert.equal(validateStrictAlphaField("ABC  Traders", "Legal Name"), "Use a single space between words.");
    });

    it("returns specific character error when special characters or digits are provided", () => {
      assert.equal(
        validateStrictAlphaField("ABC@123", "Legal Name"),
        "Legal Name can only contain alphabetic letters and spaces"
      );
      assert.equal(
        validateStrictAlphaField("Test-Name", "Trade Name"),
        "Trade Name can only contain alphabetic letters and spaces"
      );
    });

    it("returns empty string when value is completely valid", () => {
      assert.equal(validateStrictAlphaField("ABC Traders", "Legal Name"), "");
      assert.equal(validateStrictAlphaField("Sri Lakshmi Enterprises", "Trade Name"), "");
      assert.equal(validateStrictAlphaField("HDFC Bank", "Bank Name"), "");
      assert.equal(validateStrictAlphaField("Indiranagar Branch", "Branch Name"), "");
    });
  });

  describe("4. Integration Verification in GST Registration and Amendment Files", () => {
    const cwd = process.cwd();
    const read = (rel: string) => fs.readFileSync(path.resolve(cwd, rel), "utf8");

    it("GstBusinessStep uses normalizeStrictAlphaName and finalizeStrictAlphaName for legalName and businessName", () => {
      const file = read("src/modules/gst/gst-registration/components/GstBusinessStep/GstBusinessStep.tsx");
      assert.ok(file.includes('transform: normalizeStrictAlphaName'), "Must use normalizeStrictAlphaName");
      assert.ok(file.includes('finalizeStrictAlphaName'), "Must use finalizeStrictAlphaName");
    });

    it("GstBankDetailsSection uses normalizeStrictAlphaName and finalizeStrictAlphaName for bankName and branchName", () => {
      const file = read("src/modules/gst/gst-registration/components/GstBusinessStep/GstBankDetailsSection.tsx");
      assert.ok(file.includes('onChangeField={(_f, t) => updateField("bankName", normalizeStrictAlphaName(t))}'));
      assert.ok(file.includes('onChangeField={(_f, t) => updateField("branchName", normalizeStrictAlphaName(t))}'));
    });

    it("GstCoreAmendmentEdit uses normalizeStrictAlphaName for newLegalBusinessName", () => {
      const file = read("src/modules/gst/gst-amendment/components/GstCoreAmendmentEdit/GstCoreAmendmentEdit.tsx");
      assert.ok(file.includes('normalizeStrictAlphaName(val)'), "Must normalize newLegalBusinessName with strict alpha");
    });

    it("GstNonCoreAmendmentEdit uses normalizeStrictAlphaName for newBankName and newSignatoryName", () => {
      const file = read("src/modules/gst/gst-amendment/components/GstNonCoreAmendmentEdit/GstNonCoreAmendmentEdit.tsx");
      assert.ok(file.includes('onUpdateField("newBankName", normalizeStrictAlphaName(val).slice(0, 100))'));
      assert.ok(file.includes('onUpdateField("newSignatoryName", normalizeStrictAlphaName(val).slice(0, 100))'));
    });

    it("GstValidators applies STRICT_ALPHA_NAME_REGEX to legalName, businessName, branchName, bankName", () => {
      const file = read("src/modules/gst/utils/gstValidators.ts");
      assert.ok(file.includes("STRICT_ALPHA_NAME_REGEX.test(clean)"));
      assert.ok(file.includes("isValidBankName"));
    });

    it("gstAmendmentValidation applies STRICT_ALPHA_NAME_REGEX to newLegalBusinessName, newBankName, newSignatoryName", () => {
      const file = read("src/modules/gst/gst-amendment/utils/gstAmendmentValidation.ts");
      assert.ok(file.includes("STRICT_ALPHA_NAME_REGEX.test(trimmed)"));
    });
  });

  describe("5. Code Quality Requirements", () => {
    const cwd = process.cwd();
    const countLines = (rel: string) => fs.readFileSync(path.resolve(cwd, rel), "utf8").split(/\r\n|\n/).length;

    const files = [
      "src/modules/gst/utils/gstStrictAlphaValidation.ts",
      "src/modules/gst/utils/gstSpaceValidation.ts",
      "src/modules/gst/utils/gstValidators.ts",
      "src/modules/gst/gst-amendment/utils/gstAmendmentValidation.ts",
      "src/modules/gst/gst-registration/components/GstBusinessStep/GstBusinessStep.tsx",
      "src/modules/gst/gst-registration/components/GstBusinessStep/GstBankDetailsSection.tsx",
      "src/modules/gst/gst-amendment/components/GstCoreAmendmentEdit/GstCoreAmendmentEdit.tsx",
      "src/modules/gst/gst-amendment/components/GstNonCoreAmendmentEdit/GstNonCoreAmendmentEdit.tsx",
    ];

    files.forEach((file) => {
      it(`${file} is strictly under 400 lines`, () => {
        const lines = countLines(file);
        assert.ok(lines < 400, `File ${file} has ${lines} lines, which must be < 400`);
      });
    });
  });
});
