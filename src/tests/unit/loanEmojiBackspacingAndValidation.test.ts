/// <reference types="node" />
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import {
  EMOJI_DETECTION_REGEX,
  EMOJI_FILTER_REGEX,
  containsEmoji,
  removeEmoji,
  withEmojiFilter,
} from "../../shared/utils/emojiFilter";
import {
  containsEmoji as barrelContainsEmoji,
  removeEmoji as barrelRemoveEmoji,
  withEmojiFilter as barrelWithEmojiFilter,
} from "../../shared/utils";
import {
  containsEmoji as gstContainsEmoji,
  removeEmoji as gstRemoveEmoji,
  withEmojiFilter as gstWithEmojiFilter,
} from "../../modules/gst/utils/gstEmojiFilter";
import {
  DESCRIPTION_PUNCTUATION,
  SHORT_TEXT_PUNCTUATION,
  describeFreeTextProblem,
  describeNoEmojiText,
  sanitizeFreeText,
  toSingleLine,
} from "../../modules/loans/utils/textInput";
import {
  createInitialBusinessFormData,
  createInitialHomeLoanFormData,
  createInitialKycData,
  createInitialPersonalFormData,
} from "../../modules/loans/store/loansStore.types";
import { validateLoanKyc } from "../../modules/loans/validation/loanKycValidation";
import { validateBusinessLoanForm } from "../../modules/loans/businessWorkingCapital/validation/businessLoanValidation";
import {
  NATURE_OF_BUSINESS_OPTIONS,
  type PersonalLoanFormData,
} from "../../modules/loans/personalLoan/types/personalLoan.types";
import { validatePersonalLoanForm } from "../../modules/loans/personalLoan/validation/personalLoanValidation";
import type { HomeLoanRequirementFormData } from "../../modules/loans/homeLoan/types/homeLoan.types";
import { validateHomeLoanRequirementForm } from "../../modules/loans/homeLoan/validation/homeLoanValidation";
import {
  PROPERTY_OWNERSHIP_OPTIONS,
  PROPERTY_PURPOSE_OPTIONS,
  PROPERTY_STATUS_OPTIONS,
  PROPERTY_TYPE_OPTIONS,
  createInitialPropertyFormData,
  type PropertyLoanFormData,
} from "../../modules/loans/property/types/property.types";
import { validatePropertyLoanForm } from "../../modules/loans/property/validation/propertyLoanValidation";
import {
  VEHICLE_CATEGORY_OPTIONS,
  VEHICLE_CONDITION_OPTIONS,
  VEHICLE_DEALER_OPTIONS,
  VEHICLE_PURCHASE_TIMELINE_OPTIONS,
  createInitialVehicleLoanFormData,
  type VehicleLoanFormData,
} from "../../modules/loans/vehicle/types/vehicleLoan.types";
import { validateVehicleLoanForm } from "../../modules/loans/vehicle/validation/vehicleLoanValidation";
import {
  MACHINERY_CONDITION_OPTIONS,
  MACHINERY_PURCHASE_TYPE_OPTIONS,
  MACHINERY_TYPE_OPTIONS,
  createInitialMachineryLoanFormData,
  type MachineryLoanFormData,
} from "../../modules/loans/machinery/types/machinery.types";
import { validateMachineryLoanForm } from "../../modules/loans/machinery/validation/machineryLoanValidation";
import {
  MSME_BUSINESS_ACTIVITY_OPTIONS,
  MSME_CONSTITUTION_OPTIONS,
  MSME_DURATION_OPTIONS,
  MSME_GST_STATUS_OPTIONS,
  MSME_OWNERSHIP_OPTIONS,
  MSME_REGISTRATION_STATUS_OPTIONS,
  createInitialMsmeLoanFormData,
  type MsmeLoanFormData,
} from "../../modules/loans/msme/types/msmeLoan.types";
import { validateMsmeLoanForm } from "../../modules/loans/msme/validation/msmeLoanValidation";
import {
  APPLICANT_TYPE_OPTIONS,
  COMPANY_CONSTITUTION_OPTIONS,
  FUNDING_PURPOSE_OPTIONS,
  FUNDING_TIMELINE_OPTIONS,
  PROJECT_CATEGORY_OPTIONS,
  PROJECT_STAGE_OPTIONS,
  PROJECT_STATUS_OPTIONS,
  createInitialProjectFinanceFormData,
  type ProjectFinanceFormData,
} from "../../modules/loans/projectFinance/types/projectFinance.types";
import { validateProjectFinanceForm } from "../../modules/loans/projectFinance/validation/projectFinanceValidation";
import { resolveLoanDocumentRequirements } from "../../modules/loans/constants/loanDocumentResolver";
import { validateReviewSubmission } from "../../modules/loans/validation/loanReviewValidation";
import type { LoanKycData } from "../../modules/loans/types/loanKyc.types";
import type { LoanDocumentUpload } from "../../modules/loans/types/loanReview.types";

const SRC_ROOT = path.resolve(__dirname, "../..");

const readSrc = (relPath: string): string =>
  fs.readFileSync(path.join(SRC_ROOT, relPath), "utf8");

const walkFiles = (dir: string): string[] =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? walkFiles(full) : [full];
  });

const EMOJI_SAMPLES = [
  "😀",
  "🏢 ABC Enterprises",
  "Acme 🚀 Logistics",
  "Approved 👍🏽 team",
  "Unit 1️⃣ Block",
  "Call #️⃣ support",
  "Made in 🇮🇳 India",
  "Family 👨‍👩‍👧‍👦 Business",
  "Engineer 👩🏽‍💻 Desk",
  "Priority ❤️ Service",
];

const validKyc = (): LoanKycData => ({
  ...createInitialKycData(),
  fullName: "Raghavendra Rao",
  mobile: "9876543210",
  email: "raghav@example.com",
  pan: "ABCPE1234F",
  aadhaar: "234567890123",
  dob: "15-08-1990",
  currentAddress: {
    houseNumber: "Plot 12B",
    street: "MG Road, Indiranagar",
    city: "Bengaluru",
    state: "Karnataka",
    pincode: "560038",
  },
  isPermanentSameAsCurrent: false,
  permanentAddress: {
    houseNumber: "Flat 404",
    street: "Banjara Hills Road 2",
    city: "Hyderabad",
    state: "Telangana",
    pincode: "500034",
  },
  consentGiven: true,
});

const validBusinessLoan = () => {
  const form = createInitialBusinessFormData();
  form.loanType = "business-loan";
  form.businessProfile = {
    ...form.businessProfile,
    businessName: "Sri Lakshmi Traders",
    constitution: "Proprietorship",
    businessActivity: "Trading",
    establishmentDate: "15-06-2019",
    businessAddress: "42 Market Yard Road",
    pincode: "500001",
  };
  form.businessLoan = {
    ...form.businessLoan,
    loanAmount: "500000",
    purpose: "Business Expansion",
    purposeDescription: "Adding regional inventory warehouse",
  };
  form.workingCapital = {
    ...form.workingCapital,
    loanAmount: "300000",
    purpose: "Payroll",
    purposeDescription: "Monthly working capital for staff payroll",
    monthlySales: "900000",
    monthlyExpenses: "550000",
  };
  return form;
};

const validSalariedPersonal = (): PersonalLoanFormData => ({
  ...createInitialPersonalFormData(),
  employmentType: "salaried",
  loanAmount: "250000",
  requestedAmount: "250000",
  employerName: "Infosys Technologies Ltd",
  companyName: "Infosys Technologies Ltd",
  jobType: "Private",
  monthlyNetSalary: "75000",
  monthlySalary: "75000",
  workExperience: "3 - 5 years",
  salaryCreditMethod: "Bank Account",
});

const validSelfEmployedPersonal = (): PersonalLoanFormData => ({
  ...createInitialPersonalFormData(),
  employmentType: "self-employed",
  loanAmount: "400000",
  requestedAmount: "400000",
  businessOrProfessionName: "Neha Design Studio",
  professionName: "Neha Design Studio",
  natureOfBusiness: NATURE_OF_BUSINESS_OPTIONS[0],
  averageMonthlyIncome: "120000",
  monthlyIncome: "120000",
  yearsInBusiness: "3 - 5 years",
});

const validHomeLoan = (): HomeLoanRequirementFormData => ({
  ...createInitialHomeLoanFormData(),
  loanAmount: "3500000",
  purpose: "Purchase a New Home",
  propertyStatus: "Ready to Move",
  approximatePropertyValue: "5000000",
});

const validPropertyLoan = (): PropertyLoanFormData => ({
  ...createInitialPropertyFormData(),
  requestedAmount: "2500000",
  purpose: PROPERTY_PURPOSE_OPTIONS[0],
  propertyType: PROPERTY_TYPE_OPTIONS[0],
  propertyStatus: PROPERTY_STATUS_OPTIONS[0],
  ownership: PROPERTY_OWNERSHIP_OPTIONS[0],
  city: "Hyderabad",
  state: "Telangana",
  pinCode: "500032",
});

const validVehicleLoan = (): VehicleLoanFormData => ({
  ...createInitialVehicleLoanFormData(),
  requestedLoanAmount: "700000",
  vehicleCondition: VEHICLE_CONDITION_OPTIONS[0],
  vehicleCategory: VEHICLE_CATEGORY_OPTIONS[0],
  make: "Tata Motors",
  model: "Nexon EV",
  approximateVehiclePrice: "1200000",
  dealerSelected: VEHICLE_DEALER_OPTIONS[0],
  dealerName: "Select Motors Hyderabad",
  purchaseTimeline: VEHICLE_PURCHASE_TIMELINE_OPTIONS[1],
  registrationState: "Telangana",
});

const validMachineryLoan = (): MachineryLoanFormData => ({
  ...createInitialMachineryLoanFormData(),
  requestedLoanAmount: "1200000",
  machineryType: MACHINERY_TYPE_OPTIONS[0],
  machineryName: "Hass CNC Milling Center",
  machineryCondition: MACHINERY_CONDITION_OPTIONS[0],
  purchaseType: MACHINERY_PURCHASE_TYPE_OPTIONS[0],
  approximateMachineryCost: "1800000",
  dealerName: "Industrial Machines Co.",
});

const validMsmeLoan = (): MsmeLoanFormData => ({
  ...createInitialMsmeLoanFormData(),
  businessName: "Precision Components Pvt Ltd",
  constitution: MSME_CONSTITUTION_OPTIONS[0],
  businessActivity: MSME_BUSINESS_ACTIVITY_OPTIONS[0],
  establishmentDate: "2018-04-10",
  operatingAddress: {
    houseNumber: "Plot 44, Phase 2",
    street: "IDA Jeedimetla",
    city: "Hyderabad",
    state: "Telangana",
    pincode: "500055",
  },
  udyamStatus: MSME_REGISTRATION_STATUS_OPTIONS[0],
  udyamRegistrationNumber: "UDYAM-TS-02-0012345",
  gstStatus: MSME_GST_STATUS_OPTIONS[0],
  gstin: "36AABCP1234F1Z5",
  operatingDuration: MSME_DURATION_OPTIONS[2],
  numberOfEmployees: "32",
  annualTurnover: "12500000",
  ownershipType: MSME_OWNERSHIP_OPTIONS[0],
});

const validProjectFinance = (): ProjectFinanceFormData => {
  const status = PROJECT_STATUS_OPTIONS[0];
  const businessType =
    APPLICANT_TYPE_OPTIONS.find((item) => item !== "Individual") ?? APPLICANT_TYPE_OPTIONS[1];
  return {
    ...createInitialProjectFinanceFormData(),
    projectName: "Deccan Solar Grid Phase 2",
    projectCategory: PROJECT_CATEGORY_OPTIONS[0],
    projectDescription: "Installing a 5 MW commercial rooftop and ground solar microgrid.",
    projectStatus: status,
    projectStage: PROJECT_STAGE_OPTIONS[status][0],
    projectLocation: "Hyderabad, Telangana",
    totalProjectCost: "50000000",
    requiredFundingAmount: "35000000",
    ownInvestment: "15000000",
    fundingPurpose: FUNDING_PURPOSE_OPTIONS[0],
    fundUtilization: "Solar panel procurement, inverter bank, and grid synchronization",
    fundingTimeline: FUNDING_TIMELINE_OPTIONS[1],
    applicantType: businessType,
    companyName: "Deccan Clean Energy Pvt Ltd",
    companyConstitution: COMPANY_CONSTITUTION_OPTIONS[0],
    companyRegistrationNumber: "U40100TG2020PTC140001",
  };
};

const uploadedDoc = (id: string): LoanDocumentUpload => ({
  id: `${id}_file`,
  documentId: id,
  fileName: `${id}.pdf`,
  fileUri: `file:///${id}.pdf`,
  fileSize: 1024,
  mimeType: "application/pdf",
  status: "selected",
});

describe("Global Emoji Backspacing Utilities", () => {
  test("detects and strips standard, ZWJ, skin-tone, keycap, and flag emojis", () => {
    assert.ok(EMOJI_FILTER_REGEX instanceof RegExp);
    assert.ok(EMOJI_DETECTION_REGEX instanceof RegExp);

    for (const sample of EMOJI_SAMPLES) {
      assert.equal(containsEmoji(sample), true, `containsEmoji should detect: ${sample}`);
      const stripped = removeEmoji(sample);
      assert.equal(
        containsEmoji(stripped),
        false,
        `removeEmoji left emoji residue in ${sample}: ${JSON.stringify(stripped)}`
      );
    }

    assert.equal(removeEmoji("1️⃣2️⃣#️⃣"), "");
    assert.equal(removeEmoji("123#"), "123#");
    assert.equal(removeEmoji("Approved 👍🏽 Team 🚀"), "Approved  Team ");
  });

  test("preserves Indian scripts, punctuation, numbers, and whitespace", () => {
    const cleanStrings = [
      "தமிழ் Business",
      "हिंदी व्यापार",
      "తెలుగు వ్యాపారం",
      "中文 Business",
      "O'Connor & Sons (India) Pvt. Ltd.",
      "Plot #42, 2nd Cross - Road/Area",
      "₹25,00,000",
      "ABCPE1234F",
      "36AABCP1234F1Z5",
      "user.name+loans@example.co.in",
    ];
    for (const value of cleanStrings) {
      assert.equal(containsEmoji(value), false, value);
      assert.equal(removeEmoji(value), value, value);
    }
  });

  test("withEmojiFilter, shared/utils barrel, and gstEmojiFilter delegate cleanly", () => {
    assert.equal(barrelContainsEmoji("🚀"), true);
    assert.equal(barrelRemoveEmoji("Hi 🚀"), "Hi ");
    let barrelCaptured = "";
    barrelWithEmojiFilter((txt) => {
      barrelCaptured = txt;
    })("Test 🎉 Ok");
    assert.equal(barrelCaptured, "Test  Ok");

    assert.equal(gstContainsEmoji("🚀"), true);
    assert.equal(gstRemoveEmoji("Hi 🚀"), "Hi ");

    let captured = "";
    const wrapped = gstWithEmojiFilter((txt) => {
      captured = txt;
    });
    wrapped("Hello 🏢 World 🚀");
    assert.equal(captured, "Hello  World ");

    const gstFilterSrc = readSrc("modules/gst/utils/gstEmojiFilter.ts");
    assert.ok(
      gstFilterSrc.includes("@/shared/utils/emojiFilter"),
      "gstEmojiFilter must delegate to @/shared/utils/emojiFilter"
    );
  });

  test("loans textInput helpers strip keycaps/emojis and describe emoji problems", () => {
    assert.equal(toSingleLine("Hello 😀\nWorld 🏢"), "Hello World ");
    assert.equal(toSingleLine("Hello 😀\nWorld"), "Hello World");
    assert.equal(
      sanitizeFreeText("Unit 1️⃣👍🏽 Expansion 🚀!", DESCRIPTION_PUNCTUATION),
      "Unit Expansion !"
    );
    assert.equal(
      sanitizeFreeText("Plot 42 🎉 Area", SHORT_TEXT_PUNCTUATION),
      "Plot 42 Area"
    );

    for (const sample of EMOJI_SAMPLES) {
      assert.ok(
        describeFreeTextProblem(sample, {
          label: "Description",
          requiredMessage: "Description is required",
          min: 2,
          max: 120,
          punctuation: DESCRIPTION_PUNCTUATION,
        }),
        sample
      );
      assert.ok(
        describeNoEmojiText(sample, {
          label: "Field",
          requiredMessage: "Field is required",
          max: 120,
        }),
        sample
      );
    }
  });
});

describe("Global Input Wrappers & Full Loan UI Audit", () => {
  test("shared EmojiFreeTextInput, FormInput, LoanFormField, and UniversalDatePicker strip emojis", () => {
    const wrapperSrc = readSrc("shared/components/Input/EmojiFreeTextInput.tsx");
    assert.ok(wrapperSrc.includes("removeEmoji"));
    assert.ok(wrapperSrc.includes("setNativeProps"));
    assert.ok(wrapperSrc.includes("allowEmoji"));
    assert.ok(wrapperSrc.includes("sanitizeText"));

    const formInputSrc = readSrc("shared/components/Input/FormInput.tsx");
    assert.ok(formInputSrc.includes("<EmojiFreeTextInput"));
    assert.ok(formInputSrc.includes("allowEmoji"));

    const loanFieldSrc = readSrc("shared/components/LoanFormField/LoanFormField.tsx");
    assert.ok(loanFieldSrc.includes("<EmojiFreeTextInput"));

    const pickerSrc = readSrc("shared/components/UniversalDatePicker/UniversalDatePicker.tsx");
    assert.ok(pickerSrc.includes("removeEmoji"));
  });

  test("ZERO raw <TextInput> tags exist anywhere in src/modules/loans/", () => {
    const files = walkFiles(path.join(SRC_ROOT, "modules/loans")).filter(
      (f) => f.endsWith(".ts") || f.endsWith(".tsx")
    );
    const offenders = files
      .filter((file) => /<TextInput\b/.test(fs.readFileSync(file, "utf8")))
      .map((file) => path.relative(SRC_ROOT, file));
    assert.deepEqual(offenders, [], `Found unwrapped <TextInput> in loans: ${offenders.join(", ")}`);
  });

  test("every loan screen and input component integrates EmojiFreeTextInput or removeEmoji", () => {
    const loanInputFiles = [
      "modules/loans/components/MoneyInputField/MoneyInputField.tsx",
      "modules/loans/components/CustomerIdentitySection/CustomerIdentitySection.tsx",
      "modules/loans/components/AddressSection/AddressSection.tsx",
      "modules/loans/businessWorkingCapital/components/CommonBusinessProfileSection/CommonBusinessProfileSection.tsx",
      "modules/loans/businessWorkingCapital/components/DynamicBusinessLoanSection/DynamicBusinessLoanSection.tsx",
      "modules/loans/businessWorkingCapital/components/DynamicWorkingCapitalSection/DynamicWorkingCapitalSection.tsx",
      "modules/loans/personalLoan/components/PersonalIncomeSections/PersonalNameField.tsx",
      "modules/loans/property/components/PropertyTextField/PropertyTextField.tsx",
      "modules/loans/vehicle/screens/VehicleLoanScreen/VehicleLoanScreen.tsx",
      "modules/loans/machinery/screens/MachineryLoanScreen/MachineryLoanScreen.tsx",
      "modules/loans/msme/screens/MsmeLoanScreen/MsmeLoanScreen.tsx",
      "modules/loans/projectFinance/screens/ProjectFinanceScreen/ProjectFinanceScreen.tsx",
    ];
    for (const rel of loanInputFiles) {
      const code = readSrc(rel);
      assert.ok(
        code.includes("<EmojiFreeTextInput"),
        `${rel} must render <EmojiFreeTextInput>`
      );
    }

    const actionsFiles = [
      "modules/loans/store/loansNavigationKycActions.ts",
      "modules/loans/businessWorkingCapital/store/businessLoanActions.ts",
      "modules/loans/projectFinance/store/projectFinanceLoanActions.ts",
    ];
    for (const rel of actionsFiles) {
      const code = readSrc(rel);
      assert.ok(
        code.includes("removeEmoji"),
        `${rel} must strip emojis in store setters`
      );
    }
  });
});

describe("All Loan Module Validators Reject Emojis on Every Placeholder Field", () => {
  test("KYC Identity & Current/Permanent Address reject emojis across all fields", () => {
    assert.equal(validateLoanKyc(validKyc()).isValid, true);

    const kycEmojiCases: [string, (k: LoanKycData) => void, string][] = [
      ["fullName", (k) => { k.fullName = "Raghav 😀 Rao"; }, "fullName"],
      ["mobile", (k) => { k.mobile = "987654321🚀"; }, "mobile"],
      ["email", (k) => { k.email = "user😀@example.com"; }, "email"],
      ["pan", (k) => { k.pan = "ABCPE1234🚀"; }, "pan"],
      ["aadhaar", (k) => { k.aadhaar = "23456789012👍"; }, "aadhaar"],
      ["dob", (k) => { k.dob = "15-08-199😀"; }, "dob"],
      ["currentAddress.houseNumber", (k) => { k.currentAddress.houseNumber = "Plot 12 🏢"; }, "currentAddress.houseNumber"],
      ["currentAddress.street", (k) => { k.currentAddress.street = "MG Road 🚀"; }, "currentAddress.street"],
      ["currentAddress.city", (k) => { k.currentAddress.city = "Bengaluru 🇮🇳"; }, "currentAddress.city"],
      ["currentAddress.pincode", (k) => { k.currentAddress.pincode = "56003😀"; }, "currentAddress.pincode"],
      ["permanentAddress.houseNumber", (k) => { k.permanentAddress.houseNumber = "Flat 4 🏠"; }, "permanentAddress.houseNumber"],
      ["permanentAddress.street", (k) => { k.permanentAddress.street = "Road 2 🌟"; }, "permanentAddress.street"],
      ["permanentAddress.city", (k) => { k.permanentAddress.city = "Hyderabad 🏙️"; }, "permanentAddress.city"],
      ["permanentAddress.pincode", (k) => { k.permanentAddress.pincode = "50003😀"; }, "permanentAddress.pincode"],
    ];

    for (const [label, mutate, errorKey] of kycEmojiCases) {
      const data = validKyc();
      mutate(data);
      const res = validateLoanKyc(data);
      assert.equal(res.isValid, false, `KYC should reject emoji in ${label}`);
      assert.ok(
        (res.errors as Record<string, string | undefined>)[errorKey],
        `KYC should report error key ${errorKey} for ${label}`
      );
    }
  });

  test("Business Profile, Business Term Loan, and Working Capital Loan reject emojis on every field", () => {
    const baseTerm = validBusinessLoan();
    assert.equal(validateBusinessLoanForm(baseTerm).isValid, true);

    const cases: [string, (f: ReturnType<typeof validBusinessLoan>) => void, string][] = [
      ["businessProfile.businessName", (f) => { f.businessProfile.businessName = "Sri Lakshmi 🏢 Traders"; }, "businessName"],
      ["businessProfile.constitutionOther", (f) => { f.businessProfile.constitution = "Other"; f.businessProfile.constitutionOther = "Trust 🏢 Unit"; }, "constitutionOther"],
      ["businessProfile.activityOther", (f) => { f.businessProfile.businessActivity = "Other"; f.businessProfile.activityOther = "Logistics 🚀"; }, "activityOther"],
      ["businessProfile.establishmentDate", (f) => { f.businessProfile.establishmentDate = "15-06-201🚀"; }, "establishmentDate"],
      ["businessProfile.businessAddress", (f) => { f.businessProfile.businessAddress = "42 Market Yard 🏢 Road"; }, "businessAddress"],
      ["businessProfile.pincode", (f) => { f.businessProfile.pincode = "500001️⃣"; }, "pincode"],
      ["businessProfile.gstin", (f) => { f.businessProfile.isGstRegistered = true; f.businessProfile.gstin = "36AABCP1234F1😀"; }, "gstin"],
      ["businessLoan.loanAmount", (f) => { f.businessLoan.loanAmount = "500000🚀"; }, "businessLoanAmount"],
      ["businessLoan.purposeOther", (f) => { f.businessLoan.purpose = "Other"; f.businessLoan.purposeOther = "Expand 🏢 Office"; }, "businessLoanPurposeOther"],
      ["businessLoan.purposeDescription", (f) => { f.businessLoan.purposeDescription = "Opening branch 🚀 in city"; }, "businessLoanDescription"],
      ["businessLoan.projectCost", (f) => { f.businessLoan.purpose = "Equipment Purchase"; f.businessLoan.projectCost = "800000💰"; }, "businessLoanProjectCost"],
      ["workingCapital.loanAmount", (f) => { f.loanType = "working-capital"; f.workingCapital.loanAmount = "300000🚀"; }, "workingCapitalAmount"],
      ["workingCapital.purposeOther", (f) => { f.loanType = "working-capital"; f.workingCapital.purpose = "Other"; f.workingCapital.purposeOther = "Stock 📦 Needs"; }, "workingCapitalPurposeOther"],
      ["workingCapital.purposeDescription", (f) => { f.loanType = "working-capital"; f.workingCapital.purposeDescription = "Covering salaries 💰 monthly"; }, "workingCapitalDescription"],
      ["workingCapital.monthlySales", (f) => { f.loanType = "working-capital"; f.workingCapital.monthlySales = "900000🚀"; }, "monthlySales"],
      ["workingCapital.monthlyExpenses", (f) => { f.loanType = "working-capital"; f.workingCapital.monthlyExpenses = "500000🚀"; }, "monthlyExpenses"],
    ];

    for (const [label, mutate, errorKey] of cases) {
      const form = validBusinessLoan();
      mutate(form);
      const res = validateBusinessLoanForm(form);
      assert.equal(res.isValid, false, `Business validation should reject emoji in ${label}`);
      assert.ok(res.errors[errorKey], `Expected Business error key ${errorKey} for ${label}`);
    }
  });

  test("Personal Loan rejects emojis in Salaried & Self-Employed text and money fields", () => {
    assert.equal(validatePersonalLoanForm(validSalariedPersonal()).isValid, true);
    assert.equal(validatePersonalLoanForm(validSelfEmployedPersonal()).isValid, true);

    const salariedCases: [string, (f: ReturnType<typeof validSalariedPersonal>) => void, string][] = [
      ["employerName", (f) => { f.employerName = "Infosys 🚀 India"; f.companyName = f.employerName; }, "employerName"],
      ["loanAmount", (f) => { f.loanAmount = "250000😀"; f.requestedAmount = f.loanAmount; }, "loanAmount"],
      ["monthlyNetSalary", (f) => { f.monthlyNetSalary = "75000💰"; f.monthlySalary = f.monthlyNetSalary; }, "monthlyNetSalary"],
    ];
    for (const [label, mutate, errorKey] of salariedCases) {
      const form = validSalariedPersonal();
      mutate(form);
      const res = validatePersonalLoanForm(form);
      assert.equal(res.isValid, false, label);
      assert.ok(res.errors[errorKey as keyof typeof res.errors], errorKey);
    }

    const selfCases: [string, (f: ReturnType<typeof validSelfEmployedPersonal>) => void, string][] = [
      ["businessOrProfessionName", (f) => { f.businessOrProfessionName = "Neha 🎨 Studio"; f.professionName = f.businessOrProfessionName; }, "businessOrProfessionName"],
      ["averageMonthlyIncome", (f) => { f.averageMonthlyIncome = "120000🚀"; f.monthlyIncome = f.averageMonthlyIncome; }, "averageMonthlyIncome"],
    ];
    for (const [label, mutate, errorKey] of selfCases) {
      const form = validSelfEmployedPersonal();
      mutate(form);
      const res = validatePersonalLoanForm(form);
      assert.equal(res.isValid, false, label);
      assert.ok(res.errors[errorKey as keyof typeof res.errors], errorKey);
    }
  });

  test("Home Loan & Property Loan reject emojis across all text, PIN, and money fields", () => {
    assert.equal(validateHomeLoanRequirementForm(validHomeLoan()).isValid, true);
    assert.equal(
      validateHomeLoanRequirementForm({ ...validHomeLoan(), loanAmount: "3500000🏠" }).isValid,
      false
    );
    assert.equal(
      validateHomeLoanRequirementForm({ ...validHomeLoan(), approximatePropertyValue: "5000000🏠" }).isValid,
      false
    );

    assert.equal(validatePropertyLoanForm(validPropertyLoan()).isValid, true);
    const propertyCases: [string, (f: PropertyLoanFormData) => void, keyof PropertyLoanFormData][] = [
      ["requestedAmount", (f) => { f.requestedAmount = "2500000🏠"; }, "requestedAmount"],
      ["purposeOther", (f) => { f.purpose = "Other"; f.purposeOther = "Villa 🏡 Purchase"; }, "purposeOther"],
      ["propertyTypeOther", (f) => { f.propertyType = "Other"; f.propertyTypeOther = "Warehouse 🏭 Unit"; }, "propertyTypeOther"],
      ["city", (f) => { f.city = "Hyderabad 🏙️"; }, "city"],
      ["pinCode", (f) => { f.pinCode = "500032😀"; }, "pinCode"],
    ];
    for (const [label, mutate, errorKey] of propertyCases) {
      const form = validPropertyLoan();
      mutate(form);
      const res = validatePropertyLoanForm(form);
      assert.equal(res.isValid, false, label);
      assert.ok(res.errors[errorKey], errorKey);
    }
  });

  test("Vehicle Loan & Machinery Loan reject emojis across all fields including optional dealerName", () => {
    assert.equal(validateVehicleLoanForm(validVehicleLoan()).isValid, true);
    const vehicleCases: [string, (f: VehicleLoanFormData) => void, keyof VehicleLoanFormData][] = [
      ["requestedLoanAmount", (f) => { f.requestedLoanAmount = "700000🚗"; }, "requestedLoanAmount"],
      ["approximateVehiclePrice", (f) => { f.approximateVehiclePrice = "1200000🚗"; }, "approximateVehiclePrice"],
      ["vehicleCategoryOther", (f) => { f.vehicleCategory = "Other"; f.vehicleCategoryOther = "Tractor 🚜 Model"; }, "vehicleCategoryOther"],
      ["make", (f) => { f.make = "Tata 🚗 Motors"; }, "make"],
      ["model", (f) => { f.model = "Nexon ⚡ EV"; }, "model"],
      ["dealerName", (f) => { f.dealerName = "Select 🏢 Motors"; }, "dealerName"],
    ];
    for (const [label, mutate, errorKey] of vehicleCases) {
      const form = validVehicleLoan();
      mutate(form);
      const res = validateVehicleLoanForm(form);
      assert.equal(res.isValid, false, label);
      assert.ok(res.errors[errorKey], errorKey);
    }

    assert.equal(validateMachineryLoanForm(validMachineryLoan()).isValid, true);
    const machineryCases: [string, (f: MachineryLoanFormData) => void, keyof MachineryLoanFormData][] = [
      ["requestedLoanAmount", (f) => { f.requestedLoanAmount = "1200000⚙️"; }, "requestedLoanAmount"],
      ["approximateMachineryCost", (f) => { f.approximateMachineryCost = "1800000⚙️"; }, "approximateMachineryCost"],
      ["machineryTypeOther", (f) => { f.machineryType = "Other"; f.machineryTypeOther = "Laser 🔧 Cutter"; }, "machineryTypeOther"],
      ["machineryName", (f) => { f.machineryName = "Haas ⚙️ Milling"; }, "machineryName"],
      ["purchaseTypeOther", (f) => { f.purchaseType = "Other Supplier"; f.purchaseTypeOther = "Direct 🚢 Import"; }, "purchaseTypeOther"],
      ["dealerName", (f) => { f.dealerName = "Dealer 🏭 Co"; }, "dealerName"],
    ];
    for (const [label, mutate, errorKey] of machineryCases) {
      const form = validMachineryLoan();
      mutate(form);
      const res = validateMachineryLoanForm(form);
      assert.equal(res.isValid, false, label);
      assert.ok(res.errors[errorKey], errorKey);
    }
  });

  test("MSME Loan & Project Finance reject emojis across every single input field", () => {
    assert.equal(validateMsmeLoanForm(validMsmeLoan()).isValid, true);
    const msmeCases: [string, (f: MsmeLoanFormData) => void, string][] = [
      ["businessName", (f) => { f.businessName = "Precision ⚙️ Ltd"; }, "businessName"],
      ["constitutionOther", (f) => { f.constitution = "Other"; f.constitutionOther = "Trust 🏢 Entity"; }, "constitutionOther"],
      ["businessActivityOther", (f) => { f.businessActivity = "Other"; f.businessActivityOther = "Logistics 🚚 Ops"; }, "businessActivityOther"],
      ["establishmentDate", (f) => { f.establishmentDate = "2018-04-1😀"; }, "establishmentDate"],
      ["operatingAddress.houseNumber", (f) => { f.operatingAddress.houseNumber = "Plot 44 🏭"; }, "operatingAddress.houseNumber"],
      ["operatingAddress.street", (f) => { f.operatingAddress.street = "IDA 🛣️ Road"; }, "operatingAddress.street"],
      ["operatingAddress.city", (f) => { f.operatingAddress.city = "Hyderabad 🏙️"; }, "operatingAddress.city"],
      ["operatingAddress.pincode", (f) => { f.operatingAddress.pincode = "500055😀"; }, "operatingAddress.pincode"],
      ["udyamRegistrationNumber", (f) => { f.udyamRegistrationNumber = "UDYAM-TS-02-001234🚀"; }, "udyamRegistrationNumber"],
      ["gstin", (f) => { f.gstin = "36AABCP1234F1Z😀"; }, "gstin"],
      ["numberOfEmployees", (f) => { f.numberOfEmployees = "32👥"; }, "numberOfEmployees"],
      ["annualTurnover", (f) => { f.annualTurnover = "12500000💰"; }, "annualTurnover"],
      ["ownershipTypeOther", (f) => { f.ownershipType = "Other"; f.ownershipTypeOther = "Family 👪 Trust"; }, "ownershipTypeOther"],
    ];
    for (const [label, mutate, errorKey] of msmeCases) {
      const form = validMsmeLoan();
      mutate(form);
      const res = validateMsmeLoanForm(form);
      assert.equal(res.isValid, false, `MSME should reject emoji in ${label}`);
      assert.ok(
        (res.errors as Record<string, string | undefined>)[errorKey],
        `Expected MSME error key ${errorKey} for ${label}`
      );
    }

    assert.equal(validateProjectFinanceForm(validProjectFinance()).isValid, true);
    const pfCases: [string, (f: ProjectFinanceFormData) => void, keyof ProjectFinanceFormData][] = [
      ["projectName", (f) => { f.projectName = "Solar ☀️ Grid"; }, "projectName"],
      ["projectCategoryOther", (f) => { f.projectCategory = "Other"; f.projectCategoryOther = "Hydro 💧 Plant"; }, "projectCategoryOther"],
      ["projectDescription", (f) => { f.projectDescription = "Solar farm ⚡ with storage facility"; }, "projectDescription"],
      ["projectLocation", (f) => { f.projectLocation = "Hyderabad 📍 Telangana"; }, "projectLocation"],
      ["totalProjectCost", (f) => { f.totalProjectCost = "50000000💰"; }, "totalProjectCost"],
      ["requiredFundingAmount", (f) => { f.requiredFundingAmount = "35000000💰"; }, "requiredFundingAmount"],
      ["ownInvestment", (f) => { f.ownInvestment = "15000000💰"; }, "ownInvestment"],
      ["fundingPurposeOther", (f) => { f.fundingPurpose = "Other"; f.fundingPurposeOther = "Battery 🔋 Bank"; }, "fundingPurposeOther"],
      ["fundUtilization", (f) => { f.fundUtilization = "Solar panels ☀️ and inverter unit"; }, "fundUtilization"],
      ["companyName", (f) => { f.companyName = "Deccan Energy 🏢 Ltd"; }, "companyName"],
      ["companyRegistrationNumber", (f) => { f.companyRegistrationNumber = "U40100TG2020PTC🚀"; }, "companyRegistrationNumber"],
    ];
    for (const [label, mutate, errorKey] of pfCases) {
      const form = validProjectFinance();
      mutate(form);
      const res = validateProjectFinanceForm(form);
      assert.equal(res.isValid, false, `Project Finance should reject emoji in ${label}`);
      assert.ok(res.errors[errorKey], `Expected PF error key ${errorKey} for ${label}`);
    }
  });

  test("Review submission rejects emoji payloads across KYC and Business/Working Capital", () => {
    const biz = validBusinessLoan();
    const bizDocs = Object.fromEntries(
      resolveLoanDocumentRequirements({ categoryId: "business-loan", businessFormData: biz })
        .filter((d) => d.isMandatory)
        .map((d) => [d.id, uploadedDoc(d.id)])
    );

    assert.equal(
      validateReviewSubmission(validKyc(), biz, bizDocs, true, undefined, "business-loan").isValid,
      true
    );

    const kycEmojiRes = validateReviewSubmission(
      { ...validKyc(), fullName: "Raghav 😀 Rao" },
      biz,
      bizDocs,
      true,
      undefined,
      "business-loan"
    );
    assert.equal(kycEmojiRes.isValid, false);
    assert.ok(kycEmojiRes.errors.applicant);

    const bizNameEmoji = {
      ...biz,
      businessProfile: { ...biz.businessProfile, businessName: "Sri Lakshmi 🏢" },
    };
    const bizRes = validateReviewSubmission(
      validKyc(),
      bizNameEmoji,
      bizDocs,
      true,
      undefined,
      "business-loan"
    );
    assert.equal(bizRes.isValid, false);
    assert.ok(bizRes.errors.business);

    const bizDescEmoji = {
      ...biz,
      businessLoan: { ...biz.businessLoan, purposeDescription: "Opening new branch 🚀" },
    };
    const bizDescRes = validateReviewSubmission(
      validKyc(),
      bizDescEmoji,
      bizDocs,
      true,
      undefined,
      "business-loan"
    );
    assert.equal(bizDescRes.isValid, false);
    assert.ok(bizDescRes.errors.loan);

    const wc = { ...biz, loanType: "working-capital" as const };
    const wcDocs = Object.fromEntries(
      resolveLoanDocumentRequirements({ categoryId: "business-loan", businessFormData: wc })
        .filter((d) => d.isMandatory)
        .map((d) => [d.id, uploadedDoc(d.id)])
    );
    const wcDescRes = validateReviewSubmission(
      validKyc(),
      {
        ...wc,
        workingCapital: { ...wc.workingCapital, purposeDescription: "Monthly payroll 💰 coverage" },
      },
      wcDocs,
      true,
      undefined,
      "business-loan"
    );
    assert.equal(wcDescRes.isValid, false);
    assert.ok(wcDescRes.errors.loan);
  });
});
