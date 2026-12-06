/**
 * TDS form: after resuming a saved draft, Back keeps offering Save to Draft on every later visit.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const CR = String.fromCharCode(13);
const src = fs
  .readFileSync(new URL("../../modules/itr/tds/screens/TdsRefundFormScreen/useTdsRefundForm.ts", import.meta.url), "utf-8")
  .split(CR)
  .join("");

describe("TDS resumed draft back prompt", () => {
  it("marks the form as resumed when a saved draft is loaded", () => {
    assert.ok(src.includes("resumedFromDraftRef.current = Boolean(draftBank || draftBusiness || draftIncome || storeDraftForm)"));
  });
  it("stays dirty after resuming even without new edits, if there is data", () => {
    const dirty = src.slice(src.indexOf("const isDirtyNow"), src.indexOf("const draftGuard"));
    assert.ok(dirty.includes("if (resumedFromDraftRef.current) return hasAnyDataEntered();"));
    assert.ok(dirty.indexOf("isSubmitted") < dirty.indexOf("resumedFromDraftRef"), "submitted applications never prompt");
  });
  it("discarding the draft clears the resumed flag", () => {
    const discard = src.slice(src.indexOf("onDiscardDraft"), src.indexOf("initialSnapshotRef.current = null;"));
    assert.ok(discard.includes("resumedFromDraftRef.current = false"));
  });
});
