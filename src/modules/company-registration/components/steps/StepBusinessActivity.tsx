import React from 'react';
import { View, Text, TextInput } from 'react-native';
import { useCompanyRegistrationStore } from '../../store/companyRegistrationSlice';
import { validateBusinessActivity, validateNicCode } from '../../validation/companySchema';
import {
  sanitizeBusinessActivityInput,
  sanitizeBusinessActivityOnBlur,
  sanitizeNicCode,
} from '@/shared/validators/nameValidator';
import { CompanySectionCard } from '../CompanySectionCard/CompanySectionCard';
import { styles } from './StepBusinessActivity.styles';

export const StepBusinessActivity: React.FC = () => {
  const company = useCompanyRegistrationStore((state) => state.draft.company);
  const updateDetails = useCompanyRegistrationStore((state) => state.updateCompanyDetails);
  const fieldErrors = useCompanyRegistrationStore((state) => state.fieldErrors);
  const setFieldErrors = useCompanyRegistrationStore((state) => state.setFieldErrors);

  const clearFieldError = (key: string) => {
    if (fieldErrors[key]) {
      const next = { ...fieldErrors };
      delete next[key];
      setFieldErrors(next);
    }
  };

  const handlePrimaryChange = (val: string) => {
    const sanitized = sanitizeBusinessActivityInput(val, 500);
    updateDetails({ primaryActivity: sanitized });
    const err = validateBusinessActivity(sanitized, true);
    if (!err) {
      clearFieldError('primaryActivity');
    }
  };

  const handlePrimaryBlur = () => {
    const trimmed = sanitizeBusinessActivityOnBlur(company.primaryActivity, 500);
    if (trimmed !== company.primaryActivity) {
      updateDetails({ primaryActivity: trimmed });
    }
    const err = validateBusinessActivity(trimmed, true);
    if (err) {
      setFieldErrors({ ...fieldErrors, primaryActivity: err });
    } else {
      clearFieldError('primaryActivity');
    }
  };

  const handleNicChange = (val: string) => {
    const sanitized = sanitizeNicCode(val);
    updateDetails({ nicCode: sanitized });
    if (sanitized.length === 5) {
      clearFieldError('nicCode');
    }
  };

  const handleNicBlur = () => {
    const err = validateNicCode(company.nicCode);
    if (err) {
      setFieldErrors({ ...fieldErrors, nicCode: err });
    } else {
      clearFieldError('nicCode');
    }
  };

  const handleSecondaryChange = (val: string) => {
    const sanitized = sanitizeBusinessActivityInput(val, 500);
    updateDetails({ secondaryActivity: sanitized });
    const err = validateBusinessActivity(sanitized, false);
    if (!err) {
      clearFieldError('secondaryActivity');
    } else if (fieldErrors.secondaryActivity) {
      setFieldErrors({ ...fieldErrors, secondaryActivity: err });
    }
  };

  const handleSecondaryBlur = () => {
    const trimmed = sanitizeBusinessActivityOnBlur(company.secondaryActivity, 500);
    if (trimmed !== company.secondaryActivity) {
      updateDetails({ secondaryActivity: trimmed });
    }
    const err = validateBusinessActivity(trimmed, false);
    if (err) {
      setFieldErrors({ ...fieldErrors, secondaryActivity: err });
    } else {
      clearFieldError('secondaryActivity');
    }
  };

  return (
    <CompanySectionCard
      iconName="briefcase-outline"
      title="Business Activity & NIC"
      description="Define the main objective and National Industrial Classification code of your company."
    >
      {/* Primary Business Activity */}
      <View style={styles.fieldGroup}>
        <Text style={styles.label}>Primary Business Activity *</Text>
        <TextInput
          style={[styles.input, !!fieldErrors.primaryActivity && styles.inputError]}
          value={company.primaryActivity || ''}
          onChangeText={handlePrimaryChange}
          onBlur={handlePrimaryBlur}
          placeholder="Enter primary business activity"
          maxLength={500}
          placeholderTextColor="#94A3B8"
        />
        {!!fieldErrors.primaryActivity ? (
          <Text style={styles.errorText}>{fieldErrors.primaryActivity}</Text>
        ) : (
          <Text style={styles.hint}>Used for Main Objects in MoA (Memorandum of Association).</Text>
        )}
      </View>

      {/* NIC Code */}
      <View style={styles.fieldGroup}>
        <Text style={styles.label}>NIC 5-Digit Code *</Text>
        <TextInput
          style={[styles.input, !!fieldErrors.nicCode && styles.inputError]}
          value={company.nicCode || ''}
          onChangeText={handleNicChange}
          onBlur={handleNicBlur}
          placeholder="Enter 5-digit NIC code"
          keyboardType="numeric"
          maxLength={5}
          placeholderTextColor="#94A3B8"
        />
        {!!fieldErrors.nicCode ? (
          <Text style={styles.errorText}>{fieldErrors.nicCode}</Text>
        ) : (
          <Text style={styles.hint}>National Industrial Classification 5-digit code.</Text>
        )}
      </View>

      {/* Secondary Business Activity */}
      <View style={styles.fieldGroup}>
        <Text style={styles.label}>Secondary Business Activity (Optional)</Text>
        <TextInput
          style={[styles.input, !!fieldErrors.secondaryActivity && styles.inputError]}
          value={company.secondaryActivity || ''}
          onChangeText={handleSecondaryChange}
          onBlur={handleSecondaryBlur}
          placeholder="Enter secondary business activity"
          maxLength={500}
          placeholderTextColor="#94A3B8"
        />
        {!!fieldErrors.secondaryActivity && (
          <Text style={styles.errorText}>{fieldErrors.secondaryActivity}</Text>
        )}
      </View>
    </CompanySectionCard>
  );
};

export default StepBusinessActivity;
