import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { validateCustomerIncomeForm } from "../../modules/itr/tds/validation/tdsCustomerSchema";

describe("TDS Refund Enhancements — Step 1 & Step 2 Verification", () => {
  const root = path.resolve(__dirname, "../../..");

  const read = (relPath: string) =>
    fs.readFileSync(path.join(root, relPath), "utf-8");

  it("Step 1 (TdsRefundFormScreen): No blocking isHydrating spinner, button is in scroll flow", () => {
    const content = read("src/modules/itr/tds/screens/TdsRefundFormScreen/TdsRefundFormScreen.tsx");

    // No blocking isHydrating conditional wrapping KeyboardAwareScrollView
    assert.ok(!content.includes("{isHydrating ? ("), "Should not render blocking isHydrating spinner view");

    // CTA button is inside KeyboardAwareScrollView inside buttonWrapper
    assert.ok(content.includes("<View style={styles.buttonWrapper}>"), "CTA button should be inside buttonWrapper");
    assert.ok(content.indexOf("<View style={styles.buttonWrapper}>") < content.indexOf("</KeyboardAwareScrollView>"), "buttonWrapper should be inside KeyboardAwareScrollView");

    // KeyboardAwareScrollView has extraScrollHeight and enableOnAndroid
    assert.ok(content.includes("extraScrollHeight="), "KeyboardAwareScrollView must configure extraScrollHeight");
    assert.ok(content.includes("enableOnAndroid={true}"), "KeyboardAwareScrollView must have enableOnAndroid");

    // Auto-scroll logic for targeted sections from Review screen
    assert.ok(content.includes("paramSection === \"bank\""), "Must handle targeted scroll for bank");
    assert.ok(content.includes("paramSection === \"business\""), "Must handle targeted scroll for business");
  });

  it("Step 1 Styles: bottomBar position absolute overlay removed, buttonWrapper present", () => {
    const styles = read("src/modules/itr/tds/screens/TdsRefundFormScreen/TdsRefundFormScreen.styles.ts");

    assert.ok(styles.includes("buttonWrapper:"), "styles must define buttonWrapper");
    assert.ok(!styles.includes("position: \"absolute\",\n    bottom: 0"), "styles must not define absolute bottomBar overlay");
  });

  it("Step 1 (RefundBankAccountSection): Branch field is marked mandatory with asterisk", () => {
    const content = read("src/modules/itr/tds/screens/TdsRefundFormScreen/RefundBankAccountSection.tsx");

    // Branch field has asterisk
    assert.ok(
      content.includes("Branch <Text style={styles.requiredAsterisk}>*</Text>"),
      "Branch field label must include mandatory asterisk"
    );
    // Shows branch error text
    assert.ok(
      content.includes("errors[\"bank.branchName\"]"),
      "Branch field must render validation error"
    );
  });

  it("Validation (tdsCustomerSchema): Branch Name and Account Holder Name are strictly mandatory", () => {
    const validData: any = {
      business: {
        legalName: "Acme Enterprises",
        pan: "ABCPE1234F",
        aadhaar: "234567890123",
        mobileNumber: "9876543210",
      },
      bank: {
        accountHolderName: "John Doe",
        accountNumber: "123456789012",
        confirmAccountNumber: "123456789012",
        ifscCode: "HDFC0001234",
        bankName: "HDFC Bank",
        branchName: "Koramangala",
      },
      personal: {},
      income: {},
    };

    // Valid check
    const validRes = validateCustomerIncomeForm(validData);
    assert.equal(validRes.isValid, true, "Valid data should have no errors");

    // Missing branchName check
    const withoutBranch = {
      ...validData,
      bank: { ...validData.bank, branchName: "" },
    };
    const branchRes = validateCustomerIncomeForm(withoutBranch);
    assert.equal(branchRes.isValid, false, "Should fail when branchName is empty");
    assert.equal(branchRes.errors["bank.branchName"], "Branch Name is required");

    // Missing accountHolderName check
    const withoutHolder = {
      ...validData,
      bank: { ...validData.bank, accountHolderName: "" },
    };
    const holderRes = validateCustomerIncomeForm(withoutHolder);
    assert.equal(holderRes.isValid, false, "Should fail when accountHolderName is empty");
    assert.equal(holderRes.errors["bank.accountHolderName"], "Account Holder Name is required");
  });

  it("Prefilling: Account holder name is not prefilled from profile in hooks", () => {
    const hookContent = read("src/modules/itr/tds/screens/TdsRefundFormScreen/useTdsRefundForm.ts");
    assert.ok(
      !hookContent.includes("mergedBank.accountHolderName = freshPersonal.fullName"),
      "useTdsRefundForm must not prefill accountHolderName with profile full name"
    );

    const syncContent = read("src/modules/itr/tds/screens/TdsRefundFormScreen/useTdsProfileSync.ts");
    assert.ok(
      !syncContent.includes("accountHolderName: prev.bank.accountHolderName || rawName"),
      "useTdsProfileSync must not prefill accountHolderName with rawName"
    );
  });

  it("Step 2 Review Screen (TdsRefundEstimateScreen): Personal Details removed, full account number, Image 5 documents card", () => {
    const content = read("src/modules/itr/tds/screens/TdsRefundEstimateScreen/TdsRefundEstimateScreen.tsx");

    // 1. Personal Details card removed
    assert.ok(!content.includes("<Text style={styles.cardTitle}>Personal Details</Text>"), "Personal Details card must be removed from Review screen");

    // 2. Account Number shows full number without mask or savings label
    assert.ok(!content.includes("{maskAccount(formData.bank.accountNumber)} ({formData.bank.accountType})"), "Must not mask account number or show (savings)");
    assert.ok(content.includes("{formData.bank.accountNumber || \"—\"}"), "Must show full unmasked account number");

    // 3. Uploaded Documents card matches Image 5 with eye preview button
    assert.ok(content.includes("<Text style={styles.cardTitle}>Uploaded Documents</Text>"), "Card title must be Uploaded Documents");
    assert.ok(content.includes("name=\"eye-outline\""), "Document item must have eye preview icon");
    assert.ok(content.includes("<GstViewDocumentModal"), "Must include GstViewDocumentModal for previewing");

    // 4. Targeted section navigation parameters
    assert.ok(content.includes("handleEditSection(\"business\")"), "Business Edit must pass business section");
    assert.ok(content.includes("handleEditSection(\"bank\")"), "Bank Edit must pass bank section");
    assert.ok(content.includes("section: \"documents\""), "Documents Edit must pass documents section");
  });

  it("TDS Refund Entry Route (tds-refund.tsx): Renders TdsRefundFormScreen directly without blocking spinner", () => {
    const content = read("src/app/service/tds-refund.tsx");

    assert.ok(content.includes("<TdsRefundFormScreen />"), "Must render TdsRefundFormScreen directly");
    assert.ok(!content.includes("<ActivityIndicator size=\"large\" color={BrandColors.PRIMARY_ORANGE} />"), "Must not render full-page orange spinner on entry");
  });
});
