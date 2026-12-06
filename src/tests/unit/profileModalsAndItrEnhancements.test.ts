/**
 * Unit & Integration Tests:
 * 1. Delete Account Modal: Combined notice card placed at bottom above checkbox
 * 2. Change Passcode Modal: 3 blocks of 6 digit boxes, eye toggle, dual buttons
 * 3. Menu Label: "Change Passcode" in Profile and Settings
 * 4. Document checklist: "Capital Gains or Losses Statement / P&L"
 * 5. ITR Step 2: Capital Gains starts unselected (enabled: false)
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { formatProfileCode, formatProfileDate } from "../../components/screens/profile/ProfileModalHeader";
import { toBackendDob } from "../../modules/authentication/services/customerRegistrationPayload";
import { validateDateOfBirth } from "../../shared/validators/indianTaxValidators";

const rootDir = path.resolve(__dirname, "../../../..");
const readWorkspaceFile = (relPath: string) =>
  fs.readFileSync(path.join(rootDir, relPath), "utf-8");

describe("1. Delete Account Modal UI Consolidation & Ordering", () => {
  it("places reason selection at top and combined notice card at bottom", () => {
    const file = readWorkspaceFile(
      "mobile-app/src/components/screens/profile/DeleteAccountModal.tsx"
    );

    const reasonIdx = file.indexOf("styles.reasonSection");
    const noticeIdx = file.indexOf("styles.combinedNoticeCard");
    const confirmIdx = file.indexOf("styles.confirmRow");
    const buttonRowIdx = file.indexOf("styles.buttonRow");

    assert.ok(reasonIdx > 0, "Reason section must be present");
    assert.ok(noticeIdx > 0, "Combined notice card must be present");
    assert.ok(confirmIdx > 0, "Confirmation checkbox must be present");
    assert.ok(buttonRowIdx > 0, "Action buttons must be present");

    // Order: Reason -> Combined Notice -> Checkbox -> Buttons
    assert.ok(
      reasonIdx < noticeIdx,
      "Reason selection must appear before the warning notice card"
    );
    assert.ok(
      noticeIdx < confirmIdx,
      "Combined warning notice card must appear before confirmation checkbox"
    );
    assert.ok(
      confirmIdx < buttonRowIdx,
      "Confirmation checkbox must appear before action buttons"
    );
  });

  it("combines permanent action, 60-day grace period, and unlinking bullets into single card", () => {
    const file = readWorkspaceFile(
      "mobile-app/src/components/screens/profile/DeleteAccountModal.tsx"
    );

    assert.ok(
      file.includes("Permanent Action — 60-Day Grace Period"),
      "Must have unified heading"
    );
    assert.ok(
      file.includes("blocked from logging in during this period"),
      "Must include 60-day mobile block info"
    );
    assert.ok(
      file.includes("KYC, PAN, and Aadhaar associations will be permanently unlinked"),
      "Must include unlinking details"
    );
    assert.ok(
      file.includes("authentication sessions will be immediately revoked"),
      "Must include session revocation"
    );
  });
});

describe("2. Change Passcode Modal (Digit Boxes & Dual Buttons)", () => {
  it("renders Change Passcode title and 3 distinct 6-digit blocks", () => {
    const file = readWorkspaceFile(
      "mobile-app/src/components/screens/profile/ChangePasswordModal.tsx"
    );

    assert.ok(file.includes('title="Change Passcode"'), "Modal title must be Change Passcode");
    assert.ok(file.includes("Current Passcode"), "Must contain Current Passcode block");
    assert.ok(file.includes("New Passcode"), "Must contain New Passcode block");
    assert.ok(file.includes("Confirm Passcode"), "Must contain Confirm Passcode block");
    assert.ok(file.includes("maxLength={6}"), "Must enforce 6 digits");
    assert.ok(file.includes('keyboardType="number-pad"'), "Must use number-pad keyboard");
    assert.ok(file.includes("eye-outline") && file.includes("eye-off-outline"), "Must have eye toggle");
  });

  it("renders both Cancel and Update Passcode buttons in dual-button row", () => {
    const file = readWorkspaceFile(
      "mobile-app/src/components/screens/profile/ChangePasswordModal.tsx"
    );

    assert.ok(file.includes("Cancel"), "Must include Cancel button");
    assert.ok(file.includes("Update Passcode"), "Must include Update Passcode button");
    assert.ok(file.includes("styles.buttonRow"), "Must use buttonRow layout");
  });

  it("uses valid brand color without undefined NAVY_DEEP", () => {
    const styles = readWorkspaceFile(
      "mobile-app/src/components/screens/profile/ChangePasswordModal.styles.ts"
    );

    assert.ok(!styles.includes("NAVY_DEEP"), "Must not use undefined NAVY_DEEP");
    assert.ok(
      styles.includes("BrandColors.PRIMARY_BLUE"),
      "Must use valid PRIMARY_BLUE brand color for action button"
    );
  });
});

describe("3. Menu and Settings Labels", () => {
  it("profile menu lists Change Passcode", () => {
    const file = readWorkspaceFile(
      "mobile-app/src/modules/customer/screens/Profile/profileSections.config.ts"
    );
    assert.ok(file.includes('label: "Change Passcode"'));
  });

  it("settings screen lists Change Passcode", () => {
    const file = readWorkspaceFile(
      "mobile-app/src/modules/customer/screens/Settings/SettingsScreen.tsx"
    );
    assert.ok(file.includes("Change Passcode"));
  });
});

describe("4. ITR Step 3 Document Checklist Label", () => {
  it("names document as Capital Gains or Losses Statement / P&L", () => {
    const file = readWorkspaceFile(
      "mobile-app/src/modules/itr/itr-filing/engine/itrDocumentEngine.ts"
    );
    assert.ok(
      file.includes('"Capital Gains or Losses Statement / P&L"'),
      "Checklist card title must include 'or Losses'"
    );
    assert.ok(
      file.includes("no capital gains or losses declared"),
      "Subtitle must mention capital gains or losses"
    );
  });
});

describe("5. ITR Step 2 Capital Gains Pre-selection", () => {
  it("does not pre-select Capital Gains on category selection", () => {
    const file = readWorkspaceFile(
      "mobile-app/src/modules/itr/store/itrStore.ts"
    );
    assert.ok(
      file.includes('category === "capital_gains"') &&
        file.includes("newSources.capitalGains.enabled = false;"),
      "Capital gains category must not pre-enable capital gains in Step 2"
    );
  });
});

describe("6. Change Passcode Placeholders", () => {
  it("uses clear text placeholders instead of dots", () => {
    const file = readWorkspaceFile(
      "mobile-app/src/components/screens/profile/ChangePasswordModal.tsx"
    );
    assert.ok(
      file.includes('placeholder="Enter your current passcode"'),
      "Current passcode must prompt with text placeholder"
    );
    assert.ok(
      file.includes('placeholder="Enter new passcode"'),
      "New passcode must prompt with text placeholder"
    );
    assert.ok(
      file.includes('placeholder="Confirm new passcode"'),
      "Confirm new passcode must prompt with text placeholder"
    );
    assert.ok(!file.includes('placeholder="••••••"'), "Dots placeholder must be removed");
  });
});

describe("7. Legal Policy Modal Single Header", () => {
  it("does not duplicate header inside modal scroll body", () => {
    const file = readWorkspaceFile(
      "mobile-app/src/components/screens/profile/LegalPolicyModal.tsx"
    );
    assert.ok(
      !file.includes("styles.docHeaderRow"),
      "Must not render duplicate docHeaderRow inside LegalPolicyModal body"
    );
  });
});

describe("8. Format Customer Type LLP in Capitals", () => {
  it("formats LLP in all capitals for profile and personal details", () => {
    assert.equal(formatProfileCode("LLP"), "LLP");
    assert.equal(formatProfileCode("llp"), "LLP");
    assert.equal(formatProfileCode("Llp"), "LLP");
    assert.equal(formatProfileCode("Proprietorship"), "Proprietorship");
    assert.equal(formatProfileCode("PRIVATE_LIMITED"), "Private Limited");
    assert.equal(formatProfileCode("Individual"), "Individual");
  });
});

describe("9. Personal Details Modal: Calendar Date Picker & Matching Display Format", () => {
  it("uses UniversalDatePicker with allowManualEntry=false and valueFormat=DD MMM YYYY for DOB in edit mode", () => {
    const file = readWorkspaceFile(
      "mobile-app/src/components/screens/profile/PersonalDetailsModal.tsx"
    );
    assert.ok(file.includes("UniversalDatePicker"), "Must import and use UniversalDatePicker");
    assert.ok(file.includes('placeholder="DD MMM YYYY"'), "Placeholder must match DD MMM YYYY");
    assert.ok(file.includes('valueFormat="DD MMM YYYY"'), "valueFormat must be DD MMM YYYY");
    assert.ok(file.includes("allowManualEntry={false}"), "Must disable manual typing entry");
  });

  it("formatProfileDate formats ISO and dash dates to match the view mode format (DD MMM YYYY)", () => {
    assert.equal(formatProfileDate("1983-11-23"), "23 Nov 1983");
    assert.equal(formatProfileDate("2000-11-23"), "23 Nov 2000");
    assert.equal(formatProfileDate("23-11-2000"), "23 Nov 2000");
    assert.equal(formatProfileDate("23 Nov 2000"), "23 Nov 2000");
  });

  it("validateDateOfBirth and toBackendDob handle DD MMM YYYY format seamlessly", () => {
    assert.equal(validateDateOfBirth("23 Nov 2000"), true);
    assert.equal(validateDateOfBirth("23 Nov 1983"), true);
    assert.equal(toBackendDob("23 Nov 2000"), "2000-11-23");
    assert.equal(toBackendDob("23 Nov 1983"), "1983-11-23");
    assert.equal(toBackendDob("1983-11-23"), "1983-11-23");
  });
});
