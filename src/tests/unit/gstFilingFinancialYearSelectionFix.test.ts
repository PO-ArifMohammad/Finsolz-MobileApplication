import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "../../..");

const FORM_HOOK_FILE = path.join(
  ROOT,
  "src/modules/gst/gst-filing/hooks/useGstFilingForm.ts"
);
const FREQ_SECTION_FILE = path.join(
  ROOT,
  "src/modules/gst/gst-filing/components/GstFilingPeriodStep/GstFrequencyPeriodSection.tsx"
);
const PERIOD_STEP_FILE = path.join(
  ROOT,
  "src/modules/gst/gst-filing/components/GstFilingPeriodStep/GstFilingPeriodStep.tsx"
);
const SCREEN_FILE = path.join(
  ROOT,
  "src/modules/gst/gst-filing/screens/GstFilingScreen/GstFilingScreen.tsx"
);

test("1. GST Filing Form: initial financialYear is empty and not defaulted to 'FY 2025-26'", () => {
  const content = fs.readFileSync(FORM_HOOK_FILE, "utf-8");
  assert.ok(content.includes('financialYear: ""'), "Initial state must have financialYear as empty string");
  assert.ok(!content.includes('financialYear: "FY 2025-26"'), "Initial state must not be FY 2025-26");
});

test("2. GST Frequency Period Section: displays 'Select Financial Year' placeholder and disables Return Period dropdown", () => {
  const content = fs.readFileSync(FREQ_SECTION_FILE, "utf-8");
  assert.ok(content.includes('Select Financial Year'), "Placeholder must display Select Financial Year");
  assert.ok(content.includes('disabled={!data.financialYear || !data.periodType}'), "Return Period must be disabled until FY and frequency are selected");
});

test("3. GstFilingPeriodStep: computes currentPeriods only when FY and frequency are present, and validates period on change", () => {
  const content = fs.readFileSync(PERIOD_STEP_FILE, "utf-8");
  assert.ok(
    content.includes("data.periodType && data.financialYear ? getFilingPeriodsForFrequency(data.periodType, data.financialYear) : []") ||
    content.includes("data.periodType && data.financialYear"),
    "currentPeriods must be empty if financialYear or periodType is not selected"
  );
  assert.ok(content.includes("isPeriodStillValid"), "Must check whether previously selected period is still valid for new FY");
});

test("4. GstFilingScreen: does not fall back to 'FY 2025-26'", () => {
  const content = fs.readFileSync(SCREEN_FILE, "utf-8");
  assert.ok(!content.includes('financialYear={periodData.financialYear || "FY 2025-26"}'), "Screen must not pass hardcoded fallback FY 2025-26");
  assert.ok(content.includes('financialYear={periodData.financialYear}'), "Screen must pass exact financialYear");
});

test("5. File size limits: all files remain under 500 lines", () => {
  const files = [FORM_HOOK_FILE, FREQ_SECTION_FILE, PERIOD_STEP_FILE, SCREEN_FILE];
  files.forEach((file) => {
    const lines = fs.readFileSync(file, "utf-8").split("\n").length;
    assert.ok(lines < 500, `${path.basename(file)} must be under 500 lines (current: ${lines})`);
  });
});
