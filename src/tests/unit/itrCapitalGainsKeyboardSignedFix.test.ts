/**
 * Verification of Signed Numeric Keyboard & Negative Value Support for ITR Capital Gains.
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const readSource = (relPath: string): string =>
  fs.readFileSync(path.join(__dirname, "..", "..", relPath), "utf-8").replace(/\r\n/g, "\n");

describe("ITR Capital Gains Signed Keyboard & Input Configuration", () => {
  const amountTextInputSrc = readSource("shared/components/AmountTextInput/AmountTextInput.tsx");
  const businessAndCgSrc = readSource(
    "modules/itr/itr-filing/components/Step2IncomeSources/components/Step2BusinessAndCapitalGains.tsx"
  );

  it("1. AmountTextInput configures numeric keypad with decimal/signed inputMode and keyboardType", () => {
    assert.ok(
      amountTextInputSrc.includes("allowNegative"),
      "AmountTextInput must check allowNegative flag"
    );
    assert.ok(
      amountTextInputSrc.includes('inputMode={allowDecimals || allowNegative ? "decimal" : "numeric"}'),
      "AmountTextInput must specify inputMode='decimal' for numeric keypad display"
    );
    assert.ok(
      amountTextInputSrc.includes('"decimal-pad"'),
      "AmountTextInput must use decimal-pad for numeric keypad"
    );
    assert.ok(
      amountTextInputSrc.includes("Platform.select"),
      "AmountTextInput must handle cross-platform keyboardType selection"
    );
  });

  it("2. Non-negative fields retain numeric or decimal-pad keyboard without breaking", () => {
    assert.ok(
      amountTextInputSrc.includes('allowDecimals\n              ? "decimal-pad"\n              : "numeric"'),
      "Default non-negative fields must continue using decimal-pad or numeric keyboard"
    );
  });

  it("3. Step2BusinessAndCapitalGains enables allowNegative, allowDecimals, maxDecimals for STCG and LTCG", () => {
    assert.ok(
      businessAndCgSrc.includes("value={capitalGains.shortTermGains}"),
      "STCG input must be bound to capitalGains.shortTermGains"
    );
    assert.ok(
      businessAndCgSrc.includes("value={capitalGains.longTermGains}"),
      "LTCG input must be bound to capitalGains.longTermGains"
    );

    // Verify both fields pass allowNegative={true}
    const stcgIdx = businessAndCgSrc.indexOf("Short-Term Gains (STCG)");
    const ltcgIdx = businessAndCgSrc.indexOf("Long-Term Gains (LTCG)");
    assert.ok(stcgIdx !== -1 && ltcgIdx !== -1, "Both STCG and LTCG labels must exist");

    const stcgSection = businessAndCgSrc.slice(stcgIdx, ltcgIdx);
    const ltcgSection = businessAndCgSrc.slice(ltcgIdx);

    assert.ok(
      stcgSection.includes("allowNegative={true}"),
      "STCG field must pass allowNegative={true}"
    );
    assert.ok(
      stcgSection.includes("allowDecimals={true}"),
      "STCG field must pass allowDecimals={true}"
    );
    assert.ok(
      ltcgSection.includes("allowNegative={true}"),
      "LTCG field must pass allowNegative={true}"
    );
    assert.ok(
      ltcgSection.includes("allowDecimals={true}"),
      "LTCG field must pass allowDecimals={true}"
    );
  });

  it("4. AmountTextInput renders accessible sign toggle button (± / −) when allowNegative is enabled", () => {
    assert.ok(
      amountTextInputSrc.includes("handleToggleSign"),
      "AmountTextInput must provide handleToggleSign handler"
    );
    assert.ok(
      amountTextInputSrc.includes("styles.signToggleBtn"),
      "AmountTextInput must render signToggleBtn when allowNegative is true"
    );
    assert.ok(
      amountTextInputSrc.includes("isNegativeActive"),
      "AmountTextInput must track negative sign state"
    );
  });

  it("5. Code quality: AmountTextInput and Step2BusinessAndCapitalGains are strictly under 400 lines", () => {
    const amountInputLines = amountTextInputSrc.split("\n").length;
    assert.ok(amountInputLines < 400, `AmountTextInput line count (${amountInputLines}) must be < 400 lines`);

    const cgLines = businessAndCgSrc.split("\n").length;
    assert.ok(cgLines < 400, `Step2BusinessAndCapitalGains line count (${cgLines}) must be < 400 lines`);
  });
});
