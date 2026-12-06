import {
  getCurrentFinancialYear,
  getPreviousFinancialYear,
  getNextFinancialYear,
} from "@/modules/gst/utils/gstDateUtils";

export const FILING_PERIODS = ["Monthly", "Quarterly", "Annual"] as const;

export const FILING_NATURE_OPTIONS = ["Regular Return", "Nil Return"] as const;

/**
 * Returns exactly three financial years allowed for GST Filing:
 * 1. Previous Financial Year
 * 2. Current Financial Year
 * 3. Next Financial Year
 *
 * Dynamically generated based on reference date (defaults to current date).
 */
export const getGstFilingFinancialYears = (date: Date = new Date()): string[] => [
  getPreviousFinancialYear("FY ", date),
  getCurrentFinancialYear("FY ", date),
  getNextFinancialYear("FY ", date),
];

export const FINANCIAL_YEARS: readonly string[] = getGstFilingFinancialYears();

export const getFilingPeriodsForFrequency = (
  frequency: string,
  financialYear: string = getCurrentFinancialYear("FY ")
): string[] => {
  const match = financialYear.match(/(\d{4})-(\d{2})/);
  let y1 = 2025;
  let y2 = 2026;
  if (match) {
    y1 = parseInt(match[1], 10);
    const prefix = match[1].slice(0, 2);
    y2 = parseInt(`${prefix}${match[2]}`, 10);
  }

  if (frequency === "Quarterly") {
    return [
      `Q1 (Apr–Jun ${y1})`,
      `Q2 (Jul–Sep ${y1})`,
      `Q3 (Oct–Dec ${y1})`,
      `Q4 (Jan–Mar ${y2})`,
    ];
  }

  if (frequency === "Annual") {
    return [`${financialYear} (Full Year Return)`];
  }

  return [
    `April ${y1}`,
    `May ${y1}`,
    `June ${y1}`,
    `July ${y1}`,
    `August ${y1}`,
    `September ${y1}`,
    `October ${y1}`,
    `November ${y1}`,
    `December ${y1}`,
    `January ${y2}`,
    `February ${y2}`,
    `March ${y2}`,
  ];
};

export const getReturnTypesForFrequency = (frequency: string): string[] => {
  if (frequency === "Quarterly") {
    return [
      "GSTR-1 (QRMP — Quarterly)",
      "GSTR-3B (QRMP — Quarterly)",
    ];
  }
  if (frequency === "Annual") {
    return [
      "GSTR-1 (Outward Supplies)",
      "GSTR-3B (Summary Return)",
    ];
  }
  return [
    "GSTR-1 (Outward Supplies)",
    "GSTR-3B (Monthly Summary Return)",
  ];
};
