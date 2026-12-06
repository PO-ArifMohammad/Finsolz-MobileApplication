import { describe, it } from "node:test";
import assert from "node:assert";
import fs from "node:fs";
import path from "node:path";
import { buildIsolatedPayload } from "../../modules/itr/revisedItr/utils/revisedFieldValidation";

describe("Revised ITR — Reason Change & Interlinked Flow Verification", () => {
  describe("Part 1: buildIsolatedPayload Database Cleanup", () => {
    it("nulls out income and deduction fields when reason is incorrect_bank", () => {
      const form = {
        salaryBusinessIncome: "500000",
        otherIncome: "25000",
        sec80c: "150000",
        sec80d: "25000",
        homeLoanInterest: "200000",
        taxableIncome: "525000",
        bankAccount: "987654321098",
        ifsc: "SBIN0001234",
      };

      const payload = buildIsolatedPayload("incorrect_bank", form, "RITR-TEST-1");

      assert.strictEqual(payload.revisedItrId, "RITR-TEST-1");
      assert.strictEqual(payload.salaryBusinessIncome, null, "Salary income must be null in DB");
      assert.strictEqual(payload.otherIncome, null, "Other income must be null in DB");
      assert.strictEqual(payload.deduction80C, null, "80C deduction must be null in DB");
      assert.strictEqual(payload.deduction80D, null, "80D deduction must be null in DB");
      assert.strictEqual(payload.homeLoanInterest, null, "Home loan interest must be null in DB");
      assert.strictEqual(payload.taxableIncome, null, "Taxable income must be null in DB");
      assert.strictEqual(payload.bankAccountForRefund, "987654321098");
      assert.strictEqual(payload.ifscCode, "SBIN0001234");
    });

    it("nulls out bank and deduction fields when reason is missed_income", () => {
      const form = {
        salaryBusinessIncome: "750000",
        otherIncome: "50000",
        sec80c: "150000",
        bankAccount: "987654321098",
        ifsc: "SBIN0001234",
      };

      const payload = buildIsolatedPayload("missed_income", form, "RITR-TEST-2");

      assert.strictEqual(payload.salaryBusinessIncome, "750000");
      assert.strictEqual(payload.otherIncome, "50000");
      assert.strictEqual(payload.deduction80C, null);
      assert.strictEqual(payload.bankAccountForRefund, null);
      assert.strictEqual(payload.ifscCode, null);
    });

    it("nulls out bank and income fields when reason is wrong_deduction", () => {
      const form = {
        salaryBusinessIncome: "750000",
        sec80c: "120000",
        sec80d: "25000",
        homeLoanInterest: "180000",
        taxableIncome: "500000",
        bankAccount: "987654321098",
        ifsc: "SBIN0001234",
      };

      const payload = buildIsolatedPayload("wrong_deduction", form, "RITR-TEST-3");

      assert.strictEqual(payload.salaryBusinessIncome, null);
      assert.strictEqual(payload.otherIncome, null);
      assert.strictEqual(payload.deduction80C, "120000");
      assert.strictEqual(payload.deduction80D, "25000");
      assert.strictEqual(payload.homeLoanInterest, "180000");
      assert.strictEqual(payload.taxableIncome, "500000");
      assert.strictEqual(payload.bankAccountForRefund, null);
      assert.strictEqual(payload.ifscCode, null);
    });

    it("builds empty isolated payload when resetting details on reason change", () => {
      const payload = buildIsolatedPayload("incorrect_bank", {}, "RITR-RESET");
      assert.strictEqual(payload.salaryBusinessIncome, null);
      assert.strictEqual(payload.otherIncome, null);
      assert.strictEqual(payload.deduction80C, null);
      assert.strictEqual(payload.deduction80D, null);
      assert.strictEqual(payload.homeLoanInterest, null);
      assert.strictEqual(payload.taxableIncome, null);
      assert.strictEqual(payload.bankAccountForRefund, null);
      assert.strictEqual(payload.ifscCode, null);
    });
  });

  describe("Part 2: useRevisedItrWorkflow Navigation Logic", () => {
    const workflowPath = path.resolve(__dirname, "../../modules/itr/revisedItr/hooks/useRevisedItrWorkflow.ts");
    const code = fs.readFileSync(workflowPath, "utf8").replace(/\r\n/g, "\n");

    it("handleContinueToNext accepts reasonChanged and routes to Step 3 when reason changes", () => {
      assert.ok(
        code.includes("const isReasonChanged = typeof reasonChanged === \"boolean\" ? reasonChanged : Boolean(reasonChanged?.forceSequential)"),
        "handleContinueToNext must detect whether reason changed"
      );
      assert.ok(
        code.includes("if (isReasonChanged) {\n      setIsEditMode(false);\n      setCurrentStep(3);\n      return;\n    }"),
        "When reason changes, workflow must exit edit mode and advance to step 3"
      );
    });

    it("returns to Review Step 5 if in edit mode and reason did not change", () => {
      assert.ok(
        code.includes("if (isEditMode) {\n      setIsEditMode(false);\n      setCurrentStep(5);\n    }"),
        "When reason is unchanged in edit mode, workflow must return to Step 5"
      );
    });
  });

  describe("Part 3: RevisionReasonScreen Integration", () => {
    const reasonPath = path.resolve(__dirname, "../../modules/itr/revisedItr/screens/RevisionReasonScreen/RevisionReasonScreen.tsx");
    const code = fs.readFileSync(reasonPath, "utf8").replace(/\r\n/g, "\n");

    it("resets store formData and documents when reason changes", () => {
      assert.ok(
        code.includes("const reasonChanged = Boolean(storedReason && selectedReason !== storedReason)"),
        "Must compute reasonChanged by comparing selectedReason to storedReason"
      );
      assert.ok(
        code.includes("setDocuments(null);"),
        "Must clear documents in store when reason changes"
      );
      assert.ok(
        code.includes("replaceFormData(null);"),
        "Must clear form data in store when reason changes"
      );
    });

    it("immediately clears backend database details row when reason changes and detailsId exists", () => {
      assert.ok(
        code.includes("if (detailsId) {\n        const emptyPayload = buildIsolatedPayload(selectedReason, {}, revisedItrId);\n        try {\n          await RevisedItrApiService.updateRevisedDetails(detailsId, emptyPayload);"),
        "Must update backend details row with nulls on reason change"
      );
    });

    it("invokes onContinue with reasonChanged parameter", () => {
      assert.ok(
        code.includes("onContinue(reasonChanged);"),
        "Must pass reasonChanged to onContinue"
      );
    });
  });

  describe("Part 4: UpdateRevisedDetailsScreen Sequential Flow Support", () => {
    const updatePath = path.resolve(__dirname, "../../modules/itr/revisedItr/screens/UpdateRevisedDetailsScreen/UpdateRevisedDetailsScreen.tsx");
    const code = fs.readFileSync(updatePath, "utf8").replace(/\r\n/g, "\n");

    it("respects isWorkflowControlled and does not force direct edit mode on reason change", () => {
      assert.ok(
        code.includes("const isWorkflowControlled = Boolean(onContinue || onBack)"),
        "Must detect workflow controlled mode"
      );
      assert.ok(
        code.includes("isWorkflowControlled\n      ? isEditMode"),
        "Must respect isEditMode when workflow controlled"
      );
    });

    it("does not allow stale params.revisedDetails to override store when controlled", () => {
      assert.ok(
        code.includes("if (!isWorkflowControlled && params.revisedDetails)"),
        "Stale route params must not override live store when in workflow"
      );
    });
  });

  describe("Part 5: RevisedDocumentsScreen Safe Upsert & DocumentId Preservation", () => {
    const docsPath = path.resolve(__dirname, "../../modules/itr/revisedItr/screens/RevisedDocumentsScreen/RevisedDocumentsScreen.tsx");
    const code = fs.readFileSync(docsPath, "utf8").replace(/\r\n/g, "\n");

    it("uses saveOrUpdateDocuments to safely update existing document row instead of duplicate insertion", () => {
      assert.ok(
        code.includes("const saveOrUpdateDocuments = async () =>"),
        "Must have a unified saveOrUpdateDocuments helper"
      );
      assert.ok(
        code.includes("if (documentId) {\n      await RevisedItrApiService.updateRevisedDocuments(documentId, documents);"),
        "Must update via PUT if documentId exists"
      );
    });

    it("gracefully catches duplicate key 500 error and falls back to update via revisedItrId", () => {
      assert.ok(
        code.includes("errMsg.includes(\"duplicate key\") ||"),
        "Must check duplicate key error in catch block"
      );
      assert.ok(
        code.includes("await RevisedItrApiService.updateRevisedDocuments(revisedItrId!, documents);"),
        "Must fall back to updating using revisedItrId"
      );
    });
  });
});
