import { validatePincode } from "@/shared/validators/indianTaxValidators";
import { validateGstinFull } from "@/modules/gst/utils/gstValidation";
import { parseDDMMYYYY } from "@/shared/formatters/dateFormatter";
import { containsEmoji } from "@/shared/utils/emojiFilter";
import type {
  BusinessLoanFormData,
  BusinessLoanErrors,
} from "../types/businessLoan.types";
import {
  BUSINESS_ACTIVITY_OPTIONS,
  BUSINESS_CONSTITUTION_OPTIONS,
  BUSINESS_LOAN_PURPOSE_OPTIONS,
  WORKING_CAPITAL_PURPOSE_OPTIONS,
} from "../types/businessLoan.types";
import {
  DECIMAL_AMOUNT_FORMAT_MESSAGE,
  MAX_AMOUNT_MESSAGE,
  isAboveMaxAmount,
  isAboveLimit,
  MAX_LOAN_AMOUNT,
  MAX_LOAN_AMOUNT_MESSAGE,
  parseDecimalAmount,
  parseWholeRupeeAmount,
} from "../../utils/moneyInput";
import {
  DESCRIPTION_PUNCTUATION,
  SHORT_TEXT_PUNCTUATION,
  describeFreeTextProblem,
} from "../../utils/textInput";

/** Maximum lengths of free-text business fields; used by the inputs and the validator. */
export const BUSINESS_TEXT_LIMITS = {
  name: 100,
  other: 60,
  address: 200,
  description: 300,
} as const;

export const UDYAM_REGEX = /^UDYAM-[A-Z]{2}-\d{2}-\d{7}$/i;

export function isProjectCostRequired(purpose: string): boolean {
  return (
    purpose === "Equipment Purchase" ||
    purpose === "Renovation" ||
    purpose === "Business Setup"
  );
}

export function parseRawAmount(val: string): number {
  return parseDecimalAmount(val) ?? Number.NaN;
}

export function validateBusinessEstablishmentDate(dateStr: string): boolean {
  // Any real DD-MM-YYYY date from 1900 up to today (parseDDMMYYYY enforces 1900+).
  const date = parseDDMMYYYY(dateStr);
  if (!date) return false;
  const today = new Date();
  today.setHours(23, 59, 59, 999);
  return date <= today;
}

export function validateBusinessLoanForm(data: BusinessLoanFormData): {
  isValid: boolean;
  errors: BusinessLoanErrors;
} {
  const errors: BusinessLoanErrors = {};
  const { businessProfile, loanType, businessLoan, workingCapital } = data;

  // 1. Common Business Profile Validation
  if (!businessProfile.businessName?.trim()) {
    errors.businessName = "Business / Trade Name is required";
  } else if (containsEmoji(businessProfile.businessName)) {
    errors.businessName = "Business name cannot contain emojis";
  } else if (!/[\p{L}\p{N}]/u.test(businessProfile.businessName)) {
    errors.businessName = "Enter a valid business name";
  } else if (/\s{2,}/.test(businessProfile.businessName.trim())) {
    errors.businessName = "Business name cannot contain consecutive spaces";
  } else if (businessProfile.businessName.trim().length < 3) {
    errors.businessName = "Business name must be at least 3 characters";
  } else if (businessProfile.businessName.trim().length > BUSINESS_TEXT_LIMITS.name) {
    errors.businessName = `Business name can be up to ${BUSINESS_TEXT_LIMITS.name} characters`;
  }

  if (!(BUSINESS_CONSTITUTION_OPTIONS as readonly string[]).includes(businessProfile.constitution)) {
    errors.constitution = "Please select a business constitution";
  } else if (businessProfile.constitution === "Other") {
    const problem = describeFreeTextProblem(businessProfile.constitutionOther, {
      label: "Constitution",
      requiredMessage: "Please specify constitution",
      min: 2,
      max: BUSINESS_TEXT_LIMITS.other,
      punctuation: SHORT_TEXT_PUNCTUATION,
    });
    if (problem) errors.constitutionOther = problem;
  }

  if (!(BUSINESS_ACTIVITY_OPTIONS as readonly string[]).includes(businessProfile.businessActivity)) {
    errors.businessActivity = "Please select primary business activity";
  } else if (businessProfile.businessActivity === "Other") {
    const problem = describeFreeTextProblem(businessProfile.activityOther, {
      label: "Business activity",
      requiredMessage: "Please specify business activity",
      min: 2,
      max: BUSINESS_TEXT_LIMITS.other,
      punctuation: SHORT_TEXT_PUNCTUATION,
    });
    if (problem) errors.activityOther = problem;
  }

  if (!businessProfile.establishmentDate?.trim()) {
    errors.establishmentDate = "Establishment date is required";
  } else if (!validateBusinessEstablishmentDate(businessProfile.establishmentDate)) {
    errors.establishmentDate = "Enter a valid date in DD-MM-YYYY format (cannot be in future)";
  }

  if (!businessProfile.businessAddress?.trim()) {
    errors.businessAddress = "Business address is required";
  } else if (containsEmoji(businessProfile.businessAddress)) {
    errors.businessAddress = "Business address cannot contain emojis";
  } else if (!/[\p{L}\p{N}]/u.test(businessProfile.businessAddress.trim())) {
    errors.businessAddress = "Enter a valid business address";
  } else if (/\s{2,}/.test(businessProfile.businessAddress.trim())) {
    errors.businessAddress = "Business address cannot contain consecutive spaces";
  } else if (businessProfile.businessAddress.trim().length < 5) {
    errors.businessAddress = "Address must be at least 5 characters";
  } else if (businessProfile.businessAddress.trim().length > BUSINESS_TEXT_LIMITS.address) {
    errors.businessAddress = `Address can be up to ${BUSINESS_TEXT_LIMITS.address} characters`;
  }

  if (!businessProfile.pincode?.trim()) {
    errors.pincode = "PIN code is required";
  } else if (!validatePincode(businessProfile.pincode)) {
    errors.pincode = "Enter a valid 6-digit PIN code";
  }

  if (businessProfile.isGstRegistered) {
    if (!businessProfile.gstin?.trim()) {
      errors.gstin = "Enter GSTIN";
    } else {
      const gstinErr = validateGstinFull(businessProfile.gstin.trim());
      if (gstinErr) errors.gstin = gstinErr;
    }
  }

  if (
    businessProfile.udyamRegistration?.trim() &&
    !UDYAM_REGEX.test(businessProfile.udyamRegistration.trim())
  ) {
    errors.udyamRegistration = "Format must be UDYAM-XX-00-0000000";
  }

  // 2. Dynamic Loan Type Validation
  if (loanType === "business-loan") {
    // Rupees with up to 2 decimal places (paise), like the database column.
    const amountText = businessLoan.loanAmount ?? "";
    const amount = parseDecimalAmount(amountText);
    if (!amountText.trim()) {
      errors.businessLoanAmount = "Loan amount is required";
    } else if (isAboveLimit(amountText, MAX_LOAN_AMOUNT)) {
      errors.businessLoanAmount = MAX_LOAN_AMOUNT_MESSAGE;
    } else if (amount === null) {
      errors.businessLoanAmount = DECIMAL_AMOUNT_FORMAT_MESSAGE;
    } else if (amount <= 0) {
      errors.businessLoanAmount = "Loan amount must be greater than zero";
    } else if (amount < 25000) {
      errors.businessLoanAmount = "Minimum loan amount is ₹25,000";
    }

    if (!(BUSINESS_LOAN_PURPOSE_OPTIONS as readonly string[]).includes(businessLoan.purpose)) {
      errors.businessLoanPurpose = "Please select purpose of loan";
    } else if (businessLoan.purpose === "Other") {
      const problem = describeFreeTextProblem(businessLoan.purposeOther, {
        label: "Loan purpose",
        requiredMessage: "Please specify loan purpose",
        min: 3,
        max: BUSINESS_TEXT_LIMITS.other,
        punctuation: SHORT_TEXT_PUNCTUATION,
      });
      if (problem) errors.businessLoanPurposeOther = problem;
    }

    const descriptionProblem = describeFreeTextProblem(businessLoan.purposeDescription, {
      label: "Description",
      requiredMessage: "Brief purpose description is required",
      min: 5,
      max: BUSINESS_TEXT_LIMITS.description,
      punctuation: DESCRIPTION_PUNCTUATION,
    });
    if (descriptionProblem) errors.businessLoanDescription = descriptionProblem;

    if (isProjectCostRequired(businessLoan.purpose)) {
      const costText = businessLoan.projectCost ?? "";
      const projectCost = parseDecimalAmount(costText);
      if (!costText.trim()) {
        errors.businessLoanProjectCost = "Estimated project / equipment cost is required";
      } else if (isAboveMaxAmount(costText)) {
        errors.businessLoanProjectCost = MAX_AMOUNT_MESSAGE;
      } else if (projectCost === null) {
        errors.businessLoanProjectCost = DECIMAL_AMOUNT_FORMAT_MESSAGE;
      } else if (projectCost <= 0) {
        errors.businessLoanProjectCost = "Project cost must be greater than zero";
      }
    }
  } else if (loanType === "working-capital") {
    const amount = parseRawAmount(workingCapital.loanAmount);
    if (!workingCapital.loanAmount?.trim()) {
      errors.workingCapitalAmount = "Loan amount is required";
    } else if (isAboveLimit(workingCapital.loanAmount, MAX_LOAN_AMOUNT)) {
      errors.workingCapitalAmount = MAX_LOAN_AMOUNT_MESSAGE;
    } else if (!Number.isFinite(amount)) {
      errors.workingCapitalAmount = DECIMAL_AMOUNT_FORMAT_MESSAGE;
    } else if (amount <= 0) {
      errors.workingCapitalAmount = "Loan amount must be greater than zero";
    } else if (amount < 25000) {
      errors.workingCapitalAmount = "Minimum working capital amount is ₹25,000";
    }

    if (!(WORKING_CAPITAL_PURPOSE_OPTIONS as readonly string[]).includes(workingCapital.purpose)) {
      errors.workingCapitalPurpose = "Please select purpose of funds";
    } else if (workingCapital.purpose === "Other") {
      const problem = describeFreeTextProblem(workingCapital.purposeOther, {
        label: "Purpose of funds",
        requiredMessage: "Please specify purpose of funds",
        min: 3,
        max: BUSINESS_TEXT_LIMITS.other,
        punctuation: SHORT_TEXT_PUNCTUATION,
      });
      if (problem) errors.workingCapitalPurposeOther = problem;
    }

    const descriptionProblem = describeFreeTextProblem(workingCapital.purposeDescription, {
      label: "Description",
      requiredMessage: "Brief purpose description is required",
      min: 5,
      max: BUSINESS_TEXT_LIMITS.description,
      punctuation: DESCRIPTION_PUNCTUATION,
    });
    if (descriptionProblem) errors.workingCapitalDescription = descriptionProblem;

    const sales = parseRawAmount(workingCapital.monthlySales);
    if (!workingCapital.monthlySales?.trim()) {
      errors.monthlySales = "Average monthly sales is required";
    } else if (isAboveMaxAmount(workingCapital.monthlySales)) {
      errors.monthlySales = MAX_AMOUNT_MESSAGE;
    } else if (!Number.isFinite(sales)) {
      errors.monthlySales = DECIMAL_AMOUNT_FORMAT_MESSAGE;
    } else if (sales <= 0) {
      errors.monthlySales = "Monthly sales must be greater than zero";
    }

    const expenses = parseRawAmount(workingCapital.monthlyExpenses);
    if (!workingCapital.monthlyExpenses?.trim()) {
      errors.monthlyExpenses = "Average monthly expenses is required";
    } else if (isAboveMaxAmount(workingCapital.monthlyExpenses)) {
      errors.monthlyExpenses = MAX_AMOUNT_MESSAGE;
    } else if (!Number.isFinite(expenses)) {
      errors.monthlyExpenses = DECIMAL_AMOUNT_FORMAT_MESSAGE;
    } else if (expenses <= 0) {
      errors.monthlyExpenses = "Monthly expenses must be greater than zero";
    }
  }

  const isValid = Object.keys(errors).length === 0;
  return { isValid, errors };
}
