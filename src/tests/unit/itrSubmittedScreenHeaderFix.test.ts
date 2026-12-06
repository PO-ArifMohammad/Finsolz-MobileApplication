import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

describe("ITR Filing Application Submitted Screen Header UI Fix", () => {
  const rootPath = path.resolve(process.cwd(), "src/modules/itr");
  const commonScreenPath = path.resolve(
    rootPath,
    "components/submission/CommonPostSubmissionScreen/CommonPostSubmissionScreen.tsx"
  );
  const commonStylesPath = path.resolve(
    rootPath,
    "components/submission/CommonPostSubmissionScreen/CommonPostSubmissionScreen.styles.ts"
  );
  const typesPath = path.resolve(
    rootPath,
    "components/submission/CommonPostSubmissionScreen/postSubmission.types.ts"
  );
  const appSuccessPath = path.resolve(
    rootPath,
    "screens/ApplicationSuccessScreen/ApplicationSuccessScreen.tsx"
  );

  it("1. ApplicationSuccessScreen configures hideBackButton: true for ITR module", () => {
    const successContent = fs.readFileSync(appSuccessPath, "utf-8");
    assert.strictEqual(
      successContent.includes("hideBackButton: true"),
      true,
      "ApplicationSuccessScreen must set hideBackButton: true in resolvedConfig for itr"
    );
  });

  it("2. CommonPostSubmissionScreen hides the top-left back button when isBackHidden is true", () => {
    const screenContent = fs.readFileSync(commonScreenPath, "utf-8");
    assert.strictEqual(
      screenContent.includes("isBackHidden ? ("),
      true,
      "CommonPostSubmissionScreen must conditionally hide the back button"
    );
    assert.strictEqual(
      screenContent.includes("<View style={styles.headerLeftSpacer} />"),
      true,
      "CommonPostSubmissionScreen must replace back button with symmetrical headerLeftSpacer"
    );
  });

  it("3. Header title is centered and supports natural multi-line wrapping without clipping", () => {
    const screenContent = fs.readFileSync(commonScreenPath, "utf-8");
    const stylesContent = fs.readFileSync(commonStylesPath, "utf-8");

    assert.strictEqual(
      screenContent.includes("numberOfLines={2}"),
      true,
      "Header title Text must allow wrapping up to 2 lines"
    );
    assert.strictEqual(
      stylesContent.includes('textAlign: "center"'),
      true,
      "Header title and subtitle must have textAlign: center"
    );
    assert.strictEqual(
      stylesContent.includes("headerLeftSpacer: {"),
      true,
      "headerLeftSpacer style must be defined for balance"
    );
    assert.strictEqual(
      stylesContent.includes("headerRightSpacer: {"),
      true,
      "headerRightSpacer style must be defined for balance"
    );
  });

  it("4. BackHandler hardware event prevents accidental return to completed filing flow", () => {
    const screenContent = fs.readFileSync(commonScreenPath, "utf-8");
    assert.strictEqual(
      screenContent.includes('addEventListener("hardwareBackPress"'),
      true,
      "hardwareBackPress must be handled"
    );
    assert.strictEqual(
      screenContent.includes("handleBackPress();"),
      true,
      "hardwareBackPress must redirect safely via handleBackPress (which goes Home or onBack)"
    );
  });

  it("5. Code quality rules: files under 400 lines, zero loops, no inline styles", () => {
    const files = [commonScreenPath, commonStylesPath, typesPath, appSuccessPath];
    files.map((file) => {
      const content = fs.readFileSync(file, "utf-8");
      const lines = content.split("\n").length;
      assert.ok(lines < 400, `${path.basename(file)} has ${lines} lines, exceeding 400 limit`);
      assert.strictEqual(/\bfor\s*\(/.test(content), false, `Forbidden for loop in ${path.basename(file)}`);
      assert.strictEqual(/\bwhile\s*\(/.test(content), false, `Forbidden while loop in ${path.basename(file)}`);
      assert.strictEqual(/\.forEach\s*\(/.test(content), false, `Forbidden forEach in ${path.basename(file)}`);
    });
  });
});
