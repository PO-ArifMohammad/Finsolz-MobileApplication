import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  ACCOUNT_NOT_FOUND_MESSAGE,
  describeRevisedSaveError,
  isCustomerNotFound,
  parseRevisedApiError,
  pickRetryCustomerId,
} from "../../modules/itr/revisedItr/utils/revisedSaveError";

const notFound = new Error('HTTP error! Status: 404. Details: {"message":"Customer not found with ID: CIW4R5D3W7","status":404}');

describe("Revised ITR save errors", () => {
  it("parses status and message from the API layer's error text", () => {
    assert.deepEqual(parseRevisedApiError(notFound), { status: 404, message: "Customer not found with ID: CIW4R5D3W7" });
    assert.equal(isCustomerNotFound(notFound), true);
    assert.equal(isCustomerNotFound(new Error("HTTP error! Status: 404. Details: Revised ITR not found")), false);
  });

  it("shows a plain message with no raw JSON, status line or customer id", () => {
    const text = describeRevisedSaveError(notFound);
    assert.equal(text, ACCOUNT_NOT_FOUND_MESSAGE);
    assert.ok(!/CIW4R5D3W7|HTTP error|\{/.test(text));
    assert.match(describeRevisedSaveError(new Error("HTTP error! Status: 500. Details: NullPointerException")), /try again later/);
    assert.match(describeRevisedSaveError(new Error("HTTP error! Status: 401. Details: x")), /session has expired/);
    assert.equal(
      describeRevisedSaveError(new Error('HTTP error! Status: 400. Details: {"message":"Assessment year is required"}')),
      "Assessment year is required"
    );
    assert.equal(describeRevisedSaveError(undefined), "Failed to save revised ITR.");
  });

  it("retries only with a different, non-empty token customer id", () => {
    assert.equal(pickRetryCustomerId("CIW4R5D3W7", "CABC123456"), "CABC123456");
    assert.equal(pickRetryCustomerId("CIW4R5D3W7", "CIW4R5D3W7"), null);
    assert.equal(pickRetryCustomerId("CIW4R5D3W7", undefined), null);
    assert.equal(pickRetryCustomerId("CIW4R5D3W7", "  "), null);
  });

  it("the save and update calls use the token-id fallback and the screen uses the plain message (source check)", () => {
    const api = fs.readFileSync(new URL("../../modules/itr/revisedItr/services/RevisedItrApiService.ts", import.meta.url), "utf-8");
    assert.ok(api.includes('withTokenCustomerFallback(data, (d) => fetchApi("/register", "POST", d))'));
    assert.ok(api.includes("withTokenCustomerFallback(data, (d) => fetchApi(`/update/${revisedItrId}`"));
    const screen = fs.readFileSync(
      new URL("../../modules/itr/revisedItr/screens/FindOriginalReturnScreen/FindOriginalReturnScreen.tsx", import.meta.url),
      "utf-8"
    );
    assert.equal((screen.match(/describeRevisedSaveError\(e/g) || []).length, 2);
  });
});
