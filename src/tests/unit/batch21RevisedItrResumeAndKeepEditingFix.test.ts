import { describe, it } from "node:test";
import assert from "node:assert";
import fs from "node:fs";
import path from "node:path";

describe("Batch 21 — Revised ITR Keep Editing & Step Resumption Fixes", () => {
  const rootDir = process.cwd();
  const storeFilePath = path.join(
    rootDir,
    "mobile-app/src/modules/itr/revisedItr/store/revisedProgressStore.ts"
  );
  const hookFilePath = path.join(
    rootDir,
    "mobile-app/src/modules/itr/revisedItr/hooks/useRevisedItrDraft.ts"
  );
  const findOriginalScreenPath = path.join(
    rootDir,
    "mobile-app/src/modules/itr/revisedItr/screens/FindOriginalReturnScreen/FindOriginalReturnScreen.tsx"
  );
  const reasonScreenPath = path.join(
    rootDir,
    "mobile-app/src/modules/itr/revisedItr/screens/RevisionReasonScreen/RevisionReasonScreen.tsx"
  );
  const updateDetailsScreenPath = path.join(
    rootDir,
    "mobile-app/src/modules/itr/revisedItr/screens/UpdateRevisedDetailsScreen/UpdateRevisedDetailsScreen.tsx"
  );
  const documentsScreenPath = path.join(
    rootDir,
    "mobile-app/src/modules/itr/revisedItr/screens/RevisedDocumentsScreen/RevisedDocumentsScreen.tsx"
  );
  const reviewScreenPath = path.join(
    rootDir,
    "mobile-app/src/modules/itr/revisedItr/screens/ReviewRevisedComputationScreen/ReviewRevisedComputationScreen.tsx"
  );

  const storeCode = fs.readFileSync(storeFilePath, "utf8");
  const hookCode = fs.readFileSync(hookFilePath, "utf8");
  const findOriginalCode = fs.readFileSync(findOriginalScreenPath, "utf8");
  const reasonCode = fs.readFileSync(reasonScreenPath, "utf8");
  const updateDetailsCode = fs.readFileSync(updateDetailsScreenPath, "utf8");
  const documentsCode = fs.readFileSync(documentsScreenPath, "utf8");
  const reviewCode = fs.readFileSync(reviewScreenPath, "utf8");

  describe("Part 1: 'Keep Editing' Button in UniversalDraftModal Fix", () => {
    it("useRevisedItrDraft exports handleKeepEditing mapped to draftGuard.handleCancel", () => {
      assert.ok(
        hookCode.includes("handleKeepEditing: draftGuard.handleCancel"),
        "useRevisedItrDraft must export handleKeepEditing aliased to draftGuard.handleCancel"
      );
    });

    it("FindOriginalReturnScreen binds onCancel and onKeepEditing correctly", () => {
      assert.ok(
        findOriginalCode.includes("onCancel={draftGuard.handleCancel}"),
        "FindOriginalReturnScreen must bind onCancel={draftGuard.handleCancel}"
      );
      assert.ok(
        findOriginalCode.includes("onKeepEditing={draftGuard.handleKeepEditing}"),
        "FindOriginalReturnScreen must bind onKeepEditing={draftGuard.handleKeepEditing}"
      );
    });

    it("RevisionReasonScreen binds onCancel and onKeepEditing correctly", () => {
      assert.ok(
        reasonCode.includes("onCancel={draftGuard.handleCancel}"),
        "RevisionReasonScreen must bind onCancel={draftGuard.handleCancel}"
      );
      assert.ok(
        reasonCode.includes("onKeepEditing={draftGuard.handleKeepEditing}"),
        "RevisionReasonScreen must bind onKeepEditing={draftGuard.handleKeepEditing}"
      );
    });

    it("UpdateRevisedDetailsScreen binds onCancel and onKeepEditing correctly", () => {
      assert.ok(
        updateDetailsCode.includes("onCancel={draftGuard.handleCancel}"),
        "UpdateRevisedDetailsScreen must bind onCancel={draftGuard.handleCancel}"
      );
      assert.ok(
        updateDetailsCode.includes("onKeepEditing={draftGuard.handleKeepEditing}"),
        "UpdateRevisedDetailsScreen must bind onKeepEditing={draftGuard.handleKeepEditing}"
      );
    });

    it("RevisedDocumentsScreen binds onCancel and onKeepEditing correctly", () => {
      assert.ok(
        documentsCode.includes("onCancel={draftGuard.handleCancel}"),
        "RevisedDocumentsScreen must bind onCancel={draftGuard.handleCancel}"
      );
      assert.ok(
        documentsCode.includes("onKeepEditing={draftGuard.handleKeepEditing}"),
        "RevisedDocumentsScreen must bind onKeepEditing={draftGuard.handleKeepEditing}"
      );
    });

    it("ReviewRevisedComputationScreen binds onCancel and onKeepEditing correctly", () => {
      assert.ok(
        reviewCode.includes("onCancel={draftGuard.handleCancel}"),
        "ReviewRevisedComputationScreen must bind onCancel={draftGuard.handleCancel}"
      );
      assert.ok(
        reviewCode.includes("onKeepEditing={draftGuard.handleKeepEditing}"),
        "ReviewRevisedComputationScreen must bind onKeepEditing={draftGuard.handleKeepEditing}"
      );
    });
  });

  describe("Part 2: Step 1 Details Persistence in Zustand Store", () => {
    it("revisedProgressStore contains acknowledgementNumber and assessmentYear in state", () => {
      assert.ok(
        storeCode.includes("acknowledgementNumber?: string;"),
        "revisedProgressStore must declare acknowledgementNumber in interface"
      );
      assert.ok(
        storeCode.includes("assessmentYear?: string;"),
        "revisedProgressStore must declare assessmentYear in interface"
      );
    });

    it("revisedProgressStore defines setters for acknowledgementNumber and assessmentYear", () => {
      assert.ok(
        storeCode.includes("setAcknowledgementNumber:"),
        "revisedProgressStore must define setAcknowledgementNumber"
      );
      assert.ok(
        storeCode.includes("setAssessmentYear:"),
        "revisedProgressStore must define setAssessmentYear"
      );
    });

    it("revisedProgressStore resets acknowledgementNumber and assessmentYear on reset()", () => {
      assert.ok(
        storeCode.includes("acknowledgementNumber: undefined"),
        "reset() must reset acknowledgementNumber to undefined"
      );
      assert.ok(
        storeCode.includes("assessmentYear: undefined"),
        "reset() must reset assessmentYear to undefined"
      );
    });

    it("FindOriginalReturnScreen syncs acknowledgementNumber and assessmentYear with store", () => {
      assert.ok(
        findOriginalCode.includes("setStoreAck(cleanAck);"),
        "FindOriginalReturnScreen must sync cleanAck to store"
      );
      assert.ok(
        findOriginalCode.includes("setStoreAy(assessmentYear);"),
        "FindOriginalReturnScreen must sync assessmentYear to store"
      );
    });
  });

  describe("Part 3: Draft Auto-Resume to Saved Step (Step 5 Review & Others)", () => {
    it("useRevisedItrDraft onSaveDraft saves acknowledgementNumber and assessmentYear", () => {
      assert.ok(
        hookCode.includes("cleanAck = acknowledgementNumber || store.acknowledgementNumber"),
        "onSaveDraft must extract cleanAck from options or store"
      );
      assert.ok(
        hookCode.includes("cleanAy = assessmentYear || store.assessmentYear"),
        "onSaveDraft must extract cleanAy from options or store"
      );
      assert.ok(
        hookCode.includes("acknowledgementNumber: cleanAck,"),
        "onSaveDraft payload must include acknowledgementNumber"
      );
      assert.ok(
        hookCode.includes("assessmentYear: cleanAy,"),
        "onSaveDraft payload must include assessmentYear"
      );
    });

    it("useRevisedItrDraftRestore does not early-return when revisedItrId is present", () => {
      assert.ok(
        !hookCode.includes("if (state.revisedItrId || state.revisionReason || state.formData) return;"),
        "useRevisedItrDraftRestore must not bail out early when store already has revisedItrId"
      );
    });

    it("useRevisedItrDraftRestore restores acknowledgementNumber and assessmentYear into store", () => {
      assert.ok(
        hookCode.includes("state.setAcknowledgementNumber(draftData.acknowledgementNumber);"),
        "Draft restore must populate store acknowledgementNumber"
      );
      assert.ok(
        hookCode.includes("state.setAssessmentYear(draftData.assessmentYear);"),
        "Draft restore must populate store assessmentYear"
      );
    });

    it("FindOriginalReturnScreen redirects to /service/revised-itr-review when draft step is 5", () => {
      assert.ok(
        findOriginalCode.includes("if (targetStep === 5)"),
        "FindOriginalReturnScreen must check for targetStep === 5"
      );
      assert.ok(
        findOriginalCode.includes("pathname: \"/service/revised-itr-review\""),
        "FindOriginalReturnScreen must route to /service/revised-itr-review"
      );
    });

    it("FindOriginalReturnScreen stays on Step 1 if isEditing === 'true'", () => {
      assert.ok(
        findOriginalCode.includes("if (params.isEditing === \"true\")"),
        "FindOriginalReturnScreen must stay on Step 1 if user clicked Edit from Review"
      );
    });

    it("ReviewRevisedComputationScreen falls back to storeAck and storeAy if route params are absent", () => {
      assert.ok(
        reviewCode.includes("const storeAck = useRevisedProgressStore((s) => s.acknowledgementNumber);"),
        "Review screen must read storeAck"
      );
      assert.ok(
        reviewCode.includes("const storeAy = useRevisedProgressStore((s) => s.assessmentYear);"),
        "Review screen must read storeAy"
      );
      assert.ok(
        reviewCode.includes("const assessmentYear = params.assessmentYear || storeAy || \"AY 2026-27\";"),
        "Review screen must fallback to storeAy"
      );
      assert.ok(
        reviewCode.includes("const ackNo = params.acknowledgementNumber || storeAck || \"\";"),
        "Review screen must fallback to storeAck"
      );
    });
  });

  describe("Part 4: Step 2 Default Selection to Unselected", () => {
    it("RevisionReasonScreen initializes selectedReason to null instead of defaulting to missed_income", () => {
      assert.ok(
        reasonCode.includes("useState<RevisionReasonId | null>((storedReason as RevisionReasonId) || null);"),
        "selectedReason must default to null when no reason is stored"
      );
      assert.ok(
        !reasonCode.includes("useState<RevisionReasonId>((storedReason as RevisionReasonId) || \"missed_income\")"),
        "selectedReason must not hardcode 'missed_income' as initial default"
      );
    });

    it("RevisionReasonScreen validates selectedReason before continue in handleContinue", () => {
      assert.ok(
        reasonCode.includes("if (!selectedReason)"),
        "handleContinue must check !selectedReason"
      );
      assert.ok(
        reasonCode.includes("Please select a reason for revision to proceed."),
        "handleContinue must alert user"
      );
    });

    it("RevisionReasonScreen validates selectedReason in handleUpdateAndContinue", () => {
      assert.ok(
        reasonCode.includes("if (!selectedReason)"),
        "handleUpdateAndContinue must check !selectedReason"
      );
      assert.ok(
        reasonCode.includes("Please select a reason for revision to proceed."),
        "handleUpdateAndContinue must alert user"
      );
    });

    it("RevisionReasonScreen disables continue button when no reason is selected", () => {
      assert.ok(
        reasonCode.includes("disabled={isSubmitting || !selectedReason}"),
        "Continue and Update & Continue buttons must be disabled when !selectedReason"
      );
    });
  });
});
