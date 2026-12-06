import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { countWords, clampWords, clampMultilineWords } from "../../modules/gst/utils/gstWordUtils";
import { validateComplianceForm, ComplianceFormData } from "../../modules/gst/validation/complianceSchema";

describe("GST Compliance Word Limit Validation", () => {
  describe("countWords", () => {
    it("returns 0 for empty or null/undefined strings", () => {
      assert.strictEqual(countWords(""), 0);
      assert.strictEqual(countWords(null), 0);
      assert.strictEqual(countWords(undefined), 0);
      assert.strictEqual(countWords("    "), 0);
      assert.strictEqual(countWords("\n\n\t  "), 0);
    });

    it("accurately counts words with multiple spaces and newlines", () => {
      assert.strictEqual(countWords("hello world"), 2);
      assert.strictEqual(countWords("hello   world   test"), 3);
      assert.strictEqual(countWords("word1\nword2\r\nword3\tword4"), 4);
      assert.strictEqual(countWords("  leading and trailing  "), 3);
    });
  });

  describe("clampWords", () => {
    it("allows typing up to maxWords", () => {
      const text = "word1 word2 word3";
      assert.strictEqual(clampWords(text, 30), "word1 word2 word3");
    });

    it("preserves trailing space while typing when word count < maxWords", () => {
      const text = "word1 word2 ";
      assert.strictEqual(clampWords(text, 30), "word1 word2 ");
    });

    it("blocks adding additional spaces or words once 30 words reached", () => {
      const words30 = Array.from({ length: 30 }, (_, i) => `w${i + 1}`).join(" ");
      assert.strictEqual(countWords(words30), 30);

      // Attempting to type trailing space after word 30 is trimmed
      const textWithSpace = `${words30} `;
      assert.strictEqual(clampWords(textWithSpace, 30), words30);
      assert.strictEqual(countWords(clampWords(textWithSpace, 30)), 30);

      // Attempting to type 31st word is clamped
      const text31 = `${words30} extra`;
      assert.strictEqual(clampWords(text31, 30), words30);
      assert.strictEqual(countWords(clampWords(text31, 30)), 30);
    });

    it("clamps pasted text exceeding 30 words to exactly 30 words", () => {
      const words50 = Array.from({ length: 50 }, (_, i) => `word${i + 1}`).join(" ");
      const clamped = clampWords(words50, 30);
      assert.strictEqual(countWords(clamped), 30);
      assert.strictEqual(clamped.endsWith("word30"), true);
    });
  });

  describe("clampMultilineWords", () => {
    it("allows optional remarks under 500 words and preserves newlines", () => {
      const text = "Paragraph 1\n\nParagraph 2 line";
      assert.strictEqual(clampMultilineWords(text, 500), text);
      // "Paragraph", "1", "Paragraph", "2", "line" is 5 words
      assert.strictEqual(countWords(clampMultilineWords(text, 500)), 5);
    });

    it("blocks exceeding 500 words", () => {
      const words500 = Array.from({ length: 500 }, (_, i) => `term${i + 1}`).join(" ");
      assert.strictEqual(countWords(words500), 500);

      // Trailing whitespace stripped at 500 words
      const textWithTrailing = `${words500}\n`;
      assert.strictEqual(clampMultilineWords(textWithTrailing, 500), words500);

      // 550 words clamped to 500 words
      const words550 = Array.from({ length: 550 }, (_, i) => `term${i + 1}`).join(" ");
      const clamped = clampMultilineWords(words550, 500);
      assert.strictEqual(countWords(clamped), 500);
      assert.strictEqual(clamped.endsWith("term500"), true);
    });
  });

  describe("validateComplianceForm schema validation", () => {
    const baseValidReconForm: ComplianceFormData = {
      gstin: "27AAPFU0939F1ZV",
      financialYear: "2024-25",
      requestType: "Reconciliation Support",
      purchaseDoc: { uri: "test", name: "purchase.pdf", sizeFormatted: "1 MB", size: 1024 },
      salesDoc: { uri: "test", name: "sales.pdf", sizeFormatted: "1 MB", size: 1024 },
      gstr2bRef: "",
      reconciliationRemarks: "",
      noticeNumber: "",
      noticeIssueDate: "",
      replyDueDate: "",
      noticeDoc: null,
      noticeRemarks: "",
    };

    it("accepts valid form with empty optional GSTR-2B Ref and Remarks", () => {
      const result = validateComplianceForm(baseValidReconForm);
      assert.strictEqual(result.isValid, true);
      assert.strictEqual(result.errors.gstr2bRef, undefined);
      assert.strictEqual(result.errors.reconciliationRemarks, undefined);
    });

    it("accepts GSTR-2B Ref up to 30 words", () => {
      const validRef = "REF-2024 2B DEC ARN123456789";
      const result = validateComplianceForm({
        ...baseValidReconForm,
        gstr2bRef: validRef,
      });
      assert.strictEqual(result.isValid, true);
      assert.strictEqual(result.errors.gstr2bRef, undefined);
    });

    it("rejects GSTR-2B Ref exceeding 30 words", () => {
      const words31 = Array.from({ length: 31 }, (_, i) => `W${i + 1}`).join(" ");
      const result = validateComplianceForm({
        ...baseValidReconForm,
        gstr2bRef: words31,
      });
      assert.strictEqual(result.isValid, false);
      assert.strictEqual(result.errors.gstr2bRef, "GSTR-2B reference must not exceed 30 words");
    });

    it("accepts optional Remarks up to 500 words", () => {
      const remarks = Array.from({ length: 450 }, (_, i) => `note${i}`).join(" ");
      const result = validateComplianceForm({
        ...baseValidReconForm,
        reconciliationRemarks: remarks,
      });
      assert.strictEqual(result.isValid, true);
      assert.strictEqual(result.errors.reconciliationRemarks, undefined);
    });

    it("rejects Remarks exceeding 500 words", () => {
      const remarks501 = Array.from({ length: 501 }, (_, i) => `note${i}`).join(" ");
      const result = validateComplianceForm({
        ...baseValidReconForm,
        reconciliationRemarks: remarks501,
      });
      assert.strictEqual(result.isValid, false);
      assert.strictEqual(result.errors.reconciliationRemarks, "Remarks must not exceed 500 words");
    });
  });
});
