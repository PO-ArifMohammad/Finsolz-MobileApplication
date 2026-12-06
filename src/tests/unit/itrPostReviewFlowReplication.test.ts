import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

describe("ITR Filing Post-Review Flow Replicating Revised ITR", () => {
  const rootPath = path.resolve(process.cwd(), "src/modules/itr/itr-filing");
  const screenPath = path.resolve(rootPath, "screens/ItrFilingScreen/ItrFilingScreen.tsx");
  const workflowPath = path.resolve(rootPath, "hooks/useItrFilingWorkflow.ts");
  const reviewPath = path.resolve(rootPath, "components/Step5TaxSummaryReview/Step5TaxSummaryReview.tsx");
  const indicatorPath = path.resolve(rootPath, "components/ItrStepIndicator/ItrStepIndicator.tsx");
  const revisedWorkflowPath = path.resolve(process.cwd(), "src/modules/itr/revisedItr/hooks/useRevisedItrWorkflow.ts");

  it("1. Review Edit buttons trigger handleEditStep directly to target steps/sections", () => {
    const reviewContent = fs.readFileSync(reviewPath, "utf-8");
    assert.strictEqual(reviewContent.includes("onEditStep(0)"), true, "Must have Edit button for Personal Info");
    assert.strictEqual(reviewContent.includes("onEditStep(1)"), true, "Must have Edit button for Income Sources");
    assert.strictEqual(reviewContent.includes("onEditStep(2)"), true, "Must have Edit button for Documents");
    assert.strictEqual(reviewContent.includes('onEditStep(0, "bank")'), true, "Must have Edit button for Refund Bank");
  });

  it("2. ItrFilingScreen manages isEditMode and hides header back button during edit mode", () => {
    const screenContent = fs.readFileSync(screenPath, "utf-8");
    assert.strictEqual(screenContent.includes("isEditMode, setIsEditMode"), true, "Must have isEditMode state");
    assert.strictEqual(
      screenContent.includes("hideBackButton={isEditMode || currentStep === 3}"),
      true,
      "Header back button must be hidden in Review Edit Mode and on the Review step"
    );
    assert.strictEqual(
      screenContent.includes("setIsEditMode(true)"),
      true,
      "handleEditStep must set isEditMode to true"
    );
  });

  it("3. Update & Continue returns directly to Review screen (step 3) and clears isEditMode", () => {
    const screenContent = fs.readFileSync(screenPath, "utf-8");
    const workflowContent = fs.readFileSync(workflowPath, "utf-8");
    assert.strictEqual(
      screenContent.includes("onFinishEdit: () => setIsEditMode(false)"),
      true,
      "Workflow must reset edit mode on finish"
    );
    assert.strictEqual(
      workflowContent.includes("onFinishEdit?.();\n      setStep(3);") ||
      workflowContent.includes("onFinishEdit?.();") && workflowContent.includes("setStep(3);"),
      true,
      "Update & Continue handlers must invoke onFinishEdit and transition to step 3 (Review)"
    );
  });

  it("4. Back action and gestures in Review and Edit mode prompt Save to Draft modal matching Revised ITR", () => {
    const screenContent = fs.readFileSync(screenPath, "utf-8");
    const revisedContent = fs.readFileSync(revisedWorkflowPath, "utf-8");

    // Both must guard review or edit mode
    assert.strictEqual(
      revisedContent.includes("currentStep === 5") && revisedContent.includes("isEditMode"),
      true,
      "Revised ITR guards Review step 5 and edit mode"
    );
    assert.strictEqual(
      screenContent.includes("if (currentStep === 3 || isEditMode || isFormDirty())"),
      true,
      "ITR Filing hardware/gesture back must guard Review step 3 and isEditMode"
    );
    assert.strictEqual(
      screenContent.includes("openDraftModal()"),
      true,
      "Must open draft modal on back in Review or Edit mode"
    );
  });

  it("5. UniversalDraftModal contains exact Revised ITR actions and styling", () => {
    const screenContent = fs.readFileSync(screenPath, "utf-8");
    assert.strictEqual(screenContent.includes('title="Save Filing Progress?"'), true);
    assert.strictEqual(screenContent.includes('saveButtonText="Save as Draft & Exit"'), true);
    assert.strictEqual(screenContent.includes('discardButtonText="Discard & Exit"'), true);
    assert.strictEqual(screenContent.includes('cancelButtonText="Keep Editing"'), true);
    assert.strictEqual(screenContent.includes("onKeepEditing={handleCancel}"), true);
  });

  it("6. Final Submission clears draft and navigates to Application Success screen", () => {
    const workflowContent = fs.readFileSync(workflowPath, "utf-8");
    assert.strictEqual(workflowContent.includes("markSubmitted();"), true);
    assert.strictEqual(workflowContent.includes("await clearItrDraft();"), true);
    assert.strictEqual(workflowContent.includes('pathname: "/service/itr-success"'), true);
  });

  it("7. Source file line count strictly under 400 lines without loops or any", () => {
    const files = [screenPath, workflowPath, reviewPath, indicatorPath];
    files.map((file) => {
      const content = fs.readFileSync(file, "utf-8");
      const lines = content.split("\n").length;
      assert.ok(lines < 400, `${path.basename(file)} has ${lines} lines, exceeding 400`);
      assert.strictEqual(/\bfor\s*\(/.test(content), false, `Forbidden for loop in ${path.basename(file)}`);
      assert.strictEqual(/\bwhile\s*\(/.test(content), false, `Forbidden while loop in ${path.basename(file)}`);
      assert.strictEqual(/\.forEach\s*\(/.test(content), false, `Forbidden forEach in ${path.basename(file)}`);
    });
  });
});
