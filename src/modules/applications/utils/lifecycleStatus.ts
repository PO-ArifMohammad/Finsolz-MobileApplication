import type { Application, TimelineStep } from "@/types/domain";

/**
 * The application statuses of the backend, with the same names the dashboards show
 * (Dashboards/src/modules/workflow/shared/lifecycleStatus.ts). Keep the two lists in step.
 */
export type LifecycleStatus =
  | "DRAFT"
  | "SUBMITTED"
  | "UNDER_REVIEW"
  | "AWAITING_PAYMENT"
  | "PAYMENT_COMPLETED"
  | "WITH_AGENT"
  | "COMPLETED"
  | "CANCELLED";

export const LIFECYCLE_LABELS: Readonly<Record<LifecycleStatus, string>> = {
  DRAFT: "Draft",
  SUBMITTED: "Submitted",
  UNDER_REVIEW: "Under Review",
  AWAITING_PAYMENT: "Awaiting Payment",
  PAYMENT_COMPLETED: "Payment Completed",
  WITH_AGENT: "With Agent",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

const BY_BACKEND_NAME: Readonly<Record<string, LifecycleStatus>> = {
  DRAFT: "DRAFT",
  SUBMITTED: "SUBMITTED",
  UNDER_REVIEW: "UNDER_REVIEW",
  UNDER_VERIFICATION: "UNDER_REVIEW",
  CORRECTION_NEEDED: "UNDER_REVIEW",
  ON_HOLD: "UNDER_REVIEW",
  AWAITING_PAYMENT: "AWAITING_PAYMENT",
  PAYMENT_PENDING: "AWAITING_PAYMENT",
  PAYMENT_COMPLETED: "PAYMENT_COMPLETED",
  PAID: "PAYMENT_COMPLETED",
  WITH_AGENT: "WITH_AGENT",
  ASSIGNED: "WITH_AGENT",
  PORTAL_WORK: "WITH_AGENT",
  COMPLETED: "COMPLETED",
  APPROVED: "COMPLETED",
  CANCELLED: "CANCELLED",
  REJECTED: "CANCELLED",
};

const backendName = (status?: string): string =>
  (status ?? "").trim().toUpperCase().replace(/[\s-]+/g, "_");

/** The lifecycle status for a backend status value, or null when the value is not one of the backend's. */
export function toLifecycle(status?: string): LifecycleStatus | null {
  return BY_BACKEND_NAME[backendName(status)] ?? null;
}

/** True while the customer has been asked to correct or re-upload something. */
export const needsCorrection = (status?: string): boolean => backendName(status) === "CORRECTION_NEEDED";

/** Only GST and ITR applications have a payment step, as on the dashboards. */
export function hasPaymentStep(app: Pick<Application, "category" | "serviceId">): boolean {
  const category = (app.category || "").toUpperCase();
  const serviceId = (app.serviceId || "").toLowerCase();
  return category === "GST" || category === "ITR" || serviceId.startsWith("gst") || serviceId.includes("itr") || serviceId.includes("tds");
}

/** Step names matching the dashboards' progress tracker (CaseProgress.tsx). */
const PAID_JOURNEY: readonly string[] = ["Verify", "Payment", "Assign Agent", "Agent Checks", "Completed"];
const UNPAID_JOURNEY: readonly string[] = ["Verify", "Assign Agent", "Agent Checks", "Completed"];

/** Friendly headings for the vertical status timeline matching reference cards. */
const STAGE_CARD_TITLES: Readonly<Record<string, string>> = {
  Verify: "Verification",
  Payment: "Payment",
  "Assign Agent": "Assign Agent",
  "Agent Checks": "Agent Checks",
  Completed: "Completed",
};

/** Index in the paid journey of the step being worked on; its length means every step is done. */
const PAID_JOURNEY_POSITION: Readonly<Record<LifecycleStatus, number>> = {
  DRAFT: -1,
  SUBMITTED: 0,
  UNDER_REVIEW: 0,
  AWAITING_PAYMENT: 1,
  PAYMENT_COMPLETED: 2,
  WITH_AGENT: 3,
  COMPLETED: 5,
  CANCELLED: 0,
};

function describeStage(
  stageTitle: string,
  stepStatus: TimelineStep["status"],
  current: LifecycleStatus,
  app: Application,
  paid: boolean
): string {
  const exec = app.assignedExecutive?.trim();
  const hasRealExec = Boolean(exec && !/^(under assignment|unassigned|not assigned)$/i.test(exec));

  switch (stageTitle) {
    case "Verify":
      if (stepStatus === "completed") return "Details and documents verified by the manager.";
      if (current === "UNDER_REVIEW" && needsCorrection(app.status)) {
        return "Corrections requested on details or documents. Check Chat with CA.";
      }
      if (current === "UNDER_REVIEW") return "Manager is reviewing your details and documents.";
      return "Your submitted details and documents are queued for verification.";
    case "Payment":
      if (stepStatus === "completed") return "Service charges confirmed and payment completed.";
      if (current === "AWAITING_PAYMENT") return "Charges finalized. Pay from the Payments tab to proceed.";
      return "Manager confirms applicable charges after initial verification.";
    case "Assign Agent":
      if (stepStatus === "completed") {
        return hasRealExec
          ? `Assigned to ${exec} for application processing.`
          : "Specialist agent assigned for application processing.";
      }
      if (current === "PAYMENT_COMPLETED") return "Payment confirmed. Assigning an agent next.";
      return paid
        ? "Agent is assigned after verification and payment complete."
        : "A suitable agent is assigned after manager verification.";
    case "Agent Checks":
      if (stepStatus === "completed") return "User details, documents, and processing completed by agent.";
      if (current === "WITH_AGENT") {
        return hasRealExec
          ? `${exec} is checking your details and documents.`
          : "Agent is verifying your user details and documents.";
      }
      return "Assigned agent checks your details and uploaded documents.";
    case "Completed":
      if (stepStatus === "completed") return "Entire application process completed successfully.";
      return "Process finishes once all checks and filing complete.";
    default:
      return "";
  }
}

/**
 * The progress steps of an application, or null when the status is not recognised.
 * Only Submitted and Completed steps ever carry dates (date-only, no timestamps).
 */
export function buildLifecycleTimeline(
  app: Application,
  appliedDate?: string,
  completedDate?: string
): TimelineStep[] | null {
  const current = toLifecycle(app.status) ?? (backendName(app.status) === "IN_PROGRESS" ? "UNDER_REVIEW" : null);
  if (!current) return null;

  const paid = hasPaymentStep(app);
  const stages = paid ? PAID_JOURNEY : UNPAID_JOURNEY;
  const position = PAID_JOURNEY_POSITION[current];
  // Without the Payment step, every later step moves one place to the left.
  const active = paid || position < 0 ? position : Math.max(0, position - 1);

  return stages.map((title, index) => {
    const stepStatus: TimelineStep["status"] =
      index < active ? "completed" : index === active ? "current" : "pending";
    const isFirstSubmitted = index === 0 && current !== "DRAFT";
    const isCompletedStage = index === stages.length - 1 && current === "COMPLETED";

    return {
      title,
      description: describeStage(title, stepStatus, current, app, paid),
      status: stepStatus,
      date: isFirstSubmitted ? appliedDate : isCompletedStage ? completedDate : undefined,
    };
  });
}

export function getStageCardTitle(stepTitle: string): string {
  return STAGE_CARD_TITLES[stepTitle] || stepTitle;
}

const NEXT_STEPS: Readonly<Record<LifecycleStatus, string>> = {
  DRAFT: "Your application draft has been saved. Complete the required details to submit.",
  SUBMITTED: "Your application has been submitted successfully. We’ll notify you when its status changes.",
  UNDER_REVIEW: "Your application is currently being reviewed and processed by our team. We’ll notify you as soon as its status changes.",
  AWAITING_PAYMENT: "A payment request has been sent. Complete the payment from the Payments tab to continue.",
  PAYMENT_COMPLETED: "Your payment has been received. An agent will be assigned to your application next.",
  WITH_AGENT: "An agent is working on your application. We’ll notify you when it is completed.",
  COMPLETED: "Your application has been processed and approved. You can download certificates and final documents.",
  CANCELLED: "This application has been cancelled. Connect with our CA team if you need help.",
};

/** The "What happens next?" text for a backend status, or null when the value is not one of the backend's. */
export function getLifecycleNextSteps(status?: string): string | null {
  if (needsCorrection(status)) {
    return "Corrections are needed. Check Chat with CA and re-upload what was asked for.";
  }
  const lifecycle = toLifecycle(status);
  return lifecycle ? NEXT_STEPS[lifecycle] : null;
}
