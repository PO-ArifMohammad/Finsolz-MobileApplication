import type { Application, TimelineStep } from "@/types/domain";
import { getServiceSpecificTimeline } from "./applicationDetailsUtils";
import {
  LIFECYCLE_LABELS,
  needsCorrection,
  toLifecycle,
  type LifecycleStatus,
} from "@/modules/applications/utils/lifecycleStatus";

export type StatusVisualVariant = "blue" | "lightBlue" | "orange" | "green" | "red" | "gray";

export interface StatusSummaryInfo {
  variant: StatusVisualVariant;
  title: string;
  description: string;
  badgeLabel: string;
  iconName: string;
}

export interface StatusGuidanceInfo {
  variant: StatusVisualVariant;
  heading: string;
  description: string;
  iconName: string;
  action?: {
    label: string;
    tab: "DOCUMENTS" | "CHAT" | "OVERVIEW" | "PAYMENTS";
  };
}

export interface ResolvedApplicationStatusUI {
  normalizedStatus:
    | "SUBMITTED"
    | "IN_PROGRESS"
    | "UNDER_VERIFICATION"
    | "PENDING_DOCUMENTS"
    | "COMPLETED"
    | "REJECTED"
    | "UNKNOWN";
  summary: StatusSummaryInfo;
  guidance: StatusGuidanceInfo;
  timelineSteps: TimelineStep[];
}

function getCompletionOutcome(app?: Application): { summaryDesc: string; guidanceDesc: string } {
  const sid = (app?.serviceId || "").toLowerCase();
  const cat = (app?.category || "").toUpperCase();

  if (sid === "business-idea" || sid === "projects") {
    return {
      summaryDesc: "All stages of your application process have been completed.",
      guidanceDesc: "The entire application process—including verification, specialist checks, and final review—is now complete.",
    };
  }

  if (sid.includes("amendment")) {
    return {
      summaryDesc: "Amended GST registration certificate issued and approved.",
      guidanceDesc: "The entire GST amendment process is complete and your updated registration details are finalized.",
    };
  }
  if (sid.includes("cancellation")) {
    return {
      summaryDesc: "Registration cancellation order (REG-19) issued.",
      guidanceDesc: "The entire GST cancellation process is complete and final order REG-19 has been processed.",
    };
  }
  if (sid.includes("filing") && cat === "GST") {
    return {
      summaryDesc: "Portal e-filing completed and ARN generated successfully.",
      guidanceDesc: "The entire GST return process—verification, payment, agent filing, and ARN confirmation—is completely finished.",
    };
  }
  if (cat === "GST" || sid.includes("gst")) {
    return {
      summaryDesc: "GST certificate and GSTIN issued successfully.",
      guidanceDesc: "The entire GST registration process is completely finished and your official GSTIN registration is approved.",
    };
  }
  if (cat === "ITR" || sid.includes("itr") || sid.includes("tds")) {
    return {
      summaryDesc: "ITR / TDS filing verified, processed, and completed successfully.",
      guidanceDesc: "The entire ITR/TDS application process—verification, payment, specialist checks, and tax return filing—is completely finished.",
    };
  }
  if (cat === "LOANS" || sid.startsWith("loan")) {
    return {
      summaryDesc: "Loan sanction and disbursement confirmation completed.",
      guidanceDesc: "The entire loan application process—verification, document checks, sanction, and disbursement—is completely finished.",
    };
  }
  if (cat === "BUSINESS" || sid.includes("company")) {
    return {
      summaryDesc: "Certificate of Incorporation (COI), PAN & TAN issued.",
      guidanceDesc: "The entire company incorporation process is completely finished and your registration deliverables are ready.",
    };
  }
  return {
    summaryDesc: "Application process completed and approved successfully.",
    guidanceDesc: "The entire application process is completely finished across all verification and specialist stages.",
  };
}

type LifecycleView = Pick<ResolvedApplicationStatusUI, "normalizedStatus"> & {
  variant: StatusVisualVariant;
  description: string;
  iconName: string;
  action?: StatusGuidanceInfo["action"];
};

const LIFECYCLE_VIEWS: Readonly<Record<LifecycleStatus, LifecycleView>> = {
  DRAFT: { normalizedStatus: "UNKNOWN", variant: "gray", iconName: "create-outline", description: "Application details are saved as a draft. Submit it to start the process." },
  SUBMITTED: { normalizedStatus: "SUBMITTED", variant: "blue", iconName: "paper-plane-outline", description: "Your application has been received and is waiting for a manager." },
  UNDER_REVIEW: { normalizedStatus: "UNDER_VERIFICATION", variant: "orange", iconName: "shield-checkmark-outline", description: "Your application details and documents are reviewed by the manager." },
  AWAITING_PAYMENT: { normalizedStatus: "IN_PROGRESS", variant: "orange", iconName: "card-outline", description: "Applicable service charges are ready. Complete payment in the Payments tab.", action: { label: "Go to Payments ›", tab: "PAYMENTS" } },
  PAYMENT_COMPLETED: { normalizedStatus: "IN_PROGRESS", variant: "lightBlue", iconName: "checkmark-done-outline", description: "Payment confirmed. A suitable agent is being assigned to your application." },
  WITH_AGENT: { normalizedStatus: "IN_PROGRESS", variant: "lightBlue", iconName: "person-outline", description: "The assigned agent is checking your details and documents." },
  COMPLETED: { normalizedStatus: "COMPLETED", variant: "green", iconName: "checkmark-circle-outline", description: "Your application has been successfully processed." },
  CANCELLED: { normalizedStatus: "REJECTED", variant: "red", iconName: "close-circle-outline", description: "This application has been cancelled.", action: { label: "Chat with CA ›", tab: "CHAT" } },
};

function resolveLifecycleUI(
  lifecycle: LifecycleStatus,
  app: Application,
  appliedDate?: string,
  completedDate?: string
): ResolvedApplicationStatusUI {
  const view = LIFECYCLE_VIEWS[lifecycle];
  const correction = needsCorrection(app.status);
  const reason = (app.formData?.rejectionReason as string) || (app.formData?.reason as string) || "";
  const label = LIFECYCLE_LABELS[lifecycle];
  let description = view.description;
  let guidanceDesc = view.description;
  if (lifecycle === "COMPLETED") {
    const outcome = getCompletionOutcome(app);
    description = outcome.summaryDesc;
    guidanceDesc = outcome.guidanceDesc;
  }
  if (lifecycle === "CANCELLED" && reason) {
    description = `Reason: ${reason}`;
    guidanceDesc = description;
  }
  if (correction) {
    description = "Corrections are needed on your user details or documents. Check Chat with CA to review remarks and share updated files.";
    guidanceDesc = description;
  }
  const action = correction ? { label: "Chat with CA \u203a", tab: "CHAT" as const } : view.action;

  return {
    normalizedStatus: correction ? "PENDING_DOCUMENTS" : view.normalizedStatus,
    summary: { variant: view.variant, title: label, description, badgeLabel: label, iconName: view.iconName },
    guidance: { variant: view.variant, heading: label, description: guidanceDesc, iconName: view.iconName, action },
    timelineSteps: getServiceSpecificTimeline(app, appliedDate, completedDate),
  };
}

export function resolveApplicationStatusUI(
  app?: Application,
  appliedDate?: string,
  completedDate?: string
): ResolvedApplicationStatusUI {
  const lifecycle = toLifecycle(app?.status);
  if (app && lifecycle) return resolveLifecycleUI(lifecycle, app, appliedDate, completedDate);

  const rawStatus = (app?.status || "").trim();
  const s = rawStatus.toLowerCase().replace(/[_-]/g, " ").replace(/\s+/g, " ");

  // 1. REJECTED
  if (
    s.includes("reject") ||
    s.includes("fail") ||
    s.includes("cancel") ||
    s.includes("suspend")
  ) {
    const reason =
      (app?.formData?.rejectionReason as string) ||
      (app?.formData?.reason as string) ||
      ((app as any)?.notes as string) ||
      "";
    return {
      normalizedStatus: "REJECTED",
      summary: {
        variant: "red",
        title: "Application Rejected",
        description: reason
          ? `Rejection reason: ${reason}`
          : "Your application could not be processed and has been rejected.",
        badgeLabel: "Rejected",
        iconName: "close-circle-outline",
      },
      guidance: {
        variant: "red",
        heading: "Application rejected",
        description: reason
          ? `Application was rejected: ${reason}. Please contact our team for assistance.`
          : "Your application could not be approved. Please review details or contact our CA team.",
        iconName: "alert-circle-outline",
        action: { label: "Chat with CA ›", tab: "CHAT" },
      },
      timelineSteps: app ? getServiceSpecificTimeline(app, appliedDate) : [],
    };
  }

  // 2. PENDING DOCUMENTS
  if (
    s.includes("pending doc") ||
    s.includes("doc pending") ||
    s.includes("documents pending") ||
    s.includes("pending documents") ||
    s.includes("kyc pending") ||
    s.includes("upload pending") ||
    s.includes("action required")
  ) {
    return {
      normalizedStatus: "PENDING_DOCUMENTS",
      summary: {
        variant: "lightBlue",
        title: "Pending Documents",
        description: "Additional documents or clarifications are required to proceed.",
        badgeLabel: "Action Needed",
        iconName: "folder-open-outline",
      },
      guidance: {
        variant: "lightBlue",
        heading: "Action required",
        description: "Pending documents need your attention. Please upload them to continue processing.",
        iconName: "alert-circle-outline",
        action: { label: "View Required Documents ›", tab: "DOCUMENTS" },
      },
      timelineSteps: app ? getServiceSpecificTimeline(app, appliedDate) : [],
    };
  }

  // 3. COMPLETED / APPROVED
  const isCompleted =
    s.includes("complete") ||
    s.includes("approv") ||
    s.includes("disburs") ||
    s.includes("sanction") ||
    s.includes("certificate issued") ||
    s.includes("closed") ||
    s.includes("return filed") ||
    s.includes("everified") ||
    s.includes("e-verified") ||
    s.includes("e verified");

  if (isCompleted) {
    const outcome = getCompletionOutcome(app);
    const isApproved = s.includes("approv") || s.includes("sanction");
    return {
      normalizedStatus: "COMPLETED",
      summary: {
        variant: "green",
        title: isApproved ? "Application Approved" : "Application Process Completed",
        description: outcome.guidanceDesc,
        badgeLabel: isApproved ? "Approved" : "Completed",
        iconName: "checkmark-circle-outline",
      },
      guidance: {
        variant: "green",
        heading: "Application Process Completed",
        description: outcome.guidanceDesc,
        iconName: "ribbon-outline",
        action: { label: "View Documents ›", tab: "DOCUMENTS" },
      },
      timelineSteps: app ? getServiceSpecificTimeline(app, appliedDate, completedDate) : [],
    };
  }

  // 4. UNDER VERIFICATION
  const isVerification =
    !s.includes("customer review") &&
    (s === "review" ||
      s.includes("under verification") ||
      s.includes("under review") ||
      s.includes("under scrutiny") ||
      s.includes("officer review") ||
      s.includes("officer scrutiny") ||
      s.includes("ca review") ||
      s.includes("documents under verification") ||
      s.includes("verification") ||
      s.includes("scrutiny") ||
      s.includes("underwriting"));

  if (isVerification) {
    return {
      normalizedStatus: "UNDER_VERIFICATION",
      summary: {
        variant: "orange",
        title: "Under Verification",
        description: "Application details and documents are undergoing official verification.",
        badgeLabel: "Under Review",
        iconName: "shield-checkmark-outline",
      },
      guidance: {
        variant: "orange",
        heading: "Verification in progress",
        description: "Our compliance team is currently verifying your submitted details. We’ll notify you as soon as review finishes.",
        iconName: "time-outline",
      },
      timelineSteps: app ? getServiceSpecificTimeline(app, appliedDate) : [],
    };
  }

  // 5. IN PROGRESS
  const isInProgress =
    s.includes("in progress") ||
    s.includes("progress") ||
    s.includes("processing") ||
    s.includes("document collection") ||
    s.includes("pending payment") ||
    s.includes("payment pending") ||
    s.includes("ready for filing") ||
    s.includes("return preparation") ||
    s.includes("data preparation") ||
    s.includes("customer review");

  if (isInProgress) {
    return {
      normalizedStatus: "IN_PROGRESS",
      summary: {
        variant: "orange",
        title: "In Progress",
        description: "Your application is actively being processed by our operations team.",
        badgeLabel: "In Progress",
        iconName: "hourglass-outline",
      },
      guidance: {
        variant: "orange",
        heading: "Processing in progress",
        description: "Your application is actively being processed. No additional action is required at this time.",
        iconName: "sync-outline",
      },
      timelineSteps: app ? getServiceSpecificTimeline(app, appliedDate) : [],
    };
  }

  // 6. SUBMITTED
  const isSubmitted =
    s.includes("submit") ||
    s.includes("new request") ||
    s.includes("application received");

  if (isSubmitted) {
    return {
      normalizedStatus: "SUBMITTED",
      summary: {
        variant: "blue",
        title: "Application Submitted",
        description: appliedDate
          ? `Application submitted successfully on ${appliedDate}.`
          : "Your application has been received and queued for review.",
        badgeLabel: "Submitted",
        iconName: "paper-plane-outline",
      },
      guidance: {
        variant: "blue",
        heading: "Application received",
        description: appliedDate
          ? `Your application was received on ${appliedDate} and is queued for verification.`
          : "Your application has been received and is queued for verification.",
        iconName: "information-circle-outline",
      },
      timelineSteps: app ? getServiceSpecificTimeline(app, appliedDate) : [],
    };
  }

  // 7. UNKNOWN / UNAVAILABLE / DRAFT
  return {
    normalizedStatus: "UNKNOWN",
    summary: {
      variant: "gray",
      title: rawStatus || "Status Unavailable",
      description: s.includes("draft")
        ? "Application details have been saved as a draft."
        : "Latest status information could not be determined.",
      badgeLabel: rawStatus || "Unavailable",
      iconName: s.includes("draft") ? "create-outline" : "help-circle-outline",
    },
    guidance: {
      variant: "gray",
      heading: s.includes("draft") ? "Application in draft" : "Status information unavailable",
      description: s.includes("draft")
        ? "Complete the remaining details and submit to start the verification process."
        : "The latest status could not be determined. Please check back later.",
      iconName: "help-circle-outline",
    },
    timelineSteps: app ? getServiceSpecificTimeline(app, appliedDate) : [],
  };
}
