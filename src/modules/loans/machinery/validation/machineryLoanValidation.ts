import { loanAmountLimitProblem, decimalAmountProblem, parseDecimalAmount } from "../../utils/moneyInput";
import { describeNoEmojiText } from "../../utils/textInput";
import {
  MACHINERY_CONDITION_OPTIONS,
  MACHINERY_PURCHASE_TYPE_OPTIONS,
  MACHINERY_TYPE_OPTIONS,
  type MachineryLoanErrors,
  type MachineryLoanFormData,
  type MachineryMoneyField,
} from "../types/machinery.types";

/**
 * Smallest requested loan / machinery cost accepted. The app has always raised anything lower
 * to this value before sending (machineryLoanApiService), so it is the effective minimum.
 * The largest amount is the backend column limit (see MAX_AMOUNT_MESSAGE).
 */
export const MACHINERY_MIN_AMOUNT = 10000;
export const MACHINERY_MIN_AMOUNT_MESSAGE = `Minimum amount is ₹${MACHINERY_MIN_AMOUNT.toLocaleString("en-IN")}`;
export const MACHINERY_NAME_MAX_LENGTH = 100;
export const MACHINERY_OTHER_TYPE_MAX_LENGTH = 80;
export const MACHINERY_OTHER_SUPPLIER_MAX_LENGTH = 80;
export const MACHINERY_DEALER_MAX_LENGTH = 100;

function amountError(
  value: string,
  field: MachineryMoneyField,
  malformedFields: Partial<Record<MachineryMoneyField, boolean>> = {}
): string | undefined {
  const problem = decimalAmountProblem(value, {
    malformed: malformedFields[field],
    emptyMessage: "Enter an amount",
    zeroMessage: "Enter a valid amount greater than zero",
  });
  if (problem) return problem;
  if ((parseDecimalAmount(value) ?? 0) < MACHINERY_MIN_AMOUNT) return MACHINERY_MIN_AMOUNT_MESSAGE;
  return undefined;
}

function textError(
  value: string,
  label: string,
  maxLength: number
): string | undefined {
  const cleanLabel = label.replace(/^the\s+/i, "");
  return (
    describeNoEmojiText(value, {
      label: `${cleanLabel.charAt(0).toUpperCase()}${cleanLabel.slice(1)}`,
      requiredMessage: `Enter ${label}`,
      invalidMessage: `Enter a valid ${label}`,
      min: 2,
      max: maxLength,
    }) ?? undefined
  );
}

export function validateMachineryLoanForm(
  data: MachineryLoanFormData,
  malformedMoneyFields: Partial<Record<MachineryMoneyField, boolean>> = {}
): { isValid: boolean; errors: MachineryLoanErrors } {
  const errors: MachineryLoanErrors = {};

  const loanAmountErr =
    loanAmountLimitProblem(data.requestedLoanAmount) ??
    amountError(data.requestedLoanAmount, "requestedLoanAmount", malformedMoneyFields);
  if (loanAmountErr) {
    errors.requestedLoanAmount = loanAmountErr;
  }

  if (
    !(MACHINERY_TYPE_OPTIONS as readonly string[]).includes(data.machineryType)
  ) {
    errors.machineryType = "Please select the machinery type";
  } else if (data.machineryType === "Other") {
    const otherTypeErr = textError(
      data.machineryTypeOther,
      "the machinery type specification",
      MACHINERY_OTHER_TYPE_MAX_LENGTH
    );
    if (otherTypeErr) errors.machineryTypeOther = otherTypeErr;
  }

  const nameErr = textError(
    data.machineryName,
    "the machinery name / description",
    MACHINERY_NAME_MAX_LENGTH
  );
  if (nameErr) errors.machineryName = nameErr;

  if (
    !(MACHINERY_CONDITION_OPTIONS as readonly string[]).includes(
      data.machineryCondition
    )
  ) {
    errors.machineryCondition = "Please select the machinery condition";
  }

  if (
    !(MACHINERY_PURCHASE_TYPE_OPTIONS as readonly string[]).includes(
      data.purchaseType
    )
  ) {
    errors.purchaseType = "Please select the machinery purchase type";
  } else if (data.purchaseType === "Other Supplier") {
    const otherSupplierErr = textError(
      data.purchaseTypeOther,
      "the supplier type specification",
      MACHINERY_OTHER_SUPPLIER_MAX_LENGTH
    );
    if (otherSupplierErr) errors.purchaseTypeOther = otherSupplierErr;
  }

  const costErr = amountError(
    data.approximateMachineryCost,
    "approximateMachineryCost",
    malformedMoneyFields
  );
  if (costErr) {
    errors.approximateMachineryCost = costErr;
  }

  if (data.dealerName) {
    const dealerErr = describeNoEmojiText(data.dealerName, {
      label: "Dealer name",
      requiredMessage: "Enter dealer name",
      invalidMessage: "Enter a valid dealer name",
      max: MACHINERY_DEALER_MAX_LENGTH,
      optional: true,
    });
    if (dealerErr) {
      errors.dealerName = dealerErr;
    }
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}
