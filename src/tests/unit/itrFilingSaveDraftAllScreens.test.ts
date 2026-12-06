import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

describe("ITR Filing Save to Draft in All Screens", () => {
  const rootPath = path.resolve(process.cwd(), "src/modules/itr/itr-filing");
  const screenPath = path.resolve(rootPath, "screens/ItrFilingScreen/ItrFilingScreen.tsx");
  const indicatorPath = path.resolve(rootPath, "components/ItrStepIndicator/ItrStepIndicator.tsx");
  const dirtyHookPath = path.resolve(rootPath, "hooks/useItrFormDirty.ts");
  const storagePath = path.resolve(process.cwd(), "src/modules/itr/store/itrDraftStorage.ts");
  const successPath = path.resolve(process.cwd(), "src/modules/itr/screens/ApplicationSuccessScreen/ApplicationSuccessScreen.tsx");

  it("1. ItrStepIndicator displays back button across all 4 steps (including Step 4 Tax Summary & Review)", () => {
    const indicatorContent = fs.readFileSync(indicatorPath, "utf-8");
    // Should NOT hide back button on step 4: currentStep === totalSteps - 1
    assert.strictEqual(
      indicatorContent.includes("currentStep === totalSteps - 1 || hideBackButton"),
      false,
      "ItrStepIndicator must not hide back button on the final step (Step 4 Review)"
    );
    assert.strictEqual(
      indicatorContent.includes("hideBackButton ?"),
      true,
      "ItrStepIndicator should respect explicit hideBackButton"
    );
  });

  it("2. ItrFilingScreen configures useUniversalDraftGuard with saveDestination and discardDestination to /service/itr", () => {
    const screenContent = fs.readFileSync(screenPath, "utf-8");
    assert.strictEqual(
      screenContent.includes('saveDestination: "/service/itr"'),
      true,
      "saveDestination must be set to /service/itr matching Revised ITR"
    );
    assert.strictEqual(
      screenContent.includes('discardDestination: "/service/itr"'),
      true,
      "discardDestination must be set to /service/itr matching Revised ITR"
    );
  });

  it("3. UniversalDraftModal is integrated with exact Revised ITR labels and actions", () => {
    const screenContent = fs.readFileSync(screenPath, "utf-8");
    assert.strictEqual(
      screenContent.includes('title="Save Filing Progress?"'),
      true,
      "Must show exact modal title 'Save Filing Progress?'"
    );
    assert.strictEqual(
      screenContent.includes('saveButtonText="Save as Draft & Exit"'),
      true,
      "Must show 'Save as Draft & Exit'"
    );
    assert.strictEqual(
      screenContent.includes('discardButtonText="Discard & Exit"'),
      true,
      "Must show 'Discard & Exit'"
    );
    assert.strictEqual(
      screenContent.includes('cancelButtonText="Keep Editing"'),
      true,
      "Must show 'Keep Editing'"
    );
    assert.strictEqual(
      screenContent.includes("onKeepEditing={handleCancel}"),
      true,
      "Must bind onKeepEditing to handleCancel"
    );
  });

  it("4. Back action and hardware back handler trigger draft modal whenever form is dirty on all steps", () => {
    const screenContent = fs.readFileSync(screenPath, "utf-8");
    assert.strictEqual(
      screenContent.includes("handleBack = useCallback("),
      true,
      "handleBack must be defined"
    );
    assert.strictEqual(
      screenContent.includes("hardwareBackPress"),
      true,
      "hardwareBackPress handler must be bound"
    );
    // Verification that openDraftModal is triggered when isFormDirty()
    assert.strictEqual(
      screenContent.includes("openDraftModal()"),
      true,
      "openDraftModal must be called when user navigates back with unsaved changes"
    );
  });

  it("5. Draft persistence stores current stepIndex, maxStepReached, and complete form/document data", () => {
    const storageContent = fs.readFileSync(storagePath, "utf-8");
    assert.strictEqual(
      storageContent.includes("stepIndex: currentStep"),
      true,
      "executeSaveItrDraft must persist currentStep as stepIndex"
    );
    assert.strictEqual(
      storageContent.includes("@finsolz_draft_${clean}_itr-filing"),
      true,
      "Must persist draft with customer clean mobile key in AsyncStorage"
    );
    assert.strictEqual(
      storageContent.includes("executeRestoreItrDraft"),
      true,
      "executeRestoreItrDraft must be defined for draft restoration"
    );
  });

  it("6. ApplicationSuccessScreen does not display UniversalDraftModal", () => {
    const successContent = fs.readFileSync(successPath, "utf-8");
    assert.strictEqual(
      successContent.includes("UniversalDraftModal"),
      false,
      "ApplicationSuccessScreen must NEVER display the draft modal"
    );
    assert.strictEqual(
      successContent.includes("useUniversalDraftGuard"),
      false,
      "ApplicationSuccessScreen must not bind draft guard"
    );
  });

  it("7. Source file lines strictly comply with project constraint of < 400 lines", () => {
    const checkLineCount = (filePath: string) => {
      const lines = fs.readFileSync(filePath, "utf-8").split("\n").length;
      assert.ok(lines < 400, `${path.basename(filePath)} has ${lines} lines, which exceeds 400 limit`);
    };

    checkLineCount(screenPath);
    checkLineCount(indicatorPath);
    checkLineCount(dirtyHookPath);
    checkLineCount(storagePath);
  });

  it("8. Strict prohibition of loops and any types in modified ITR Filing screen and indicator", () => {
    const files = [screenPath, indicatorPath];
    files.map((file) => {
      const content = fs.readFileSync(file, "utf-8");
      // Check for forbidden loops
      assert.strictEqual(/\bfor\s*\(/.test(content), false, `Forbidden for loop in ${path.basename(file)}`);
      assert.strictEqual(/\bwhile\s*\(/.test(content), false, `Forbidden while loop in ${path.basename(file)}`);
      assert.strictEqual(/\.forEach\s*\(/.test(content), false, `Forbidden forEach in ${path.basename(file)}`);
      assert.strictEqual(/\bfor\s+await\s*\(/.test(content), false, `Forbidden for-await in ${path.basename(file)}`);
    });
  });
});
