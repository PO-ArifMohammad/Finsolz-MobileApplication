import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const readSource = (relPath: string): string =>
  fs.readFileSync(path.join(__dirname, "..", "..", relPath), "utf-8").replace(/\r\n/g, "\n");

describe("ITR Step 1 API & 403 Submission Authorization Guard Verification", () => {
  const itrApiServiceSrc = readSource("modules/itr/itr-filing/services/ItrApiService.ts");
  const apiClientSrc = readSource("core/api/apiClient.ts");
  const workflowSrc = readSource("modules/itr/itr-filing/hooks/useItrFilingWorkflow.ts");
  const backendSecuritySrc = fs.readFileSync(
    path.join(__dirname, "..", "..", "..", "..", "taxedge-backend", "src", "main", "java", "com", "taxedge", "customer", "config", "SecurityConfig.java"),
    "utf-8"
  ).replace(/\r\n/g, "\n");

  it("1. ItrApiService uses centralized apiClient for register & update endpoints", () => {
    assert.ok(
      itrApiServiceSrc.includes('apiClient.post<string>("/api/v1/itr/filing/register"'),
      "savePersonalInfo must route through centralized apiClient.post"
    );
    assert.ok(
      itrApiServiceSrc.includes('apiClient.put<string>(`/api/v1/itr/filing/update/${cleanItrId}`'),
      "updatePersonalInfo must route through centralized apiClient.put"
    );
    assert.ok(
      !itrApiServiceSrc.includes("fetchApi"),
      "ItrApiService must not use legacy unauthenticated fetchApi"
    );
  });

  it("2. ItrApiService uses multi-tier customerId resolution cascade", () => {
    assert.ok(
      itrApiServiceSrc.includes("resolveCustomerId"),
      "ItrApiService must define and use multi-tier resolveCustomerId"
    );
    assert.ok(
      itrApiServiceSrc.includes("authStorage.getUser()"),
      "resolveCustomerId must check local authStorage user as fallback"
    );
    assert.ok(
      itrApiServiceSrc.includes("JwtUtils.decodePayload(token)"),
      "resolveCustomerId must check JWT token sub as fallback"
    );
  });

  it("3. apiClient handles both 401 and 403 with automatic token refresh & retry", () => {
    assert.ok(
      apiClientSrc.includes("response.status === 401 || response.status === 403"),
      "apiClient must trigger silent token refresh on 401 and 403"
    );
    assert.ok(
      apiClientSrc.includes("tokenRefreshManager.attemptRefresh()"),
      "apiClient must attempt token refresh before propagating error"
    );
  });

  it("4. Backend SecurityConfig registers AuthenticationEntryPoint returning 401 JSON", () => {
    assert.ok(
      backendSecuritySrc.includes("authenticationEntryPoint"),
      "SecurityConfig must configure authenticationEntryPoint"
    );
    assert.ok(
      backendSecuritySrc.includes("HttpStatus.UNAUTHORIZED.value()"),
      "SecurityConfig authenticationEntryPoint must return 401 UNAUTHORIZED"
    );
  });

  it("5. useItrFilingWorkflow prevents duplicate requests and handles submission failure gracefully", () => {
    assert.ok(
      workflowSrc.includes("if (isSubmitting) return;"),
      "Workflow must guard against duplicate submissions while isSubmitting is true"
    );
    assert.ok(
      workflowSrc.includes("setIsSubmitting(true)"),
      "Workflow must set isSubmitting to true at beginning of submission"
    );
    assert.ok(
      workflowSrc.includes("setIsSubmitting(false)"),
      "Workflow must reset isSubmitting to false in finally block"
    );
    assert.ok(
      workflowSrc.includes("Alert.alert("),
      "Workflow must show user-friendly alert on error"
    );
  });

  it("6. Codebase quality: file line counts strictly < 400 lines and zero prohibited loops", () => {
    const lines = itrApiServiceSrc.split("\n").length;
    assert.ok(lines < 400, `ItrApiService.ts must be < 400 lines (current: ${lines})`);

    const hasLoop = /for\s*\(|while\s*\(|\.forEach\(/.test(itrApiServiceSrc);
    assert.strictEqual(hasLoop, false, "ItrApiService.ts must contain zero loops");

    const hasAny = /:\s*any\b/.test(itrApiServiceSrc);
    assert.strictEqual(hasAny, false, "ItrApiService.ts must contain zero any types");
  });
});
