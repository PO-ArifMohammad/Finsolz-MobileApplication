import React from "react";
import { ErrorAnchor } from "@/shared/components/FormErrorScroll";
import { BUSINESS_TEXT_LIMITS } from "../../validation/businessLoanValidation";
import {
  formatDecimalMoneyDisplay,
  normalizeDecimalMoneyInput,
} from "@/modules/loans/utils/moneyInput";
import {
  DESCRIPTION_PUNCTUATION,
  SHORT_TEXT_PUNCTUATION,
  sanitizeFreeText,
} from "@/modules/loans/utils/textInput";
import { View, Text } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Dropdown } from "@/shared/components/Dropdown";
import { EmojiFreeTextInput } from "@/shared/components/Input";
import { removeEmoji } from "@/shared/utils/emojiFilter";
import {
  formatCurrencyINR,
} from "@/shared/formatters/currencyFormatter";
import { WORKING_CAPITAL_PURPOSE_OPTIONS } from "../../types/businessLoan.types";
import type {
  WorkingCapitalDetails,
  BusinessLoanErrors,
  WorkingCapitalPurpose,
} from "../../types/businessLoan.types";
import { styles } from "./DynamicWorkingCapitalSection.styles";

interface DynamicWorkingCapitalSectionProps {
  data: WorkingCapitalDetails;
  errors: BusinessLoanErrors;
  /** Called when a field loses focus, with the key of its error, to validate it right away. */
  onBlurField?: (errorKey: string) => void;
  onChangeField: <K extends keyof WorkingCapitalDetails>(
    field: K,
    value: WorkingCapitalDetails[K]
  ) => void;
}

export const DynamicWorkingCapitalSection: React.FC<
  DynamicWorkingCapitalSectionProps
> = ({ data, errors, onChangeField, onBlurField }) => {
  const handleAmountChange = (text: string) => {
    const raw = normalizeDecimalMoneyInput(removeEmoji(text));
    onChangeField("loanAmount", raw);
  };

  const handleSalesChange = (text: string) => {
    const raw = normalizeDecimalMoneyInput(removeEmoji(text));
    onChangeField("monthlySales", raw);
  };

  const handleExpensesChange = (text: string) => {
    const raw = normalizeDecimalMoneyInput(removeEmoji(text));
    onChangeField("monthlyExpenses", raw);
  };

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.iconBox}>
          <Ionicons name="repeat-outline" size={18} color="#083B75" />
        </View>
        <Text style={styles.title}>Working Capital Facility Details</Text>
      </View>
      <Text style={styles.subtitle}>
        Operating cash flow requirements and monthly financial metrics
      </Text>

      {/* Facility Amount */}
      <ErrorAnchor name="workingCapitalAmount" style={styles.fieldWrapper}>
        <Text style={styles.fieldLabel}>
          Working Capital Limit Required <Text style={styles.requiredStar}>*</Text>
        </Text>
        <View
          style={[
            styles.inputRow,
            errors.workingCapitalAmount && styles.inputRowError,
          ]}
        >
          <Text style={styles.currencyPrefix}>₹</Text>
          <EmojiFreeTextInput
            style={styles.currencyInput}
            value={formatDecimalMoneyDisplay(data.loanAmount)}
            onChangeText={handleAmountChange}
            onBlur={() => onBlurField?.("workingCapitalAmount")}
            placeholder="e.g. 5,00,000"
            placeholderTextColor="#94A3B8"
            keyboardType="decimal-pad"
            maxLength={22}
          />
        </View>
        {errors.workingCapitalAmount ? (
          <Text style={styles.errorText}>{errors.workingCapitalAmount}</Text>
        ) : (
          <Text style={styles.helperText}>
            {data.loanAmount
              ? `Revolving limit: ${formatCurrencyINR(data.loanAmount)}`
              : "Overdraft / Cash credit limit required"}
          </Text>
        )}
      </ErrorAnchor>

      {/* Purpose of Funds */}
      <ErrorAnchor name="workingCapitalPurpose" style={styles.fieldWrapper}>
        <Dropdown
          label="Purpose of Funds"
          required
          options={[...WORKING_CAPITAL_PURPOSE_OPTIONS]}
          value={data.purpose}
          onSelect={(val) => onChangeField("purpose", val as WorkingCapitalPurpose)}
          placeholder="Select working capital requirement"
          error={errors.workingCapitalPurpose}
        />
      </ErrorAnchor>

      {/* Conditional Other Purpose */}
      {data.purpose === "Other" && (
        <ErrorAnchor name="workingCapitalPurposeOther" style={styles.fieldWrapper}>
          <Text style={styles.fieldLabel}>
            Specify Purpose of Funds <Text style={styles.requiredStar}>*</Text>
          </Text>
          <EmojiFreeTextInput
            style={[
              styles.standardInput,
              errors.workingCapitalPurposeOther && styles.standardInputError,
            ]}
            value={data.purposeOther}
            onChangeText={(val) =>
              onChangeField("purposeOther", sanitizeFreeText(val, SHORT_TEXT_PUNCTUATION))
            }
            onBlur={() => onBlurField?.("workingCapitalPurposeOther")}
            maxLength={BUSINESS_TEXT_LIMITS.other}
            placeholder="e.g. Bulk discount procurement"
            placeholderTextColor="#94A3B8"
          />
          {errors.workingCapitalPurposeOther ? (
            <Text style={styles.errorText}>
              {errors.workingCapitalPurposeOther}
            </Text>
          ) : null}
        </ErrorAnchor>
      )}

      {/* Brief Purpose Description */}
      <ErrorAnchor name="workingCapitalDescription" style={styles.fieldWrapper}>
        <Text style={styles.fieldLabel}>
          Brief Description of Cash-Flow Need <Text style={styles.requiredStar}>*</Text>
        </Text>
        <EmojiFreeTextInput
          style={[
            styles.standardInput,
            styles.textArea,
            errors.workingCapitalDescription && styles.standardInputError,
          ]}
          value={data.purposeDescription}
          onChangeText={(val) =>
            onChangeField("purposeDescription", sanitizeFreeText(val, DESCRIPTION_PUNCTUATION))
          }
          onBlur={() => onBlurField?.("workingCapitalDescription")}
          maxLength={BUSINESS_TEXT_LIMITS.description}
          placeholder="Briefly state operating cash-conversion cycles or immediate payable obligations"
          placeholderTextColor="#94A3B8"
          multiline
          numberOfLines={2}
        />
        {errors.workingCapitalDescription ? (
          <Text style={styles.errorText}>
            {errors.workingCapitalDescription}
          </Text>
        ) : null}
      </ErrorAnchor>

      {/* Monthly Sales & Monthly Expenses */}
      <View style={styles.twoColRow}>
        <ErrorAnchor name="monthlySales" style={[styles.col, styles.fieldWrapper]}>
          <Text style={styles.fieldLabel}>
            Avg Monthly Sales <Text style={styles.requiredStar}>*</Text>
          </Text>
          <View
            style={[
              styles.inputRow,
              errors.monthlySales && styles.inputRowError,
            ]}
          >
            <Text style={styles.currencyPrefix}>₹</Text>
            <EmojiFreeTextInput
              style={styles.currencyInput}
              value={formatDecimalMoneyDisplay(data.monthlySales)}
              onChangeText={handleSalesChange}
              onBlur={() => onBlurField?.("monthlySales")}
              placeholder="e.g. 8,00,000"
              placeholderTextColor="#94A3B8"
              keyboardType="decimal-pad"
              maxLength={22}
            />
          </View>
          {errors.monthlySales ? (
            <Text style={styles.errorText}>{errors.monthlySales}</Text>
          ) : (
            <Text style={styles.helperText}>Gross revenue</Text>
          )}
        </ErrorAnchor>

        <ErrorAnchor name="monthlyExpenses" style={[styles.col, styles.fieldWrapper]}>
          <Text style={styles.fieldLabel}>
            Avg Monthly Expenses <Text style={styles.requiredStar}>*</Text>
          </Text>
          <View
            style={[
              styles.inputRow,
              errors.monthlyExpenses && styles.inputRowError,
            ]}
          >
            <Text style={styles.currencyPrefix}>₹</Text>
            <EmojiFreeTextInput
              style={styles.currencyInput}
              value={formatDecimalMoneyDisplay(data.monthlyExpenses)}
              onChangeText={handleExpensesChange}
              onBlur={() => onBlurField?.("monthlyExpenses")}
              placeholder="e.g. 5,50,000"
              placeholderTextColor="#94A3B8"
              keyboardType="decimal-pad"
              maxLength={22}
            />
          </View>
          {errors.monthlyExpenses ? (
            <Text style={styles.errorText}>{errors.monthlyExpenses}</Text>
          ) : (
            <Text style={styles.helperText}>Rent, stock, payroll</Text>
          )}
        </ErrorAnchor>
      </View>
    </View>
  );
};

export default DynamicWorkingCapitalSection;
