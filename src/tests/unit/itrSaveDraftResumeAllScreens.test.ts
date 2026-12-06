import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const readSource = (relPath: string): string =>
  fs.readFileSync(path.join(__dirname, "..", "..", relPath), "utf-8").replace(/\r\n/g, "\n");

describe("ITR Filing Save Draft Navigation, Removal Prevention & No-Header-Button Requirements", () => {
  const indicatorSource = readSource("modules/itr/itr-filing/components/ItrStepIndicator/ItrStepIndicator.tsx");
  const indicatorStyles = readSource("modules/itr/itr-filing/components/ItrStepIndicator/ItrStepIndicator.styles.ts");
  const screenSource = readSource("modules/itr/itr-filing/screens/ItrFilingScreen/ItrFilingScreen.tsx");
  const screenStyles = readSource("modules/itr/itr-filing/screens/ItrFilingScreen/ItrFilingScreen.styles.ts");
  const storageSource = readSource("modules/itr/store/itrDraftStorage.ts");

  it("1. ItrStepIndicator and styles must NOT render or define header Save Draft button", () => {
    assert.ok(
      !indicatorSource.includes("saveDraftHeaderBtn"),
      "ItrStepIndicator must not contain saveDraftHeaderBtn"
    );
    assert.ok(
      !indicatorSource.includes("Save Draft"),
      "ItrStepIndicator must not have permanently visible Save Draft text"
    );
    assert.ok(
      !indicatorStyles.includes("saveDraftHeaderBtn:"),
      "ItrStepIndicator.styles must not have saveDraftHeaderBtn style"
    );
    assert.ok(
      indicatorSource.includes("<View style={styles.rightSpacer} />"),
      "ItrStepIndicator top bar must maintain symmetrical layout with rightSpacer"
    );
  });

  it("2. Step 0 (Category Selection) header must NOT render Save Draft button", () => {
    assert.ok(
      !screenSource.includes("saveDraftHeaderBtn"),
      "ItrFilingScreen must not have saveDraftHeaderBtn in Step 0 or anywhere"
    );
    assert.ok(
      !screenStyles.includes("saveDraftHeaderBtn:"),
      "ItrFilingScreen.styles must not contain saveDraftHeaderBtn"
    );
    assert.ok(
      screenSource.includes("onPress={handleBack}"),
      "Step 0 header back button must call handleBack"
    );
  });

  it("3. All subsequent steps use ItrStepIndicator without onSaveDraft prop", () => {
    assert.ok(
      screenSource.includes("<ItrStepIndicator"),
      "ItrFilingScreen must render ItrStepIndicator"
    );
    assert.ok(
      !screenSource.includes("onSaveDraft="),
      "ItrStepIndicator invocation must not pass onSaveDraft"
    );
    assert.ok(
      screenSource.includes("onBack={handleBack}"),
      "ItrStepIndicator onBack must be wired to handleBack"
    );
  });

  it("4. Back navigation and hardware Back guard against duplicate modal openings", () => {
    assert.ok(
      screenSource.includes("if (showDraftModal) return;"),
      "handleBack must check if showDraftModal is already active to prevent duplicates"
    );
    assert.ok(
      screenSource.includes("if (showDraftModal) return true;"),
      "BackHandler hardwareBackPress must check if showDraftModal is active"
    );
  });

  it("5. useUniversalDraftGuard intercepts route removal and edge-swipe gestures", () => {
    assert.ok(
      screenSource.includes("const {\n    showDraftModal,\n    openDraftModal,\n    markSubmitted,\n    handleSaveAndExit,\n    handleDiscardAndExit,\n    handleCancel,\n  } = useUniversalDraftGuard({"),
      "ItrFilingScreen must use useUniversalDraftGuard"
    );
    assert.ok(
      screenSource.includes("isDirty: isFormDirty,"),
      "Draft guard must check isFormDirty"
    );
    assert.ok(
      screenSource.includes("<UniversalDraftModal\n        visible={showDraftModal}\n        onSaveAndExit={handleSaveAndExit}\n        onDiscardAndExit={handleDiscardAndExit}\n        onCancel={handleCancel}\n      />"),
      "UniversalDraftModal must be present for saving, discarding, and cancelling"
    );
  });

  it("6. Single persistent draft model: saveItrDraft reuses existing draft ID", () => {
    assert.ok(
      storageSource.includes("id: existingDraft?.id || \"itr-draft\""),
      "saveItrDraft must preserve existing draft id to avoid creating duplicate applications"
    );
  });

  it("7. Exact step persistence and restoration without skipping or advancing steps", () => {
    assert.ok(
      storageSource.includes("stepIndex: currentStep"),
      "saveItrDraft must persist exact currentStep as stepIndex"
    );
    assert.ok(
      storageSource.includes("const restoredStep =\n        typeof draftData.stepIndex === \"number\"\n          ? draftData.stepIndex"),
      "restoreItrDraft must extract exact restoredStep"
    );
    assert.ok(
      screenSource.includes("const targetStep = params.step !== undefined && !isNaN(Number(params.step))\n            ? Number(params.step)\n            : (state.currentStep ?? 0);\n          setStep(targetStep);"),
      "ItrFilingScreen must set step exactly to restored step or route step parameter"
    );
  });
});
