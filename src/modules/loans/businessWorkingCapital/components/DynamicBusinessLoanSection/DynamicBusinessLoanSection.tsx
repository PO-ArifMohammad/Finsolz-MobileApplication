import React from "react";
import { ErrorAnchor } from "@/shared/components/FormErrorScroll";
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
import { formatCurrencyINR } from "@/shared/formatters/currencyFormatter";
import {
  BUSINESS_TEXT_LIMITS,
  isProjectCostRequired,
} from "../../validation/businessLoanValidation";
import {
  BUSINESS_LOAN_PURPOSE_OPTIONS,
} from "../../types/businessLoan.types";
import type {
  BusinessLoanDetails,
  BusinessLoanErrors,
  BusinessLoanPurpose,
} from "../../types/businessLoan.types";
import { styles } from "./DynamicBusinessLoanSection.styles";

interface DynamicBusinessLoanSectionProps {
  data: BusinessLoanDetails;
  errors: BusinessLoanErrors;
  /** Called when a field loses focus, with the key of its error, to validate it right away. */
  onBlurField?: (errorKey: string) => void;
  onChangeField: <K extends keyof BusinessLoanDetails>(
    field: K,
    value: BusinessLoanDetails[K]
  ) => void;
}

export const DynamicBusinessLoanSection: React.FC<
  DynamicBusinessLoanSectionProps
> = ({ data, errors, onChangeField, onBlurField }) => {
  const handleAmountChange = (text: string) => {
    onChangeField("loanAmount", normalizeDecimalMoneyInput(removeEmoji(text)));
  };

  const handleProjectCostChange = (text: string) => {
    onChangeField("projectCost", normalizeDecimalMoneyInput(removeEmoji(text)));
  };

  const showProjectCost = isProjectCostRequired(data.purpose);

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.iconBox}>
          <Ionicons name="trending-up-outline" size={18} color="#083B75" />
        </View>
        <Text style={styles.title}>Business Term Loan Requirements</Text>
      </View>
      <Text style={styles.subtitle}>
        Specify capital outlay and intended business asset deployment
      </Text>

      {/* Loan Amount */}
      <ErrorAnchor name="businessLoanAmount" style={styles.fieldWrapper}>
        <Text style={styles.fieldLabel}>
          Loan Amount Required <Text style={styles.requiredStar}>*</Text>
        </Text>
        <View
          style={[
            styles.inputRow,
            errors.businessLoanAmount && styles.inputRowError,
          ]}
        >
          <Text style={styles.currencyPrefix}>₹</Text>
          <EmojiFreeTextInput
            style={styles.currencyInput}
            value={formatDecimalMoneyDisplay(data.loanAmount)}
            onChangeText={handleAmountChange}
            onBlur={() => onBlurField?.("businessLoanAmount")}
            placeholder="e.g. 10,00,000"
            placeholderTextColor="#94A3B8"
            keyboardType="decimal-pad"
            maxLength={22}
          />
        </View>
        {errors.businessLoanAmount ? (
          <Text style={styles.errorText}>{errors.businessLoanAmount}</Text>
        ) : (
          <Text style={styles.helperText}>
            {data.loanAmount ? `Sanction target: ${formatCurrencyINR(data.loanAmount)}` : "Minimum ₹25,000"}
          </Text>
        )}
      </ErrorAnchor>

      {/* Purpose Dropdown */}
      <ErrorAnchor name="businessLoanPurpose" style={styles.fieldWrapper}>
        <Dropdown
          label="Purpose of Loan"
          required
          options={[...BUSINESS_LOAN_PURPOSE_OPTIONS]}
          value={data.purpose}
          onSelect={(val) => onChangeField("purpose", val as BusinessLoanPurpose)}
          placeholder="Select strategic loan objective"
          error={errors.businessLoanPurpose}
        />
      </ErrorAnchor>

      {/* Conditional Other Purpose */}
      {data.purpose === "Other" && (
        <ErrorAnchor name="businessLoanPurposeOther" style={styles.fieldWrapper}>
          <Text style={styles.fieldLabel}>
            Specify Loan Purpose <Text style={styles.requiredStar}>*</Text>
          </Text>
          <EmojiFreeTextInput
            style={[
              styles.standardInput,
              errors.businessLoanPurposeOther && styles.standardInputError,
            ]}
            value={data.purposeOther}
            onChangeText={(val) =>
              onChangeField("purposeOther", sanitizeFreeText(val, SHORT_TEXT_PUNCTUATION))
            }
            onBlur={() => onBlurField?.("businessLoanPurposeOther")}
            maxLength={BUSINESS_TEXT_LIMITS.other}
            placeholder="e.g. Tech upgrade, Branch acquisition"
            placeholderTextColor="#94A3B8"
          />
          {errors.businessLoanPurposeOther ? (
            <Text style={styles.errorText}>
              {errors.businessLoanPurposeOther}
            </Text>
          ) : null}
        </ErrorAnchor>
      )}

      {/* Project / Equipment Cost (Conditional on purpose) */}
      {showProjectCost && (
        <ErrorAnchor name="businessLoanProjectCost" style={styles.fieldWrapper}>
          <Text style={styles.fieldLabel}>
            Estimated Project / Equipment Cost <Text style={styles.requiredStar}>*</Text>
          </Text>
          <View
            style={[
              styles.inputRow,
              errors.businessLoanProjectCost && styles.inputRowError,
            ]}
          >
            <Text style={styles.currencyPrefix}>₹</Text>
            <EmojiFreeTextInput
              style={styles.currencyInput}
              value={formatDecimalMoneyDisplay(data.projectCost)}
              onChangeText={handleProjectCostChange}
              onBlur={() => onBlurField?.("businessLoanProjectCost")}
              placeholder="e.g. 15,00,000"
              placeholderTextColor="#94A3B8"
              keyboardType="decimal-pad"
              maxLength={22}
            />
          </View>
          {errors.businessLoanProjectCost ? (
            <Text style={styles.errorText}>
              {errors.businessLoanProjectCost}
            </Text>
          ) : (
            <Text style={styles.helperText}>
              {data.projectCost
                ? `Total quotation cost: ${formatCurrencyINR(data.projectCost)}`
                : "Required for asset acquisition/renovation valuation"}
            </Text>
          )}
        </ErrorAnchor>
      )}

      {/* Brief Purpose Description */}
      <ErrorAnchor name="businessLoanDescription" style={styles.fieldWrapper}>
        <Text style={styles.fieldLabel}>
          Brief Purpose Description <Text style={styles.requiredStar}>*</Text>
        </Text>
        <EmojiFreeTextInput
          style={[
            styles.standardInput,
            styles.textArea,
            errors.businessLoanDescription && styles.standardInputError,
          ]}
          value={data.purposeDescription}
          onChangeText={(val) =>
            onChangeField("purposeDescription", sanitizeFreeText(val, DESCRIPTION_PUNCTUATION))
          }
          onBlur={() => onBlurField?.("businessLoanDescription")}
          maxLength={BUSINESS_TEXT_LIMITS.description}
          placeholder="Describe how the financing will be utilized to generate business returns"
          placeholderTextColor="#94A3B8"
          multiline
          numberOfLines={2}
        />
        {errors.businessLoanDescription ? (
          <Text style={styles.errorText}>
            {errors.businessLoanDescription}
          </Text>
        ) : null}
      </ErrorAnchor>
    </View>
  );
};

export default DynamicBusinessLoanSection;
