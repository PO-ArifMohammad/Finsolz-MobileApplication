import {
  buildLifecycleTimeline,
  getLifecycleNextSteps,
  hasPaymentStep,
  toLifecycle,
} from "@/modules/applications/utils/lifecycleStatus";
import type { Application, IconName, TimelineStep } from "@/types/domain";
import { logger } from "@/core/logging/logger";
import { getErrorMessage } from "@/core/error-handling/errorMessage";
import { resolveLoanOverviewHighlight, type LoanServiceId } from "@/modules/applications/services/loanApplicationMapper";
import { isLoanServiceId } from "@/modules/applications/utils/applicationStatusUtils";
import { formatIndianCurrency } from "@/shared/formatters/currencyFormatter";

const MONTH_NAMES = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
] as const;

const parseDateSafe = (raw?: string): Date | null => {
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim().replace(" ", "T").replace(/(\.\d{3})\d+/, "$1");
  if (!trimmed) return null;
  const parsed = new Date(trimmed);
  return isNaN(parsed.getTime()) ? null : parsed;
};

/** Formats a backend/ISO string strictly as a calendar date ("4 Dec 2026"), without time. */
export function formatDateOnly(dateStr?: string): string {
  if (!dateStr || !String(dateStr).trim()) return "";
  const trimmed = String(dateStr).trim();
  const alreadyDateOnly = trimmed.match(/^(\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{4})/i);
  if (alreadyDateOnly) return alreadyDateOnly[1];
  const d = parseDateSafe(trimmed);
  if (d) return `${d.getDate()} ${MONTH_NAMES[d.getMonth()]} ${d.getFullYear()}`;
  return trimmed.split(",")[0]?.trim() || trimmed;
}

export function formatDisplayDate(dateStr?: string, timeStr?: string): string {
  if (!dateStr || !String(dateStr).trim()) return "Today";
  const trimmed = String(dateStr).trim();
  const cleanTime = timeStr?.trim() || "";
  if (MONTH_NAMES.some((m) => trimmed.includes(` ${m} `) || trimmed.startsWith(`${m} `))) {
    const hasTime = /\b(?:am|pm)\b|\d{1,2}:\d{2}/i.test(trimmed);
    return cleanTime && !hasTime && !trimmed.includes(cleanTime) ? `${trimmed}, ${cleanTime}` : trimmed;
  }
  try {
    const d = parseDateSafe(trimmed);
    if (d) {
      const formatted = `${d.getDate()} ${MONTH_NAMES[d.getMonth()]} ${d.getFullYear()}`;
      const timeFormatted =
        cleanTime ||
        (trimmed.includes("T") || trimmed.includes(":")
          ? d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: true })
          : "");
      return timeFormatted ? `${formatted}, ${timeFormatted}` : formatted;
    }
  } catch (error) {
    logger.debug("Failed to format date string", { dateStr, error: getErrorMessage(error) });
  }
  if (cleanTime && !trimmed.includes(cleanTime)) {
    return `${trimmed}, ${cleanTime}`;
  }
  return trimmed;
}

export function resolveApplicationAppliedDate(app: Application, formData: Record<string, any>): string {
  const rawDate = formData?.submissionDate || formData?.appliedDate || app?.createdAt || "";
  if (!String(rawDate).trim()) {
    return app?.status === "Draft" ? "In Progress" : "Submitted";
  }
  const cleanTime = formData?.submissionTime || formData?.time || "";
  return formatDisplayDate(String(rawDate), String(cleanTime));
}

export function resolveApplicationCompletedDate(app: Application, formData: Record<string, any>): string | undefined {
  if (toLifecycle(app?.status) !== "COMPLETED") return undefined;
  const raw = formData?.completedAt || (app as any)?.completedAt || formData?.completionDate;
  if (!raw || !String(raw).trim()) return undefined;
  const formatted = formatDateOnly(String(raw));
  return formatted || undefined;
}

export interface OverviewHighlightRow {
  label: string;
  value: string;
  icon: IconName;
}

const formatEnumLabel = (raw?: unknown): string => {
  if (!raw || typeof raw !== "string") return "";
  return raw
    .trim()
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
};

const formatRupeeValue = (raw: unknown): string => {
  const num = Number(raw);
  return Number.isFinite(num) && num > 0 ? formatIndianCurrency(num) : "";
};

export function resolveOverviewHighlightRow(app: Application): OverviewHighlightRow | null {
  const fd = (app.formData || {}) as Record<string, any>;
  if (app.serviceId === "company-registration") {
    const baseName = String(fd.companyName || fd.proposedName1 || "").trim();
    const suffix = String(fd.nameSuffix || "").trim();
    const companyName =
      baseName && suffix && !baseName.toLowerCase().endsWith(suffix.toLowerCase())
        ? `${baseName} ${suffix}`
        : baseName || String(fd.proposedName || "").trim();
    const resolved = companyName && companyName !== app.serviceName && companyName !== fd.companyType ? companyName : "";
    return resolved ? { label: "Company Name", value: resolved, icon: "business-outline" } : null;
  }
  if (isLoanServiceId(app.serviceId, app.category)) {
    if (fd.overviewHighlightLabel && fd.overviewHighlightValue) {
      return {
        label: String(fd.overviewHighlightLabel),
        value: String(fd.overviewHighlightValue),
        icon: (fd.overviewHighlightIcon || "briefcase-outline") as IconName,
      };
    }
    const h = resolveLoanOverviewHighlight(app.serviceId as LoanServiceId, fd);
    return { label: h.label, value: h.value, icon: h.icon as IconName };
  }
  if (fd.tradeName) return { label: "Trade Name", value: String(fd.tradeName), icon: "business-outline" };
  if (fd.gstin) return { label: "GSTIN", value: String(fd.gstin), icon: "receipt-outline" };
  if (fd.itrAcknowledgementNumber) {
    return { label: "ITR Acknowledgement Number", value: String(fd.itrAcknowledgementNumber), icon: "receipt-outline" };
  }
  if (fd.assessmentYear) return { label: "Assessment Year", value: String(fd.assessmentYear), icon: "calendar-outline" };
  if (fd.legalBusinessName) return { label: "Business Name", value: String(fd.legalBusinessName), icon: "business-outline" };
  if (fd.pan || fd.businessPan) return { label: "PAN", value: String(fd.pan || fd.businessPan), icon: "card-outline" };
  return null;
}

/** Primary database-backed rows for the Overview card, dispatched per service module. */
export function resolveOverviewPrimaryRows(app: Application): OverviewHighlightRow[] {
  const fd = (app.formData || {}) as Record<string, any>;
  const sid = (app.serviceId || "").toLowerCase();
  const rows: OverviewHighlightRow[] = [];

  if (sid === "gst-registration") {
    const name = String(fd.tradeName || fd.legalName || fd.backendTitle || "").trim();
    const constitution = formatEnumLabel(fd.constitutionOfBusiness);
    if (name) rows.push({ label: "Trade Name", value: name, icon: "business-outline" });
    if (constitution) rows.push({ label: "Constitution", value: constitution, icon: "briefcase-outline" });
  } else if (sid === "gst-filing") {
    const gstin = String(fd.gstin || fd.backendTitle || "").trim();
    const rt = fd.returnType ? String(fd.returnType).replace(/_/g, "-") : "";
    const period = [rt, fd.filingPeriod || fd.financialYear].filter(Boolean).join(" • ");
    if (gstin) rows.push({ label: "GSTIN", value: gstin, icon: "receipt-outline" });
    if (period) rows.push({ label: "Return & Period", value: period, icon: "layers-outline" });
  } else if (sid === "gst-compliance") {
    const gstin = String(fd.gstin || fd.backendTitle || "").trim();
    const req = formatEnumLabel(fd.requestType);
    if (gstin) rows.push({ label: "GSTIN", value: gstin, icon: "receipt-outline" });
    if (req) rows.push({ label: "Request Type", value: req, icon: "document-attach-outline" });
  } else if (sid === "gst-amendment") {
    const sectionLabel = formatEnumLabel(fd.section);
    if (sectionLabel) rows.push({ label: "Amendment Area", value: sectionLabel, icon: "create-outline" });
    if (fd.gstin) rows.push({ label: "GSTIN", value: String(fd.gstin), icon: "receipt-outline" });
  } else if (sid === "itr-filing" || sid === "itr") {
    if (fd.assessmentYear) rows.push({ label: "Assessment Year", value: String(fd.assessmentYear), icon: "calendar-outline" });
    const fType = formatEnumLabel(fd.filingType);
    if (fType) rows.push({ label: "Filing Type", value: fType, icon: "document-outline" });
  } else if (sid === "revised-itr") {
    if (fd.assessmentYear) rows.push({ label: "Assessment Year", value: String(fd.assessmentYear), icon: "calendar-outline" });
    if (fd.itrAcknowledgementNumber) rows.push({ label: "Ack. Number", value: String(fd.itrAcknowledgementNumber), icon: "receipt-outline" });
  } else if (sid === "tds-refund") {
    const biz = String(fd.legalBusinessName || fd.accountHolderName || fd.backendTitle || "").trim();
    if (biz) rows.push({ label: "Deductee / Business", value: biz, icon: "business-outline" });
    if (fd.businessPan || fd.pan) rows.push({ label: "PAN", value: String(fd.businessPan || fd.pan), icon: "card-outline" });
  } else if (sid === "company-registration") {
    const companyType = formatEnumLabel(fd.companyType || fd.applicationType);
    const primary = resolveOverviewHighlightRow(app);
    if (primary) rows.push(primary);
    if (companyType) rows.push({ label: "Company Type", value: companyType, icon: "briefcase-outline" });
  } else if (sid === "business-idea") {
    const categoryText = [fd.businessCategory, fd.businessType].filter(Boolean).join(" • ");
    const investment = formatRupeeValue(fd.estimatedInvestment);
    if (categoryText) rows.push({ label: "Business Focus", value: categoryText, icon: "bulb-outline" });
    if (investment) rows.push({ label: "Est. Investment", value: investment, icon: "cash-outline" });
  } else if (sid === "projects") {
    const projName = String(fd.projectName || fd.projectType || "").trim();
    const budget = formatRupeeValue(fd.budget);
    if (projName) rows.push({ label: "Project Name", value: projName, icon: "layers-outline" });
    if (budget) rows.push({ label: "Project Budget", value: budget, icon: "cash-outline" });
  } else {
    const fallback = resolveOverviewHighlightRow(app);
    if (fallback) rows.push(fallback);
  }

  return rows;
}

export function calculateExpectedDate(dateStr?: string): string {
  if (!dateStr || typeof dateStr !== "string" || !dateStr.trim()) {
    return "Unavailable";
  }
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) {
      return "Unavailable";
    }
    return `${d.getDate()} ${MONTH_NAMES[d.getMonth()]} ${d.getFullYear()}`;
  } catch (error) {
    logger.debug("Failed to calculate expected date", { dateStr, error: getErrorMessage(error) });
    return "Unavailable";
  }
}

export function getNextStepsMessage(status?: string): string {
  const lifecycleMessage = getLifecycleNextSteps(status);
  if (lifecycleMessage) return lifecycleMessage;
  const s = (status || "").toLowerCase();
  if (s.includes("draft")) {
    return "Your application draft has been saved. Complete the required details to submit.";
  }
  if (s.includes("reject") || s.includes("fail")) {
    return "Your application requires attention. Please check details or connect with our CA team for resolution.";
  }
  if (s.includes("complete") || s.includes("approv")) {
    return "Your application has been processed and approved. You can download certificates and final documents.";
  }
  if (
    s.includes("progress") ||
    s.includes("process") ||
    s.includes("verif") ||
    s.includes("review")
  ) {
    return "Your application is currently being reviewed and processed by our team. We’ll notify you as soon as its status changes.";
  }
  return "Your application has been submitted successfully. We’ll notify you when its status changes.";
}

export function getServiceSpecificTimeline(
  app: Application,
  appliedDate?: string,
  completedDate?: string
): TimelineStep[] {
  const lifecycleTimeline = buildLifecycleTimeline(app, appliedDate, completedDate);
  if (lifecycleTimeline) return lifecycleTimeline;

  const paid = hasPaymentStep(app);
  const fallbackStages: { title: string; description: string }[] = [
    {
      title: "Verify",
      description: "Your submitted details and documents are reviewed by the manager.",
    },
    ...(paid
      ? [
          {
            title: "Payment",
            description: "Manager confirms applicable charges after initial verification.",
          },
        ]
      : []),
    {
      title: "Assign Agent",
      description: paid
        ? "Agent is assigned after verification and payment complete."
        : "A suitable agent is assigned after manager verification.",
    },
    {
      title: "Agent Checks",
      description: "Assigned agent checks your details and uploaded documents.",
    },
    {
      title: "Completed",
      description: "Process finishes once all checks and filing complete.",
    },
  ];

  const s = (app.status || "").toLowerCase().trim();
  const isCompleted =
    s.includes("complete") ||
    s.includes("approv") ||
    s.includes("disburs") ||
    s.includes("sanction") ||
    s.includes("certificate issued") ||
    s.includes("closed") ||
    s.includes("return filed");

  if (isCompleted) {
    return fallbackStages.map((step, idx) => ({
      title: step.title,
      description: step.description,
      status: "completed" as const,
      date: idx === 0 ? appliedDate : idx === fallbackStages.length - 1 ? completedDate : undefined,
    }));
  }

  return fallbackStages.map((step, idx) => ({
    title: step.title,
    description: step.description,
    status: idx === 0 && !s.includes("draft") ? ("current" as const) : ("pending" as const),
    date: undefined,
  }));
}

export function getDefaultTimeline(
  app: Application,
  appliedDate?: string,
  completedDate?: string
): TimelineStep[] {
  return getServiceSpecificTimeline(app, appliedDate, completedDate);
}

export {
  resolveApplicationStatusUI,
  type StatusVisualVariant,
  type StatusSummaryInfo,
  type StatusGuidanceInfo,
  type ResolvedApplicationStatusUI,
} from "./applicationStatusResolver";

