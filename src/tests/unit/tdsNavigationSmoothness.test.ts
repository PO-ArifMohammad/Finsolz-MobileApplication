/**
 * TDS Refund: no white screen or lag while moving between screens.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const CR = String.fromCharCode(13);
const read = (rel: string) => fs.readFileSync(new URL(`../../${rel}`, import.meta.url), "utf-8").split(CR).join("");

describe("TDS navigation smoothness", () => {
  it("TDS stack screens use their own background instead of the white default", () => {
    const layout = read("app/_layout.tsx");
    for (const name of ["tds-form", "tds-checklist", "tds-estimate", "tds-payment"]) {
      assert.ok(layout.includes(`name="service/${name}" options={{ contentStyle: TDS_SCREEN_BACKGROUND }}`), name);
    }
  });
  it("the review screen loads its data after the transition, with a fallback", () => {
    const s = read("modules/itr/tds/screens/TdsRefundEstimateScreen/TdsRefundEstimateScreen.tsx");
    assert.ok(s.includes('addListener("transitionEnd", start)'));
    assert.ok(s.includes("setTimeout(start, TRANSITION_FALLBACK_MS)"));
  });
  it("the form keeps its saving state through the transition and clears it on focus", () => {
    const h = read("modules/itr/tds/screens/TdsRefundFormScreen/useTdsRefundForm.ts");
    const save = h.slice(h.indexOf("isSavingRef.current = true;"), h.indexOf("draftGuard.markSubmitted()"));
    assert.ok(!save.includes("finally"));
    assert.ok(h.includes("setIsSaving(false);\n    }, [])"));
  });
});

describe("Signed-in root cannot be swiped back to login (iOS)", () => {
  it("the (main) tab group disables the swipe-back gesture", () => {
    const layout = read("app/_layout.tsx");
    assert.ok(layout.includes('name="(main)" options={{ gestureEnabled: false, fullScreenGestureEnabled: false }}'));
  });
});
