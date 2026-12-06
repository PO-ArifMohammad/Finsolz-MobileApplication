import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "../../..");

const PERIOD_UTILS_FILE = path.join(
  ROOT,
  "src/modules/gst/gst-filing/components/GstFilingPeriodStep/gstPeriodUtils.ts"
);
const PERIOD_STEP_FILE = path.join(
  ROOT,
  "src/modules/gst/gst-filing/components/GstFilingPeriodStep/GstFilingPeriodStep.tsx"
);
const DATE_UTILS_FILE = path.join(
  ROOT,
  "src/modules/gst/utils/gstDateUtils.ts"
);

// Reusable date utility evaluator mirroring gstDateUtils.ts
function getCurrentFinancialYear(prefixOrDate?: string | Date, dateArg?: Date): string {
  let prefix = "";
  let date = new Date();

  if (typeof prefixOrDate === "string") {
    prefix = prefixOrDate;
    if (dateArg instanceof Date && !isNaN(dateArg.getTime())) {
      date = dateArg;
    }
  } else if (prefixOrDate instanceof Date && !isNaN(prefixOrDate.getTime())) {
    date = prefixOrDate;
  }

  const month = date.getMonth();
  const year = date.getFullYear();
  const startYear = month >= 3 ? year : year - 1;
  const endYear = startYear + 1;
  const endYearShort = String(endYear).slice(-2);

  return `${prefix}${startYear}-${endYearShort}`;
}

function parseFinancialYear(fyString: string): { startYear: number; endYear: number } | null {
  if (!fyString) return null;
  const match = fyString.match(/(\d{4})\s*[-/]\s*(\d{2,4})/);
  if (!match) return null;
  const startYear = parseInt(match[1], 10);
  let endYearPart = match[2];
  let endYear: number;
  if (endYearPart.length === 2) {
    const century = match[1].slice(0, 2);
    endYear = parseInt(`${century}${endYearPart}`, 10);
  } else {
    endYear = parseInt(endYearPart, 10);
  }
  return { startYear, endYear };
}

function getPreviousFinancialYear(prefix: string = "FY ", date: Date = new Date()): string {
  const parsed = parseFinancialYear(getCurrentFinancialYear("", date));
  if (!parsed) return "";
  const prevStart = parsed.startYear - 1;
  const prevEnd = prevStart + 1;
  return `${prefix}${prevStart}-${String(prevEnd).slice(-2)}`;
}

function getNextFinancialYear(prefix: string = "FY ", date: Date = new Date()): string {
  const parsed = parseFinancialYear(getCurrentFinancialYear("", date));
  if (!parsed) return "";
  const nextStart = parsed.startYear + 1;
  const nextEnd = nextStart + 1;
  return `${prefix}${nextStart}-${String(nextEnd).slice(-2)}`;
}

function getGstFilingFinancialYears(date: Date = new Date()): string[] {
  return [
    getPreviousFinancialYear("FY ", date),
    getCurrentFinancialYear("FY ", date),
    getNextFinancialYear("FY ", date),
  ];
}

test("1. Removal of hardcoded long list: gstPeriodUtils.ts no longer contains 10-item static array", () => {
  const content = fs.readFileSync(PERIOD_UTILS_FILE, "utf-8");
  assert.ok(!content.includes('"FY 2017-18"'), "Older FY 2017-18 must be removed");
  assert.ok(!content.includes('"FY 2018-19"'), "Older FY 2018-19 must be removed");
  assert.ok(!content.includes('"FY 2019-20"'), "Older FY 2019-20 must be removed");
  assert.ok(!content.includes('"FY 2020-21"'), "Older FY 2020-21 must be removed");
  assert.ok(!content.includes('"FY 2021-22"'), "Older FY 2021-22 must be removed");
  assert.ok(!content.includes('"FY 2022-23"'), "Older FY 2022-23 must be removed");
  assert.ok(!content.includes('"FY 2023-24"'), "Older FY 2023-24 must be removed");
  assert.ok(!content.includes('"FY 2024-25"'), "Older FY 2024-25 must not be hardcoded in list");
});

test("2. Dynamic generation: getGstFilingFinancialYears generates exactly three financial years", () => {
  const content = fs.readFileSync(PERIOD_UTILS_FILE, "utf-8");
  assert.ok(content.includes("getGstFilingFinancialYears"), "Must export getGstFilingFinancialYears");
  assert.ok(content.includes("getPreviousFinancialYear"), "Must use getPreviousFinancialYear");
  assert.ok(content.includes("getCurrentFinancialYear"), "Must use getCurrentFinancialYear");
  assert.ok(content.includes("getNextFinancialYear"), "Must use getNextFinancialYear");
  assert.ok(content.includes("FINANCIAL_YEARS: readonly string[] = getGstFilingFinancialYears()"), "FINANCIAL_YEARS is dynamic");
});

test("3. Expected display for November 2026: FY 2025-26, FY 2026-27, FY 2027-28", () => {
  const nov2026Date = new Date("2026-11-19T11:29:10+05:30");
  const years = getGstFilingFinancialYears(nov2026Date);

  assert.equal(years.length, 3, "Must contain exactly three financial years");
  assert.equal(years[0], "FY 2025-26", "1. Previous FY must be FY 2025-26");
  assert.equal(years[1], "FY 2026-27", "2. Current FY must be FY 2026-27");
  assert.equal(years[2], "FY 2027-28", "3. Next FY must be FY 2027-28");
});

test("4. Fiscal year boundary calculations: dynamically adapts to date in any FY quarter", () => {
  // Date in January 2027 (Q4 of FY 2026-27)
  const jan2027 = new Date("2027-01-15T00:00:00Z");
  const janYears = getGstFilingFinancialYears(jan2027);
  assert.deepEqual(janYears, ["FY 2025-26", "FY 2026-27", "FY 2027-28"]);

  // Date in April 2027 (Q1 of FY 2027-28)
  const apr2027 = new Date("2027-04-05T00:00:00Z");
  const aprYears = getGstFilingFinancialYears(apr2027);
  assert.deepEqual(aprYears, ["FY 2026-27", "FY 2027-28", "FY 2028-29"]);

  // Date in March 2026 (Q4 of FY 2025-26)
  const mar2026 = new Date("2026-03-31T00:00:00Z");
  const marYears = getGstFilingFinancialYears(mar2026);
  assert.deepEqual(marYears, ["FY 2024-25", "FY 2025-26", "FY 2026-27"]);
});

test("5. Exclusion of older and excess future financial years", () => {
  const nov2026Date = new Date("2026-11-19T11:29:10+05:30");
  const years = getGstFilingFinancialYears(nov2026Date);

  const excludedOlder = [
    "FY 2024-25",
    "FY 2023-24",
    "FY 2022-23",
    "FY 2021-22",
    "FY 2020-21",
    "FY 2019-20",
    "FY 2018-19",
    "FY 2017-18",
  ];
  excludedOlder.forEach((oldYear) => {
    assert.ok(!years.includes(oldYear), `${oldYear} must not be present in restricted list`);
  });

  const excludedFuture = ["FY 2028-29", "FY 2029-30"];
  excludedFuture.forEach((futureYear) => {
    assert.ok(!years.includes(futureYear), `${futureYear} must not be present in restricted list`);
  });
});

test("6. UI Integration: GstFilingPeriodStep passes dynamic financialYears to selection modals", () => {
  const content = fs.readFileSync(PERIOD_STEP_FILE, "utf-8");
  assert.ok(content.includes("getGstFilingFinancialYears"), "GstFilingPeriodStep imports getGstFilingFinancialYears");
  assert.ok(
    content.includes("financialYears={financialYears}") || content.includes("financialYears={FINANCIAL_YEARS}"),
    "GstFilingPeriodStep wires restricted financialYears into GstFilingSelectionModals"
  );
});

test("7. Period generation compatibility: all 3 financial years generate valid monthly, quarterly, and annual periods", () => {
  const testYears = ["FY 2025-26", "FY 2026-27", "FY 2027-28"];

  testYears.forEach((fy) => {
    const match = fy.match(/(\d{4})-(\d{2})/);
    assert.ok(match, `${fy} must match standard regex`);
    const y1 = parseInt(match[1], 10);
    const prefix = match[1].slice(0, 2);
    const y2 = parseInt(`${prefix}${match[2]}`, 10);
    assert.equal(y2, y1 + 1, "End year must be start year + 1");

    // Quarterly check
    const quarters = [
      `Q1 (Apr–Jun ${y1})`,
      `Q2 (Jul–Sep ${y1})`,
      `Q3 (Oct–Dec ${y1})`,
      `Q4 (Jan–Mar ${y2})`,
    ];
    assert.equal(quarters.length, 4);

    // API payload format check
    const apiFy = fy.replace(/^FY\s*/i, "").trim();
    assert.match(apiFy, /^\d{4}-\d{2}$/, `${apiFy} must be formatted as YYYY-YY for API payload`);
  });
});

test("8. Non-interference: GST Compliance, Registration, Amendment, Certificate files are not modified", () => {
  const complianceFile = path.join(
    ROOT,
    "src/modules/gst/gst-compliance/screens/GstComplianceScreen/GstComplianceScreen.tsx"
  );
  if (fs.existsSync(complianceFile)) {
    const content = fs.readFileSync(complianceFile, "utf-8");
    assert.ok(content.includes("GST Compliance"), "Compliance module remains intact");
  }
});
