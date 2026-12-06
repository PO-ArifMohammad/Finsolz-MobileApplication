/// <reference types="node" />
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const baseDir = process.cwd();

test("Obsolete payment method component files are removed", () => {
  const removedFiles = [
    "mobile-app/src/components/screens/payment/PaymentMethodSelector.tsx",
    "mobile-app/src/components/screens/payment/UpiPaymentSection.tsx",
    "mobile-app/src/components/screens/payment/PaymentUpiAppIcons.tsx",
    "mobile-app/src/components/screens/payment/CardPaymentSection.tsx",
    "mobile-app/src/components/screens/payment/NetBankingSection.tsx",
  ];

  removedFiles.forEach((file) => {
    const fullPath = path.join(baseDir, file);
    assert.strictEqual(
      fs.existsSync(fullPath),
      false,
      `File ${file} should have been completely removed`
    );
  });
});

test("Payment screen [id].tsx keeps order summary and orange info, removes choose payment method section", () => {
  const paymentScreenPath = path.join(
    baseDir,
    "mobile-app/src/app/payment/[id].tsx"
  );
  assert.ok(fs.existsSync(paymentScreenPath), "[id].tsx must exist");

  const content = fs.readFileSync(paymentScreenPath, "utf8");

  // Must not import or reference obsolete payment method components
  assert.strictEqual(
    content.includes("PaymentMethodSelector"),
    false,
    "Must not reference PaymentMethodSelector"
  );
  assert.strictEqual(
    content.includes("UpiPaymentSection"),
    false,
    "Must not reference UpiPaymentSection"
  );
  assert.strictEqual(
    content.includes("Choose Payment Method"),
    false,
    "Must not include 'Choose Payment Method' text"
  );

  // Must include OrderSummaryCard, PaymentSecurityNote, and PaymentPayBar
  assert.ok(
    content.includes("OrderSummaryCard"),
    "Must include OrderSummaryCard"
  );
  assert.ok(
    content.includes("PaymentSecurityNote"),
    "Must include PaymentSecurityNote"
  );
  assert.ok(content.includes("PaymentPayBar"), "Must include PaymentPayBar");

  // Must navigate to the payment success screen on pay
  assert.ok(
    content.includes("/payment/success"),
    "Must navigate to /payment/success"
  );
});

test("New Payment Completed screen success.tsx is created and structured correctly", () => {
  const successScreenPath = path.join(
    baseDir,
    "mobile-app/src/app/payment/success.tsx"
  );
  const successStylesPath = path.join(
    baseDir,
    "mobile-app/src/styles/app/payment/success.styles.ts"
  );

  assert.ok(fs.existsSync(successScreenPath), "success.tsx must exist");
  assert.ok(
    fs.existsSync(successStylesPath),
    "success.styles.ts must exist"
  );

  const screenContent = fs.readFileSync(successScreenPath, "utf8");

  // Must have payment completed title & details
  assert.ok(
    screenContent.includes("Payment Completed!"),
    "Must display Payment Completed title"
  );
  assert.ok(
    screenContent.includes("View My Applications"),
    "Must have View My Applications action"
  );
  assert.ok(
    screenContent.includes("Back to Home"),
    "Must have Back to Home action"
  );
  assert.ok(
    screenContent.includes("TXN"),
    "Must include transaction reference ID"
  );
  assert.ok(
    screenContent.includes("styles"),
    "Must use extracted styles from styles.ts"
  );
});

test("All payment files comply with CTO guidelines (< 500 lines, no loops, styles in styles.ts)", () => {
  const filesToCheck = [
    "mobile-app/src/app/payment/[id].tsx",
    "mobile-app/src/styles/app/payment/[id].styles.ts",
    "mobile-app/src/app/payment/success.tsx",
    "mobile-app/src/styles/app/payment/success.styles.ts",
    "mobile-app/src/components/screens/payment/OrderSummaryCard.tsx",
    "mobile-app/src/components/screens/payment/PaymentPayBar.tsx",
  ];

  const loopRegex = /\b(for\s*\(|while\s*\()/;

  filesToCheck.forEach((relPath) => {
    const fullPath = path.join(baseDir, relPath);
    assert.ok(fs.existsSync(fullPath), `${relPath} must exist`);
    const content = fs.readFileSync(fullPath, "utf8");
    const lineCount = content.split("\n").length;

    assert.ok(
      lineCount < 500,
      `${relPath} has ${lineCount} lines, must be strictly < 500 lines`
    );

    assert.strictEqual(
      loopRegex.test(content),
      false,
      `${relPath} must not contain any loops (for, while)`
    );
  });
});
