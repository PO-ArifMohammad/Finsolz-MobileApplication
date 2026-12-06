import {
  ItrFilingFormData,
  ItrDocumentItem,
  MissingInfoItem,
} from "../../types/itrFiling.types";

export interface IncomeSummaryItem {
  id: string;
  title: string;
  sub: string;
  amount?: string;
  tagText: string;
  tagType: "verified" | "warning" | "imported";
  visible: boolean;
  details: { label: string; value: string }[];
}

export function computeMissingRequiredDocs(documents: ItrDocumentItem[]): ItrDocumentItem[] {
  return documents.filter(
    (d) => d.tier === "REQUIRED" && d.required && !d.fileUri && !d.isProfileVerified
  );
}

export function computeMissingInfoItems(missingRequiredDocs: ItrDocumentItem[]): MissingInfoItem[] {
  if (missingRequiredDocs.length === 0) return [];
  return [
    {
      id: "miss-doc",
      severity: "REQUIRED",
      title: `${missingRequiredDocs.length} required documents missing`,
      actionLabel: "Upload",
      targetStep: 2,
    },
  ];
}

export function formatFilingTypeLabel(filingType?: string): string {
  if (filingType === "139_4_belated") return "Belated Return (139(4))";
  if (filingType === "139_5_revised") return "Revised Return (139(5))";
  return "Original Return (139(1))";
}

export function validateRequiredDocsForSubmit(
  missingRequiredDocs: ItrDocumentItem[],
  declarationAccepted: boolean
): boolean {
  if (missingRequiredDocs.length > 0) {
    const missingNames = missingRequiredDocs.map((d) => `• ${d.name}`).join("\n");
    alert("Required Documents Missing: Please upload before submitting:\n" + missingNames);
    return false;
  }
  if (!declarationAccepted) {
    alert("Declaration Required: Please accept the declaration before submitting.");
    return false;
  }
  return true;
}

export const formatSignedMoney = (v?: string): string => {
  const raw = (v ?? "").toString().trim();
  if (!raw) return "";
  const n = Number(raw.replace(/,/g, ""));
  if (Number.isNaN(n)) return raw;
  return n < 0 ? `-₹ ${Math.abs(n).toLocaleString("en-IN")}` : `₹ ${n.toLocaleString("en-IN")}`;
};

export const sanitizeText = (v?: string | number): string =>
  v === undefined || v === null ? "" : String(v).trim();

export const filterEnteredRows = (rows: [string, string][]): { label: string; value: string }[] =>
  rows.filter(([, value]) => value !== "").map(([label, value]) => ({ label, value }));

export const getYesText = (flag?: boolean): string => (flag ? "Yes" : "");

export const BUSINESS_TYPE_LABELS: Record<string, string> = {
  presumptive_44ad: "Presumptive - Sec 44AD",
  presumptive_44ada: "Presumptive - Sec 44ADA",
  regular_books: "Regular Books of Accounts",
  not_sure: "Not sure",
};

export function buildIncomeSummaryRows(formData: ItrFilingFormData): IncomeSummaryItem[] {
  const { incomeSources } = formData;
  const money = formatSignedMoney;
  const text = sanitizeText;
  const entered = filterEnteredRows;
  const yes = getYesText;

  const salaryDetails = entered([
    ["Employer Name", text(incomeSources.salary.employerName)],
    ["Gross Salary", money(incomeSources.salary.grossSalary)],
    ["Allowances", money(incomeSources.salary.allowances)],
    ["TDS Deducted", money(incomeSources.salary.tdsDeducted)],
  ]);

  const housePropertyDetails = entered([
    ["Property Type", incomeSources.houseProperty.propertyType === "let_out" ? "Let-Out Property" : "Self-Occupied"],
    ["Annual Rent Received", money(incomeSources.houseProperty.annualRentReceived)],
    ["Municipal Taxes Paid", money(incomeSources.houseProperty.municipalTaxesPaid)],
    ["Home Loan Interest", money(incomeSources.houseProperty.homeLoanInterest)],
  ]);

  const businessDetails = entered([
    ["Business Type", BUSINESS_TYPE_LABELS[incomeSources.business.businessType] ?? ""],
    ["Business Name", text(incomeSources.business.businessName)],
    ["GSTIN", text(incomeSources.business.gstin)],
    ["Business Activity", text(incomeSources.business.businessActivity)],
    ["Gross Turnover", money(incomeSources.business.grossTurnover)],
    incomeSources.business.profitOrLossType === "LOSS"
      ? ["Declared Loss", money(incomeSources.business.declaredLoss)]
      : ["Declared Profit", money(incomeSources.business.declaredProfit)],
    ["GSTR-1 Turnover", money(incomeSources.business.gstr1Turnover)],
    ["GSTR-3B Turnover", money(incomeSources.business.gstr3bTurnover)],
  ]);

  const capitalGainsDetails = entered([
    ["Equity / Mutual Funds", yes(incomeSources.capitalGains.hasEquityMf)],
    ["F&O / Intraday", yes(incomeSources.capitalGains.hasFnoIntraday)],
    ["Property / Other Assets", yes(incomeSources.capitalGains.hasPropertyAssets)],
    ["Crypto / VDA", yes(incomeSources.capitalGains.hasCryptoVda)],
    [
      incomeSources.capitalGains.gainOrLossType === "LOSSES" ? "Short-Term Loss (STCL)" : "Short-Term Gains (STCG)",
      money(incomeSources.capitalGains.gainOrLossType === "LOSSES" ? incomeSources.capitalGains.shortTermLoss : incomeSources.capitalGains.shortTermGains)
    ],
    [
      incomeSources.capitalGains.gainOrLossType === "LOSSES" ? "Long-Term Loss (LTCL)" : "Long-Term Gains (LTCG)",
      money(incomeSources.capitalGains.gainOrLossType === "LOSSES" ? incomeSources.capitalGains.longTermLoss : incomeSources.capitalGains.longTermGains)
    ],
    ["Broker", text(incomeSources.capitalGains.brokerName)],
    ["Total Transactions", text(incomeSources.capitalGains.totalTransactions)],
  ]);

  const isCgLoss = incomeSources.capitalGains.gainOrLossType === "LOSSES";
  const cgTotal = isCgLoss
    ? -((Number(String(incomeSources.capitalGains.shortTermLoss || "0").replace(/,/g, "")) || 0) +
        (Number(String(incomeSources.capitalGains.longTermLoss || "0").replace(/,/g, "")) || 0))
    : (Number(String(incomeSources.capitalGains.shortTermGains || "0").replace(/,/g, "")) || 0) +
      (Number(String(incomeSources.capitalGains.longTermGains || "0").replace(/,/g, "")) || 0);

  const otherSourcesDetails = entered([
    ["Savings Interest", money(incomeSources.otherSources.savingsInterest)],
    ["FD Interest", money(incomeSources.otherSources.fdInterest)],
    ["Dividend Income", money(incomeSources.otherSources.dividendIncome)],
    ["Family Pension", money(incomeSources.otherSources.familyPension)],
    ["Other Income", money(incomeSources.otherSources.otherIncome)],
  ]);

  return [
    {
      id: "rec-salary",
      title: "Salary Income",
      sub: `${incomeSources.salary.employerName || "Employer"} • TDS: ₹${Number(incomeSources.salary.tdsDeducted || 0).toLocaleString("en-IN")}`,
      amount: `₹ ${Number(incomeSources.salary.grossSalary || 0).toLocaleString("en-IN")}`,
      tagText: "Declared",
      tagType: "verified",
      visible: incomeSources.salary.enabled && salaryDetails.length > 0,
      details: salaryDetails,
    },
    {
      id: "rec-hp",
      title: "House Property",
      sub: `${incomeSources.houseProperty.propertyType === "let_out" ? "Let-Out Property" : "Self-Occupied"} • Rent: ₹${Number(incomeSources.houseProperty.annualRentReceived || 0).toLocaleString("en-IN")}`,
      amount: `₹ ${Number(incomeSources.houseProperty.annualRentReceived || 0).toLocaleString("en-IN")}`,
      tagText: "Declared",
      tagType: "verified",
      visible: incomeSources.houseProperty.enabled,
      details: housePropertyDetails,
    },
    {
      id: "rec-business",
      title: "Business / Profession",
      sub: `${BUSINESS_TYPE_LABELS[incomeSources.business.businessType] || "Regular Books"} • ${incomeSources.business.profitOrLossType === "LOSS" ? "Loss" : "Profit"}: ₹${Number((incomeSources.business.profitOrLossType === "LOSS" ? incomeSources.business.declaredLoss : incomeSources.business.declaredProfit) || 0).toLocaleString("en-IN")}`,
      amount: `₹ ${Number(incomeSources.business.grossTurnover || 0).toLocaleString("en-IN")}`,
      tagText: "Declared",
      tagType: "verified",
      visible: incomeSources.business.enabled && businessDetails.length > 0,
      details: businessDetails,
    },
    {
      id: "rec-cg",
      title: isCgLoss ? "Capital Losses" : "Capital Gains",
      sub: isCgLoss
        ? `STCL: -${money(incomeSources.capitalGains.shortTermLoss) || "₹ 0"} • LTCL: -${money(incomeSources.capitalGains.longTermLoss) || "₹ 0"}`
        : `STCG: ${money(incomeSources.capitalGains.shortTermGains) || "₹ 0"} • LTCG: ${money(incomeSources.capitalGains.longTermGains) || "₹ 0"}`,
      amount: `${cgTotal < 0 ? "-" : ""}${money(String(Math.abs(cgTotal)))}`,
      tagText: "Declared",
      tagType: "imported",
      visible: incomeSources.capitalGains.enabled && capitalGainsDetails.length > 0,
      details: capitalGainsDetails,
    },
    {
      id: "rec-other",
      title: "Other Sources",
      sub: `Savings: ₹${Number(incomeSources.otherSources.savingsInterest || 0).toLocaleString("en-IN")} • FD: ₹${Number(incomeSources.otherSources.fdInterest || 0).toLocaleString("en-IN")}`,
      amount: `₹ ${(Number(incomeSources.otherSources.savingsInterest || 0) + Number(incomeSources.otherSources.fdInterest || 0) + Number(incomeSources.otherSources.dividendIncome || 0) + Number(incomeSources.otherSources.otherIncome || 0)).toLocaleString("en-IN")}`,
      tagText: "Declared",
      tagType: "imported",
      visible: incomeSources.otherSources.enabled && otherSourcesDetails.length > 0,
      details: otherSourcesDetails,
    },
  ];
}
