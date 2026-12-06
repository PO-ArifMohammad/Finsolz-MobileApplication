import React, { useState } from "react";
import { View, Text, TextInput } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { UniversalDatePicker } from "@/shared/components/UniversalDatePicker";
import { CustomerFormErrors } from "../../validation/tdsCustomerSchema";
import { BusinessDetails } from "../../types/customerIncome.types";
import { styles } from "./TdsRefundFormScreen.styles";
import { SectionHeader } from "./TdsRefundFormSections.types";
import { TdsDocumentCard } from "../../components/documents";
import { INITIAL_TDS_DOCUMENTS } from "../../constants/tdsDocuments.constants";
import { sanitizeNameInput, sanitizeNameOnBlur } from "@/shared/validators/nameValidator";
import { usePanVerification } from "@/shared/services/lookup/panLookup";

interface BusinessDetailsSectionProps {
  business: BusinessDetails;
  errors: CustomerFormErrors & Record<string, string>;
  updateBusiness: (field: string, value: string) => void;
  documents?: any[];
  onUploadSuccess?: (id: string, payload: any) => void;
  onUploadError?: (id: string, errorMessage: string) => void;
  onRemove?: (id: string) => void;
  onBlurField?: (key: string) => void;
  onPanDocLayout?: (y: number) => void;
  onAadhaarDocLayout?: (y: number) => void;
}

export const BusinessDetailsSection: React.FC<BusinessDetailsSectionProps> = ({
  business,
  errors,
  updateBusiness,
  documents,
  onUploadSuccess,
  onUploadError,
  onRemove,
  onBlurField,
  onPanDocLayout,
  onAadhaarDocLayout,
}) => {
  // Local-only date used strictly for PAN verification (never included in submission payload)
  const [panDob, setPanDob] = useState("");
  const { panVerifying, panVerified, panVerifyError } = usePanVerification({
    pan: business.pan,
    name: business.legalName,
    dob: panDob,
  });

  const defaultPan = INITIAL_TDS_DOCUMENTS.find((d) => d.id === "pan") || INITIAL_TDS_DOCUMENTS[0];
  const defaultAadhaar = INITIAL_TDS_DOCUMENTS.find((d) => d.id === "aadhaar") || INITIAL_TDS_DOCUMENTS[1];

  const panDoc = documents?.find((d) => d.id === "pan") || documents?.[0] || defaultPan;
  const aadhaarDoc = documents?.find((d) => d.id === "aadhaar") || documents?.[1] || defaultAadhaar;

  return (
  <View style={styles.sectionCard}>
    <SectionHeader number={1} title="Business Details" />

    {/* Legal Name */}
    <View style={styles.fieldGroup}>
      <Text style={styles.fieldLabel}>
        Legal Name of Business (as per PAN) <Text style={styles.requiredAsterisk}>*</Text>
      </Text>
      <TextInput
        style={[styles.textInput, errors["business.legalName"] ? styles.textInputError : null]}
        placeholder="Enter Legal Name"
        placeholderTextColor="#94A3B8"
        value={business.legalName}
        onChangeText={(t) => updateBusiness("legalName", sanitizeNameInput(t))}
        onBlur={() => {
          if (business.legalName) {
            updateBusiness("legalName", sanitizeNameOnBlur(business.legalName));
          }
          onBlurField?.("business.legalName");
        }}
        maxLength={100}
      />
      {errors["business.legalName"] && (
        <Text style={styles.errorText}>{errors["business.legalName"]}</Text>
      )}
    </View>

    {/* Local-only Date for PAN verification */}
    <View style={styles.fieldGroup}>
      <UniversalDatePicker
        label="Date of Commencement of Business"
        value={panDob}
        onChange={setPanDob}
        valueFormat="DD-MM-YYYY"
        placeholder="DD-MM-YYYY"
        allowManualEntry
        maximumDate={new Date()}
      />
    </View>

    <View style={styles.fieldGroup}>
      <Text style={styles.fieldLabel}>
        Business PAN <Text style={styles.requiredAsterisk}>*</Text>
      </Text>
      <View style={[styles.textInput, { flexDirection: "row", alignItems: "center", paddingHorizontal: 6 }, (errors["business.pan"] || panVerifyError) ? styles.textInputError : null]}>
        <TextInput
          style={{ flex: 1, minHeight: 34, paddingVertical: 0, fontSize: 14, color: "#0F172A", paddingLeft: 6 }}
          placeholder="Enter Business PAN"
          placeholderTextColor="#94A3B8"
          autoCapitalize="characters"
          value={business.pan}
          onChangeText={(t) => updateBusiness("pan", t.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
          onBlur={() => onBlurField?.("business.pan")}
          maxLength={10}
        />
        {panVerified && !panVerifying && !panVerifyError && !errors["business.pan"] && (
          <Ionicons name="checkmark-circle" size={20} color="#16A34A" style={{ marginRight: 6 }} />
        )}
      </View>
      {panVerifying ? (
        <Text style={styles.hintText}>Verifying PAN...</Text>
      ) : errors["business.pan"] || panVerifyError ? (
        <Text style={styles.errorText}>{errors["business.pan"] || panVerifyError}</Text>
      ) : null}
      {panDoc && onUploadSuccess && onUploadError && onRemove && (
        <View
          onLayout={(e) => onPanDocLayout?.(e.nativeEvent.layout.y)}
          style={{ marginTop: 10 }}
        >
          <TdsDocumentCard
            item={{
              ...panDoc,
              errorMessage: errors["documents.pan"] || panDoc.errorMessage,
            }}
            onUploadSuccess={onUploadSuccess}
            onUploadError={onUploadError}
            onRemove={onRemove}
          />
        </View>
      )}
    </View>

    {/* Aadhaar */}
    <View style={styles.fieldGroup}>
      <Text style={styles.fieldLabel}>
        Aadhaar Card Number <Text style={styles.requiredAsterisk}>*</Text>
      </Text>
      <View style={[styles.textInput, { flexDirection: "row", alignItems: "center", paddingHorizontal: 6 }, errors["business.aadhaar"] ? styles.textInputError : null]}>
        <TextInput
          style={{ flex: 1, minHeight: 34, paddingVertical: 0, fontSize: 14, color: "#0F172A", paddingLeft: 6 }}
          placeholder="Enter 12-digit Aadhaar Number"
          placeholderTextColor="#94A3B8"
          keyboardType="number-pad"
          value={business.aadhaar}
          onChangeText={(t) => updateBusiness("aadhaar", t.replace(/[^0-9]/g, ""))}
          onBlur={() => onBlurField?.("business.aadhaar")}
          maxLength={12}
        />
      </View>
      {errors["business.aadhaar"] && (
        <Text style={styles.errorText}>{errors["business.aadhaar"]}</Text>
      )}
      {aadhaarDoc && onUploadSuccess && onUploadError && onRemove && (
        <View
          onLayout={(e) => onAadhaarDocLayout?.(e.nativeEvent.layout.y)}
          style={{ marginTop: 10 }}
        >
          <TdsDocumentCard
            item={{
              ...aadhaarDoc,
              errorMessage: errors["documents.aadhaar"] || aadhaarDoc.errorMessage,
            }}
            onUploadSuccess={onUploadSuccess}
            onUploadError={onUploadError}
            onRemove={onRemove}
          />
        </View>
      )}
    </View>

    {/* Mobile Number */}
    <View style={styles.fieldGroup}>
      <Text style={styles.fieldLabel}>
        Mobile Number <Text style={styles.requiredAsterisk}>*</Text>
      </Text>
      <TextInput
        style={[styles.textInput, errors["business.mobileNumber"] ? styles.textInputError : null]}
        placeholder="Enter 10-digit Mobile Number"
        placeholderTextColor="#94A3B8"
        keyboardType="number-pad"
        value={business.mobileNumber}
        onChangeText={(t) => updateBusiness("mobileNumber", t.replace(/[^0-9]/g, ""))}
        onBlur={() => onBlurField?.("business.mobileNumber")}
        maxLength={10}
      />
      {errors["business.mobileNumber"] && (
        <Text style={styles.errorText}>{errors["business.mobileNumber"]}</Text>
      )}
    </View>
  </View>
  );
};
