import { test, describe } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  validateGstDob,
  calculateAge,
  DOB_ERROR_MESSAGES,
  MIN_GST_AGE,
} from "../../modules/gst/validators/dobValidators.ts";

describe("GST Amendment – Authorized Signatory Date of Birth Validation", () => {
  const cwd = process.cwd();
  const read = (rel: string) => fs.readFileSync(path.resolve(cwd, rel), "utf8");

  test("1. Calendar Behavior: Age-based maximumDate restriction is removed from GstNonCoreAmendmentEdit", () => {
    const componentContent = read(
      "src/modules/gst/gst-amendment/components/GstNonCoreAmendmentEdit/GstNonCoreAmendmentEdit.tsx"
    );

    // No getMaxDobForEighteen or age-based maximumDate passed to DateField
    assert.ok(
      !componentContent.includes("getMaxDobForEighteen"),
      "GstNonCoreAmendmentEdit must not import or use getMaxDobForEighteen"
    );
    assert.ok(
      !componentContent.includes("maximumDate"),
      "DateField in GstNonCoreAmendmentEdit must not restrict maximumDate on calendar"
    );
    assert.ok(
      componentContent.includes('label="Date of Birth (as on PAN)"'),
      "DateField for newSignatoryDob must exist"
    );
  });

  test("2. Exact Validation Messages match GST Registration", () => {
    const referenceDate = new Date(2026, 10, 19); // 19 Nov 2026

    // Case 1: Under 18
    const under18Dob = "20-11-2008"; // Turns 18 tomorrow
    const under18Err = validateGstDob(under18Dob, referenceDate);
    assert.equal(under18Err, DOB_ERROR_MESSAGES.UNDERAGE);
    assert.equal(under18Err, "You must be at least 18 years old to proceed.");

    // Case 2: Future date
    const futureDob = "20-11-2026";
    const futureErr = validateGstDob(futureDob, referenceDate);
    assert.equal(futureErr, DOB_ERROR_MESSAGES.FUTURE);
    assert.equal(futureErr, "Date of Birth cannot be in the future.");

    // Case 3: Empty date
    const emptyErr = validateGstDob("", referenceDate);
    assert.equal(emptyErr, DOB_ERROR_MESSAGES.EMPTY);
    assert.equal(emptyErr, "Please enter your Date of Birth.");

    // Case 4: Exact 18th birthday today (19 Nov 2008)
    const exact18Dob = "19-11-2008";
    const exact18Err = validateGstDob(exact18Dob, referenceDate);
    assert.equal(exact18Err, "", "Exact 18th birthday today must be valid");

    // Case 5: 18+ Adult (e.g. 1995)
    const adultDob = "15-08-1995";
    const adultErr = validateGstDob(adultDob, referenceDate);
    assert.equal(adultErr, "", "Adult date of birth must be valid");
  });

  test("3. Age Calculation: Uses complete date-based calculation including day and month", () => {
    const ref = new Date(2026, 5, 15); // 15 June 2026

    // Same year difference (2026 - 2008 = 18), but birthday is 16 June (tomorrow) -> Age 17
    const oneDayBefore18 = new Date(2008, 5, 16);
    assert.equal(calculateAge(oneDayBefore18, ref), 17);

    // Exact 18th birthday (15 June 2008) -> Age 18
    const exact18 = new Date(2008, 5, 15);
    assert.equal(calculateAge(exact18, ref), 18);

    // One day after 18th birthday (14 June 2008) -> Age 18
    const oneDayAfter18 = new Date(2008, 5, 14);
    assert.equal(calculateAge(oneDayAfter18, ref), 18);
  });

  test("4. gstAmendmentValidation integration: Emits exact required message on empty and validates age", () => {
    const valContent = read("src/modules/gst/gst-amendment/utils/gstAmendmentValidation.ts");

    // Empty check returns exact message
    assert.ok(
      valContent.includes('case "newSignatoryDob": return "Please enter your Date of Birth.";'),
      "Empty newSignatoryDob must return 'Please enter your Date of Birth.'"
    );

    // Uses validateGstDob for real-time and submission checks
    assert.ok(
      valContent.includes("validateGstDob(trimmed)"),
      "Must validate DOB using validateGstDob"
    );
  });

  test("5. Workflow Validation Triggers: Validates on change, review, save draft, and blocks progression", () => {
    const workflowContent = read("src/modules/gst/gst-amendment/hooks/useGstAmendmentWorkflow.ts");

    // Realtime field validation on update
    assert.ok(
      workflowContent.includes("validateFieldRealtime(field, sanitizedValue, next)"),
      "updateFormField must validate field in real time"
    );

    // Save draft validation for authorized signatories
    assert.ok(
      workflowContent.includes('selectedSectionId === "authorised-signatories" && formData.newSignatoryDob'),
      "handleExplicitSaveDraft must validate DOB when present in authorised-signatories"
    );

    // Review changes runs section validation blocking progression if DOB is invalid
    assert.ok(
      workflowContent.includes("processAmendmentReview"),
      "handleReviewChanges must run processAmendmentReview"
    );
  });

  test("6. Code Quality: Modified files must be strictly under 400 lines", () => {
    const files = [
      "src/modules/gst/gst-amendment/components/GstNonCoreAmendmentEdit/GstNonCoreAmendmentEdit.tsx",
      "src/modules/gst/gst-amendment/utils/gstAmendmentValidation.ts",
      "src/modules/gst/gst-amendment/hooks/useGstAmendmentWorkflow.ts",
    ];

    files.forEach((file) => {
      const lineCount = read(file).split(/\r\n|\n/).length;
      assert.ok(
        lineCount < 400,
        `File ${file} has ${lineCount} lines, must be < 400`
      );
    });
  });
});