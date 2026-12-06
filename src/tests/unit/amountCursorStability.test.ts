/**
 * Amount fields format with Indian commas while the user types. The caret must stay next to the digit
 * being edited, whatever happens to the commas around it.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  cursorAfterFormatting,
  formatIndianAmount,
  locateAmountEdit,
  validateAmountInput,
} from "../../shared/formatters/currencyFormatter";

/** What AmountTextInput does for one keyboard edit: returns the new displayed text and cursor. */
function applyEdit(shown: string, cursor: number, inputText: string) {
  const edit = locateAmountEdit(shown, inputText, cursor);
  const validation = validateAmountInput(edit.text, { allowDecimals: false, allowNegative: false, maxDecimals: 2 });
  if (!validation.isValid) return { shown, cursor };
  const formatted = formatIndianAmount(validation.raw, false, 2);
  return { shown: formatted, cursor: cursorAfterFormatting(edit.text, edit.cursor, formatted) };
}

/** Types `ch` at `cursor`, like a keyboard does. */
const type = (state: { shown: string; cursor: number }, ch: string) =>
  applyEdit(state.shown, state.cursor, state.shown.slice(0, state.cursor) + ch + state.shown.slice(state.cursor));

/** Backspace at `cursor`. */
const backspace = (state: { shown: string; cursor: number }) =>
  applyEdit(state.shown, state.cursor, state.shown.slice(0, state.cursor - 1) + state.shown.slice(state.cursor));

describe("amount field cursor", () => {
  it("typing digits at the end keeps the caret at the end through every comma", () => {
    let state = { shown: "", cursor: 0 };
    for (const ch of "6448484848484") {
      state = type(state, ch);
      assert.equal(state.cursor, state.shown.length, state.shown);
    }
    assert.equal(state.shown, "64,48,48,48,48,484");
  });

  it("typing in the middle keeps the caret right after the typed digit", () => {
    // 1,25,000 with the caret after the "1": type 9 -> 19,25,000 and the caret sits after the 9
    const out = type({ shown: "1,25,000", cursor: 1 }, "9");
    assert.equal(out.shown, "19,25,000");
    assert.equal(out.shown.slice(0, out.cursor), "19");
    // caret after "25": type 7 -> 12,57,000, caret after the 7
    const out2 = type({ shown: "1,25,000", cursor: 4 }, "7");
    assert.equal(out2.shown, "12,57,000");
    assert.equal(out2.shown.slice(0, out2.cursor).replace(/,/g, ""), "1257");
  });

  it("repeated digits do not confuse the position", () => {
    const out = type({ shown: "488", cursor: 1 }, "8"); // 4|88 -> 48|88
    assert.equal(out.shown, "4,888");
    assert.equal(out.shown.slice(0, out.cursor).replace(/,/g, ""), "48");
  });

  it("backspace removes the digit before the caret and keeps the caret there", () => {
    const out = backspace({ shown: "12,34,567", cursor: 6 }); // after 3,4 -> delete 4
    assert.equal(out.shown, "1,23,567");
    assert.equal(out.shown.slice(0, out.cursor).replace(/,/g, ""), "123");
  });

  it("backspace over a comma deletes the digit before it instead of doing nothing", () => {
    const out = backspace({ shown: "1,25,000", cursor: 2 }); // caret right after the first comma
    assert.equal(out.shown, "25,000");
    assert.equal(out.cursor, 0);
    const out2 = backspace({ shown: "12,34,567", cursor: 3 }); // after "12,"
    assert.equal(out2.shown, "1,34,567");
    assert.equal(out2.shown.slice(0, out2.cursor).replace(/,/g, ""), "1");
  });

  it("deleting the last digit and clearing the field work", () => {
    let state = { shown: "1,234", cursor: 5 };
    for (let i = 0; i < 4; i++) state = backspace(state);
    assert.equal(state.shown, "");
    assert.equal(state.cursor, 0);
  });

  it("rejected input leaves text and caret alone", () => {
    const out = type({ shown: "1,000", cursor: 5 }, "x");
    assert.deepEqual(out, { shown: "1,000", cursor: 5 });
  });

  it("works without a usable caret hint (stale selection event)", () => {
    const edit = locateAmountEdit("1,25,000", "1,295,000", 0); // hint says 0, edit was after "1,2"
    assert.equal(edit.text, "1,295,000");
    assert.equal(edit.cursor, 4);
  });

  it("the component has no timers and ignores stale selection events (source check)", () => {
    const src = fs.readFileSync(new URL("../../shared/components/AmountTextInput/AmountTextInput.tsx", import.meta.url), "utf-8");
    assert.ok(!src.includes("setTimeout"));
    assert.ok(src.includes("pendingCursorRef") && src.includes("locateAmountEdit") && src.includes("cursorAfterFormatting"));
    assert.ok(src.includes("syncDisplayedText(newFormatted)"), "deleted-comma case re-syncs the text");
  });
});
