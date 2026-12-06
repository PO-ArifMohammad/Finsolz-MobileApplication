/**
 * ITR submit: the review screen must not change under the success screen during the transition.
 * The form is reset only after the screen unmounts, the button stays locked, and a failure unlocks it.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const CR = String.fromCharCode(13);
const src = fs
  .readFileSync(new URL("../../modules/itr/itr-filing/hooks/useItrFilingWorkflow.ts", import.meta.url), "utf-8")
  .split(CR)
  .join("");
const submit = src.slice(src.indexOf("const handleSubmitApplication"));

describe("ITR submit transition", () => {
  it("does not reset the form before navigating to the success screen", () => {
    const beforeReplace = submit.slice(0, submit.indexOf("router.replace"));
    assert.ok(!/resetForm\??\.?\(/.test(beforeReplace), "resetForm must not run before router.replace");
    assert.ok(beforeReplace.includes("resetOnExitRef.current = true"));
  });

  it("resets the form when the screen unmounts", () => {
    const cleanup = src.slice(src.indexOf("() => () => {"));
    assert.ok(cleanup.includes("resetOnExitRef.current") && cleanup.includes("resetFormRef.current?.()"));
  });

  it("keeps the button locked on success and unlocks it on failure", () => {
    const success = submit.slice(submit.indexOf("markSubmitted()"), submit.indexOf("} catch (err"));
    assert.ok(!success.includes("setIsSubmitting(false)"), "success path must not re-enable the button");
    const failure = submit.slice(submit.indexOf("} catch (err"));
    assert.ok(failure.includes("submitLockRef.current = false") && failure.includes("setIsSubmitting(false)"));
    assert.ok(failure.includes("Submission Error"));
  });

  it("blocks a second tap synchronously", () => {
    assert.ok(submit.includes("if (isSubmitting || submitLockRef.current) return;"));
    assert.ok(submit.indexOf("submitLockRef.current = true") < submit.indexOf("ItrApiService.savePersonalInfo"));
  });

  it("the submit API call, application creation and success route are unchanged", () => {
    for (const needle of [
      "ItrApiService.submitFiling(itrId, pushToken)",
      '"itr-filing"',
      '"/service/itr-success"',
      "await clearItrDraft()",
      "markSubmitted()",
    ]) {
      assert.ok(submit.includes(needle), needle);
    }
  });
});
