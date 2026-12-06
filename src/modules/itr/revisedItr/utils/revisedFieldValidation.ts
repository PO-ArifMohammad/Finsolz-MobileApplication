import { RevisedFormFields, RevisionReasonId } from "../types/revisedItr.types";
import { formatIndianAmount, parsePaise } from "@/shared/formatters/currencyFormatter";

export type RevisedFieldType = "monetary" | "bank_account" | "ifsc";

export interface RevisedFieldValidationConfig {
  field: keyof RevisedFormFields;
  label: string;
  type: RevisedFieldType;
  required?: boolean;
  maxAmount?: number;
  minAmount?: number;
  allowDecimals?: boolean;
  maxDecimals?: number;
  minLength?: number;
  maxLength?: number;
  regex?: RegExp;
}

export const REVISED_FIELD_RULES: Record<
  RevisionReasonId | string,
  Partial<Record<keyof RevisedFormFields, RevisedFieldValidationConfig>>
> = {
  missed_income: {
    salaryBusinessIncome: {
      field: "salaryBusinessIncome",
      label: "Salary / Business income",
      type: "monetary",
      required: true,
      maxAmount: 100000000, // ₹10 Crores
      allowDecimals: true,
      maxDecimals: 2,
    },
    taxableIncome: {
      field: "taxableIncome",
      label: "Taxable income",
      type: "monetary",
      required: true,
      maxAmount: 100000000, // ₹10 Crores
      allowDecimals: true,
      maxDecimals: 2,
    },
    otherIncome: {
      field: "otherIncome",
      label: "Other income",
      type: "monetary",
      required: true,
      maxAmount: 50000000, // ₹5 Crores
      allowDecimals: true,
      maxDecimals: 2,
    },
  },
  wrong_deduction: {
    sec80c: {
      field: "sec80c",
      label: "Section 80C deduction",
      type: "monetary",
      required: true,
      maxAmount: 150000, // ₹1,50,000
      allowDecimals: true,
      maxDecimals: 2,
    },
    sec80d: {
      field: "sec80d",
      label: "Section 80D deduction",
      type: "monetary",
      required: true,
      maxAmount: 100000, // ₹1,00,000
      allowDecimals: true,
      maxDecimals: 2,
    },
    homeLoanInterest: {
      field: "homeLoanInterest",
      label: "Home loan interest deduction",
      type: "monetary",
      required: true,
      maxAmount: 200000, // ₹2,00,000
      allowDecimals: true,
      maxDecimals: 2,
    },
    taxableIncome: {
      field: "taxableIncome",
      label: "Taxable income",
      type: "monetary",
      required: true,
      maxAmount: 100000000, // ₹10 Crores
      allowDecimals: true,
      maxDecimals: 2,
    },
  },
  incorrect_bank: {
    bankAccount: {
      field: "bankAccount",
      label: "Bank account for refund",
      type: "bank_account",
      required: true,
      minLength: 9,
      maxLength: 18,
    },
    ifsc: {
      field: "ifsc",
      label: "IFSC Code",
      type: "ifsc",
      required: true,
      maxLength: 11,
      regex: /^[A-Z]{4}0[A-Z0-9]{6}$/,
    },
  },
  other: {
    salaryBusinessIncome: {
      field: "salaryBusinessIncome",
      label: "Salary / Business income",
      type: "monetary",
      required: true,
      maxAmount: 100000000,
      allowDecimals: true,
      maxDecimals: 2,
    },
    otherIncome: {
      field: "otherIncome",
      label: "Other income",
      type: "monetary",
      required: true,
      maxAmount: 50000000,
      allowDecimals: true,
      maxDecimals: 2,
    },
    sec80c: {
      field: "sec80c",
      label: "Section 80C deduction",
      type: "monetary",
      required: true,
      maxAmount: 150000,
      allowDecimals: true,
      maxDecimals: 2,
    },
    sec80d: {
      field: "sec80d",
      label: "Section 80D deduction",
      type: "monetary",
      required: true,
      maxAmount: 100000,
      allowDecimals: true,
      maxDecimals: 2,
    },
    homeLoanInterest: {
      field: "homeLoanInterest",
      label: "Home loan interest deduction",
      type: "monetary",
      required: true,
      maxAmount: 200000,
      allowDecimals: true,
      maxDecimals: 2,
    },
    taxableIncome: {
      field: "taxableIncome",
      label: "Taxable income",
      type: "monetary",
      required: true,
      maxAmount: 100000000,
      allowDecimals: true,
      maxDecimals: 2,
    },
    bankAccount: {
      field: "bankAccount",
      label: "Bank account for refund",
      type: "bank_account",
      required: true,
      minLength: 9,
      maxLength: 18,
    },
    ifsc: {
      field: "ifsc",
      label: "IFSC Code",
      type: "ifsc",
      required: true,
      maxLength: 11,
      regex: /^[A-Z]{4}0[A-Z0-9]{6}$/,
    },
  },
};

export const validateSingleField = (
  field: keyof RevisedFormFields,
  value: string,
  reason: RevisionReasonId | string = "missed_income"
): string | undefined => {
  const reasonRules = REVISED_FIELD_RULES[reason] || REVISED_FIELD_RULES.missed_income;
  const config = reasonRules[field];
  if (!config) return undefined;

  const val = (value || "").trim();

  if (config.required && !val) {
    return `${config.label} is required.`;
  }

  if (!val) {
    return undefined;
  }

  if (config.type === "monetary") {
    const raw = val.replace(/,/g, "");
    const paise = parsePaise(raw);
    if (paise === null || isNaN(paise) || paise < 0) {
      if (field === "salaryBusinessIncome") return "Please enter a valid income amount.";
      if (field === "otherIncome") return "Please enter a valid other income amount.";
      if (field === "taxableIncome") return "Please enter a valid taxable income amount.";
      return `Please enter a valid ${config.label.toLowerCase()} amount.`;
    }

    if (raw.includes(".")) {
      const parts = raw.split(".");
      const frac = parts[1] || "";
      if (frac.length > (config.maxDecimals ?? 2)) {
        return `${config.label} cannot have more than ${config.maxDecimals ?? 2} decimal places.`;
      }
    }

    if (config.maxAmount !== undefined) {
      const maxPaise = Math.round(config.maxAmount * 100);
      if (paise > maxPaise) {
        return `${config.label} cannot exceed ₹${formatIndianAmount(config.maxAmount)}.`;
      }
    }

    if (config.minAmount !== undefined) {
      const minPaise = Math.round(config.minAmount * 100);
      if (paise < minPaise) {
        return `${config.label} cannot be less than ₹${formatIndianAmount(config.minAmount)}.`;
      }
    }
  }

  if (config.type === "bank_account") {
    if (!/^[0-9]+$/.test(val)) return "Bank account must contain digits only.";
    if (/^0+$/.test(val)) return "Bank account cannot be all zeros.";
    const minL = config.minLength ?? 9;
    const maxL = config.maxLength ?? 18;
    if (val.length < minL || val.length > maxL) {
      return `Bank account number must be between ${minL} and ${maxL} digits.`;
    }
  }

  if (config.type === "ifsc") {
    const cleanIfsc = val.toUpperCase();
    if (cleanIfsc.length !== 11 || (config.regex && !config.regex.test(cleanIfsc))) {
      return "Enter valid 11-character IFSC code (e.g. SBIN0001234).";
    }
  }

  return undefined;
};

export const validateAllRevisedFields = (
  form: Partial<RevisedFormFields>,
  reason: RevisionReasonId | string
): Partial<Record<keyof RevisedFormFields, string>> => {
  const errors: Partial<Record<keyof RevisedFormFields, string>> = {};
  const reasonRules = REVISED_FIELD_RULES[reason] || REVISED_FIELD_RULES.missed_income;

  for (const key of Object.keys(reasonRules) as (keyof RevisedFormFields)[]) {
    const err = validateSingleField(key, form[key] || "", reason);
    if (err) {
      errors[key] = err;
    }
  }

  if (reason === "wrong_deduction") {
    const hasAnyDeduction =
      Boolean((form.sec80c || "").trim()) ||
      Boolean((form.sec80d || "").trim()) ||
      Boolean((form.homeLoanInterest || "").trim());
    if (!hasAnyDeduction) {
      errors.sec80c = "Please enter at least one deduction to revise.";
    }
  }

  return errors;
};

export interface IsolatedRevisedDetailsPayload {
  revisedItrId?: string;
  salaryBusinessIncome: string | null;
  otherIncome: string | null;
  deduction80C: string | null;
  deduction80D: string | null;
  homeLoanInterest: string | null;
  taxableIncome: string | null;
  bankAccountForRefund: string | null;
  ifscCode: string | null;
}

/**
 * Builds an isolated backend payload based on the selected revision reason.
 * Unrelated fields are explicitly set to null so database columns are cleared
 * when a user updates their revision reason.
 */
export const buildIsolatedPayload = (
  reason: string,
  form: Partial<RevisedFormFields>,
  revisedItrId?: string
): IsolatedRevisedDetailsPayload => {
  const cleanReason = String(reason || "").trim().toLowerCase();

  if (cleanReason === "missed_income") {
    return {
      revisedItrId,
      salaryBusinessIncome: form.salaryBusinessIncome?.trim() || "0",
      otherIncome: form.otherIncome?.trim() || "0",
      taxableIncome: form.taxableIncome?.trim() || "0",
      deduction80C: null,
      deduction80D: null,
      homeLoanInterest: null,
      bankAccountForRefund: null,
      ifscCode: null,
    };
  }

  if (cleanReason === "wrong_deduction") {
    return {
      revisedItrId,
      salaryBusinessIncome: null,
      otherIncome: null,
      deduction80C: form.sec80c?.trim() || "0",
      deduction80D: form.sec80d?.trim() || "0",
      homeLoanInterest: form.homeLoanInterest?.trim() || "0",
      taxableIncome: form.taxableIncome?.trim() || "0",
      bankAccountForRefund: null,
      ifscCode: null,
    };
  }

  if (cleanReason === "incorrect_bank") {
    return {
      revisedItrId,
      salaryBusinessIncome: null,
      otherIncome: null,
      deduction80C: null,
      deduction80D: null,
      homeLoanInterest: null,
      taxableIncome: null,
      bankAccountForRefund: form.bankAccount?.trim() || null,
      ifscCode: form.ifsc?.trim() || null,
    };
  }

  // "other"
  return {
    revisedItrId,
    salaryBusinessIncome: form.salaryBusinessIncome?.trim() || null,
    otherIncome: form.otherIncome?.trim() || null,
    deduction80C: form.sec80c?.trim() || null,
    deduction80D: form.sec80d?.trim() || null,
    homeLoanInterest: form.homeLoanInterest?.trim() || null,
    taxableIncome: form.taxableIncome?.trim() || null,
    bankAccountForRefund: form.bankAccount?.trim() || null,
    ifscCode: form.ifsc?.trim() || null,
  };
};

