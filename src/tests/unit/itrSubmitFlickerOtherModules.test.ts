/**
 * TDS Refund and Revised ITR submit: nothing on the review screen may change under the success screen.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const CR = String.fromCharCode(13);
const read = (rel: string) =>
  fs.readFileSync(new URL(`../../modules/itr/${rel}`, import.meta.url), "utf-8").split(CR).join("");

describe("Submit transition in TDS Refund and Revised ITR", () => {
  const tds = read("tds/screens/TdsRefundEstimateScreen/TdsRefundEstimateScreen.tsx");
  const submit = tds.slice(tds.indexOf("const handleSubmitApplication"), tds.indexOf("const uploadedDocs"));

  it("TDS keeps the submit button locked after success and unlocks only on failure", () => {
    assert.ok(!submit.includes("finally"), "no finally block that re-enables the button on success");
    const failure = submit.slice(submit.indexOf("} catch (err"));
    assert.ok(failure.includes("setIsSubmitting(false)"));
    assert.ok(submit.includes("if (!calculation || isSubmitting) return;"));
    assert.ok(submit.includes('pathname: "/service/tds-status"'), "same route as before");
  });

  it("Revised ITR resets its progress store only after the success screen is requested", () => {
    const rev = read("revisedItr/screens/ReviewRevisedComputationScreen/ReviewRevisedComputationScreen.tsx");
    const body = rev.slice(rev.indexOf("// 5. Update submission state"));
    const resetAt = body.indexOf("useRevisedProgressStore.getState().reset()");
    assert.ok(resetAt > body.indexOf("onSubmitSuccess(successConfig, targetAppId)"));
    assert.ok(resetAt > body.indexOf("router.replace"));
  });
});
