import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

describe("TDS Refund Phase 2 Fixes — Navigation, Latency & My Applications Docs", () => {
  const rootDir = path.resolve(__dirname, "../../..");

  it("1. Step 2 (TdsRefundEstimateScreen): useUniversalDraftGuard has saveDestination & discardDestination set to /service/itr", () => {
    const filePath = path.join(
      rootDir,
      "src/modules/itr/tds/screens/TdsRefundEstimateScreen/TdsRefundEstimateScreen.tsx"
    );
    const content = fs.readFileSync(filePath, "utf-8");

    assert.ok(
      content.includes('saveDestination: "/service/itr"'),
      "TdsRefundEstimateScreen must pass saveDestination: '/service/itr'"
    );
    assert.ok(
      content.includes('discardDestination: "/service/itr"'),
      "TdsRefundEstimateScreen must pass discardDestination: '/service/itr'"
    );
  });

  it("2. useUniversalDraftGuard: handles saveDestination using dismissTo / navigate to prevent duplicate route stack loop", () => {
    const filePath = path.join(
      rootDir,
      "src/shared/hooks/useUniversalDraftGuard.ts"
    );
    const content = fs.readFileSync(filePath, "utf-8");

    assert.ok(
      content.includes("dismissTo"),
      "useUniversalDraftGuard must support dismissTo for popping intermediate service screens"
    );
    assert.ok(
      content.includes("router.navigate"),
      "useUniversalDraftGuard must use router.navigate to avoid duplicate route stacking"
    );
  });

  it("3. Latency fix: syncApplicationBackend removes calls to non-existent /itr/income-tax-info, /itr/tds-taxes-paid, and /itr/tds-documents", () => {
    const filePath = path.join(
      rootDir,
      "src/modules/itr/tds/screens/TdsRefundFormScreen/useTdsRefundForm.helpers.ts"
    );
    const content = fs.readFileSync(filePath, "utf-8");

    assert.ok(
      !content.includes("saveIncomeTaxInfo("),
      "syncApplicationBackend must not call non-existent saveIncomeTaxInfo"
    );
    assert.ok(
      !content.includes("saveTdsTaxesPaid("),
      "syncApplicationBackend must not call non-existent saveTdsTaxesPaid"
    );
    assert.ok(
      !content.includes("tdsApiService.saveDocuments("),
      "syncApplicationBackend must not call non-existent tdsApiService.saveDocuments"
    );
  });

  it("4. Latency fix: tdsApplicationApiService removes phantom endpoints and does not call /tds-refund/apply", () => {
    const filePath = path.join(
      rootDir,
      "src/modules/itr/tds/services/tdsApplicationApiService.ts"
    );
    const content = fs.readFileSync(filePath, "utf-8");

    assert.ok(
      !content.includes("/tds-refund/apply"),
      "submitApplicationDraft must not call non-existent /tds-refund/apply"
    );
    assert.ok(
      !content.includes("tdsBankAndIncomeApiService.saveIncomeTaxInfo("),
      "tdsApplicationApiService must not call phantom saveIncomeTaxInfo"
    );
    assert.ok(
      !content.includes("tdsBankAndIncomeApiService.saveTdsTaxesPaid("),
      "tdsApplicationApiService must not call phantom saveTdsTaxesPaid"
    );
  });

  it("5. My Applications: TdsRefundEstimateScreen enriches addApplication with documents and formData", () => {
    const filePath = path.join(
      rootDir,
      "src/modules/itr/tds/screens/TdsRefundEstimateScreen/TdsRefundEstimateScreen.tsx"
    );
    const content = fs.readFileSync(filePath, "utf-8");

    assert.ok(
      content.includes("submittedDocs"),
      "TdsRefundEstimateScreen must prepare submittedDocs array"
    );
    assert.ok(
      content.includes("documents: submittedDocs"),
      "TdsRefundEstimateScreen must supply documents to addApplication"
    );
    assert.ok(
      content.includes("formData: {"),
      "TdsRefundEstimateScreen must supply formData to addApplication"
    );
    assert.ok(
      content.includes("legalBusinessName: formData.business.legalName"),
      "formData must contain business details"
    );
    assert.ok(
      content.includes("businessPan: formData.business.pan"),
      "formData must contain businessPan"
    );
  });

  it("6. Document Preview: applicationService prioritizes businessPanDocument over PAN text and guards against short string false positives", () => {
    const filePath = path.join(
      rootDir,
      "src/modules/applications/services/applicationService.ts"
    );
    const content = fs.readFileSync(filePath, "utf-8");

    assert.ok(
      content.includes('candidateKeys.push("businessPanDocument"'),
      "PAN candidate keys must include businessPanDocument"
    );
    assert.ok(
      !content.includes('candidateKeys.push("panCard", "pan_card", "businessPan",'),
      "businessPan string field must not precede businessPanDocument in candidateKeys"
    );
    assert.ok(
      content.includes("str.length < 30"),
      "toDataUri must guard against short string values such as PAN numbers being treated as image payloads"
    );
  });

  it("7. Discard Draft Fix: onDiscardDraft clears store draft & resets state; fetchRemoteApplication does not pull old DB records without existingAppId", () => {
    const formHookPath = path.join(
      rootDir,
      "src/modules/itr/tds/screens/TdsRefundFormScreen/useTdsRefundForm.ts"
    );
    const content = fs.readFileSync(formHookPath, "utf-8");

    assert.ok(
      content.includes("appStore.clearTdsDraft?.()"),
      "onDiscardDraft must clear applicationStore tdsDraft"
    );
    assert.ok(
      content.includes("if (!existingAppId) {"),
      "fetchRemoteApplication must guard against pulling previous database records when existingAppId is absent"
    );
    assert.ok(
      !content.includes("if (hasAnyBusiness || hasAnyBank || hasAnyDocs) return true;"),
      "isDirtyNow must not mark loaded drafts dirty purely due to field existence"
    );
  });

  it("8. Resuming Step 2 Review: TdsRefundRoute does not mount Step 1 form when storeStep is ESTIMATE", () => {
    const routePath = path.join(
      rootDir,
      "src/app/service/tds-refund.tsx"
    );
    const content = fs.readFileSync(routePath, "utf-8");

    assert.ok(
      content.includes("useApplicationStore.getState().tdsDraft?.step"),
      "TdsRefundRoute must read storeStep to identify in-progress estimate step"
    );
    assert.ok(
      content.includes("shouldRenderForm"),
      "TdsRefundRoute must prevent mounting Step 1 form while redirecting to Step 2"
    );
  });

  it("9. useTdsRefundForm: does not reference undeclared isSubmitting; uses isSaving", () => {
    const formHookPath = path.join(
      rootDir,
      "src/modules/itr/tds/screens/TdsRefundFormScreen/useTdsRefundForm.ts"
    );
    const content = fs.readFileSync(formHookPath, "utf-8");

    assert.ok(
      !content.includes("isSubmitting"),
      "useTdsRefundForm must not reference undeclared isSubmitting"
    );
    assert.ok(
      content.includes("isSaving || isSavingRef.current"),
      "useTdsRefundForm must use isSaving in isDirtyNow"
    );
  });

  it("10. useTdsRefundForm: correctly imports INITIAL_TDS_DOCUMENTS to prevent ReferenceError on discard", () => {
    const formHookPath = path.join(
      rootDir,
      "src/modules/itr/tds/screens/TdsRefundFormScreen/useTdsRefundForm.ts"
    );
    const content = fs.readFileSync(formHookPath, "utf-8");

    assert.ok(
      content.includes('import { INITIAL_TDS_DOCUMENTS } from "../../constants/tdsDocuments.constants";'),
      "useTdsRefundForm must import INITIAL_TDS_DOCUMENTS"
    );
  });
});
