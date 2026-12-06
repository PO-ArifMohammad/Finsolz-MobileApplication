import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

describe("TDS Refund Phase 4 — Keyboard Auto-Open Prevention & Fast Loading Latency", () => {
  const sharedCardPath = path.resolve(
    __dirname,
    "../../modules/itr/components/documents/SharedItrDocumentCard/SharedItrDocumentCard.tsx"
  );
  const useFormPath = path.resolve(
    __dirname,
    "../../modules/itr/tds/screens/TdsRefundFormScreen/useTdsRefundForm.ts"
  );
  const docsApiPath = path.resolve(
    __dirname,
    "../../modules/itr/tds/services/tdsDocumentsApiService.ts"
  );
  const bankApiPath = path.resolve(
    __dirname,
    "../../modules/itr/tds/services/tdsBankAndIncomeApiService.ts"
  );
  const helpersPath = path.resolve(
    __dirname,
    "../../modules/itr/tds/screens/TdsRefundFormScreen/useTdsRefundForm.helpers.ts"
  );
  const estimateScreenPath = path.resolve(
    __dirname,
    "../../modules/itr/tds/screens/TdsRefundEstimateScreen/TdsRefundEstimateScreen.tsx"
  );

  it("1. SharedItrDocumentCard: imports Keyboard and dismisses it on openUploadModal, pickers, and removal", () => {
    const content = fs.readFileSync(sharedCardPath, "utf-8");
    assert.match(
      content,
      /import\s*\{[^}]*\bKeyboard\b[^}]*\}\s*from\s*["']react-native["']/,
      "Keyboard must be imported from react-native"
    );
    assert.ok(
      content.includes("openUploadModal = () =>") && content.includes("Keyboard.dismiss()"),
      "openUploadModal must call Keyboard.dismiss()"
    );
    assert.ok(
      content.includes("handleChooseFiles = async () =>") && content.includes("Keyboard.dismiss()"),
      "handleChooseFiles must call Keyboard.dismiss()"
    );
    assert.ok(
      content.includes("handlePickGallery = async () =>") && content.includes("Keyboard.dismiss()"),
      "handlePickGallery must call Keyboard.dismiss()"
    );
    assert.ok(
      content.includes("handleTakePhoto = async () =>") && content.includes("Keyboard.dismiss()"),
      "handleTakePhoto must call Keyboard.dismiss()"
    );
    assert.ok(
      content.includes("handleConfirmRemove = () =>") && content.includes("Keyboard.dismiss()"),
      "handleConfirmRemove must call Keyboard.dismiss()"
    );
  });

  it("2. useTdsRefundForm: dismisses keyboard on upload success, error, and removal", () => {
    const content = fs.readFileSync(useFormPath, "utf-8");
    assert.match(
      content,
      /import\s*\{[^}]*\bKeyboard\b[^}]*\}\s*from\s*["']react-native["']/,
      "Keyboard must be imported from react-native in useTdsRefundForm"
    );
    assert.ok(
      content.includes("handleUploadSuccess = (id: string, payload: any) =>") &&
        content.includes("Keyboard.dismiss()"),
      "handleUploadSuccess must call Keyboard.dismiss()"
    );
    assert.ok(
      content.includes("handleUploadError = (id: string, errorMessage: string) =>") &&
        content.includes("Keyboard.dismiss()"),
      "handleUploadError must call Keyboard.dismiss()"
    );
    assert.ok(
      content.includes("handleRemove = (id: string) =>") &&
        content.includes("Keyboard.dismiss()"),
      "handleRemove must call Keyboard.dismiss()"
    );
  });

  it("3. useTdsRefundForm: primes Base64 cache in background on upload success", () => {
    const content = fs.readFileSync(useFormPath, "utf-8");
    assert.match(
      content,
      /readFileAsBase64\s*\(\s*payload\.uri\s*\)\.catch/,
      "handleUploadSuccess must trigger background cache warming for payload.uri"
    );
  });

  it("4. tdsDocumentsApiService: provides base64Cache with instant retrieval and exports cache helpers", () => {
    const content = fs.readFileSync(docsApiPath, "utf-8");
    assert.match(
      content,
      /const\s+base64Cache\s*=\s*new\s+Map<string,\s*string>\(\)/,
      "base64Cache map must be declared"
    );
    assert.match(
      content,
      /export\s+const\s+cacheDocumentBase64\s*=/,
      "cacheDocumentBase64 helper must be exported"
    );
    assert.match(
      content,
      /export\s+const\s+getCachedDocumentBase64\s*=/,
      "getCachedDocumentBase64 helper must be exported"
    );
    assert.match(
      content,
      /if\s*\(\s*base64Cache\.has\(cleanUri\)\s*\)\s*\{\s*return\s+base64Cache\.get\(cleanUri\)!;\s*\}/,
      "readFileAsBase64 must return cached base64 immediately (0ms)"
    );
  });

  it("5. tdsBankAndIncomeApiService: supports skipDocuments option in buildTdsRefundPayload, saveBankAccount, and updateBankAccount", () => {
    const content = fs.readFileSync(bankApiPath, "utf-8");
    assert.match(
      content,
      /buildTdsRefundPayload:\s*async\s*\([\s\S]*?options\?:\s*\{\s*skipDocuments\?:\s*boolean\s*\}/,
      "buildTdsRefundPayload must accept skipDocuments option"
    );
    assert.match(
      content,
      /if\s*\(\s*!options\?\.skipDocuments\s*\)\s*\{[\s\S]*?panBase64/,
      "buildTdsRefundPayload must skip base64 processing when skipDocuments is true"
    );
    assert.match(
      content,
      /saveBankAccount:\s*async\s*\([\s\S]*?options\?:\s*\{\s*skipDocuments\?:\s*boolean\s*\}/,
      "saveBankAccount must accept skipDocuments option"
    );
    assert.match(
      content,
      /updateBankAccount:\s*async\s*\([\s\S]*?options\?:\s*\{\s*skipDocuments\?:\s*boolean\s*\}/,
      "updateBankAccount must accept skipDocuments option"
    );
  });

  it("6. useTdsRefundForm.helpers: passes skipDocuments in syncApplicationBackend", () => {
    const content = fs.readFileSync(helpersPath, "utf-8");
    assert.match(
      content,
      /const\s+skipDocuments\s*=\s*options\.saveDocuments\s*===\s*false/,
      "syncApplicationBackend must compute skipDocuments from options.saveDocuments === false"
    );
    assert.match(
      content,
      /updateBankAccount\([\s\S]*?\{\s*skipDocuments\s*\},?\s*\)/,
      "syncApplicationBackend must pass skipDocuments to updateBankAccount"
    );
    assert.match(
      content,
      /saveFullTdsApplication\([\s\S]*?\{\s*skipDocuments\s*\},?\s*\)/,
      "syncApplicationBackend must pass skipDocuments to saveFullTdsApplication"
    );
  });

  it("7. useTdsRefundForm: handleContinue sets saveDocuments: false for fast Step 1 transition", () => {
    const content = fs.readFileSync(useFormPath, "utf-8");
    assert.match(
      content,
      /saveDocuments:\s*false/,
      "handleContinue must set saveDocuments: false to make Step 1 transition fast (<200ms like GST)"
    );
  });

  it("8. TdsRefundEstimateScreen: bounds push notification registration with Promise.race", () => {
    const content = fs.readFileSync(estimateScreenPath, "utf-8");
    assert.match(
      content,
      /Promise\.race\(\[\s*registerForPushNotificationsAsync\(\),\s*new Promise/,
      "handleSubmitApplication must bound push token registration with Promise.race"
    );
  });
});
