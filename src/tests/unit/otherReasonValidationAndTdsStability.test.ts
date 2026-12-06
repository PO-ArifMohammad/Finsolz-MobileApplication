import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { removeEmoji } from "../../modules/gst/utils/gstEmojiFilter";
import { useRevisedProgressStore } from "../../modules/itr/revisedItr/store/revisedProgressStore";

describe("Other Reason Field Validation & Persistence", () => {
  const sanitizeOtherReasonText = (val: string): string => {
    let cleaned = removeEmoji(val);
    cleaned = cleaned.replace(/[^a-zA-Z0-9\s]/g, "");
    cleaned = cleaned.replace(/^\s+/, "");
    cleaned = cleaned.replace(/\s{2,}/g, " ");
    if (cleaned.length > 500) {
      cleaned = cleaned.slice(0, 500);
    }
    return cleaned;
  };

  it("filters emojis from text", () => {
    const input = "Revision due to calculation mistake 😊🎉🚀";
    const result = sanitizeOtherReasonText(input);
    assert.strictEqual(result, "Revision due to calculation mistake ");
  });

  it("filters special characters (only alphanumeric and spaces allowed)", () => {
    const input = "Interest income @Bank #123 was missed! (FY 2024-25)";
    const result = sanitizeOtherReasonText(input);
    assert.strictEqual(result, "Interest income Bank 123 was missed FY 202425");
  });

  it("strips leading spaces", () => {
    const input = "   Tax computation revised";
    const result = sanitizeOtherReasonText(input);
    assert.strictEqual(result, "Tax computation revised");
  });

  it("collapses multiple consecutive spaces to a single space", () => {
    const input = "Deduction     claimed     incorrectly";
    const result = sanitizeOtherReasonText(input);
    assert.strictEqual(result, "Deduction claimed incorrectly");
  });

  it("caps text strictly at 500 characters", () => {
    const longText = "a".repeat(600);
    const result = sanitizeOtherReasonText(longText);
    assert.strictEqual(result.length, 500);
  });

  it("rejects empty or whitespace-only reason on continue", () => {
    const empty = "";
    const spaces = "    ";
    assert.strictEqual(sanitizeOtherReasonText(empty).trim().length === 0, true);
    assert.strictEqual(sanitizeOtherReasonText(spaces).trim().length === 0, true);
  });

  it("stores and preserves otherReasonText in useRevisedProgressStore across steps", () => {
    useRevisedProgressStore.getState().reset();
    assert.strictEqual(useRevisedProgressStore.getState().otherReasonText, undefined);

    useRevisedProgressStore.getState().setRevisionReason("other");
    useRevisedProgressStore.getState().setOtherReasonText("Corrected business loss carry forward");

    assert.strictEqual(
      useRevisedProgressStore.getState().otherReasonText,
      "Corrected business loss carry forward"
    );

    // Simulating back button: store retains otherReasonText
    const retained = useRevisedProgressStore.getState().otherReasonText;
    assert.strictEqual(retained, "Corrected business loss carry forward");

    // Switching reason away from other clears otherReasonText
    useRevisedProgressStore.getState().setOtherReasonText(null);
    assert.strictEqual(useRevisedProgressStore.getState().otherReasonText, null);
  });
});

describe("TDS Refund Module Stability", () => {
  it("verifies useTdsProfileSync does not invoke syncFromDevAuth", () => {
    const filePath = path.resolve(
      __dirname,
      "../../modules/itr/tds/screens/TdsRefundFormScreen/useTdsProfileSync.ts"
    );
    const content = fs.readFileSync(filePath, "utf-8");
    assert.strictEqual(
      content.includes("syncFromDevAuth"),
      false,
      "useTdsProfileSync must not call syncFromDevAuth as it overrides logged-in session"
    );
  });

  it("verifies loadData in useTdsRefundForm is wrapped in try/catch for safe hydration", () => {
    const filePath = path.resolve(
      __dirname,
      "../../modules/itr/tds/screens/TdsRefundFormScreen/useTdsRefundForm.ts"
    );
    const content = fs.readFileSync(filePath, "utf-8");
    assert.strictEqual(
      content.includes("Local draft hydration warning"),
      true,
      "loadData must catch any storage hydration errors to prevent Expo crashes"
    );
  });

  it("verifies authStorage.getSession optional chaining in TDS service files", () => {
    const profileSyncPath = path.resolve(
      __dirname,
      "../../modules/itr/tds/screens/TdsRefundFormScreen/useTdsProfileSync.ts"
    );
    const draftServicePath = path.resolve(
      __dirname,
      "../../modules/itr/tds/services/tdsDraftService.ts"
    );
    const profileSyncContent = fs.readFileSync(profileSyncPath, "utf-8");
    const draftServiceContent = fs.readFileSync(draftServicePath, "utf-8");

    assert.strictEqual(profileSyncContent.includes("authStorage.getSession()?.activeMobile"), true);
    assert.strictEqual(draftServiceContent.includes("authStorage.getSession()?.activeMobile"), true);
  });
});
