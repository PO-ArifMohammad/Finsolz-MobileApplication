import { containsEmoji } from "@/shared/utils/emojiFilter";
import { decimalAmountProblem, loanAmountLimitProblem } from "../../utils/moneyInput";
import { describeNoEmojiText } from "../../utils/textInput";
import {
  APPLICANT_TYPE_OPTIONS,
  COMPANY_CONSTITUTION_OPTIONS,
  FUNDING_PURPOSE_OPTIONS,
  FUNDING_TIMELINE_OPTIONS,
  PROJECT_CATEGORY_OPTIONS,
  PROJECT_STAGE_OPTIONS,
  PROJECT_STATUS_OPTIONS,
  type ProjectFinanceErrors,
  type ProjectFinanceFormData,
} from "../types/projectFinance.types";

export const PROJECT_NAME_MAX_LENGTH = 100;
export const PROJECT_OTHER_MAX_LENGTH = 80;
export const PROJECT_LOCATION_MAX_LENGTH = 100;
export const PROJECT_DESCRIPTION_MIN_LENGTH = 10;
export const PROJECT_DESCRIPTION_MAX_LENGTH = 1000;
export const FUND_UTILIZATION_MAX_LENGTH = 500;
export const COMPANY_NAME_MAX_LENGTH = 100;
export const COMPANY_REGISTRATION_MAX_LENGTH = 30;

const REGISTRATION_REGEX = /^[A-Za-z0-9]+$/;

/** Whole rupees from a stored amount ("10,00,000" or "1000000"), or null when malformed. */
export function parseRupees(value: string): number | null {
  const raw = (value ?? "").trim().replace(/^₹\s*/, "");
  if (!/^(\d{1,3}(,\d{2})*(,\d{3})?|\d+)(\.\d{1,2})?$/.test(raw)) return null;
  const amount = Number(raw.replace(/,/g, ""));
  return Number.isFinite(amount) ? amount : null;
}

function amountError(value: string, allowZero = false): string | undefined {
  const problem = decimalAmountProblem(value, { emptyMessage: "Enter an amount" });
  if (!problem) return undefined;
  // Own investment may be zero: only the "greater than zero" complaint is waived.
  if (allowZero && (parseRupees(value) === 0)) return undefined;
  return problem;
}

function textError(
  value: string,
  label: string,
  maxLength: number,
  minLength = 2
): string | undefined {
  const cleanLabel = label.replace(/^the\s+/i, "");
  return (
    describeNoEmojiText(value, {
      label: `${cleanLabel[0].toUpperCase()}${cleanLabel.slice(1)}`,
      requiredMessage: `Enter ${label}`,
      invalidMessage: `Enter a valid ${label}`,
      min: minLength,
      max: maxLength,
    }) ?? undefined
  );
}

const isOption = (options: readonly string[], value: string): boolean =>
  options.includes(value);

export function validateProjectFinanceForm(data: ProjectFinanceFormData): {
  isValid: boolean;
  errors: ProjectFinanceErrors;
} {
  const errors: ProjectFinanceErrors = {};

  // Project details
  const nameErr = textError(data.projectName, "the project name", PROJECT_NAME_MAX_LENGTH);
  if (nameErr) errors.projectName = nameErr;

  if (!isOption(PROJECT_CATEGORY_OPTIONS, data.projectCategory)) {
    errors.projectCategory = "Please select the project category";
  } else if (data.projectCategory === "Other") {
    const otherErr = textError(
      data.projectCategoryOther,
      "the project category",
      PROJECT_OTHER_MAX_LENGTH
    );
    if (otherErr) errors.projectCategoryOther = otherErr;
  }

  const descErr = textError(
    data.projectDescription,
    "the project description",
    PROJECT_DESCRIPTION_MAX_LENGTH,
    PROJECT_DESCRIPTION_MIN_LENGTH
  );
  if (descErr) errors.projectDescription = descErr;

  if (data.projectStatus === "") {
    errors.projectStatus = "Please select whether the project is new or ongoing";
  } else if (!isOption(PROJECT_STATUS_OPTIONS, data.projectStatus)) {
    errors.projectStatus = "Please select a valid project status";
  } else if (
    !isOption(PROJECT_STAGE_OPTIONS[data.projectStatus], data.projectStage)
  ) {
    errors.projectStage = "Please select the current project stage";
  }

  const locationErr = textError(
    data.projectLocation,
    "the project location",
    PROJECT_LOCATION_MAX_LENGTH
  );
  if (locationErr) errors.projectLocation = locationErr;

  // Funding requirements
  const costErr = amountError(data.totalProjectCost);
  if (costErr) errors.totalProjectCost = costErr;

  const fundingErr =
    loanAmountLimitProblem(data.requiredFundingAmount) ?? amountError(data.requiredFundingAmount);
  if (fundingErr) errors.requiredFundingAmount = fundingErr;

  const ownErr = amountError(data.ownInvestment, true);
  if (ownErr) errors.ownInvestment = ownErr;

  const totalCost = parseRupees(data.totalProjectCost);
  const funding = parseRupees(data.requiredFundingAmount);
  const own = parseRupees(data.ownInvestment);
  if (!errors.totalProjectCost && !errors.requiredFundingAmount && totalCost !== null && funding !== null && funding > totalCost) {
    errors.requiredFundingAmount = "Required funding cannot exceed the total project cost";
  }
  if (!errors.totalProjectCost && !errors.ownInvestment && totalCost !== null && own !== null && own > totalCost) {
    errors.ownInvestment = "Your investment cannot exceed the total project cost";
  }

  if (!isOption(FUNDING_PURPOSE_OPTIONS, data.fundingPurpose)) {
    errors.fundingPurpose = "Please select the purpose of funding";
  } else if (data.fundingPurpose === "Other") {
    const otherErr = textError(
      data.fundingPurposeOther,
      "the purpose of funding",
      PROJECT_OTHER_MAX_LENGTH
    );
    if (otherErr) errors.fundingPurposeOther = otherErr;
  }

  const utilizationErr = textError(
    data.fundUtilization,
    "how the funds will be used",
    FUND_UTILIZATION_MAX_LENGTH,
    5
  );
  if (utilizationErr) errors.fundUtilization = utilizationErr;

  if (!isOption(FUNDING_TIMELINE_OPTIONS, data.fundingTimeline)) {
    errors.fundingTimeline = "Please select the expected funding timeline";
  }

  // Applicant details
  if (!isOption(APPLICANT_TYPE_OPTIONS, data.applicantType)) {
    errors.applicantType = "Please select whether you are an individual or a business";
  } else if (data.applicantType === "Business") {
    const companyErr = textError(
      data.companyName,
      "the business / company name",
      COMPANY_NAME_MAX_LENGTH
    );
    if (companyErr) errors.companyName = companyErr;

    if (!isOption(COMPANY_CONSTITUTION_OPTIONS, data.companyConstitution)) {
      errors.companyConstitution = "Please select the business constitution";
    }

    const registration = (data.companyRegistrationNumber ?? "").trim();
    if (registration) {
      if (containsEmoji(registration)) {
        errors.companyRegistrationNumber = "Registration number cannot contain emojis";
      } else if (registration.length > COMPANY_REGISTRATION_MAX_LENGTH) {
        errors.companyRegistrationNumber = `Registration number can be up to ${COMPANY_REGISTRATION_MAX_LENGTH} characters`;
      } else if (!REGISTRATION_REGEX.test(registration)) {
        errors.companyRegistrationNumber = "Use letters and numbers only";
      }
    }
  }

  return { isValid: Object.keys(errors).length === 0, errors };
}
