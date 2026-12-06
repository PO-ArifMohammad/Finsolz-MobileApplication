import type { Application } from "@/types/domain";
import { toLifecycle, type LifecycleStatus } from "./lifecycleStatus";

export type StatusCategory =
  | "ALL"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "UNDER_VERIFICATION"
  | "SUBMITTED"
  | "PENDING_DOCUMENTS"
  | "REJECTED"
  | "APPROVED";

export type NormalizedStatus = StatusCategory | "DRAFT" | "OTHER";

const COMPLETED_KEYWORDS = [
  "complete",
  "approved",
  "disbursed",
  "sanctioned",
  "certificate issued",
  "documents issued",
  "policy issued",
  "closed",
  "return filed",
  "e-verified",
  "e verified",
  "everified",
] as const;

const VERIFICATION_KEYWORDS = [
  "under verification",
  "under review",
  "under scrutiny",
  "officer review",
  "officer scrutiny",
  "internal tax review",
  "ca review",
  "documents under verification",
  "verification",
  "scrutiny",
  "underwriting",
] as const;

const SUBMITTED_KEYWORDS = [
  "submitted",
  "new request",
  "application received",
  "application submitted",
] as const;

const IN_PROGRESS_KEYWORDS = [
  "in progress",
  "progress",
  "processing",
  "document collection",
  "pending payment",
  "payment pending",
  "documents pending",
  "ready for filing",
  "return preparation",
  "data preparation",
  "customer approval",
  "customer review",
  "draft",
  "pending",
] as const;

/** Which overview counter each backend status belongs to. */
const LIFECYCLE_GROUPS: Readonly<Record<LifecycleStatus, NormalizedStatus>> = {
  DRAFT: "IN_PROGRESS",
  SUBMITTED: "SUBMITTED",
  UNDER_REVIEW: "UNDER_VERIFICATION",
  AWAITING_PAYMENT: "IN_PROGRESS",
  PAYMENT_COMPLETED: "IN_PROGRESS",
  WITH_AGENT: "IN_PROGRESS",
  COMPLETED: "COMPLETED",
  CANCELLED: "OTHER",
};

export function normalizeApplicationStatus(status?: string): NormalizedStatus {
  const lifecycle = toLifecycle(status);
  if (lifecycle) return LIFECYCLE_GROUPS[lifecycle];
  if (!status || typeof status !== "string") {
    return "OTHER";
  }
  const s = status.trim().toLowerCase().replace(/[_-]/g, " ").replace(/\s+/g, " ");
  if (!s) {
    return "OTHER";
  }

  // Preserve terminal non-success statuses without falsely counting them
  if (
    s.includes("reject") ||
    s.includes("fail") ||
    s.includes("cancel") ||
    s.includes("suspend")
  ) {
    return "OTHER";
  }

  if (COMPLETED_KEYWORDS.some((kw) => s.includes(kw))) {
    return "COMPLETED";
  }

  if (
    !s.includes("customer review") &&
    (s === "review" || VERIFICATION_KEYWORDS.some((kw) => s.includes(kw)))
  ) {
    return "UNDER_VERIFICATION";
  }

  if (SUBMITTED_KEYWORDS.some((kw) => s.includes(kw))) {
    return "SUBMITTED";
  }

  if (IN_PROGRESS_KEYWORDS.some((kw) => s.includes(kw))) {
    return "IN_PROGRESS";
  }

  return "OTHER";
}

export function matchesStatusFilter(
  status: string | undefined,
  filter: StatusCategory | string
): boolean {
  if (filter === "ALL") {
    return true;
  }
  const normFilter = String(filter).toUpperCase().replace(/[\s-]+/g, "_");

  if (normFilter === "UNDER_VERIFICATION") {
    return normalizeApplicationStatus(status) === "UNDER_VERIFICATION";
  }

  if (normFilter === "COMPLETED") {
    return normalizeApplicationStatus(status) === "COMPLETED";
  }

  if (normFilter === "APPROVED") {
    const s = (status || "").trim().toLowerCase();
    return s.includes("approv") || s.includes("sanction");
  }

  if (normFilter === "SUBMITTED") {
    return normalizeApplicationStatus(status) === "SUBMITTED";
  }

  if (normFilter === "PENDING_DOCUMENTS" || normFilter === "DOCUMENTS_PENDING") {
    const s = (status || "").trim().toLowerCase().replace(/_/g, " ");
    return (
      s.includes("pending doc") ||
      s.includes("doc pending") ||
      s.includes("documents pending") ||
      s.includes("pending documents") ||
      s.includes("document collection") ||
      s.includes("kyc pending")
    );
  }

  if (normFilter === "REJECTED") {
    const s = (status || "").trim().toLowerCase();
    return (
      s.includes("reject") ||
      s.includes("fail") ||
      s.includes("cancel") ||
      s.includes("suspend")
    );
  }

  if (normFilter === "IN_PROGRESS") {
    return normalizeApplicationStatus(status) === "IN_PROGRESS";
  }

  return normalizeApplicationStatus(status) === normFilter;
}

export function deduplicateApplications(apps: readonly Application[]): Application[] {
  const seenIds = new Set<string>();
  return apps.filter((app) => {
    const id = app?.id?.trim();
    if (!id || seenIds.has(id)) {
      return false;
    }
    seenIds.add(id);
    return true;
  });
}

export interface ApplicationEmptyStateDetails {
  title: string;
  subtitle: string;
  buttonText: string | null;
  resetType: "STATUS" | "SEARCH" | "ALL" | null;
}

export function getApplicationEmptyState(
  totalCount: number,
  statusFilter: StatusCategory,
  searchQuery: string
): ApplicationEmptyStateDetails {
  if (totalCount === 0) {
    return {
      title: "No Applications Submitted",
      subtitle: "You haven't submitted any applications yet. Start by choosing a service that suits your needs.",
      buttonText: null,
      resetType: null,
    };
  }
  if (statusFilter === "IN_PROGRESS") {
    return {
      title: "No in-progress applications found",
      subtitle: "There are no applications currently in progress",
      buttonText: "Show All Applications",
      resetType: "STATUS",
    };
  }
  if (statusFilter === "COMPLETED") {
    return {
      title: "No completed applications found",
      subtitle: "There are no completed applications matching your criteria",
      buttonText: "Show All Applications",
      resetType: "STATUS",
    };
  }
  if (statusFilter === "UNDER_VERIFICATION") {
    return {
      title: "No applications under verification",
      subtitle: "There are no applications currently undergoing verification",
      buttonText: "Show All Applications",
      resetType: "STATUS",
    };
  }
  if (searchQuery.trim().length > 0) {
    return {
      title: `No results for "${searchQuery.trim()}"`,
      subtitle: "Check for typos or try clearing your search",
      buttonText: "Clear Search",
      resetType: "SEARCH",
    };
  }
  return {
    title: "No applications match your filter",
    subtitle: "Try resetting your active category filters",
    buttonText: "Reset Filters",
    resetType: "ALL",
  };
}

const CANONICAL_LOAN_IDS = new Set([
  "personal-loan",
  "home-loan",
  "property-loan",
  "vehicle-loan",
  "machinery-loan",
  "msme-loan",
  "business-loan",
  "working-capital",
  "project-finance",
]);

export function isLoanServiceId(serviceId?: string, category?: string): boolean {
  const sid = (serviceId || "").toLowerCase().trim();
  const cat = (category || "").toUpperCase().trim();
  if (cat === "LOANS" || sid.startsWith("loan")) return true;
  return CANONICAL_LOAN_IDS.has(sid.replace(/^loan-/, ""));
}

export function matchesCategoryFilter(
  app: Application,
  selectedFilterKey: string
): boolean {
  if (selectedFilterKey === "ALL") {
    return true;
  }
  const sid = (app.serviceId || "").toLowerCase();
  const cat = (app.category || "").toUpperCase();
  const sName = (app.serviceName || "").toLowerCase();

  if (selectedFilterKey === "GST") {
    return cat === "GST" || sid.startsWith("gst") || sName.includes("gst");
  }
  if (selectedFilterKey === "gst-registration") {
    return sid.includes("registration") && cat !== "BUSINESS";
  }
  if (selectedFilterKey === "gst-amendment") {
    return sid.includes("amendment");
  }
  if (selectedFilterKey === "gst-filing") {
    return sid.includes("filing") && cat === "GST";
  }
  if (selectedFilterKey === "ITR") {
    return (
      cat === "ITR" ||
      sid.includes("itr") ||
      sid.includes("tds") ||
      sid === "tax-planning" ||
      sName.includes("itr") ||
      sName.includes("income tax") ||
      sName.includes("tds")
    );
  }
  if (selectedFilterKey === "LOANS") {
    return isLoanServiceId(sid, cat);
  }
  if (selectedFilterKey === "business-idea" || selectedFilterKey === "BUSINESS_IDEA") {
    return sid === "business-idea";
  }
  if (selectedFilterKey === "projects" || selectedFilterKey === "PROJECTS") {
    return sid === "projects";
  }
  if (selectedFilterKey === "BUSINESS" || selectedFilterKey === "INCORPORATION") {
    if (sid === "business-idea" || sid === "projects") return false;
    return cat === "BUSINESS" || sid.includes("company") || sid.includes("incorporation");
  }
  if (selectedFilterKey === "INSURANCE") {
    return cat === "INSURANCE" || sid.includes("insurance") || sName.includes("insurance");
  }
  return true;
}

export function matchesSearchQuery(
  app: Application,
  searchQuery: string
): boolean {
  const q = searchQuery.trim().toLowerCase();
  if (!q) {
    return true;
  }
  const fd = (app.formData || {}) as Record<string, unknown>;
  const candidates: unknown[] = [
    app.id,
    app.serviceId,
    app.serviceName,
    fd.arn,
    fd.applicationId,
    fd.applicationNumber,
    fd.gstId,
    fd.amendmentId,
    fd.complianceId,
    fd.gstfilingId,
    fd.itrId,
    fd.revisedItrId,
    fd.tdsRefundId,
    fd.loanBackendId,
    fd.companyRegistrationId,
    fd.gstin,
    fd.pan,
    fd.section,
    fd.requestType,
    fd.companyName,
    fd.proposedName1,
    fd.tradeName,
    fd.overviewHighlightValue,
  ];
  return candidates.some((val) => val != null && String(val).toLowerCase().includes(q));
}

export function getResumeRoute(app: Application): string {
  if (app.formData?.resumeRoute) return app.formData.resumeRoute as string;

  if (app.serviceId === "tds-refund") {
    const step = (app.formData?.savedStep || app.formData?.step || (app as any).savedStep || (app as any).step) as string;
    const s = String(step || "").toUpperCase();
    if (s === "DOCUMENTS") return "/service/tds-checklist";
    if (s === "ESTIMATE" || s === "PAYMENT" || s === "REVIEW") return "/service/tds-estimate";
    return "/service/tds-form";
  }

  if (app.serviceId === "itr-filing" || app.serviceId === "itr") {
    const step = app.formData?.savedStep ?? app.formData?.step ?? app.formData?.stepIndex ?? (app as any).savedStep;
    const s = typeof step === "number" ? step : typeof step === "string" ? parseInt(step, 10) : undefined;
    return typeof s === "number" && !isNaN(s)
      ? `/service/itr-filing?step=${s}&resume=true`
      : "/service/itr-filing?resume=true";
  }

  if (app.serviceId === "company-registration") {
    return "/service/company-registration?resume=true";
  }

  if (isLoanServiceId(app.serviceId, app.category)) {
    const slug = (app.serviceId || "").toLowerCase().replace(/^loan-/, "");
    return slug ? `/service/loans?resume=${encodeURIComponent(slug)}` : "/service/loans";
  }

  return `/service/${app.serviceId || "itr"}`;
}


