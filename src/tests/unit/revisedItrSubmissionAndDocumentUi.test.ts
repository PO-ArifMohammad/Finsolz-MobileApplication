import { describe, it } from "node:test";
import assert from "node:assert";
import fs from "node:fs";
import path from "node:path";

describe("Revised ITR — Post-Submission & Document UI Enhancements", () => {
  const root = path.resolve(__dirname, "../../..");

  it("RevisedItrScreen mounts Step 6 with CommonPostSubmissionScreen and handles submission success", () => {
    const screenPath = path.join(
      root,
      "src/modules/itr/revisedItr/screens/RevisedItrScreen/RevisedItrScreen.tsx"
    );
    const code = fs.readFileSync(screenPath, "utf8");

    assert.ok(
      code.includes("workflow.currentStep === 6"),
      "RevisedItrScreen must have a step 6 branch"
    );
    assert.ok(
      code.includes("CommonPostSubmissionScreen"),
      "Step 6 must render CommonPostSubmissionScreen directly"
    );
    assert.ok(
      code.includes("onSubmitSuccess={workflow.handleSubmissionSuccess}"),
      "Step 5 Review must receive handleSubmissionSuccess"
    );
    assert.ok(
      code.includes("router.replace(\"/(main)/home\" as any)") ||
      code.includes("router.replace('/(main)/home' as any)"),
      "Step 6 onGoHome must navigate to home cleanly"
    );
  });

  it("useRevisedItrWorkflow manages Step 6 and marks submission complete", () => {
    const hookPath = path.join(
      root,
      "src/modules/itr/revisedItr/hooks/useRevisedItrWorkflow.ts"
    );
    const code = fs.readFileSync(hookPath, "utf8");

    assert.ok(
      code.includes("handleSubmissionSuccess"),
      "Workflow must expose handleSubmissionSuccess"
    );
    assert.ok(
      code.includes("setCurrentStep(6)"),
      "handleSubmissionSuccess must transition to step 6"
    );
    assert.ok(
      code.includes("markSubmitted()"),
      "handleSubmissionSuccess must call markSubmitted"
    );
    assert.ok(
      code.includes("currentStep === 6") && code.includes("router.replace(\"/(main)/home\" as any)"),
      "handleBack on step 6 must navigate cleanly to home"
    );
  });

  it("ReviewRevisedComputationScreen delegates submit to onSubmitSuccess and removes document subtext", () => {
    const reviewPath = path.join(
      root,
      "src/modules/itr/revisedItr/screens/ReviewRevisedComputationScreen/ReviewRevisedComputationScreen.tsx"
    );
    const code = fs.readFileSync(reviewPath, "utf8");

    assert.ok(
      code.includes("onSubmitSuccess?: (config: any, appId: string) => void;"),
      "Review screen must accept onSubmitSuccess prop"
    );
    assert.ok(
      code.includes("onSubmitSuccess(successConfig, targetAppId)"),
      "Submit handler must invoke onSubmitSuccess when available"
    );
    assert.ok(
      !code.includes("uploadedDocSubtitle"),
      "Review screen must NOT display uploadedDocSubtitle (file name / size subtext)"
    );
    assert.ok(
      code.includes("<View") && code.includes("style={styles.uploadedDocItem}") && !code.includes("<TouchableOpacity\n                    key={doc.id}\n                    style={styles.uploadedDocItem}"),
      "Document row must be a View instead of a TouchableOpacity"
    );
    assert.ok(
      code.includes("style={styles.eyeIconBox}") && code.includes("setSelectedPreviewDoc"),
      "Preview must only be triggered by the eyeIconBox TouchableOpacity"
    );
  });

  it("SharedItrDocumentCard uses GstViewDocumentModal and GstRemoveConfirmModal", () => {
    const cardPath = path.join(
      root,
      "src/modules/itr/components/documents/SharedItrDocumentCard/SharedItrDocumentCard.tsx"
    );
    const code = fs.readFileSync(cardPath, "utf8");

    assert.ok(
      code.includes("import { GstViewDocumentModal }"),
      "Must import GstViewDocumentModal"
    );
    assert.ok(
      code.includes("import { GstRemoveConfirmModal }"),
      "Must import GstRemoveConfirmModal"
    );
    assert.ok(
      !code.includes("import { ViewDocumentModal }"),
      "Must not import legacy ViewDocumentModal"
    );
    assert.ok(
      !code.includes("import { RemoveConfirmModal }"),
      "Must not import legacy RemoveConfirmModal"
    );
    assert.ok(
      code.includes("<GstRemoveConfirmModal"),
      "Must render GstRemoveConfirmModal"
    );
    assert.ok(
      code.includes("<GstViewDocumentModal"),
      "Must render GstViewDocumentModal"
    );
    assert.ok(
      code.includes("cancelButtonText=\"Keep File\""),
      "GstRemoveConfirmModal must include 'Keep File' button text"
    );
  });
});
