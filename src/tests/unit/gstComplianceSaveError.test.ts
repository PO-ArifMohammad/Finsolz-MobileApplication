/**
 * GST Compliance save errors: the backend answers a rejected upload with HTTP 400 and a message that
 * names an internal form field. The user must see a plain message, with no internals or raw SQL.
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { ApiError } from "../../core/api/apiError";
import { parseCreatedComplianceId, sanitizeComplianceSaveError } from "../../modules/gst/gst-compliance/utils/complianceResponse";

const UPLOAD_MESSAGE =
  "One of the selected files could not be accepted. Please upload a valid PDF, JPG, PNG, HEIC, HEIF or Excel file.";

describe("sanitizeComplianceSaveError", () => {
  it("replaces the backend's upload rejection (which names an internal field) with a plain message", () => {
    for (const raw of [
      "Unsupported file type for reconciliationFile1",
      "Unsupported file type for noticeFile",
      "Invalid PDF file content",
      "Invalid JPEG file content",
      "Invalid PNG file content",
      "Invalid HEIC/HEIF file content",
    ]) {
      assert.equal(sanitizeComplianceSaveError(new ApiError(raw, 400, "API_ERROR")), UPLOAD_MESSAGE, raw);
    }
  });

  it("keeps the other mappings: size, session, timeout, network, 5xx and database leaks", () => {
    assert.match(sanitizeComplianceSaveError(new ApiError("File size cannot exceed 10 MB for noticeFile", 400, "X")), /10 MB/);
    assert.match(sanitizeComplianceSaveError(new ApiError("x", 401, "X")), /session has expired/);
    assert.match(sanitizeComplianceSaveError(new ApiError("x", 408, "TIMEOUT")), /timed out/);
    assert.match(sanitizeComplianceSaveError(new ApiError("x", 0, "NETWORK_ERROR")), /Unable to connect/);
    assert.match(sanitizeComplianceSaveError(new ApiError("NullPointerException at com.x", 500, "X")), /try again later/);
    const leaked = sanitizeComplianceSaveError(
      new ApiError("could not execute statement; violates foreign key constraint Key (cust_id)=(ABC)", 400, "X")
    );
    assert.ok(!/foreign key|cust_id|ABC/i.test(leaked));
  });

  it("still shows ordinary validation messages", () => {
    assert.equal(
      sanitizeComplianceSaveError(new ApiError("GSTR-2B number is required for reconciliation support", 400, "X")),
      "GSTR-2B number is required for reconciliation support"
    );
  });
});

describe("compliance create response", () => {
  it("parses the compliance id from JSON and from text", () => {
    assert.equal(parseCreatedComplianceId({ complianceId: "COMP-2026-0001" }), "COMP-2026-0001");
    assert.equal(parseCreatedComplianceId("Compliance ID: COMP-2026-0002"), "COMP-2026-0002");
    assert.equal(parseCreatedComplianceId(null), null);
  });
});

describe("GST compliance API request construction (source check)", () => {
  const src = fs.readFileSync(new URL("../../modules/gst/services/gstComplianceApi.ts", import.meta.url), "utf-8");

  it("creates with POST /api/v1/gst/compliance/create and updates an existing record instead of creating", () => {
    assert.ok(src.includes("/api/v1/gst/compliance/create"));
    const hook = fs.readFileSync(
      new URL("../../modules/gst/gst-compliance/hooks/useComplianceForm.ts", import.meta.url),
      "utf-8"
    );
    assert.ok(hook.includes("if (activeId)") && hook.includes("gstComplianceApi.updateCompliance(formData.gstin, activeId"));
  });

  it("sends the form data part as JSON and each file with its own name and extension-resolved type", () => {
    assert.ok(src.includes('formData.append("data", JSON.stringify(dto))'));
    for (const field of ["reconciliationFile1", "reconciliationFile2", "noticeFile"]) {
      assert.ok(src.includes(`"${field}"`), field);
    }
  });

  it("does not log the auth token or the request payload", () => {
    assert.ok(!/logger\.\w+\([^)]*token/i.test(src));
    assert.ok(!/logger\.\w+\([^)]*JSON\.stringify\(dto\)/.test(src));
  });
});

describe("TDS save: signed-out requests and raw database errors", () => {
  it("shows no SQL or internal ids for a database error from the server", async () => {
    const { describeSaveError } = await import("../../modules/itr/tds/screens/TdsRefundFormScreen/tdsFormHelpers");
    const sql = new ApiError(
      'could not execute statement [ERROR: insert or update on table "tds_refund" violates foreign key constraint "fk3m" Detail: Key (cust_id)=(anonymousUser) is not present in table "customers".]',
      500,
      "X"
    );
    const text = describeSaveError(sql);
    assert.ok(!/sql|constraint|anonymousUser|tds_refund|cust_id|insert/i.test(text), text);
    assert.match(describeSaveError(new ApiError("x", 401, "X")), /session has expired/);
    assert.equal(describeSaveError(new ApiError("PAN is invalid", 400, "X")), "PAN is invalid");
  });

  it("every TDS save and update checks the sign-in first (source check)", () => {
    const src = fs.readFileSync(new URL("../../modules/itr/tds/services/tdsBankAndIncomeApiService.ts", import.meta.url), "utf-8");
    assert.equal((src.match(/await ensureSignedIn\(\);/g) || []).length, 4);
    const session = fs.readFileSync(new URL("../../modules/itr/tds/services/tdsSession.ts", import.meta.url), "utf-8");
    assert.ok(session.includes("tokenRefreshManager.attemptRefresh()") && session.includes('"SESSION_EXPIRED"'));
  });
});
