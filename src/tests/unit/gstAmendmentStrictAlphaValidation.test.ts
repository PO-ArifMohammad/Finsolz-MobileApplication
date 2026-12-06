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

describe("GST Amendment – Strict Name-Field Validation", () => {
  const cwd = process.cwd();
  const read = (rel: string) => fs.readFileSync(path.resolve(cwd, rel), "utf8");

  describe("1. Identification of Applicable Name-Only Fields in GST Amendment", () => {
    it("identifies all 6 name-only fields in GST Amendment", () => {
      const validationFile = read("src/modules/gst/gst-amendment/utils/gstAmendmentValidation.ts");
      const expectedFields = [
        "newLegalBusinessName",
        "newPrincipalCity",
        "newPrincipalDistrict",
        "newAdditionalCity",
        "newBankName",
        "newSignatoryName",
      ];

      expectedFields.forEach((field) => {
        assert.ok(
          validationFile.includes(`"${field}"`),
          `GST_AMENDMENT_STRICT_ALPHA_FIELDS must include ${field}`
        );
      });
    });

    it("does not apply strict name restrictions to addresses, structured identifiers, or numeric fields", () => {
      const validationFile = read("src/modules/gst/gst-amendment/utils/gstAmendmentValidation.ts");
      // Address fields must retain address validation
      assert.ok(validationFile.includes('case "newPrincipalAddress":'));
      assert.ok(validationFile.includes('case "newAdditionalAddress":'));
      assert.ok(validationFile.includes("Business address is too short"));
      // Designation retains SIGNATORY_DESIGNATION_REGEX
      assert.ok(validationFile.includes("SIGNATORY_DESIGNATION_REGEX"));
    });
  });

  describe("2. Allowed and Blocked Characters", () => {
    it("allows valid single and multi-word English alphabetic names", () => {
      const validSamples = [
        "Reliance Industries",
        "State Bank of India",
        "Rajesh Sharma",
        "Bengaluru",
        "Bengaluru Urban",
        "Chennai",
        "Coimbatore",
        "Hyderabad",
        "South Delhi",
      ];
      validSamples.forEach((val) => {
        assert.equal(STRICT_ALPHA_NAME_REGEX.test(val), true, `Should accept: "${val}"`);
        assert.equal(isValidStrictAlphaName(val), true);
      });
    });

    it("blocks numbers in all name fields", () => {
      const invalid = ["Bangalore 1", "District 02", "Bank 100", "Name123", "123 Traders"];
      invalid.forEach((val) => {
        assert.equal(STRICT_ALPHA_NAME_REGEX.test(val), false, `Should reject: "${val}"`);
        assert.equal(isValidStrictAlphaName(val), false);
      });
    });

    it("blocks punctuation and symbols: . ' - / & @ # $ % ! : ; ( ) [ ] { }", () => {
      const invalid = [
        "St. Thomas",
        "New-Delhi",
        "O'Connor",
        "Tata & Sons",
        "Bank/Branch",
        "City@Hub",
        "State#1",
        "Co. Ltd.",
        "A (India)",
      ];
      invalid.forEach((val) => {
        assert.equal(STRICT_ALPHA_NAME_REGEX.test(val), false, `Should reject: "${val}"`);
        assert.equal(isValidStrictAlphaName(val), false);
      });
    });

    it("blocks emojis and non-English scripts", () => {
      const invalid = ["Bangalore 🌆", "Delhi ✨", "ಬೆಂಗಳೂರು", "दिल्ली", "சென்னை"];
      invalid.forEach((val) => {
        assert.equal(STRICT_ALPHA_NAME_REGEX.test(val), false, `Should reject: "${val}"`);
        assert.equal(isValidStrictAlphaName(val), false);
      });
    });

    it("blocks leading, trailing, and consecutive spaces", () => {
      assert.equal(STRICT_ALPHA_NAME_REGEX.test(" Bengaluru"), false);
      assert.equal(STRICT_ALPHA_NAME_REGEX.test("Bengaluru "), false);
      assert.equal(STRICT_ALPHA_NAME_REGEX.test("Bengaluru  Urban"), false);
      assert.equal(STRICT_ALPHA_NAME_REGEX.test("   "), false);
    });
  });

  describe("3. Typing and Pasting Normalization across all 6 fields", () => {
    it("strips numbers, special characters, and emojis immediately on typing or pasting", () => {
      assert.equal(normalizeStrictAlphaName("Bengaluru 560001!@#"), "Bengaluru ");
      assert.equal(normalizeStrictAlphaName("New-Delhi (North)"), "NewDelhi North");
      assert.equal(normalizeStrictAlphaName("HDFC  Bank 123!"), "HDFC Bank ");
      assert.equal(normalizeStrictAlphaName("St. Joseph Traders"), "St Joseph Traders");
      assert.equal(normalizeStrictAlphaName("😀Tata & Sons🚀"), "Tata Sons");
    });

    it("collapses consecutive spaces while allowing a single trailing space during active typing", () => {
      assert.equal(normalizeStrictAlphaName("Chennai    Central"), "Chennai Central");
      assert.equal(normalizeStrictAlphaName("Mumbai "), "Mumbai ");
      assert.equal(normalizeStrictAlphaName("Mumbai  "), "Mumbai ");
      assert.equal(normalizeStrictAlphaName("   Kolkata"), "Kolkata");
    });

    it("finalizes trimmed value with no leading or trailing whitespace", () => {
      assert.equal(finalizeStrictAlphaName("  Bengaluru  Urban  "), "Bengaluru Urban");
      assert.equal(finalizeStrictAlphaName("State   Bank   of   India "), "State Bank of India");
      assert.equal(finalizeStrictAlphaName("  Rajesh  Sharma  "), "Rajesh Sharma");
      assert.equal(finalizeStrictAlphaName("Tata & Sons 123 "), "Tata Sons");
    });
  });

  describe("4. GstCoreAmendmentEdit & GstNonCoreAmendmentEdit Component Integration", () => {
    it("GstCoreAmendmentEdit applies normalizeStrictAlphaName to newLegalBusinessName, newPrincipalCity, newPrincipalDistrict, and newAdditionalCity", () => {
      const coreEdit = read("src/modules/gst/gst-amendment/components/GstCoreAmendmentEdit/GstCoreAmendmentEdit.tsx");
      assert.ok(coreEdit.includes('onUpdateField("newLegalBusinessName", normalizeStrictAlphaName(val).slice(0, 25))'));
      assert.ok(coreEdit.includes('onUpdateField("newPrincipalCity", normalizeStrictAlphaName(val).slice(0, 50))'));
      assert.ok(coreEdit.includes('onUpdateField("newPrincipalDistrict", normalizeStrictAlphaName(val).slice(0, 50))'));
      assert.ok(coreEdit.includes('onUpdateField("newAdditionalCity", normalizeStrictAlphaName(val).slice(0, 50))'));
      assert.ok(!coreEdit.includes("normalizeAlphabeticLocation"), "normalizeAlphabeticLocation should be replaced");
    });

    it("GstNonCoreAmendmentEdit applies normalizeStrictAlphaName to newBankName and newSignatoryName", () => {
      const nonCoreEdit = read("src/modules/gst/gst-amendment/components/GstNonCoreAmendmentEdit/GstNonCoreAmendmentEdit.tsx");
      assert.ok(nonCoreEdit.includes('onUpdateField("newBankName", normalizeStrictAlphaName(val).slice(0, 100))'));
      assert.ok(nonCoreEdit.includes('onUpdateField("newSignatoryName", normalizeStrictAlphaName(val).slice(0, 100))'));
    });
  });

  describe("5. Validation Logic in gstAmendmentValidation.ts", () => {
    it("applies STRICT_ALPHA_NAME_REGEX to newLegalBusinessName, newBankName, and newSignatoryName", () => {
      const valFile = read("src/modules/gst/gst-amendment/utils/gstAmendmentValidation.ts");
      assert.ok(valFile.includes('case "newLegalBusinessName":'));
      assert.ok(valFile.includes("STRICT_ALPHA_NAME_REGEX.test(trimmed)"));
      assert.ok(valFile.includes('case "newBankName":'));
      assert.ok(valFile.includes('case "newSignatoryName":'));
    });

    it("applies STRICT_ALPHA_NAME_REGEX to newPrincipalCity, newAdditionalCity, and newPrincipalDistrict", () => {
      const valFile = read("src/modules/gst/gst-amendment/utils/gstAmendmentValidation.ts");
      assert.ok(valFile.includes('case "newPrincipalCity":'));
      assert.ok(valFile.includes('case "newAdditionalCity":'));
      assert.ok(valFile.includes('case "newPrincipalDistrict":'));
      // Regex check must be STRICT_ALPHA_NAME_REGEX, not the old location regex
      assert.ok(!valFile.includes("^[a-zA-Z\\p{L}\\s.'-]{2,50}$"), "Old loose city regex must be removed");
    });
  });

  describe("6. Workflow Integration (Add, Edit, Review, Save Draft, Submit)", () => {
    it("useGstAmendmentWorkflow applies normalizeFormFields using finalizeStrictAlphaName on review and draft save", () => {
      const workflowFile = read("src/modules/gst/gst-amendment/hooks/useGstAmendmentWorkflow.ts");
      assert.ok(workflowFile.includes("finalizeStrictAlphaName(v)"));
      assert.ok(workflowFile.includes("GST_AMENDMENT_STRICT_ALPHA_FIELDS"));
      assert.ok(workflowFile.includes("normalizeFormFields(formData)"));
    });
  });

  describe("7. Code Quality Constraints (Strictly under 400 lines)", () => {
    const files = [
      "src/modules/gst/gst-amendment/components/GstCoreAmendmentEdit/GstCoreAmendmentEdit.tsx",
      "src/modules/gst/gst-amendment/components/GstNonCoreAmendmentEdit/GstNonCoreAmendmentEdit.tsx",
      "src/modules/gst/gst-amendment/utils/gstAmendmentValidation.ts",
      "src/modules/gst/gst-amendment/hooks/useGstAmendmentWorkflow.ts",
      "src/modules/gst/utils/gstStrictAlphaValidation.ts",
    ];

    files.forEach((file) => {
      it(`${file} is strictly under 400 lines`, () => {
        const lines = read(file).split(/\r\n|\n/).length;
        assert.ok(lines < 400, `File ${file} has ${lines} lines, which must be < 400`);
      });
    });
  });
});