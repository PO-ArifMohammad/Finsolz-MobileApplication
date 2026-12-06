import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

describe("TDS Refund Phase 3 — Document Inline Validation, Draft Redirection & Edit Header", () => {
  const formScreenPath = path.resolve(
    __dirname,
    "../../modules/itr/tds/screens/TdsRefundFormScreen/TdsRefundFormScreen.tsx"
  );
  const useFormPath = path.resolve(
    __dirname,
    "../../modules/itr/tds/screens/TdsRefundFormScreen/useTdsRefundForm.ts"
  );
  const businessSecPath = path.resolve(
    __dirname,
    "../../modules/itr/tds/screens/TdsRefundFormScreen/BusinessDetailsSection.tsx"
  );
  const formStylesPath = path.resolve(
    __dirname,
    "../../modules/itr/tds/screens/TdsRefundFormScreen/TdsRefundFormScreen.styles.ts"
  );

  it("1. useTdsRefundForm: saveDestination & discardDestination are set to /service/itr", () => {
    const content = fs.readFileSync(useFormPath, "utf-8");
    assert.match(
      content,
      /saveDestination:\s*["']\/service\/itr["']/,
      "saveDestination must be unconditionally set to /service/itr"
    );
    assert.match(
      content,
      /discardDestination:\s*["']\/service\/itr["']/,
      "discardDestination must be unconditionally set to /service/itr"
    );
  });

  it("2. useTdsRefundForm: persistDraftOnBack sets resumeStep to FORM", () => {
    const content = fs.readFileSync(useFormPath, "utf-8");
    assert.match(
      content,
      /const\s+resumeStep\s*=\s*["']FORM["']/,
      "persistDraftOnBack must set resumeStep to FORM so draft resumes at Step 1"
    );
  });

  it("3. useTdsRefundForm: handleContinue removes Alert.alert for incomplete documents & sets inline errors", () => {
    const content = fs.readFileSync(useFormPath, "utf-8");
    // Ensure Alert.alert for Incomplete Documents is gone
    assert.doesNotMatch(
      content,
      /Alert\.alert\(\s*["']Incomplete Documents["']/,
      "Alert.alert('Incomplete Documents') must be removed"
    );
    assert.doesNotMatch(
      content,
      /Alert\.alert\(\s*["']Incomplete Information["']/,
      "Alert.alert('Incomplete Information') must be removed"
    );
    // Ensure inline doc errors are set
    assert.match(
      content,
      /docErrors\[["']documents\.pan["']\]\s*=\s*["']Please upload Business PAN Card["']/,
      "Must set inline error for Business PAN document"
    );
    assert.match(
      content,
      /docErrors\[["']documents\.aadhaar["']\]\s*=\s*["']Please upload Aadhaar Card["']/,
      "Must set inline error for Aadhaar Card document"
    );
    // Ensure onValidationError is triggered with first error key
    assert.match(
      content,
      /options(?:\?\.|\.)onValidationError\(\s*errorKeys\[0\]/,
      "Must notify onValidationError with first error key for auto-scroll"
    );
  });

  it("4. useTdsRefundForm: handleUploadSuccess clears docErrors from errors state", () => {
    const content = fs.readFileSync(useFormPath, "utf-8");
    assert.match(
      content,
      /delete\s+next\[["']documents\.pan["']\]/,
      "handleUploadSuccess must delete documents.pan from errors"
    );
    assert.match(
      content,
      /delete\s+next\[["']documents\.aadhaar["']\]/,
      "handleUploadSuccess must delete documents.aadhaar from errors"
    );
  });

  it("5. TdsRefundFormScreen: hides header back button when isEditing is true", () => {
    const content = fs.readFileSync(formScreenPath, "utf-8");
    assert.match(
      content,
      /\{!isEditing\s*\?\s*\(\s*<TouchableOpacity[^>]*handleBack[^>]*>[\s\S]*?<\/TouchableOpacity>\s*\)\s*:\s*\(\s*<View\s+style=\{styles\.backButtonPlaceholder\}\s*\/>\s*\)\}/,
      "Header back button must be conditionally rendered only when !isEditing"
    );
  });

  it("6. TdsRefundFormScreen.styles: defines backButtonPlaceholder", () => {
    const content = fs.readFileSync(formStylesPath, "utf-8");
    assert.match(
      content,
      /backButtonPlaceholder:\s*\{[^}]*width:\s*38/,
      "styles must define backButtonPlaceholder with width 38"
    );
  });

  it("7. BusinessDetailsSection: passes inline errors to TdsDocumentCard", () => {
    const content = fs.readFileSync(businessSecPath, "utf-8");
    assert.match(
      content,
      /errors\[["']documents\.pan["']\]\s*\|\|\s*panDoc\.errorMessage/,
      "BusinessDetailsSection must pass errors['documents.pan'] into PAN TdsDocumentCard"
    );
    assert.match(
      content,
      /errors\[["']documents\.aadhaar["']\]\s*\|\|\s*aadhaarDoc\.errorMessage/,
      "BusinessDetailsSection must pass errors['documents.aadhaar'] into Aadhaar TdsDocumentCard"
    );
  });

  it("8. useUniversalDraftGuard: guards shouldPreventRemove with isFocused to prevent duplicate modal on stack dismiss", () => {
    const guardPath = path.resolve(
      __dirname,
      "../../shared/hooks/useUniversalDraftGuard.ts"
    );
    const content = fs.readFileSync(guardPath, "utf-8");
    assert.match(
      content,
      /useIsFocused/,
      "useUniversalDraftGuard must import useIsFocused"
    );
    assert.match(
      content,
      /shouldPreventRemove\s*=\s*Boolean\(isFocused\)/,
      "shouldPreventRemove must require isFocused so background screens do not fire"
    );
  });

  it("9. useTdsRefundForm: implements Option B (GST style) by guarding swipe back in edit mode when any data entered", () => {
    const content = fs.readFileSync(useFormPath, "utf-8");
    assert.match(
      content,
      /if\s*\(isEditing\)\s*return\s*hasAnyDataEntered\(\)/,
      "isDirtyNow must check hasAnyDataEntered when isEditing is true"
    );
  });
});
