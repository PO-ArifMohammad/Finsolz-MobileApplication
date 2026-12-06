import test from "node:test";
import assert from "node:assert/strict";
import {
  validateProposedCompanyName,
  validateBusinessActivity,
  validateNicCode,
} from "../../modules/company-registration/validation/companySchema";
import { validateRegistrationStep } from "../../modules/company-registration/validation/companyStepValidation";
import {
  sanitizeCompanyNameInput,
  sanitizeCompanyNameOnBlur,
  sanitizeBusinessActivityInput,
  sanitizeBusinessActivityOnBlur,
  sanitizeNicCode,
} from "@/shared/validators/nameValidator";
import { sanitizeCompanyDraft } from "../../modules/company-registration/validation/companyValidationUtils";
import { mapDraftToCompanyDetailsDto } from "../../modules/company-registration/services/companyRegistrationDtoMappers";
import { getInitialDraft } from "../../modules/company-registration/store/initialDraft";

test("1. Proposed Company Name (Option 1): enforces 3-100 character bounds", () => {
  assert.equal(validateProposedCompanyName(""), "Please enter a proposed company name.");
  assert.equal(validateProposedCompanyName("AB"), "Company name must contain at least 3 characters.");
  assert.equal(validateProposedCompanyName("ABC"), null);
  assert.equal(validateProposedCompanyName("A".repeat(100)), null);
  assert.equal(validateProposedCompanyName("A".repeat(101)), "Company name cannot exceed 100 characters.");
});

test("2. Proposed Company Name: allows numbers and permitted company name special characters", () => {
  assert.equal(validateProposedCompanyName("Tata 123 Consultancy"), null);
  assert.equal(validateProposedCompanyName("L&T Infotech"), null);
  assert.equal(validateProposedCompanyName("St. John's Solutions"), null);
  assert.equal(validateProposedCompanyName("Indo-German Tools (Bangalore)"), null);
});

test("3. Proposed Company Name: blocks emojis, unsupported characters, and manual legal suffixes", () => {
  assert.equal(validateProposedCompanyName("Tech Corp 🚀"), "Please remove unsupported special characters.");
  assert.equal(validateProposedCompanyName("Tech Corp @"), "Please remove unsupported special characters.");
  assert.equal(validateProposedCompanyName("Tech Corp #"), "Please remove unsupported special characters.");
  assert.equal(
    validateProposedCompanyName("Acme Private Limited"),
    "Please enter the company name without a legal suffix. The legal suffix is added automatically."
  );
  assert.equal(
    validateProposedCompanyName("Acme Pvt Ltd"),
    "Please enter the company name without a legal suffix. The legal suffix is added automatically."
  );
});

test("4. sanitizeCompanyNameInput & sanitizeCompanyNameOnBlur: sanitizes and enforces 100 char limit", () => {
  assert.equal(sanitizeCompanyNameInput("  Acme & Co. (India) '24  ", 100), "Acme & Co. (India) '24 ");
  assert.equal(sanitizeCompanyNameOnBlur("  Acme & Co. (India) '24  ", 100), "Acme & Co. (India) '24");
  assert.equal(sanitizeCompanyNameInput("Acme 😊 🚀 Tech", 100), "Acme Tech");
  assert.equal(sanitizeCompanyNameInput("A".repeat(120), 100), "A".repeat(100));
  assert.equal(sanitizeCompanyNameInput("A".repeat(100), 100).length, 100);
});

test("5. Primary Business Activity: enforces 10-500 character bounds", () => {
  assert.equal(validateBusinessActivity("", true), "Please enter the primary business activity.");
  assert.equal(validateBusinessActivity("         ", true), "Please enter the primary business activity.");
  assert.equal(validateBusinessActivity("123456789", true), "Business activity must contain at least 10 characters.");
  assert.equal(validateBusinessActivity("1234567890", true), null);
  assert.equal(validateBusinessActivity("A".repeat(500), true), null);
  assert.equal(validateBusinessActivity("A".repeat(501), true), "Business activity cannot exceed 500 characters.");
});

test("6. Primary Business Activity: permits text, numbers, and common punctuation", () => {
  const allowedActivity =
    "Software & IT Services: Web/App development - 100% cloud, #1 rated; ₹10k+ budget (export/import)? Yes!";
  assert.equal(validateBusinessActivity(allowedActivity, true), null);
  assert.equal(validateBusinessActivity("Software Consulting 🚀", true), "Please remove unsupported special characters.");
});

test("7. Secondary Business Activity: optional, but enforces 10-500 characters if entered", () => {
  assert.equal(validateBusinessActivity("", false), null);
  assert.equal(validateBusinessActivity(undefined, false), null);
  assert.equal(validateBusinessActivity("         ", false), null);
  assert.equal(validateBusinessActivity("Short", false), "Business activity must contain at least 10 characters.");
  assert.equal(validateBusinessActivity("1234567890", false), null);
  assert.equal(validateBusinessActivity("A".repeat(500), false), null);
  assert.equal(validateBusinessActivity("A".repeat(501), false), "Business activity cannot exceed 500 characters.");
});

test("8. sanitizeBusinessActivityInput & OnBlur: sanitizes and enforces 500 char limit", () => {
  assert.equal(sanitizeBusinessActivityInput("  Development & Support #1 - 100%  ", 500), "Development & Support #1 - 100% ");
  assert.equal(sanitizeBusinessActivityOnBlur("  Development & Support #1 - 100%  ", 500), "Development & Support #1 - 100%");
  assert.equal(sanitizeBusinessActivityInput("AI Research 🤖 & Development", 500), "AI Research & Development");
  assert.equal(sanitizeBusinessActivityInput("B".repeat(600), 500), "B".repeat(500));
  assert.equal(sanitizeBusinessActivityInput("B".repeat(500), 500).length, 500);
});

test("9. NIC 5-Digit Code: strictly 5 digits and proper error message", () => {
  assert.equal(validateNicCode(""), "NIC code is required.");
  assert.equal(validateNicCode("1234"), "Please enter a valid 5-digit NIC code.");
  assert.equal(validateNicCode("123456"), "Please enter a valid 5-digit NIC code.");
  assert.equal(validateNicCode("12345"), null);
  assert.equal(validateNicCode("1234A"), "Please remove unsupported special characters.");
  assert.equal(sanitizeNicCode("620119"), "62011");
  assert.equal(sanitizeNicCode("62.011"), "62011");
  assert.equal(sanitizeNicCode("62-011"), "62011");
});

test("10. validateRegistrationStep: Step 1 (Company Details & Names) integrates all 5 rules", () => {
  const draft = getInitialDraft();
  draft.company = {
    ...draft.company,
    companyType: "Private Limited",
    companyCategory: "Company limited by Shares",
    companySubCategory: "Indian Non-Government Company",
    proposedName1: "AB",
    proposedName2: "XYZ Solutions",
    primaryActivity: "Short",
    secondaryActivity: "Small",
    nicCode: "1234",
  };

  const res1 = validateRegistrationStep(1, draft);
  assert.equal(res1.valid, false);
  assert.equal(res1.fieldErrors.proposedName1, "Company name must contain at least 3 characters.");
  assert.equal(res1.fieldErrors.primaryActivity, "Business activity must contain at least 10 characters.");
  assert.equal(res1.fieldErrors.secondaryActivity, "Business activity must contain at least 10 characters.");
  assert.equal(res1.fieldErrors.nicCode, "Please enter a valid 5-digit NIC code.");

  draft.company.proposedName1 = "Acme Technologies 100";
  draft.company.primaryActivity = "Software development & consulting services";
  draft.company.secondaryActivity = "";
  draft.company.nicCode = "62011";

  const res2 = validateRegistrationStep(1, draft);
  assert.equal(res2.valid, true);
  assert.equal(Object.keys(res2.fieldErrors).length, 0);
});

test("11. sanitizeCompanyDraft: preserves 100-char names and 500-char activities", () => {
  const longName1 = "Tata Consultancy Services and Global Software Solutions Limited Liability Corporation 123";
  const longActivity = "Primary activity involving deep learning, computer vision, natural language processing, and enterprise application modernization across distributed multi-region cloud infrastructures for financial services.".repeat(2).slice(0, 480);
  
  const draft = getInitialDraft();
  draft.company = {
    ...draft.company,
    proposedName1: `  ${longName1}  `,
    proposedName2: "  Alternative Corp 99  ",
    primaryActivity: `  ${longActivity}  `,
    secondaryActivity: "  Secondary IT Support & Maintenance (24/7)  ",
    nicCode: "62011",
  };

  const sanitized = sanitizeCompanyDraft(draft);
  assert.equal(sanitized.company.proposedName1, longName1);
  assert.equal(sanitized.company.proposedName2, "Alternative Corp 99");
  assert.equal(sanitized.company.primaryActivity, longActivity);
  assert.equal(sanitized.company.secondaryActivity, "Secondary IT Support & Maintenance (24/7)");
});

test("12. mapDraftToCompanyDetailsDto: correctly maps 100-char names and 500-char activities to DTO", () => {
  const longName = "A".repeat(95);
  const longAct = "B".repeat(450);
  const draft = getInitialDraft();
  draft.company = {
    ...draft.company,
    companyType: "Private Limited",
    companyCategory: "Company limited by Shares",
    companySubCategory: "Indian Non-Government Company",
    proposedName1: longName,
    proposedName2: "Alt " + longName.slice(0, 90),
    primaryActivity: longAct,
    secondaryActivity: "Sec " + longAct.slice(0, 400),
    nicCode: "62011",
  };

  const dto = mapDraftToCompanyDetailsDto(draft, "reg-123");
  assert.equal(dto.proposedCompanyName, longName);
  assert.equal(dto.alternativeProposedName, "Alt " + longName.slice(0, 90));
  assert.equal(dto.primaryBusinessActivity, longAct);
  assert.equal(dto.secondaryActivity, "Sec " + longAct.slice(0, 400));
  assert.equal(dto.nic5DigitCode, "62011");
});
