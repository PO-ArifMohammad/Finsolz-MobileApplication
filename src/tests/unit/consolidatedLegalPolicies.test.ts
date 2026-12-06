/**
 * Unit & Integration Tests:
 * 1. LegalPolicyModal: Single-file policy storage containing exact client text (Terms 1.1-1.10, Privacy 2.1-2.8, Refund 3.1-3.8)
 * 2. LegalPolicyModal.styles: Single-CSS file with zero undefined colors (no NAVY_DEEP)
 * 3. TermsConditionsModal & PrivacyPolicyModal: Clean wrappers delegating to LegalPolicyModal
 * 4. Profile menu & ProfileScreen: Exposes Refund & Cancellation Policy row and connects to LegalPolicyModal
 * 5. RegisterScreen: Tapping Terms or Privacy opens LegalPolicyModal with onAgree callback
 * 6. SettingsScreen: Exposes Legal & Policies section with Terms, Privacy, and Refund rows
 * 7. Invariant: All modified/created files are strictly < 500 lines
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const rootDir = path.resolve(__dirname, "../../../..");
const readWorkspaceFile = (relPath: string) =>
  fs.readFileSync(path.join(rootDir, relPath), "utf-8");

describe("1. LegalPolicyModal Single-File Content & Exact Client Text", () => {
  const policyFile = readWorkspaceFile(
    "mobile-app/src/components/screens/profile/LegalPolicyModal.tsx"
  );

  it("contains the exact legal entity and platform details without mock filler", () => {
    assert.ok(policyFile.includes("Tax Edge Fin Solutions LLP"), "Must name Tax Edge Fin Solutions LLP");
    assert.ok(policyFile.includes("TaxFinova"), "Must name TaxFinova platform");
    assert.ok(policyFile.includes("contact@taxedgefinsolutions.com"), "Must include official email");
    assert.ok(policyFile.includes("+91 90308 91212"), "Must include official phone");
    assert.ok(policyFile.includes("Vijayawada, Andhra Pradesh"), "Must cite Vijayawada jurisdiction");
    assert.ok(!policyFile.includes("Madhapur, Hyderabad, Telangana 500081"), "Privacy policy must not include removed office address");
  });

  it("contains all 10 Terms & Conditions sections (1.1 - 1.10)", () => {
    const termsHeadings = [
      "1.1 Services",
      "1.2 Engagement and scope",
      "1.3 Client responsibilities",
      "1.4 Professional advice and limitations",
      "1.5 Fees and payments",
      "1.6 Third-party services",
      "1.7 Intellectual property and acceptable use",
      "1.8 Account security and communications",
      "1.9 Suspension, termination and liability",
      "1.10 Changes, governing law and contact",
    ];
    for (const heading of termsHeadings) {
      assert.ok(policyFile.includes(heading), `Terms & Conditions must contain heading: ${heading}`);
    }
  });

  it("contains all 8 Privacy Policy sections (2.1 - 2.8)", () => {
    const privacyHeadings = [
      "2.1 Information collected",
      "2.2 Sources and purposes",
      "2.3 Consent and choices",
      "2.4 Sharing",
      "2.5 Payments and security",
      "2.6 Retention",
      "2.7 Your requests and grievances",
      "2.8 Children, cookies and updates",
    ];
    for (const heading of privacyHeadings) {
      assert.ok(policyFile.includes(heading), `Privacy Policy must contain heading: ${heading}`);
    }
    assert.ok(policyFile.includes("Razorpay"), "Privacy policy must mention Razorpay payment gateway");
  });

  it("contains all 8 Refund & Cancellation Policy sections (3.1 - 3.8)", () => {
    const refundHeadings = [
      "3.1 Before work begins",
      "3.2 After work begins",
      "3.3 Government and third-party charges",
      "3.4 Circumstances where refunds may not be available",
      "3.5 Cancellation by TaxEdge",
      "3.6 Request process",
      "3.7 Review and processing",
      "3.8 Failed, pending or duplicate payments",
    ];
    for (const heading of refundHeadings) {
      assert.ok(policyFile.includes(heading), `Refund Policy must contain heading: ${heading}`);
    }
  });

  it("does not render tab switchers or I Understand button, showing only the dedicated policy", () => {
    assert.ok(!policyFile.includes("tabsRow"), "Must NOT have tabsRow");
    assert.ok(!policyFile.includes("I Understand"), "Must NOT have I Understand button");
  });
});

describe("2. LegalPolicyModal Stylesheet Hygiene", () => {
  const stylesFile = readWorkspaceFile(
    "mobile-app/src/components/screens/profile/LegalPolicyModal.styles.ts"
  );

  it("uses valid brand colors and contains zero undefined NAVY_DEEP references", () => {
    assert.ok(!stylesFile.includes("NAVY_DEEP"), "Must NOT contain BrandColors.NAVY_DEEP");
  });

  it("provides bullet list and clean modal styles", () => {
    assert.ok(stylesFile.includes("bulletList:"), "Must define bulletList");
    assert.ok(stylesFile.includes("bulletDot:"), "Must define bulletDot");
  });
});

describe("3. Thin Wrappers Backward Compatibility", () => {
  it("TermsConditionsModal delegates to LegalPolicyModal with initialTab='terms'", () => {
    const termsWrapper = readWorkspaceFile(
      "mobile-app/src/components/screens/profile/TermsConditionsModal.tsx"
    );
    assert.ok(termsWrapper.includes("LegalPolicyModal"), "Must import LegalPolicyModal");
    assert.ok(termsWrapper.includes('initialTab="terms"'), "Must pass initialTab='terms'");
  });

  it("PrivacyPolicyModal delegates to LegalPolicyModal with initialTab='privacy'", () => {
    const privacyWrapper = readWorkspaceFile(
      "mobile-app/src/components/screens/profile/PrivacyPolicyModal.tsx"
    );
    assert.ok(privacyWrapper.includes("LegalPolicyModal"), "Must import LegalPolicyModal");
    assert.ok(privacyWrapper.includes('initialTab="privacy"'), "Must pass initialTab='privacy'");
  });
});

describe("4. Profile Menu & ProfileScreen Integration", () => {
  it("profileSections.config includes refund in ProfileModalType and Customer Support menu", () => {
    const config = readWorkspaceFile(
      "mobile-app/src/modules/customer/screens/Profile/profileSections.config.ts"
    );
    assert.ok(config.includes('"refund"'), "ProfileModalType must include 'refund'");
    assert.ok(config.includes("Refund & Cancellation Policy"), "Menu must have Refund & Cancellation Policy label");
    assert.ok(config.includes('modal: "refund"'), "Menu action must open refund modal");
  });

  it("ProfileScreen renders LegalPolicyModal for terms, privacy, and refund", () => {
    const screen = readWorkspaceFile(
      "mobile-app/src/modules/customer/screens/Profile/ProfileScreen.tsx"
    );
    assert.ok(screen.includes("LegalPolicyModal"), "ProfileScreen must import LegalPolicyModal");
    assert.ok(screen.includes('activeProfileModal === "refund"'), "ProfileScreen must handle refund modal");
  });
});

describe("5. Create Account (RegisterScreen) Integration", () => {
  const registerScreen = readWorkspaceFile(
    "mobile-app/src/modules/authentication/screens/Register/RegisterScreen.tsx"
  );

  it("imports LegalPolicyModal and renders it", () => {
    assert.ok(registerScreen.includes("LegalPolicyModal"), "RegisterScreen must import LegalPolicyModal");
    assert.ok(registerScreen.includes("<LegalPolicyModal"), "RegisterScreen must render LegalPolicyModal");
  });

  it("wires Terms & Conditions and Privacy Policy links to open LegalPolicyModal", () => {
    assert.ok(registerScreen.includes('setPolicyTab("terms")'), "Must set policy tab to terms on click");
    assert.ok(registerScreen.includes('setPolicyTab("privacy")'), "Must set policy tab to privacy on click");
    assert.ok(registerScreen.includes("setShowPolicyModal(true)"), "Must set modal visible on click");
  });

  it("provides onAgree callback to check agreement box from within modal", () => {
    assert.ok(registerScreen.includes("setAgreedToTerms(true)"), "onAgree must set agreedToTerms to true");
  });
});

describe("6. SettingsScreen Legal & Policies Card", () => {
  const settingsScreen = readWorkspaceFile(
    "mobile-app/src/modules/customer/screens/Settings/SettingsScreen.tsx"
  );

  it("renders LEGAL & POLICIES card with Terms, Privacy, and Refund rows", () => {
    assert.ok(settingsScreen.includes("LEGAL & POLICIES"), "Must have LEGAL & POLICIES section");
    assert.ok(settingsScreen.includes("Terms & Conditions"), "Must have Terms & Conditions row");
    assert.ok(settingsScreen.includes("Privacy Policy"), "Must have Privacy Policy row");
    assert.ok(settingsScreen.includes("Refund & Cancellation"), "Must have Refund & Cancellation row");
    assert.ok(settingsScreen.includes("<LegalPolicyModal"), "Must render LegalPolicyModal");
  });
});

describe("7. Line Count Invariants (< 500 lines)", () => {
  const filesToCheck = [
    "mobile-app/src/components/screens/profile/LegalPolicyModal.tsx",
    "mobile-app/src/components/screens/profile/LegalPolicyModal.styles.ts",
    "mobile-app/src/components/screens/profile/TermsConditionsModal.tsx",
    "mobile-app/src/components/screens/profile/PrivacyPolicyModal.tsx",
    "mobile-app/src/modules/customer/screens/Profile/profileSections.config.ts",
    "mobile-app/src/modules/customer/screens/Profile/ProfileScreen.tsx",
    "mobile-app/src/modules/authentication/screens/Register/RegisterScreen.tsx",
    "mobile-app/src/modules/customer/screens/Settings/SettingsScreen.tsx",
  ];

  for (const relPath of filesToCheck) {
    it(`${relPath} must have strictly fewer than 500 lines`, () => {
      const content = readWorkspaceFile(relPath);
      const lines = content.split("\n").length;
      assert.ok(
        lines < 500,
        `File ${relPath} exceeds 500 lines limit: ${lines} lines`
      );
    });
  }
});
