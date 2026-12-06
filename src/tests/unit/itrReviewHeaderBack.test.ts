import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

describe("ITR review step", () => {
  it("hides the header back arrow", () => {
    const src = fs.readFileSync(new URL("../../modules/itr/itr-filing/screens/ItrFilingScreen/ItrFilingScreen.tsx", import.meta.url), "utf-8");
    assert.ok(src.includes("hideBackButton={isEditMode || currentStep === 3}"));
  });
});
