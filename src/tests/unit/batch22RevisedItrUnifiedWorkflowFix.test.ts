import { describe, it } from "node:test";
import assert from "node:assert";
import fs from "node:fs";
import path from "node:path";

describe("Batch 22 — Revised ITR Unified Workflow & GST Filing Alignment Fixes", () => {
  const rootDir = process.cwd().endsWith("mobile-app") ? path.resolve(process.cwd(), "..") : process.cwd();
  const workflowPath = path.join(
    rootDir,
    "mobile-app/src/modules/itr/revisedItr/hooks/useRevisedItrWorkflow.ts"
  );
  const containerScreenPath = path.join(
    rootDir,
    "mobile-app/src/modules/itr/revisedItr/screens/RevisedItrScreen/RevisedItrScreen.tsx"
  );
  const findOriginalPath = path.join(
    rootDir,
    "mobile-app/src/modules/itr/revisedItr/screens/FindOriginalReturnScreen/FindOriginalReturnScreen.tsx"
  );
  const reasonPath = path.join(
    rootDir,
    "mobile-app/src/modules/itr/revisedItr/screens/RevisionReasonScreen/RevisionReasonScreen.tsx"
  );
  const updateDetailsPath = path.join(
    rootDir,
    "mobile-app/src/modules/itr/revisedItr/screens/UpdateRevisedDetailsScreen/UpdateRevisedDetailsScreen.tsx"
  );
  const documentsPath = path.join(
    rootDir,
    "mobile-app/src/modules/itr/revisedItr/screens/RevisedDocumentsScreen/RevisedDocumentsScreen.tsx"
  );
  const reviewPath = path.join(
    rootDir,
    "mobile-app/src/modules/itr/revisedItr/screens/ReviewRevisedComputationScreen/ReviewRevisedComputationScreen.tsx"
  );
  const routePath = path.join(
    rootDir,
    "mobile-app/src/app/service/revised-itr.tsx"
  );

  const cleanStr = (s: string) => s.replace(/\r\n/g, "\n");

  const workflowCode = cleanStr(fs.readFileSync(workflowPath, "utf8"));
  const containerCode = cleanStr(fs.readFileSync(containerScreenPath, "utf8"));
  const findOriginalCode = cleanStr(fs.readFileSync(findOriginalPath, "utf8"));
  const reasonCode = cleanStr(fs.readFileSync(reasonPath, "utf8"));
  const updateDetailsCode = cleanStr(fs.readFileSync(updateDetailsPath, "utf8"));
  const documentsCode = cleanStr(fs.readFileSync(documentsPath, "utf8"));
  const reviewCode = cleanStr(fs.readFileSync(reviewPath, "utf8"));
  const routeCode = cleanStr(fs.readFileSync(routePath, "utf8"));

  describe("Part 1: useRevisedItrWorkflow Orchestration (GST Parity)", () => {
    it("manages currentStep with default step 1", () => {
      assert.ok(
        workflowCode.includes("setCurrentStep") && (workflowCode.includes("useState<number>(1)") || workflowCode.includes("return 1;")),
        "Workflow must initialize currentStep to 1"
      );
    });

    it("manages isEditMode for returning to Review step", () => {
      assert.ok(
        workflowCode.includes("useState<boolean>(") && workflowCode.includes("isEditMode"),
        "Workflow must initialize isEditMode"
      );
      assert.ok(
        workflowCode.includes("handleEditStep"),
        "Workflow must expose handleEditStep"
      );
    });

    it("handleContinueToNext advances step or returns to review if in edit mode", () => {
      assert.ok(
        workflowCode.includes("handleContinueToNext") && workflowCode.includes("setCurrentStep(5)") && workflowCode.includes("Math.min(prev + 1, 5)"),
        "handleContinueToNext must increment currentStep or return to step 5 in edit mode"
      );
    });

    it("handleBack returns to Review from edit mode, goes to the previous step on steps 2-5, and checks dirty at step 1", () => {
      assert.ok(
        workflowCode.includes("if (isEditMode) {\n      setIsEditMode(false);\n      setCurrentStep(5);\n      return;\n    }"),
        "handleBack in edit mode must return to the Review screen"
      );
      assert.ok(
        !workflowCode.includes("if (currentStep === 5) {\n      openDraftModal();"),
        "header back on Step 5 must not open the draft modal"
      );
      assert.ok(
        workflowCode.includes("if (currentStep > 1) {\n      setCurrentStep((prev) => prev - 1);\n      return;\n    }"),
        "handleBack must decrement step when currentStep > 1 without opening modal"
      );
      assert.ok(
        workflowCode.includes("if (hasAnyDataEntered()) {\n      openDraftModal();\n    } else {"),
        "handleBack on Step 1 must prompt draft modal only if data entered"
      );
    });

    it("attaches BackHandler for hardware back press on Android", () => {
      assert.ok(
        workflowCode.includes("BackHandler.addEventListener(\"hardwareBackPress\", onBackPress)"),
        "Workflow must register BackHandler hardwareBackPress"
      );
      assert.ok(
        workflowCode.includes("currentStep === 5") && workflowCode.includes("openDraftModal()"),
        "Hardware back press on step 5 must prompt draft modal"
      );
      assert.ok(
        workflowCode.includes("isEditMode") && workflowCode.includes("openDraftModal()"),
        "Hardware back press in edit mode must prompt draft modal"
      );
    });

    it("uses UniversalDraftGuard with router.back pop to prevent duplicate navigation stack entries", () => {
      assert.ok(
        workflowCode.includes("useUniversalDraftGuard({\n    isSubmitted: () => isSubmitted || currentStep > 5,\n    isDirty: () => !isSubmitted && hasAnyDataEntered(),\n    onSaveDraft,\n    onDiscardDraft,\n  })"),
        "Draft guard must not hardcode saveDestination to avoid duplicate stack entries"
      );
    });

    it("persists draft on save and clears store on discard", () => {
      assert.ok(
        workflowCode.includes("saveRevisedItrDraft(draftPayload as any);"),
        "onSaveDraft must call saveRevisedItrDraft"
      );
      assert.ok(
        workflowCode.includes("clearRevisedItrDraft();\n    useRevisedProgressStore.getState().reset();"),
        "onDiscardDraft must clearRevisedItrDraft and reset store"
      );
    });
  });

  describe("Part 2: RevisedItrScreen Multi-Step Container (Single Root Modal)", () => {
    it("renders FindOriginalReturnScreen on step 1 with workflow callbacks", () => {
      assert.ok(
        containerCode.includes("workflow.currentStep === 1 && ("),
        "Renders step 1 conditionally"
      );
      assert.ok(
        containerCode.includes("<FindOriginalReturnScreen\n          onContinue={workflow.handleContinueToNext}"),
        "Passes workflow.handleContinueToNext to step 1"
      );
    });

    it("renders RevisionReasonScreen on step 2 with workflow callbacks", () => {
      assert.ok(
        containerCode.includes("workflow.currentStep === 2 && ("),
        "Renders step 2 conditionally"
      );
      assert.ok(
        containerCode.includes("<RevisionReasonScreen\n          onContinue={workflow.handleContinueToNext}"),
        "Passes workflow.handleContinueToNext to step 2"
      );
    });

    it("renders UpdateRevisedDetailsScreen on step 3 with workflow callbacks", () => {
      assert.ok(
        containerCode.includes("workflow.currentStep === 3 && ("),
        "Renders step 3 conditionally"
      );
      assert.ok(
        containerCode.includes("<UpdateRevisedDetailsScreen\n          onContinue={workflow.handleContinueToNext}"),
        "Passes workflow.handleContinueToNext to step 3"
      );
    });

    it("renders RevisedDocumentsScreen on step 4 with workflow callbacks", () => {
      assert.ok(
        containerCode.includes("workflow.currentStep === 4 && ("),
        "Renders step 4 conditionally"
      );
      assert.ok(
        containerCode.includes("<RevisedDocumentsScreen\n          onContinue={workflow.handleContinueToNext}"),
        "Passes workflow.handleContinueToNext to step 4"
      );
    });

    it("renders ReviewRevisedComputationScreen on step 5 with workflow callbacks", () => {
      assert.ok(
        containerCode.includes("workflow.currentStep === 5 && ("),
        "Renders step 5 conditionally"
      );
      assert.ok(
        containerCode.includes("<ReviewRevisedComputationScreen\n          onEditStep={workflow.handleEditStep}"),
        "Passes workflow.handleEditStep to step 5"
      );
    });

    it("mounts a single UniversalDraftModal at root of RevisedItrScreen", () => {
      assert.ok(
        containerCode.includes("<UniversalDraftModal\n        visible={workflow.showDraftModal}"),
        "Container must mount single UniversalDraftModal"
      );
      assert.ok(
        containerCode.includes("onSaveAndExit={workflow.handleSaveAndExit}"),
        "Modal binds handleSaveAndExit"
      );
      assert.ok(
        containerCode.includes("onDiscardAndExit={workflow.handleDiscardAndExit}"),
        "Modal binds handleDiscardAndExit"
      );
      assert.ok(
        containerCode.includes("onCancel={workflow.handleCancel}"),
        "Modal binds handleCancel"
      );
    });
  });

  describe("Part 3: Step Components Workflow Props & Draft Isolation", () => {
    it("FindOriginalReturnScreen supports onContinue callback and suppresses local modal when controlled", () => {
      assert.ok(
        findOriginalCode.includes("if (onContinue) {\n        onContinue();\n      }"),
        "Step 1 calls onContinue when provided"
      );
      assert.ok(
        findOriginalCode.includes("!isWorkflowControlled && (\n        <UniversalDraftModal"),
        "Step 1 suppresses local modal when workflow controlled"
      );
    });

    it("RevisionReasonScreen supports onContinue callback and suppresses local modal when controlled", () => {
      assert.ok(
        reasonCode.includes("if (onContinue)") && reasonCode.includes("onContinue("),
        "Step 2 calls onContinue when provided"
      );
      assert.ok(
        reasonCode.includes("!isWorkflowControlled && (\n        <UniversalDraftModal"),
        "Step 2 suppresses local modal when workflow controlled"
      );
    });

    it("UpdateRevisedDetailsScreen supports onContinue callback and suppresses local modal when controlled", () => {
      assert.ok(
        updateDetailsCode.includes("const storeRevisionReason = useRevisedProgressStore((s) => s.revisionReason);"),
        "Step 3 reads revisionReason directly from useRevisedProgressStore"
      );
      assert.ok(
        updateDetailsCode.includes("if (onContinue) {\n        onContinue();\n      }"),
        "Step 3 calls onContinue when provided"
      );
      assert.ok(
        updateDetailsCode.includes("!isWorkflowControlled && (\n        <UniversalDraftModal"),
        "Step 3 suppresses local modal when workflow controlled"
      );
    });

    it("RevisedDocumentsScreen supports onContinue callback and suppresses local modal when controlled", () => {
      assert.ok(
        documentsCode.includes("const storeRevisionReason = useRevisedProgressStore((s) => s.revisionReason);"),
        "Step 4 reads revisionReason directly from useRevisedProgressStore"
      );
      assert.ok(
        documentsCode.includes("if (onContinue) {\n        onContinue();\n      }"),
        "Step 4 calls onContinue when provided"
      );
      assert.ok(
        documentsCode.includes("!isWorkflowControlled && (\n        <UniversalDraftModal"),
        "Step 4 suppresses local modal when workflow controlled"
      );
    });

    it("ReviewRevisedComputationScreen supports onEditStep callback and suppresses local modal when controlled", () => {
      assert.ok(
        reviewCode.includes("if (onEditStep) {\n      onEditStep(1);\n    }"),
        "Step 5 edit original return calls onEditStep(1)"
      );
      assert.ok(
        reviewCode.includes("if (onEditStep) {\n      onEditStep(2);\n    }"),
        "Step 5 edit reason calls onEditStep(2)"
      );
      assert.ok(
        reviewCode.includes("if (onEditStep) {\n      onEditStep(3);\n    }"),
        "Step 5 edit details calls onEditStep(3)"
      );
      assert.ok(
        reviewCode.includes("if (onEditStep) {\n      onEditStep(4);\n    }"),
        "Step 5 edit docs calls onEditStep(4)"
      );
      assert.ok(
        reviewCode.includes("!isWorkflowControlled && (\n        <UniversalDraftModal"),
        "Step 5 suppresses local modal when workflow controlled"
      );
    });
  });

  describe("Part 4: Route File Entry Point", () => {
    it("/service/revised-itr route renders RevisedItrScreen container", () => {
      assert.ok(
        routeCode.includes("import RevisedItrScreen from \"@/modules/itr/revisedItr/screens/RevisedItrScreen\";"),
        "Route file must import RevisedItrScreen"
      );
      assert.ok(
        routeCode.includes("return <RevisedItrScreen />;"),
        "Route component must render RevisedItrScreen"
      );
    });
  });
});
