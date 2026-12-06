import React from "react";
import { ErrorAnchor } from "@/shared/components/FormErrorScroll";
import { BUSINESS_TEXT_LIMITS } from "../../validation/businessLoanValidation";
import { View, Text, TouchableOpacity } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Dropdown } from "@/shared/components/Dropdown";
import { EmojiFreeTextInput } from "@/shared/components/Input";
import { UniversalDatePicker } from "@/shared/components/UniversalDatePicker";
import { removeEmoji } from "@/shared/utils/emojiFilter";
import { toSingleLine } from "../../../utils/textInput";
import { useGstinVerification } from "@/shared/services/lookup/gstinLookup";
import {
  BUSINESS_ACTIVITY_OPTIONS,
  BUSINESS_CONSTITUTION_OPTIONS,
} from "../../types/businessLoan.types";
import type {
  CommonBusinessProfile,
  BusinessLoanErrors,
  BusinessConstitution,
  BusinessActivity,
} from "../../types/businessLoan.types";
import { styles } from "./CommonBusinessProfileSection.styles";

interface CommonBusinessProfileSectionProps {
  data: CommonBusinessProfile;
  errors: BusinessLoanErrors;
  /** Called when a field loses focus, with the key of its error, to validate it right away. */
  onBlurField?: (errorKey: string) => void;
  onChangeField: <K extends keyof CommonBusinessProfile>(
    field: K,
    value: CommonBusinessProfile[K]
  ) => void;
}

export const CommonBusinessProfileSection: React.FC<
  CommonBusinessProfileSectionProps
> = ({ data, errors, onChangeField, onBlurField }) => {
  const { gstinVerifying, gstinVerified, gstinVerifyError } = useGstinVerification({
    gstin: data.gstin,
    enabled: Boolean(data.isGstRegistered),
  });

  const handlePincodeChange = (text: string) => {
    const clean = removeEmoji(text).replace(/\D/g, "").slice(0, 6);
    onChangeField("pincode", clean);
  };

  const handleGstinChange = (text: string) => {
    const clean = removeEmoji(text)
      .replace(/[^A-Za-z0-9]/g, "")
      .toUpperCase()
      .slice(0, 15);
    onChangeField("gstin", clean);
  };

  const handleUdyamChange = (text: string) => {
    const clean = removeEmoji(text)
      .replace(/[^A-Za-z0-9-]/g, "")
      .toUpperCase()
      .slice(0, 19);
    onChangeField("udyamRegistration", clean);
  };

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.iconBox}>
          <Ionicons name="storefront-outline" size={18} color="#083B75" />
        </View>
        <Text style={styles.title}>Business Profile</Text>
      </View>
      <Text style={styles.subtitle}>
        Official registered entity details and operational establishment
      </Text>

      {/* Trade Name */}
      <ErrorAnchor name="businessName" style={styles.fieldWrapper}>
        <Text style={styles.fieldLabel}>
          Business / Trade Name <Text style={styles.requiredStar}>*</Text>
        </Text>
        <EmojiFreeTextInput
          style={[styles.input, errors.businessName && styles.inputError]}
          value={data.businessName}
          onChangeText={(val) => onChangeField("businessName", toSingleLine(val))}
          onBlur={() => onBlurField?.("businessName")}
          maxLength={BUSINESS_TEXT_LIMITS.name}
          placeholder="e.g. Apex Enterprises"
          placeholderTextColor="#94A3B8"
          autoCapitalize="words"
        />
        {errors.businessName ? (
          <Text style={styles.errorText}>{errors.businessName}</Text>
        ) : null}
      </ErrorAnchor>

      {/* Constitution */}
      <ErrorAnchor name="constitution" style={styles.fieldWrapper}>
        <Dropdown
          label="Business Constitution"
          required
          options={[...BUSINESS_CONSTITUTION_OPTIONS]}
          value={data.constitution}
          onSelect={(val) => onChangeField("constitution", val as BusinessConstitution)}
          placeholder="Select legal entity constitution"
          error={errors.constitution}
        />
      </ErrorAnchor>

      {data.constitution === "Other" && (
        <ErrorAnchor name="constitutionOther" style={styles.fieldWrapper}>
          <Text style={styles.fieldLabel}>
            Specify Constitution <Text style={styles.requiredStar}>*</Text>
          </Text>
          <EmojiFreeTextInput
            style={[styles.input, errors.constitutionOther && styles.inputError]}
            value={data.constitutionOther}
            onChangeText={(val) => onChangeField("constitutionOther", removeEmoji(val))}
            onBlur={() => onBlurField?.("constitutionOther")}
            maxLength={BUSINESS_TEXT_LIMITS.other}
            placeholder="e.g. Trust, Society, Cooperative"
            placeholderTextColor="#94A3B8"
          />
          {errors.constitutionOther ? (
            <Text style={styles.errorText}>{errors.constitutionOther}</Text>
          ) : null}
        </ErrorAnchor>
      )}

      {/* Activity */}
      <ErrorAnchor name="businessActivity" style={styles.fieldWrapper}>
        <Dropdown
          label="Primary Business Activity"
          required
          options={[...BUSINESS_ACTIVITY_OPTIONS]}
          value={data.businessActivity}
          onSelect={(val) => onChangeField("businessActivity", val as BusinessActivity)}
          placeholder="Select core operational sector"
          error={errors.businessActivity}
        />
      </ErrorAnchor>

      {data.businessActivity === "Other" && (
        <ErrorAnchor name="activityOther" style={styles.fieldWrapper}>
          <Text style={styles.fieldLabel}>
            Specify Activity <Text style={styles.requiredStar}>*</Text>
          </Text>
          <EmojiFreeTextInput
            style={[styles.input, errors.activityOther && styles.inputError]}
            value={data.activityOther}
            onChangeText={(val) => onChangeField("activityOther", removeEmoji(val))}
            onBlur={() => onBlurField?.("activityOther")}
            maxLength={BUSINESS_TEXT_LIMITS.other}
            placeholder="e.g. Logistics, Consulting"
            placeholderTextColor="#94A3B8"
          />
          {errors.activityOther ? (
            <Text style={styles.errorText}>{errors.activityOther}</Text>
          ) : null}
        </ErrorAnchor>
      )}

      {/* Establishment Date */}
      <ErrorAnchor name="establishmentDate" style={styles.fieldWrapper}>
        <UniversalDatePicker
          label="Business Establishment Date"
          value={data.establishmentDate}
          onChange={(val) => onChangeField("establishmentDate", val)}
          required
          placeholder="DD-MM-YYYY"
          valueFormat="DD-MM-YYYY"
          allowManualEntry
          maximumDate={new Date()}
          error={errors.establishmentDate}
          helperText="Date of formal registration or commencement"
        />
      </ErrorAnchor>

      {/* Business Address & PIN Code */}
      <ErrorAnchor name="businessAddress" style={styles.fieldWrapper}>
        <Text style={styles.fieldLabel}>
          Business Operating Address <Text style={styles.requiredStar}>*</Text>
        </Text>
        <EmojiFreeTextInput
          style={[
            styles.input,
            styles.textArea,
            errors.businessAddress && styles.inputError,
          ]}
          value={data.businessAddress}
          onChangeText={(val) => onChangeField("businessAddress", toSingleLine(val))}
          onBlur={() => onBlurField?.("businessAddress")}
          maxLength={BUSINESS_TEXT_LIMITS.address}
          placeholder="Plot/Shop No, Commercial Complex, Street, City"
          placeholderTextColor="#94A3B8"
          multiline
          numberOfLines={2}
        />
        {errors.businessAddress ? (
          <Text style={styles.errorText}>{errors.businessAddress}</Text>
        ) : null}
      </ErrorAnchor>

      <ErrorAnchor name="pincode" style={styles.fieldWrapper}>
        <Text style={styles.fieldLabel}>
          PIN Code <Text style={styles.requiredStar}>*</Text>
        </Text>
        <EmojiFreeTextInput
          style={[styles.input, errors.pincode && styles.inputError]}
          value={data.pincode}
          onChangeText={handlePincodeChange}
          onBlur={() => onBlurField?.("pincode")}
          placeholder="6 digits"
          placeholderTextColor="#94A3B8"
          keyboardType="number-pad"
          maxLength={6}
        />
        {errors.pincode ? (
          <Text style={styles.errorText}>{errors.pincode}</Text>
        ) : null}
      </ErrorAnchor>

      {/* GST Registered Toggle */}
      <View style={styles.fieldWrapper}>
        <Text style={styles.fieldLabel}>GST Registered Entity?</Text>
        <View style={styles.toggleContainer}>
          <TouchableOpacity
            style={[
              styles.toggleButton,
              data.isGstRegistered && styles.toggleButtonActive,
            ]}
            onPress={() => onChangeField("isGstRegistered", true)}
            activeOpacity={0.8}
          >
            <Text
              style={[
                styles.toggleText,
                data.isGstRegistered && styles.toggleTextActive,
              ]}
            >
              Yes
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.toggleButton,
              !data.isGstRegistered && styles.toggleButtonActive,
            ]}
            onPress={() => onChangeField("isGstRegistered", false)}
            activeOpacity={0.8}
          >
            <Text
              style={[
                styles.toggleText,
                !data.isGstRegistered && styles.toggleTextActive,
              ]}
            >
              No
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Conditional GSTIN */}
      {data.isGstRegistered && (
        <ErrorAnchor name="gstin" style={styles.fieldWrapper}>
          <Text style={styles.fieldLabel}>
            GSTIN <Text style={styles.requiredStar}>*</Text>
          </Text>
          <View style={styles.inputWrapper}>
            <EmojiFreeTextInput
              style={[
                styles.input,
                gstinVerified && !gstinVerifying && !gstinVerifyError && !errors.gstin
                  ? styles.inputWithRightIcon
                  : null,
                (errors.gstin || gstinVerifyError) && styles.inputError,
              ]}
              value={data.gstin}
              onChangeText={handleGstinChange}
              onBlur={() => onBlurField?.("gstin")}
              placeholder="15-character GSTIN (e.g. 29ABCDE1234F1Z5)"
              placeholderTextColor="#94A3B8"
              autoCapitalize="characters"
              maxLength={15}
            />
            {gstinVerified && !gstinVerifying && !gstinVerifyError && !errors.gstin ? (
              <View style={styles.rightIconContainer} pointerEvents="none">
                <Ionicons name="checkmark-circle" size={20} color="#16A34A" />
              </View>
            ) : null}
          </View>
          {gstinVerifying ? (
            <Text style={styles.hintText}>Verifying GSTIN...</Text>
          ) : errors.gstin || gstinVerifyError ? (
            <Text style={styles.errorText}>{errors.gstin || gstinVerifyError}</Text>
          ) : (
            <Text style={styles.helperText}>
              Verified against Goods & Services Tax network
            </Text>
          )}
        </ErrorAnchor>
      )}

      {/* Udyam / MSME Registration */}
      <ErrorAnchor name="udyamRegistration" style={styles.fieldWrapper}>
        <Text style={styles.fieldLabel}>Udyam / MSME Registration</Text>
        <EmojiFreeTextInput
          style={[styles.input, errors.udyamRegistration && styles.inputError]}
          value={data.udyamRegistration}
          onChangeText={handleUdyamChange}
          onBlur={() => onBlurField?.("udyamRegistration")}
          placeholder="UDYAM-XX-00-0000000"
          placeholderTextColor="#94A3B8"
          autoCapitalize="characters"
          maxLength={19}
        />
        {errors.udyamRegistration ? (
          <Text style={styles.errorText}>{errors.udyamRegistration}</Text>
        ) : (
          <Text style={styles.helperText}>
            Optional for MSME interest subsidy benefits
          </Text>
        )}
      </ErrorAnchor>
    </View>
  );
};

export default CommonBusinessProfileSection;
