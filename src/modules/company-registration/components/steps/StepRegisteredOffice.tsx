import React from 'react';
import { View, Text, TextInput, TouchableOpacity } from 'react-native';
import { useCompanyRegistrationStore } from '../../store/companyRegistrationSlice';
import {
  validatePinCode,
  validateCompanyEmail,
  validateCompanyMobile,
  validateAddressLine,
  validateLocationName,
} from '../../validation/companySchema';
import {
  sanitizeAlphabeticInput,
  sanitizeAlphabeticOnBlur,
  sanitizeAddressInput,
  sanitizeAddressOnBlur,
  sanitizeEmailInput,
  sanitizeEmailOnBlur,
  sanitizeIndianMobileInput,
  sanitizePinCodeInput,
  processEmailChange,
} from '@/shared/validators/nameValidator';
import { pinCodeService } from '@/shared/services/lookup/pinCodeService';
import { CompanySectionCard } from '../CompanySectionCard/CompanySectionCard';
import { styles } from './StepRegisteredOffice.styles';

export const StepRegisteredOffice: React.FC = () => {
  const company = useCompanyRegistrationStore((state) => state.draft.company);
  const updateDetails = useCompanyRegistrationStore((state) => state.updateCompanyDetails);
  const fieldErrors = useCompanyRegistrationStore((state) => state.fieldErrors);
  const setFieldErrors = useCompanyRegistrationStore((state) => state.setFieldErrors);

  const clearError = (key: string) => {
    if (fieldErrors[key]) {
      const next = { ...fieldErrors };
      delete next[key];
      setFieldErrors(next);
    }
  };

  const handleOwnershipChange = (status: 'Rented' | 'Owned' | 'Leased') => {
    clearError('premisesOwnership');
    updateDetails({ premisesOwnership: status });
  };

  const handleLocationChange = (
    key: 'registeredCity' | 'registeredDistrict' | 'registeredState',
    val: string,
    label: string
  ) => {
    const sanitized = sanitizeAlphabeticInput(val, 30);
    updateDetails({ [key]: sanitized });
    const err = validateLocationName(sanitized, label);
    if (!err) clearError(key);
  };

  const handleLocationBlur = (
    key: 'registeredCity' | 'registeredDistrict' | 'registeredState',
    label: string
  ) => {
    const raw = (company[key] as string) || '';
    const trimmed = sanitizeAlphabeticOnBlur(raw, 30);
    if (trimmed !== raw) updateDetails({ [key]: trimmed });
    const err = validateLocationName(trimmed, label);
    if (err) {
      setFieldErrors({ ...fieldErrors, [key]: err });
    } else {
      clearError(key);
    }
  };

  const handleAddressChange = (val: string) => {
    const sanitized = sanitizeAddressInput(val, 100);
    updateDetails({ registeredAddressLine: sanitized });
    const err = validateAddressLine(sanitized);
    if (!err) clearError('registeredAddressLine');
  };

  const handleAddressBlur = () => {
    const raw = company.registeredAddressLine || '';
    const trimmed = sanitizeAddressOnBlur(raw, 100);
    if (trimmed !== raw) updateDetails({ registeredAddressLine: trimmed });
    const err = validateAddressLine(trimmed);
    if (err) {
      setFieldErrors({ ...fieldErrors, registeredAddressLine: err });
    } else {
      clearError('registeredAddressLine');
    }
  };

  const handleEmailChange = (val: string) => {
    const { sanitized, error } = processEmailChange(val);
    updateDetails({ companyEmail: sanitized });
    if (error) {
      setFieldErrors({ ...fieldErrors, companyEmail: error });
    } else {
      clearError('companyEmail');
    }
  };

  const handleEmailBlur = () => {
    const raw = company.companyEmail || '';
    const trimmed = sanitizeEmailOnBlur(raw);
    if (trimmed !== raw) updateDetails({ companyEmail: trimmed });
    const err = validateCompanyEmail(trimmed);
    if (err) {
      setFieldErrors({ ...fieldErrors, companyEmail: err });
    } else {
      clearError('companyEmail');
    }
  };

  const handleMobileChange = (val: string) => {
    const sanitized = sanitizeIndianMobileInput(val);
    updateDetails({ companyMobile: sanitized });
    const err = validateCompanyMobile(sanitized);
    if (!err) clearError('companyMobile');
  };

  const handleMobileBlur = () => {
    const raw = company.companyMobile || '';
    const trimmed = raw.trim();
    const err = validateCompanyMobile(trimmed);
    if (err) {
      setFieldErrors({ ...fieldErrors, companyMobile: err });
    } else {
      clearError('companyMobile');
    }
  };

  const handlePincodeChange = async (val: string) => {
    const sanitized = sanitizePinCodeInput(val);
    updateDetails({ registeredPincode: sanitized });
    const err = validatePinCode(sanitized);
    if (!err) {
      clearError('registeredPincode');
      if (sanitized.length === 6) {
        try {
          const details = await pinCodeService.lookup(sanitized);
          if (details) {
            updateDetails({
              registeredCity: company.registeredCity || sanitizeAlphabeticOnBlur(details.city, 30),
              registeredDistrict: company.registeredDistrict || sanitizeAlphabeticOnBlur(details.district, 30),
              registeredState: company.registeredState || sanitizeAlphabeticOnBlur(details.state, 30),
            });
            if (details.city) clearError('registeredCity');
            if (details.district) clearError('registeredDistrict');
            if (details.state) clearError('registeredState');
          }
        } catch {
          // Format validation authoritative; lookup advisory
        }
      }
    } else if (sanitized) {
      setFieldErrors({ ...fieldErrors, registeredPincode: err });
    }
  };

  const handlePincodeBlur = () => {
    const raw = company.registeredPincode || '';
    const trimmed = sanitizePinCodeInput(raw);
    if (trimmed !== raw) updateDetails({ registeredPincode: trimmed });
    const err = validatePinCode(trimmed);
    if (err) {
      setFieldErrors({ ...fieldErrors, registeredPincode: err });
    } else {
      clearError('registeredPincode');
    }
  };

  return (
    <View style={styles.container}>
      {/* CARD A — BUILDING / ADDRESS */}
      <CompanySectionCard
        iconName="location-outline"
        title="Building / Address"
        description="Provide official communication address for MCA, ROC, and statutory authorities."
      >
        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Building / Premises Address Line *</Text>
          <TextInput
            style={[styles.input, !!fieldErrors.registeredAddressLine && styles.inputError]}
            value={company.registeredAddressLine || ''}
            onChangeText={handleAddressChange}
            onBlur={handleAddressBlur}
            placeholder="Enter registered address"
            maxLength={100}
            placeholderTextColor="#94A3B8"
          />
          {!!fieldErrors.registeredAddressLine && <Text style={styles.errorText}>{fieldErrors.registeredAddressLine}</Text>}
        </View>

        <View style={styles.row}>
          <View style={[styles.fieldGroup, styles.halfField]}>
            <Text style={styles.label}>City *</Text>
            <TextInput
              style={[styles.input, !!fieldErrors.registeredCity && styles.inputError]}
              value={company.registeredCity || ''}
              onChangeText={(v) => handleLocationChange('registeredCity', v, 'City')}
              onBlur={() => handleLocationBlur('registeredCity', 'City')}
              placeholder="Enter city"
              maxLength={30}
              placeholderTextColor="#94A3B8"
            />
            {!!fieldErrors.registeredCity && <Text style={styles.errorText}>{fieldErrors.registeredCity}</Text>}
          </View>
          <View style={[styles.fieldGroup, styles.halfField]}>
            <Text style={styles.label}>District *</Text>
            <TextInput
              style={[styles.input, !!fieldErrors.registeredDistrict && styles.inputError]}
              value={company.registeredDistrict || ''}
              onChangeText={(v) => handleLocationChange('registeredDistrict', v, 'District')}
              onBlur={() => handleLocationBlur('registeredDistrict', 'District')}
              placeholder="Enter district"
              maxLength={30}
              placeholderTextColor="#94A3B8"
            />
            {!!fieldErrors.registeredDistrict && <Text style={styles.errorText}>{fieldErrors.registeredDistrict}</Text>}
          </View>
        </View>

        <View style={styles.row}>
          <View style={[styles.fieldGroup, styles.halfField]}>
            <Text style={styles.label}>State *</Text>
            <TextInput
              style={[styles.input, !!fieldErrors.registeredState && styles.inputError]}
              value={company.registeredState || ''}
              onChangeText={(v) => handleLocationChange('registeredState', v, 'State')}
              onBlur={() => handleLocationBlur('registeredState', 'State')}
              placeholder="Enter state"
              maxLength={30}
              placeholderTextColor="#94A3B8"
            />
            {!!fieldErrors.registeredState && <Text style={styles.errorText}>{fieldErrors.registeredState}</Text>}
          </View>
          <View style={[styles.fieldGroup, styles.halfField]}>
            <Text style={styles.label}>PIN Code *</Text>
            <TextInput
              style={[styles.input, !!fieldErrors.registeredPincode && styles.inputError]}
              value={company.registeredPincode || ''}
              onChangeText={handlePincodeChange}
              onBlur={handlePincodeBlur}
              placeholder="Enter 6-digit PIN code"
              keyboardType="numeric"
              maxLength={6}
              placeholderTextColor="#94A3B8"
            />
            {!!fieldErrors.registeredPincode && <Text style={styles.errorText}>{fieldErrors.registeredPincode}</Text>}
          </View>
        </View>
      </CompanySectionCard>

      {/* CARD B — PREMISES OWNERSHIP */}
      <CompanySectionCard
        iconName="home-outline"
        title="Premises Ownership"
        description="Select premises occupancy status and ownership proof."
      >
        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Premises Ownership Status *</Text>
          <View style={styles.chipRow}>
            {(['Rented', 'Owned', 'Leased'] as const).map((status) => {
              const isSelected = company.premisesOwnership === status;
              return (
                <TouchableOpacity
                  key={status}
                  style={[styles.chip, isSelected && styles.chipSelected]}
                  onPress={() => handleOwnershipChange(status)}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.chipText, isSelected && styles.chipTextSelected]}>{status}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
          {!!fieldErrors.premisesOwnership && <Text style={styles.errorText}>{fieldErrors.premisesOwnership}</Text>}
        </View>
      </CompanySectionCard>

      {/* CARD C — CONTACT DETAILS */}
      <CompanySectionCard
        iconName="call-outline"
        title="Contact Details"
        description="Official communications email and mobile for MCA & ROC alerts."
      >
        <View style={styles.row}>
          <View style={[styles.fieldGroup, styles.halfField]}>
            <Text style={styles.label}>Company Email *</Text>
            <TextInput
              style={[styles.input, !!fieldErrors.companyEmail && styles.inputError]}
              value={company.companyEmail || ''}
              onChangeText={handleEmailChange}
              onBlur={handleEmailBlur}
              placeholder="Enter company email"
              keyboardType="email-address"
              autoCapitalize="none"
              maxLength={254}
              placeholderTextColor="#94A3B8"
            />
            {!!fieldErrors.companyEmail && <Text style={styles.errorText}>{fieldErrors.companyEmail}</Text>}
          </View>
          <View style={[styles.fieldGroup, styles.halfField]}>
            <Text style={styles.label}>Mobile *</Text>
            <TextInput
              style={[styles.input, !!fieldErrors.companyMobile && styles.inputError]}
              value={company.companyMobile || ''}
              onChangeText={handleMobileChange}
              onBlur={handleMobileBlur}
              placeholder="Enter 10-digit mobile"
              keyboardType="phone-pad"
              maxLength={10}
              placeholderTextColor="#94A3B8"
            />
            {!!fieldErrors.companyMobile && <Text style={styles.errorText}>{fieldErrors.companyMobile}</Text>}
          </View>
        </View>
      </CompanySectionCard>
    </View>
  );
};

export default StepRegisteredOffice;
