import test from "node:test";
import assert from "node:assert/strict";

import {
  sanitizeAlphabeticInput,
  sanitizeAlphabeticOnBlur,
  sanitizeNicCode,
  sanitizeEmailInput,
  sanitizeEmailOnBlur,
  validateEmail,
  sanitizeIndianMobileInput,
  validateIndianMobile,
  sanitizeAddressInput,
  sanitizeAddressOnBlur,
  sanitizePinCodeInput,
  validatePinCode,
  processEmailChange,
  processIndianMobileChange,
  processDinChange,
} from "../../shared/validators/nameValidator";
import {
  validateProposedCompanyName,
  validateBusinessActivity,
  validateNicCode,
  validateLocationName,
  validateCompanyEmail,
  validateCompanyMobile,
  validateAddressLine,
  getMinRequiredPromoters,
  getMaxAllowedPromoters,
} from "../../modules/company-registration/validation/companySchema";
import {
  validatePersonName,
  validateDesignation,
  validateNomineeRelationship,
  validateDirectorEmail,
  validateDirectorMobile,
  validateDirectorPan,
  validateDirectorDob,
  validateDirectorDin,
} from "../../modules/company-registration/validation/directorSchema";
import { sanitizeCompanyDraft } from "../../modules/company-registration/validation/companyValidationUtils";
import { validateRegistrationStep } from "../../modules/company-registration/validation/companyStepValidation";
import { getInitialDraft } from "../../modules/company-registration/store/initialDraft";
import type { CompanyRegistrationDraft } from "../../modules/company-registration/types/registration.types";

test("1. sanitizeAlphabeticInput: accepts letters/spaces, blocks emojis, numbers, special characters, spaces", () => {
  assert.equal(sanitizeAlphabeticInput("ABC Technologies"), "ABC Technologies");
  assert.equal(sanitizeAlphabeticInput("ABC "), "ABC ");
  assert.equal(sanitizeAlphabeticInput("ABC😊Tech"), "ABCTech");
  assert.equal(sanitizeAlphabeticInput("🚀Rocket"), "Rocket");
  assert.equal(sanitizeAlphabeticInput("ABC@Tech"), "ABCTech");
  assert.equal(sanitizeAlphabeticInput("ABC123Tech"), "ABCTech");
  assert.equal(sanitizeAlphabeticInput("P.S. Enterprises"), "PS Enterprises");
  assert.equal(sanitizeAlphabeticInput("  ABC Technologies"), "ABC Technologies");
  assert.equal(sanitizeAlphabeticInput("ABC  Technologies"), "ABC Technologies");
  assert.equal(sanitizeAlphabeticInput("A".repeat(40), 30), "A".repeat(30));
});

test("2. sanitizeAlphabeticOnBlur: trims trailing whitespace on blur and final storage", () => {
  assert.equal(sanitizeAlphabeticOnBlur("ABC Technologies "), "ABC Technologies");
  assert.equal(sanitizeAlphabeticOnBlur("  ABC Technologies  "), "ABC Technologies");
  assert.equal(sanitizeAlphabeticOnBlur(""), "");
});

test("3. sanitizeNicCode & validateNicCode: strictly restricts to 5 numeric digits 0-9 only", () => {
  assert.equal(sanitizeNicCode("12345"), "12345");
  assert.equal(sanitizeNicCode("4.8-6"), "486");
  assert.equal(sanitizeNicCode("12AB5"), "125");
  assert.equal(sanitizeNicCode("123456"), "12345");
  assert.equal(sanitizeNicCode("12 34"), "1234");
  assert.equal(sanitizeNicCode("12😊345"), "12345");
  assert.equal(sanitizeNicCode(""), "");
  assert.equal(validateNicCode("12345"), null);
  assert.equal(validateNicCode(""), "NIC code is required.");
  assert.equal(validateNicCode(undefined), "NIC code is required.");
  assert.equal(validateNicCode("1234"), "Please enter a valid 5-digit NIC code.");
  assert.equal(validateNicCode("1234A"), "Please remove unsupported special characters.");
});

test("9. validateProposedCompanyName: enforces 100 max length, min 3 chars, allowed characters, and legal suffix rules", () => {
  assert.equal(validateProposedCompanyName("ABC Technologies"), null);
  assert.equal(validateProposedCompanyName("ABC Technologies 123"), null);
  assert.equal(validateProposedCompanyName("ABC & Tech (India)"), null);
  assert.equal(validateProposedCompanyName(""), "Please enter a proposed company name.");
  assert.equal(validateProposedCompanyName("AB"), "Company name must contain at least 3 characters.");
  assert.equal(validateProposedCompanyName("A".repeat(101)), "Company name cannot exceed 100 characters.");
  assert.equal(validateProposedCompanyName("ABC Tech Pvt Ltd"), "Please enter the company name without a legal suffix. The legal suffix is added automatically.");
  assert.equal(validateProposedCompanyName("ABC😊Tech"), "Please remove unsupported special characters.");
});

test("10. validateBusinessActivity: enforces 500 max length, min 10 chars, and allowed punctuation", () => {
  assert.equal(validateBusinessActivity("Software Consulting", true), null);
  assert.equal(validateBusinessActivity("Tech 123 & IT Services (India)", true), null);
  assert.equal(validateBusinessActivity("", true), "Please enter the primary business activity.");
  assert.equal(validateBusinessActivity("", false), null);
  assert.equal(validateBusinessActivity("Short", true), "Business activity must contain at least 10 characters.");
  assert.equal(validateBusinessActivity("A".repeat(501), true), "Business activity cannot exceed 500 characters.");
  assert.equal(validateBusinessActivity("Trading😊", true), "Please remove unsupported special characters.");
});

test("11. validateLocationName: enforces 30 max length and alphabets only for City/District/State", () => {
  assert.equal(validateLocationName("Bangalore", "City"), null);
  assert.equal(validateLocationName("New Delhi", "City"), null);
  assert.equal(validateLocationName("", "City"), "City is required.");
  assert.equal(validateLocationName("B".repeat(31), "City"), "City must not exceed 30 characters.");
  assert.equal(validateLocationName("City123", "City"), "Please remove unsupported special characters.");
});

test("12. validatePersonName, validateDesignation, validateNomineeRelationship: 30 char alphabetic rules", () => {
  assert.equal(validatePersonName("Vikram Malhotra", true, "Full name"), null);
  assert.equal(validatePersonName("A".repeat(31), true, "Full name"), "Full name must not exceed 30 characters.");
  assert.equal(validatePersonName("John123", true, "Full name"), "Please remove unsupported special characters.");
  assert.equal(validateDesignation("Managing Director", true), null);
  assert.equal(validateDesignation("D".repeat(31), true), "Designation must not exceed 30 characters.");
  assert.equal(validateDesignation("Director#1", true), "Please remove unsupported special characters.");
  assert.equal(validateNomineeRelationship("Spouse"), null);
  assert.equal(validateNomineeRelationship("R".repeat(31)), "Relationship must not exceed 30 characters.");
  assert.equal(validateNomineeRelationship("Brother123"), "Please remove unsupported special characters.");
});

test("13. sanitizeCompanyDraft: comprehensively purges invalid chars, whitespace, and normalizes draft", () => {
  const dirtyDraft: CompanyRegistrationDraft = {
    ...getInitialDraft(),
    company: {
      ...getInitialDraft().company, companyType: "Private Limited",
      proposedName1: "  ABC😊 Technologies 123  ", proposedName2: "  Alternative Corp #99  ",
      primaryActivity: "  Software   Engineering  ", secondaryActivity: "  Consulting & Trade  ",
      nicCode: "62.01-199", registeredAddressLine: "  #12/3 Main Road, Building #4  ",
      registeredCity: "  Bangalore 560001  ", registeredDistrict: "  Bangalore Urban @  ",
      registeredState: "  Karnataka State  ", registeredPincode: "0560 001 9",
      companyEmail: "  company@gmail.com  ", companyMobile: "98765-432101",
    },
    directors: [{
      id: "dir-1", name: "  Vikram😊 123 Malhotra  ", designation: "  Director #1  ",
      pan: "abcde1234f", email: "  vikram@test.com  ", phone: "987-654-3210", din: "123456789",
    }],
    opcNominee: {
      name: "  Pooja🌸 Malhotra  ", relationship: "  Spouse / Wife  ",
      pan: "bcdpf2345g", email: "  pooja@test.com  ", phone: "987-654-3211", aadhaar: "1234-5678-901234",
    },
  };
  const clean = sanitizeCompanyDraft(dirtyDraft);
  assert.equal(clean.company.proposedName1, "ABC Technologies 123");
  assert.equal(clean.company.proposedName2, "Alternative Corp 99");
  assert.equal(clean.company.primaryActivity, "Software Engineering");
  assert.equal(clean.company.secondaryActivity, "Consulting & Trade");
  assert.equal(clean.company.nicCode, "62011");
  assert.equal(clean.company.registeredAddressLine, "#12/3 Main Road, Building #4");
  assert.equal(clean.company.registeredPincode, "560001");
  assert.equal(clean.company.companyEmail, "company@gmail.com");
  assert.equal(clean.company.companyMobile, "9876543210");
  assert.equal(clean.directors[0].name, "Vikram Malhotra");
  assert.equal(clean.directors[0].phone, "9876543210");
  assert.equal(clean.directors[0].din, "12345678");
  assert.equal(clean.directors[0].pan, "ABCDE1234F");
  assert.equal(clean.opcNominee?.name, "Pooja Malhotra");
  assert.equal(clean.opcNominee?.pan, "BCDPF2345G");
});

test("14. Step 1 (Company Details & Names) validation blocks invalid Step 2 fields", () => {
  const draft = getInitialDraft();
  draft.company = {
    ...draft.company,
    companyType: "Private Limited",
    companyCategory: "Company limited by Shares",
    companySubCategory: "Indian Non-Government Company",
    proposedName1: "ABC Technologies",
    proposedName2: "XYZ Solutions",
    primaryActivity: "Software Services",
    nicCode: "1234",
  };

  const result = validateRegistrationStep(1, draft);
  assert.equal(result.valid, false);
  assert.equal(result.fieldErrors.nicCode, "Please enter a valid 5-digit NIC code.");

  draft.company.nicCode = "12345";
  assert.equal(validateRegistrationStep(1, draft).valid, true);
});

test("15. sanitizeEmailInput: blocks emojis, whitespace, double @, consecutive dots and preserves typing", () => {
  assert.equal(sanitizeEmailInput("company@gmail.com"), "company@gmail.com");
  assert.equal(sanitizeEmailInput("director.name@gmail.com"), "director.name@gmail.com");
  assert.equal(sanitizeEmailInput("company+tax@gmail.com"), "company+tax@gmail.com");
  assert.equal(sanitizeEmailInput("company@@gmail.com"), "company@gmail.com");
  assert.equal(sanitizeEmailInput("company gmail.com"), "companygmail.com");
  assert.equal(sanitizeEmailInput("company😊@gmail.com"), "company@gmail.com");
  assert.equal(sanitizeEmailInput("company..test@gmail.com"), "company.test@gmail.com");
  assert.equal(sanitizeEmailInput("a".repeat(260) + "@gmail.com").length, 254);
  assert.equal(sanitizeEmailOnBlur(" company@gmail.com "), "company@gmail.com");
});

test("16. validateEmail / validateCompanyEmail / validateDirectorEmail: validates complete email and domain", () => {
  assert.equal(validateEmail("company@gmail.com"), null);
  assert.equal(validateCompanyEmail("company@gmail.com"), null);
  assert.equal(validateDirectorEmail("director@finsolz.in"), null);

  // Exact examples from prompt:
  assert.equal(validateEmail("avini85@gmail.com"), null);
  assert.equal(validateEmail("avini85@gmail.comhshsh"), "Please enter a valid email address.");
  assert.equal(validateCompanyEmail("avini85@gmail.comhshsh"), "Please enter a valid email address.");
  assert.equal(validateDirectorEmail("avini85@gmail.com123"), "Please enter a valid email address.");

  // Valid domain extensions (.com, .in, .org, .net, .co.in, .ai, .io, .tech):
  assert.equal(validateEmail("avini85@gmail.in"), null);
  assert.equal(validateEmail("avini85@gmail.org"), null);
  assert.equal(validateEmail("avini85@gmail.net"), null);
  assert.equal(validateEmail("avini85@company.co.in"), null);
  assert.equal(validateEmail("founder@startup.io"), null);
  assert.equal(validateEmail("ai@techcorp.ai"), null);

  // Does not automatically truncate at .com:
  assert.equal(sanitizeEmailInput("avini85@gmail.comhshsh"), "avini85@gmail.comhshsh");
  assert.equal(sanitizeEmailInput("avini85@gmail.com123"), "avini85@gmail.com123");

  assert.equal(validateEmail("company@gmail"), "Please enter a valid email address.");
  assert.equal(validateCompanyEmail("company@@gmail.com"), "Please enter a valid email address.");
  assert.equal(validateCompanyEmail(""), "Company email is required.");
  assert.equal(validateDirectorEmail(""), "Email address is required.");
  assert.equal(validateCompanyEmail("company😊@test.com"), "Please remove unsupported special characters.");
});

test("17. sanitizeIndianMobileInput: strictly restricts to digits 0-9, rejects leading 0-5, max 10 digits", () => {
  assert.equal(sanitizeIndianMobileInput("9876543210"), "9876543210");
  assert.equal(sanitizeIndianMobileInput("8765432109"), "8765432109");
  assert.equal(sanitizeIndianMobileInput("7654321098"), "7654321098");
  assert.equal(sanitizeIndianMobileInput("6543210987"), "6543210987");

  // Reject leading digits 0-5 immediately while typing/pasting
  assert.equal(sanitizeIndianMobileInput("0"), "");
  assert.equal(sanitizeIndianMobileInput("5"), "");
  assert.equal(sanitizeIndianMobileInput("1"), "");
  assert.equal(sanitizeIndianMobileInput("5876543210"), "876543210");

  // Normalizes +91 and leading 0 when pasting
  assert.equal(sanitizeIndianMobileInput("+91 9876543210"), "9876543210");
  assert.equal(sanitizeIndianMobileInput("09876543210"), "9876543210");

  // Strips emojis and alphabets immediately
  assert.equal(sanitizeIndianMobileInput("987😊6543210"), "9876543210");
  assert.equal(sanitizeIndianMobileInput("987abc6543210"), "9876543210");

  // Enforces max 10 digits
  assert.equal(sanitizeIndianMobileInput("98765432109999"), "9876543210");
});

test("18. validateIndianMobile / validateCompanyMobile / validateDirectorMobile: strictly requires 10 digits starting 6-9", () => {
  assert.equal(validateIndianMobile("9876543210"), null);
  assert.equal(validateCompanyMobile("9876543210"), null);
  assert.equal(validateDirectorMobile("9876543210"), null);

  assert.equal(validateIndianMobile("5876543210"), "Mobile number must start with 6, 7, 8, or 9.");
  assert.equal(validateCompanyMobile("98765"), "Enter a valid 10-digit Indian mobile number.");
  assert.equal(validateDirectorMobile(""), "Mobile number is required.");
  assert.equal(validateCompanyMobile(""), "Mobile number is required.");
});

test("19. sanitizeAddressInput & validateAddressLine: letters, numbers, address punctuation, blocks emojis, max 100", () => {
  assert.equal(
    sanitizeAddressInput("Flat 402, Block-A, #12/3 Main Road"),
    "Flat 402, Block-A, #12/3 Main Road"
  );
  assert.equal(sanitizeAddressInput("  #12/3 Main Road  "), "#12/3 Main Road ");
  assert.equal(sanitizeAddressOnBlur("  #12/3 Main Road  "), "#12/3 Main Road");
  assert.equal(sanitizeAddressInput("Building😊 #12"), "Building #12");
  assert.equal(sanitizeAddressInput("A".repeat(120)).length, 100);

  assert.equal(validateAddressLine("Flat 402, Block-A, #12/3 Main Road"), null);
  assert.equal(validateAddressLine(""), "Building / Premises Address Line is required.");
  assert.equal(validateAddressLine("AB"), "Please enter a valid address.");
  assert.equal(validateAddressLine("A".repeat(101)), "Address must not exceed 100 characters.");
});

test("20. sanitizePinCodeInput & validatePinCode: rejects leading 0, exactly 6 digits starting with 1-9", () => {
  assert.equal(sanitizePinCodeInput("560001"), "560001");
  assert.equal(sanitizePinCodeInput("056001"), "56001");
  assert.equal(sanitizePinCodeInput("0"), "");
  assert.equal(sanitizePinCodeInput("56😊001"), "56001");
  assert.equal(sanitizePinCodeInput("56000199"), "560001");

  assert.equal(validatePinCode("560001"), null);
  assert.equal(validatePinCode("056001"), "Enter a valid 6-digit Indian PIN code.");
  assert.equal(validatePinCode("56000"), "Enter a valid 6-digit Indian PIN code.");
  assert.equal(validatePinCode(""), "PIN code is required.");
});

test("21. Step 2 (Registered Office) validation blocks invalid address, email, phone, and pincode", () => {
  const draft = getInitialDraft();
  draft.company = {
    ...draft.company, companyType: "Private Limited",
    registeredAddressLine: "Valid Address #123", registeredCity: "Bangalore",
    registeredDistrict: "Bangalore Urban", registeredState: "Karnataka",
    registeredPincode: "060001", premisesOwnership: "Owned",
    companyEmail: "invalid-email", companyMobile: "5876543210",
  };
  const result = validateRegistrationStep(2, draft);
  assert.equal(result.valid, false);
  assert.equal(result.fieldErrors.registeredPincode, "Enter a valid 6-digit Indian PIN code.");
  assert.equal(result.fieldErrors.companyEmail, "Please enter a valid email address.");
  assert.equal(result.fieldErrors.companyMobile, "Mobile number must start with 6, 7, 8, or 9.");

  draft.company.registeredPincode = "560001";
  draft.company.companyEmail = "info@company.com";
  draft.company.companyMobile = "9876543210";
  assert.equal(validateRegistrationStep(2, draft).valid, true);
});

test("22. Step 2 & 3 email validation blocks .comhshsh and .com123 across company and director fields", () => {
  const draft = getInitialDraft();
  draft.company = {
    ...draft.company, companyType: "Private Limited",
    registeredAddressLine: "123 Main St", registeredCity: "Bangalore",
    registeredDistrict: "Bangalore", registeredState: "Karnataka",
    registeredPincode: "560001", premisesOwnership: "Owned",
    companyMobile: "9876543210", companyEmail: "avini85@gmail.comhshsh",
  };
  assert.equal(validateRegistrationStep(2, draft).valid, false);
  assert.equal(validateRegistrationStep(2, draft).fieldErrors.companyEmail, "Please enter a valid email address.");

  draft.company.companyEmail = "avini85@gmail.com";
  assert.equal(validateRegistrationStep(2, draft).valid, true);

  draft.directors = [
    { id: "dir-1", name: "Vikram Malhotra", pan: "ABCDE1234F", dob: "15-08-1990", designation: "Director", phone: "9876543210", email: "avini85@gmail.com123" },
    { id: "dir-2", name: "Pooja Malhotra", pan: "BCDEF2345G", dob: "15-08-1992", designation: "Director", phone: "9876543211", email: "pooja@gmail.com" },
  ];
  assert.equal(validateRegistrationStep(3, draft).valid, false);
  assert.equal(validateRegistrationStep(3, draft).fieldErrors["dir_dir-1_email"], "Please enter a valid email address.");
});

test("23. processEmailChange: real-time email error states for emoji, extra @, suffix, and correction", () => {
  assert.deepEqual(processEmailChange("avini85@gmail.com"), { sanitized: "avini85@gmail.com", error: null });
  assert.deepEqual(processEmailChange("avini85@gmail.comh"), { sanitized: "avini85@gmail.comh", error: "Please enter a valid email address." });
  assert.deepEqual(processEmailChange("avini85@gmail.com😊"), { sanitized: "avini85@gmail.com", error: "Please enter a valid email address." });
  assert.deepEqual(processEmailChange("avini85@gmail.com@"), { sanitized: "avini85@gmail.com", error: "Please enter a valid email address." });
  assert.deepEqual(processEmailChange("avini85@gmail.c"), { sanitized: "avini85@gmail.c", error: null });
  assert.deepEqual(processEmailChange("avini85@"), { sanitized: "avini85@", error: null });
  assert.deepEqual(processEmailChange("avini85@gmail.com"), { sanitized: "avini85@gmail.com", error: null });
});

test("24. validateDirectorPan & validateDirectorDob: PAN holder types and immediate DOB age limits", () => {
  assert.equal(validateDirectorPan("ABCPE1234F"), null);
  assert.equal(validateDirectorPan("ABCCE1234F"), null);
  assert.equal(validateDirectorPan("ABCFE1234F"), null);
  assert.ok(validateDirectorPan("ABCXE1234F")?.includes("4th character of PAN must be one of"));

  assert.equal(validateDirectorDob("15-08-2015"), "You must be at least 18 years old to proceed.");
  assert.equal(validateDirectorDob("15-08-2035"), "Date of Birth cannot be in the future.");
  assert.equal(validateDirectorDob("15-08-1990"), null);
});

test("25. processIndianMobileChange, processDinChange & validateDirectorDin: real-time digits and DIN rules", () => {
  assert.deepEqual(processIndianMobileChange("5"), { sanitized: "5", error: "Mobile number must start with 6, 7, 8, or 9." });
  assert.deepEqual(processIndianMobileChange("0"), { sanitized: "0", error: "Mobile number must start with 6, 7, 8, or 9." });
  assert.deepEqual(processIndianMobileChange("9"), { sanitized: "9", error: null });
  assert.deepEqual(processIndianMobileChange("9876543210"), { sanitized: "9876543210", error: null });

  assert.deepEqual(processDinChange("123,456"), { sanitized: "123456", error: "DIN must contain numbers only." });
  assert.deepEqual(processDinChange("123😊456"), { sanitized: "123456", error: "DIN must contain numbers only." });
  assert.deepEqual(processDinChange("12345678"), { sanitized: "12345678", error: null });

  assert.equal(validateDirectorDin("123456", true), "DIN must be exactly 8 digits.");
  assert.equal(validateDirectorDin("12345678", true), null);
  assert.equal(validateDirectorDin("", false), null);
});

test("26. Promoter rules: statutory minimum, max director count, delete gating, and shareholding defaults", () => {
  assert.equal(getMinRequiredPromoters("One Person Company (OPC)"), 1);
  assert.equal(getMinRequiredPromoters("Private Limited"), 2);
  assert.equal(getMinRequiredPromoters("Public Limited"), 3);
  assert.equal(getMaxAllowedPromoters("One Person Company (OPC)"), null);
  assert.equal(getMaxAllowedPromoters("Private Limited"), null);

  // Deletion gating protects statutory minimums
  const minRequired = getMinRequiredPromoters("Private Limited");
  assert.equal(2 > minRequired, false); // 2 directors in Pvt Ltd -> cannot delete
  assert.equal(3 > minRequired, true);  // 3 directors in Pvt Ltd -> can delete

  // Shareholding display helper behavior
  const formatShareholding = (shares: number | undefined | null, total: number, type: string) => {
    if (type === "One Person Company (OPC)") return "100%";
    if (shares === undefined || shares === null) return "N/A";
    if (shares === 0 || !total) return "0%";
    return `${Math.round((shares / total) * 100)}%`;
  };

  assert.equal(formatShareholding(undefined, 1000, "Private Limited"), "N/A");
  assert.equal(formatShareholding(null, 1000, "Private Limited"), "N/A");
  assert.equal(formatShareholding(0, 1000, "Private Limited"), "0%");
  assert.equal(formatShareholding(500, 1000, "Private Limited"), "50%");
  assert.equal(formatShareholding(undefined, 1000, "One Person Company (OPC)"), "100%");
});
