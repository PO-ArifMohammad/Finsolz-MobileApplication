import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { GstValidators } from "../../modules/gst/utils/gstValidators";
import { isValidGstEmail } from "../../modules/gst/utils/gstEmailValidator";
import { normalizeEmail } from "../../modules/gst/utils/gstSpaceValidation";

describe("GST Review Alignment, Field Lengths, Strict Email & Legal Scroll-to-Agree", () => {
  const cwd = process.cwd();
  const read = (rel: string) => fs.readFileSync(path.resolve(cwd, rel), "utf8").replace(/\r\n/g, "\n");

  describe("1. LegalPolicyModal Scroll-to-Agree & Disabled Button", () => {
    const modalPath = "src/components/screens/profile/LegalPolicyModal.tsx";
    const modalStylePath = "src/components/screens/profile/LegalPolicyModal.styles.ts";

    it("tracks scroll state and keeps I Agree disabled until scrolled to end", () => {
      const code = read(modalPath);
      assert.ok(code.includes("hasScrolledToEnd"), "Must declare hasScrolledToEnd state");
      assert.ok(code.includes("handleScroll"), "Must define handleScroll listener");
      assert.ok(code.includes("disabled={!hasScrolledToEnd}"), "I Agree button must be disabled when unscrolled");
      assert.ok(code.includes("agreeSubmitBtnDisabled"), "Must apply disabled button style");
    });

    it("resets scroll state on modal open and tab change", () => {
      const code = read(modalPath);
      assert.ok(code.includes("handleModalShow"), "Must have handleModalShow callback");
      assert.ok(code.includes("handleTabChange"), "Must have handleTabChange callback");
      // Check that setHasScrolledToEnd(false) is called on show and tab change
      const showIdx = code.indexOf("handleModalShow");
      const tabIdx = code.indexOf("handleTabChange");
      assert.ok(code.indexOf("setHasScrolledToEnd(false)", showIdx) !== -1, "Must reset on modal show");
      assert.ok(code.indexOf("setHasScrolledToEnd(false)", tabIdx) !== -1, "Must reset on tab change");
    });

    it("defines agreeSubmitBtnDisabled and agreeSubmitBtnTextDisabled styles", () => {
      const stylesCode = read(modalStylePath);
      assert.ok(stylesCode.includes("agreeSubmitBtnDisabled:"), "Must define agreeSubmitBtnDisabled");
      assert.ok(stylesCode.includes("agreeSubmitBtnTextDisabled:"), "Must define agreeSubmitBtnTextDisabled");
    });
  });

  describe("2. RegisterScreen Aadhaar Verified Badge (Change Button Removed)", () => {
    it("renders inline Verified badge without Change button", () => {
      const code = read("src/modules/authentication/screens/Register/RegisterScreen.tsx");
      assert.ok(code.includes("aadhaarVerifiedInline"), "Must render aadhaarVerifiedInline badge");
      assert.ok(code.includes("aadhaarVerifiedInlineText"), "Must render Verified text");
      assert.ok(!code.includes("aadhaarChangeInlineBtn"), "Must NOT render Change button next to Aadhaar Verified");
    });
  });

  describe("3. GstReviewStep UI Alignment & Green Card Removal", () => {
    const reviewPath = "src/modules/gst/gst-registration/components/GstReviewStep/GstReviewStep.tsx";
    const stylePath = "src/modules/gst/gst-registration/components/GstReviewStep/GstReviewStep.styles.ts";

    it("removes GstReviewInfoBanner green card from review step", () => {
      const code = read(reviewPath);
      assert.ok(!code.includes("<GstReviewInfoBanner"), "Must not render green review banner");
    });

    it("passes multiline to Legal Name, Trade Name, Account Holder, Signatory Name, and Designation", () => {
      const code = read(reviewPath);
      assert.ok(code.includes('label="Legal Name" value={businessData.legalName} multiline'), "Legal Name must be multiline");
      assert.ok(code.includes('label="Trade Name" value={businessData.businessName} multiline'), "Trade Name must be multiline");
      assert.ok(code.includes('label="Account Holder"'), "Must render Account Holder");
      assert.ok(code.includes('value={businessData.accountHolderName}\n          multiline'), "Account Holder must be multiline");
      assert.ok(code.includes('label="Name" value={businessData.signatoryName} multiline'), "Signatory Name must be multiline");
      assert.ok(code.includes('value={businessData.signatoryDesignation}\n          multiline'), "Designation must be multiline");
    });

    it("styles row with alignItems flex-start and value with flex 1 right-aligned", () => {
      const stylesCode = read(stylePath);
      assert.ok(stylesCode.includes('alignItems: "flex-start"'), "Row must align items to flex-start for multiline");
      assert.ok(stylesCode.includes("gap: 12"), "Row must have gap between label and value");
      assert.ok(stylesCode.includes("flex: 1"), "Value must have flex: 1 to wrap properly");
      assert.ok(stylesCode.includes('textAlign: "right"'), "Value must be right-aligned");
    });
  });

  describe("4. Field Length Restrictions (Min 2, Max 100 / Max 50)", () => {
    it("accountHolderName enforces 2 to 100 characters", () => {
      assert.equal(GstValidators.validateBusinessField("accountHolderName", ""), "Account holder name is required");
      assert.equal(GstValidators.validateBusinessField("accountHolderName", "A"), "Account holder name must be at least 2 characters");
      assert.equal(GstValidators.validateBusinessField("accountHolderName", "A".repeat(101)), "Account holder name cannot exceed 100 characters");
      assert.equal(GstValidators.validateBusinessField("accountHolderName", "Rajesh Kumar"), "");
    });

    it("signatoryDesignation enforces 2 to 50 characters", () => {
      assert.equal(GstValidators.validateBusinessField("signatoryDesignation", ""), "Designation is required.");
      assert.equal(GstValidators.validateBusinessField("signatoryDesignation", "D"), "Designation must be at least 2 characters");
      assert.equal(GstValidators.validateBusinessField("signatoryDesignation", "D".repeat(51)), "Designation cannot exceed 50 characters");
      assert.equal(GstValidators.validateBusinessField("signatoryDesignation", "Managing Director"), "");
    });

    it("legalName, businessName, and signatoryName enforce 2 to 100 characters", () => {
      // Legal Name
      assert.equal(GstValidators.validateBusinessField("legalName", "A"), "Legal Name must be at least 2 characters");
      assert.equal(GstValidators.validateBusinessField("legalName", "A".repeat(101)), "Legal Name cannot exceed 100 characters");
      assert.equal(GstValidators.validateBusinessField("legalName", "Acme Enterprises"), "");

      // Trade Name
      assert.equal(GstValidators.validateBusinessField("businessName", "A"), "Trade Name must be at least 2 characters");
      assert.equal(GstValidators.validateBusinessField("businessName", "A".repeat(101)), "Trade Name cannot exceed 100 characters");
      assert.equal(GstValidators.validateBusinessField("businessName", "Acme Trade"), "");

      // Signatory Name
      assert.equal(GstValidators.validateBusinessField("signatoryName", "A"), "Signatory name must be at least 2 characters");
      assert.equal(GstValidators.validateBusinessField("signatoryName", "A".repeat(101)), "Signatory name cannot exceed 100 characters");
      assert.equal(GstValidators.validateBusinessField("signatoryName", "Suresh Sharma"), "");
    });
  });

  describe("5. Authorized Signatory Email Validation & Input Normalization", () => {
    it("accepts valid emails with single dot in username and valid domains", () => {
      assert.equal(isValidGstEmail("rajesh.kumar@gmail.com"), true);
      assert.equal(isValidGstEmail("rajesh@outlook.com"), true);
      assert.equal(isValidGstEmail("info.contact@company.co.in"), true);
      assert.equal(isValidGstEmail("admin@my-business.com"), true);
      assert.equal(isValidGstEmail("finance@startup.org"), true);
    });

    it("rejects special characters other than dot in local part", () => {
      assert.equal(isValidGstEmail("rajesh_kumar@gmail.com"), false, "Underscore must be rejected");
      assert.equal(isValidGstEmail("rajesh+tax@gmail.com"), false, "Plus must be rejected");
      assert.equal(isValidGstEmail("rajesh-kumar@gmail.com"), false, "Hyphen in local part must be rejected");
      assert.equal(isValidGstEmail("rajesh%1@gmail.com"), false, "Percent must be rejected");
      assert.equal(isValidGstEmail("rajesh..kumar@gmail.com"), false, "Consecutive dots must be rejected");
      assert.equal(isValidGstEmail(".rajesh@gmail.com"), false, "Leading dot must be rejected");
      assert.equal(isValidGstEmail("rajesh.@gmail.com"), false, "Trailing dot must be rejected");
    });

    it("normalizeEmail sanitizes typing by rejecting _, +, -, and emojis from username", () => {
      assert.equal(normalizeEmail("rajesh_kumar+test@gmail.com"), "rajeshkumartest@gmail.com");
      assert.equal(normalizeEmail("rajesh.kumar@outlook.com"), "rajesh.kumar@outlook.com");
      assert.equal(normalizeEmail("admin%123@my-company.com"), "admin123@my-company.com");
    });
  });
});
