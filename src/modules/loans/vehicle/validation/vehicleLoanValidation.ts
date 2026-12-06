import { loanAmountLimitProblem, decimalAmountProblem } from "../../utils/moneyInput";
import { INDIAN_STATES_AND_UTS } from "@/components/screens/create-profile/types";
import { describeNoEmojiText } from "../../utils/textInput";
import {
  VEHICLE_CATEGORY_OPTIONS,
  VEHICLE_CONDITION_OPTIONS,
  VEHICLE_DEALER_OPTIONS,
  VEHICLE_PURCHASE_TIMELINE_OPTIONS,
  type VehicleLoanErrors,
  type VehicleLoanFormData,
  type VehicleMoneyField,
} from "../types/vehicleLoan.types";

export const VEHICLE_MAKE_MAX_LENGTH = 80;
export const VEHICLE_MODEL_MAX_LENGTH = 80;
export const VEHICLE_OTHER_MAX_LENGTH = 60;
export const VEHICLE_DEALER_MAX_LENGTH = 100;

function amountError(
  value: string,
  field: VehicleMoneyField,
  malformedFields: Partial<Record<VehicleMoneyField, boolean>> = {}
): string | undefined {
  return (
    decimalAmountProblem(value, {
      malformed: malformedFields[field],
      emptyMessage: "Enter an amount",
      zeroMessage: "Enter a valid amount greater than zero",
    }) ?? undefined
  );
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

export function validateVehicleLoanForm(
  data: VehicleLoanFormData,
  malformedMoneyFields: Partial<Record<VehicleMoneyField, boolean>> = {}
): { isValid: boolean; errors: VehicleLoanErrors } {
  const errors: VehicleLoanErrors = {};
  const requestedAmountError =
    loanAmountLimitProblem(data.requestedLoanAmount) ??
    amountError(data.requestedLoanAmount, "requestedLoanAmount", malformedMoneyFields);
  if (requestedAmountError) {
    errors.requestedLoanAmount = requestedAmountError;
  }

  if (
    !(VEHICLE_CONDITION_OPTIONS as readonly string[]).includes(
      data.vehicleCondition
    )
  ) {
    errors.vehicleCondition = "Please select the vehicle condition";
  }

  if (
    !(VEHICLE_CATEGORY_OPTIONS as readonly string[]).includes(
      data.vehicleCategory
    )
  ) {
    errors.vehicleCategory = "Please select the vehicle category";
  } else if (data.vehicleCategory === "Other") {
    const otherError = textError(
      data.vehicleCategoryOther,
      "the vehicle category",
      VEHICLE_OTHER_MAX_LENGTH
    );
    if (otherError) errors.vehicleCategoryOther = otherError;
  }

  const makeError = textError(data.make, "the vehicle make / brand", VEHICLE_MAKE_MAX_LENGTH);
  if (makeError) errors.make = makeError;

  const modelError = textError(data.model, "the vehicle model", VEHICLE_MODEL_MAX_LENGTH);
  if (modelError) errors.model = modelError;

  const priceError = amountError(
    data.approximateVehiclePrice,
    "approximateVehiclePrice",
    malformedMoneyFields
  );
  if (priceError) errors.approximateVehiclePrice = priceError;

  if (
    !(VEHICLE_DEALER_OPTIONS as readonly string[]).includes(data.dealerSelected)
  ) {
    errors.dealerSelected = "Please select whether a dealer is selected";
  } else if (data.dealerSelected === "Yes") {
    const dealerError = textError(
      data.dealerName,
      "the dealer name",
      VEHICLE_DEALER_MAX_LENGTH
    );
    if (dealerError) errors.dealerName = dealerError;
  }

  if (
    !(VEHICLE_PURCHASE_TIMELINE_OPTIONS as readonly string[]).includes(
      data.purchaseTimeline
    )
  ) {
    errors.purchaseTimeline = "Please select a purchase timeline";
  }

  if (!(INDIAN_STATES_AND_UTS as readonly string[]).includes(data.registrationState)) {
    errors.registrationState = "Please select the registration state";
  }

  return { isValid: Object.keys(errors).length === 0, errors };
}
