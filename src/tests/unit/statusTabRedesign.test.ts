/// <reference types="node" />
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  resolveApplicationStatusUI,
  type StatusVisualVariant,
} from "../../components/screens/application/applicationStatusResolver";
import {
  formatDateOnly,
  getServiceSpecificTimeline,
  resolveApplicationAppliedDate,
  resolveApplicationCompletedDate,
  resolveOverviewPrimaryRows,
} from "../../components/screens/application/applicationDetailsUtils";
import type { Application } from "../../types/domain";

function createMockApp(overrides: Partial<Application> = {}): Application {
  return {
    id: "APP-TEST-001",
    serviceId: "gst-registration",
    serviceName: "GST Registration",
    category: "GST",
    status: "Submitted",
    progress: 25,
    assignedExecutive: "Officer Raj",
    paymentAmount: 999,
    paymentStatus: "Paid",
    createdAt: "2026-10-26T10:00:00Z",
    formData: {},
    documents: [],
    timeline: [],
    chatHistory: [],
    ...overrides,
  };
}

test("Status Resolver: Visual treatment for all 7 required states", () => {
  const appliedDate = "26 Oct 2026";

  // 1. Submitted -> Blue
  const submittedRes = resolveApplicationStatusUI(
    createMockApp({ status: "Submitted" }),
    appliedDate
  );
  assert.equal(submittedRes.normalizedStatus, "SUBMITTED");
  assert.equal(submittedRes.summary.variant, "blue" as StatusVisualVariant);
  assert.equal(submittedRes.summary.badgeLabel, "Submitted");
  assert.equal(submittedRes.guidance.heading, "Submitted");
  assert.equal(submittedRes.timelineSteps[0].date, appliedDate);

  // 2. In Progress -> Orange
  const inProgressRes = resolveApplicationStatusUI(
    createMockApp({ status: "In Progress" }),
    appliedDate
  );
  assert.equal(inProgressRes.normalizedStatus, "IN_PROGRESS");
  assert.equal(inProgressRes.summary.variant, "orange" as StatusVisualVariant);
  assert.equal(inProgressRes.summary.badgeLabel, "In Progress");
  assert.equal(inProgressRes.guidance.heading, "Processing in progress");

  // 3. Under Verification -> Orange
  const underVerifRes = resolveApplicationStatusUI(
    createMockApp({ status: "Under Verification" }),
    appliedDate
  );
  assert.equal(underVerifRes.normalizedStatus, "UNDER_VERIFICATION");
  assert.equal(underVerifRes.summary.variant, "orange" as StatusVisualVariant);
  assert.equal(underVerifRes.summary.badgeLabel, "Under Review");
  assert.equal(underVerifRes.guidance.heading, "Under Review");

  // 4. Pending Documents -> Light blue
  const pendingDocsRes = resolveApplicationStatusUI(
    createMockApp({ status: "Pending Documents" }),
    appliedDate
  );
  assert.equal(pendingDocsRes.normalizedStatus, "PENDING_DOCUMENTS");
  assert.equal(pendingDocsRes.summary.variant, "lightBlue" as StatusVisualVariant);
  assert.equal(pendingDocsRes.summary.badgeLabel, "Action Needed");
  assert.equal(pendingDocsRes.guidance.heading, "Action required");
  assert.ok(pendingDocsRes.guidance.action, "Pending docs must provide an action");
  assert.equal(pendingDocsRes.guidance.action?.tab, "DOCUMENTS");

  // 5. Completed / Approved -> Green
  const completedRes = resolveApplicationStatusUI(
    createMockApp({ status: "Completed" }),
    appliedDate
  );
  assert.equal(completedRes.normalizedStatus, "COMPLETED");
  assert.equal(completedRes.summary.variant, "green" as StatusVisualVariant);
  assert.equal(completedRes.summary.badgeLabel, "Completed");
  assert.equal(completedRes.guidance.heading, "Completed");

  const approvedRes = resolveApplicationStatusUI(
    createMockApp({ status: "Approved" }),
    appliedDate
  );
  assert.equal(approvedRes.normalizedStatus, "COMPLETED");
  assert.equal(approvedRes.summary.variant, "green" as StatusVisualVariant);
  assert.equal(approvedRes.summary.badgeLabel, "Completed");
  assert.equal(approvedRes.guidance.heading, "Completed");

  // 6. Rejected -> Red
  const rejectedAppWithReason = createMockApp({
    status: "Rejected",
    formData: { rejectionReason: "PAN mismatch in bank proof" },
  });
  const rejectedRes = resolveApplicationStatusUI(
    rejectedAppWithReason,
    appliedDate
  );
  assert.equal(rejectedRes.normalizedStatus, "REJECTED");
  assert.equal(rejectedRes.summary.variant, "red" as StatusVisualVariant);
  assert.equal(rejectedRes.summary.badgeLabel, "Cancelled");
  assert.equal(rejectedRes.guidance.heading, "Cancelled");
  assert.ok(
    rejectedRes.summary.description.includes("PAN mismatch in bank proof"),
    "Must show real rejection reason when available"
  );
  assert.ok(
    rejectedRes.guidance.description.includes("PAN mismatch in bank proof"),
    "Guidance must show real rejection reason"
  );
  assert.equal(rejectedRes.guidance.action?.tab, "CHAT");

  // 7. Unknown / Unavailable / Draft -> Neutral gray
  const unknownRes = resolveApplicationStatusUI(
    createMockApp({ status: "" }),
    appliedDate
  );
  assert.equal(unknownRes.normalizedStatus, "UNKNOWN");
  assert.equal(unknownRes.summary.variant, "gray" as StatusVisualVariant);
  assert.equal(unknownRes.guidance.heading, "Status information unavailable");

  const draftRes = resolveApplicationStatusUI(
    createMockApp({ status: "Draft" }),
    appliedDate
  );
  assert.equal(draftRes.normalizedStatus, "UNKNOWN");
  assert.equal(draftRes.summary.variant, "gray" as StatusVisualVariant);
  assert.equal(draftRes.summary.badgeLabel, "Draft");
  assert.equal(draftRes.guidance.heading, "Draft");
});

test("Service categories: workflow stages and outcome guidance across diverse services", () => {
  const appliedDate = "26 Oct 2026";

  // 1. GST Registration
  const gstApp = createMockApp({
    serviceId: "gst-registration",
    category: "GST",
    status: "Completed",
  });
  const gstRes = resolveApplicationStatusUI(gstApp, appliedDate);
  assert.ok(gstRes.summary.description.includes("GST"));
  assert.equal(gstRes.timelineSteps.length, 5);
  assert.equal(gstRes.timelineSteps[0].title, "Verify");

  // 2. GST Amendment
  const amendApp = createMockApp({
    serviceId: "gst-amendment",
    category: "GST",
    status: "Completed",
  });
  const amendRes = resolveApplicationStatusUI(amendApp, appliedDate);
  assert.ok(amendRes.summary.description.includes("amendment") || amendRes.summary.description.includes("Amended"));
  assert.equal(amendRes.timelineSteps[0].title, "Verify");

  // 3. GST Filing
  const filingApp = createMockApp({
    serviceId: "gst-filing-gstr1",
    category: "GST",
    status: "Completed",
  });
  const filingRes = resolveApplicationStatusUI(filingApp, appliedDate);
  assert.ok(filingRes.summary.description.includes("e-filing") || filingRes.summary.description.includes("ARN"));
  assert.equal(filingRes.timelineSteps[0].title, "Verify");

  // 4. Company Registration
  const compApp = createMockApp({
    serviceId: "company-incorporation",
    category: "BUSINESS",
    status: "Completed",
  });
  const compRes = resolveApplicationStatusUI(compApp, appliedDate);
  assert.ok(compRes.summary.description.includes("Incorporation") || compRes.summary.description.includes("COI"));

  // 5. ITR & TDS
  const itrApp = createMockApp({
    serviceId: "itr-1",
    category: "ITR",
    status: "Completed",
  });
  const itrRes = resolveApplicationStatusUI(itrApp, appliedDate);
  assert.ok(itrRes.summary.description.includes("ITR") || itrRes.summary.description.includes("tax return"));

  // 6. Loans (Business, Personal, MSME, Machinery)
  const loanServices = ["loan-business", "personal-loan", "loan-msme", "machinery-loan"];
  for (const sid of loanServices) {
    const loanApp = createMockApp({
      serviceId: sid,
      category: "LOANS",
      status: "Completed",
    });
    const loanRes = resolveApplicationStatusUI(loanApp, appliedDate);
    assert.ok(loanRes.summary.description.includes("Loan") || loanRes.summary.description.includes("disbursement"));
    assert.equal(loanRes.timelineSteps[0].title, "Verify");
  }
});

test("Timeline stages: No fabricated dates or outcomes on Draft, Unknown, or Submitted", () => {
  const appliedDate = "26 Oct 2026";

  // Draft: no dates, step 0 current, rest pending
  const draftSteps = getServiceSpecificTimeline(
    createMockApp({ status: "Draft" }),
    appliedDate
  );
  assert.equal(draftSteps[0].date, undefined, "Draft must have undefined date");
  assert.equal(draftSteps[0].status, "pending");
  assert.equal(draftSteps[1].status, "pending");
  assert.equal(draftSteps[2].status, "pending");
  assert.equal(draftSteps[3].status, "pending");
  assert.equal(draftSteps[4].status, "pending");

  // Unknown: no dates, step 0 current, rest pending
  const unknownSteps = getServiceSpecificTimeline(
    createMockApp({ status: "" }),
    appliedDate
  );
  assert.equal(unknownSteps[0].date, undefined, "Unknown must not fabricate date");
  assert.equal(unknownSteps[0].status, "current");

  // Submitted: waiting at Verify, later steps pending
  const submittedSteps = getServiceSpecificTimeline(
    createMockApp({ status: "Submitted" }),
    appliedDate
  );
  assert.equal(submittedSteps[0].date, appliedDate);
  assert.equal(submittedSteps[0].status, "current");
  assert.equal(submittedSteps[1].status, "pending");
  assert.equal(submittedSteps[2].status, "pending");
  assert.equal(submittedSteps[3].status, "pending");
  assert.equal(submittedSteps[4].status, "pending");
});

test("StatusTab source structure: single bottom banner, vertical timeline only, no status dates", () => {
  const filePath = path.join(
    process.cwd(),
    "src/components/screens/application/StatusTab.tsx"
  );
  const content = fs.readFileSync(filePath, "utf-8");

  const timelineContent = fs.readFileSync(
    path.join(process.cwd(), "src/components/screens/application/StatusTimeline.tsx"),
    "utf-8"
  );

  // Verify unified single white card wraps vertical timeline + single bottom banner; no top summary card or inline styles
  assert.ok(!content.includes("statusSummaryCard"), "Duplicate top summary card must be removed");
  assert.ok(!content.includes("Submitted:"), "Status tab must not repeat submitted date/time");
  assert.ok(!content.includes("<StatusProgress"), "Horizontal StatusProgress must be removed");
  assert.ok(
    content.includes("styles.card") && content.includes("styles.statusTimelineCard"),
    "Steps must be grouped inside one outer white card with expanded timeline padding"
  );
  assert.ok(content.includes("styles.guidanceGreen"), "StatusTab uses unified green progress banner");
  assert.ok(content.includes("<StatusTimeline"), "Vertical stage timeline present");
  assert.ok(content.includes("styles.statusGuidanceCard"), "Single bottom status banner present");
  assert.ok(content.includes("Application Process Completed"), "Completion banner clarifies entire process finished");
  assert.equal(content.includes("style={{"), false, "StatusTab has zero inline styles");
  assert.ok(!timelineContent.includes("Completed on"), "StatusTimeline must not render completion date row");
  assert.ok(!timelineContent.includes("stageCard"), "No separate per-step bordered cards inside StatusTimeline");
  assert.ok(!timelineContent.includes("STAGE_COLOR_PALETTE"), "Multi-color stage palette must be removed");
  assert.ok(
    timelineContent.includes("if (isDone)") && timelineContent.includes('iconName: "checkmark"'),
    "Tick mark must render strictly for completed steps"
  );
  assert.ok(timelineContent.includes("chevron-down"), "Vertical connector shows dropping arrow between steps");
  assert.equal(timelineContent.includes("style={{"), false, "StatusTimeline has zero inline styles");

  const timelineStylesContent = fs.readFileSync(
    path.join(process.cwd(), "src/components/screens/application/StatusTimeline.styles.ts"),
    "utf-8"
  );
  assert.ok(
    timelineStylesContent.includes("fontSize: 15") && timelineStylesContent.includes("fontSize: 13"),
    "Status timeline typography must match Overview title (15) and body (13) font sizes"
  );

  // Verify duplicate Current Status card is absent
  assert.ok(!content.includes("currentStatusCard"), "Old currentStatusCard is absent");
  assert.ok(!content.includes("Current Status"), "Duplicate Current Status is absent");

  // A cancelled application is marked on the vertical timeline
  assert.ok(content.includes("stopped={isOverallRejected}"), "Cancelled state handled");
});

test("Workflow Payment Isolation & Date-Only Rule across service modules", () => {
  const submittedDate = formatDateOnly("2026-12-04T09:45:12.776083");
  const completedDate = formatDateOnly("2026-12-06T16:20:00Z");
  assert.equal(submittedDate, "4 Dec 2026");
  assert.equal(completedDate, "6 Dec 2026");

  // Non-payment services (Loans, Incorporation, Business Idea, Projects) never include Payment step
  for (const [sid, cat] of [
    ["home-loan", "LOANS"],
    ["company-registration", "BUSINESS"],
    ["business-idea", "BUSINESS"],
    ["projects", "BUSINESS"],
  ] as const) {
    const app = createMockApp({
      serviceId: sid,
      category: cat,
      status: "COMPLETED",
      formData: { completedAt: "2026-12-06T16:20:00Z" },
    });
    const resolvedCompleted = resolveApplicationCompletedDate(app, app.formData);
    assert.equal(resolvedCompleted, "6 Dec 2026");

    const steps = getServiceSpecificTimeline(app, submittedDate, resolvedCompleted);
    assert.equal(steps.length, 4, `${sid} must have exactly 4 stages without Payment`);
    assert.ok(!steps.some((s) => s.title === "Payment"), `${sid} must never show a Payment step`);
    assert.ok(
      !steps.some((s) => s.description.toLowerCase().includes("payment")),
      `${sid} descriptions must not mention payment`
    );
    // Date-only strictly on first & final step
    assert.equal(steps[0].date, "4 Dec 2026");
    assert.equal(steps[1].date, undefined);
    assert.equal(steps[2].date, undefined);
    assert.equal(steps[3].date, "6 Dec 2026");
  }

  // Fallback unknown status for Loans also omits Payment
  const unknownLoanSteps = getServiceSpecificTimeline(
    createMockApp({ serviceId: "personal-loan", category: "LOANS", status: "LEGACY_UNKNOWN" }),
    submittedDate
  );
  assert.equal(unknownLoanSteps.length, 4);
  assert.ok(!unknownLoanSteps.some((s) => s.title === "Payment"));
});

test("Overview primary database detail rows resolve cleanly per service", () => {
  const gstRegRows = resolveOverviewPrimaryRows(
    createMockApp({
      serviceId: "gst-registration",
      category: "GST",
      formData: { tradeName: "Apex Traders", constitutionOfBusiness: "PRIVATE_LIMITED_COMPANY" },
    })
  );
  assert.deepEqual(
    gstRegRows.map((r) => `${r.label}=${r.value}`),
    ["Trade Name=Apex Traders", "Constitution=Private Limited Company"]
  );

  const gstFilingRows = resolveOverviewPrimaryRows(
    createMockApp({
      serviceId: "gst-filing",
      category: "GST",
      formData: { gstin: "29ABCDE1234F1Z5", returnType: "GSTR_1", filingPeriod: "August 2026" },
    })
  );
  assert.deepEqual(
    gstFilingRows.map((r) => `${r.label}=${r.value}`),
    ["GSTIN=29ABCDE1234F1Z5", "Return & Period=GSTR-1 • August 2026"]
  );

  const bizIdeaRows = resolveOverviewPrimaryRows(
    createMockApp({
      serviceId: "business-idea",
      category: "BUSINESS",
      formData: { businessCategory: "Retail", businessType: "D2C", estimatedInvestment: 500000 },
    })
  );
  assert.equal(bizIdeaRows[0].label, "Business Focus");
  assert.equal(bizIdeaRows[0].value, "Retail • D2C");
  assert.equal(bizIdeaRows[1].label, "Est. Investment");

  // Overview submitted date resolves both date and time cleanly from backend timestamp
  const appliedWithTime = resolveApplicationAppliedDate(
    createMockApp({ createdAt: "2026-12-04T09:45:12.776083" }),
    { submissionDate: "2026-12-04T09:45:12.776083" }
  );
  assert.ok(/\d{1,2}\s+\w{3}\s+\d{4},\s+\d{1,2}:\d{2}/.test(appliedWithTime), `Expected date and time, got: ${appliedWithTime}`);
});
