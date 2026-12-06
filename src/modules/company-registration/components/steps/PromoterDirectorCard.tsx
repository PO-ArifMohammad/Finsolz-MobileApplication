import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { UniversalDatePicker } from '@/shared/components/UniversalDatePicker';
import type { DirectorInfo } from '../../types/director.types';
import { useCompanyRegistrationStore } from '../../store/companyRegistrationSlice';
import {
  sanitizeAlphabeticInput,
  sanitizeAlphabeticOnBlur,
  sanitizeEmailInput,
  sanitizeEmailOnBlur,
  sanitizeIndianMobileInput,
  processEmailChange,
  processIndianMobileChange,
  processDinChange,
} from '@/shared/validators/nameValidator';
import {
  validatePersonName,
  validateDesignation,
  validateDirectorPan,
  validateDirectorEmail,
  validateDirectorMobile,
  validateDirectorDob,
  validateDirectorDin,
  directorSchema,
} from '../../validation/directorSchema';
import { trimDirectorData } from '../../validation/directorGuard';
import { usePanVerification } from '@/shared/services/lookup/panLookup';
import { styles } from './StepPromoters.styles';

export interface PromoterDirectorCardProps {
  director: DirectorInfo;
  index: number;
  isExpanded: boolean;
  canRemove: boolean;
  shareholdingPct: string;
  isOpc?: boolean;
  title?: string;
  onToggleExpand: () => void;
  onSave: (updated: Partial<DirectorInfo>) => void;
  onDeleteRequest: () => void;
}

export const PromoterDirectorCard: React.FC<PromoterDirectorCardProps> = ({
  director,
  index,
  isExpanded,
  canRemove,
  shareholdingPct,
  isOpc,
  title,
  onToggleExpand,
  onSave,
  onDeleteRequest,
}) => {
  const storeFieldErrors = useCompanyRegistrationStore((state) => state.fieldErrors);
  const setFieldErrors = useCompanyRegistrationStore((state) => state.setFieldErrors);
  const clearFieldErrorInStore = useCompanyRegistrationStore((state) => state.clearFieldError);
  const setActiveDirectorDraft = useCompanyRegistrationStore((state) => state.setActiveDirectorDraft);
  const [formData, setFormData] = useState<DirectorInfo>(director);
  const formDataRef = React.useRef<DirectorInfo>(director);
  const [localErrors, setLocalErrors] = useState<Record<string, string>>({});

  const { panVerifying, panVerified, panVerifyError } = usePanVerification({
    pan: formData.pan,
    name: formData.name,
    dob: formData.dob,
    enabled: isExpanded,
  });

  useEffect(() => {
    setFormData(director);
    formDataRef.current = director;
  }, [director]);

  useEffect(() => {
    if (isExpanded) {
      setActiveDirectorDraft({ id: director.id, formData: formDataRef.current, isDirty: false });
    }
  }, [isExpanded, director.id]);

  const getErr = (k: string) => localErrors[k] ?? storeFieldErrors[`dir_${director.id}_${k}`];
  const setSingleFieldError = (k: string, msg: string) => {
    setLocalErrors((prev) => ({ ...prev, [k]: msg }));
    const current = useCompanyRegistrationStore.getState().fieldErrors;
    const full = `dir_${director.id}_${k}`;
    if (current[full] !== msg) {
      setFieldErrors({ ...current, [full]: msg });
    }
  };
  const clearFieldError = (k: string) => {
    setLocalErrors((prev) => {
      if (!prev[k]) return prev;
      const { [k]: _, ...rest } = prev;
      return rest;
    });
    const full = `dir_${director.id}_${k}`;
    if (useCompanyRegistrationStore.getState().fieldErrors[full]) {
      clearFieldErrorInStore(full);
    }
  };
  const updateField = (fields: Partial<DirectorInfo>) => {
    const next = { ...formDataRef.current, ...fields };
    formDataRef.current = next;
    setFormData(next);
    setActiveDirectorDraft({ id: director.id, formData: next, isDirty: true });
  };

  const handleAlphabeticChange = (key: 'name' | 'designation', val: string, validator?: (v: string) => string | null) => {
    const sanitized = sanitizeAlphabeticInput(val, 30);
    updateField({ [key]: sanitized });
    if (validator && !validator(sanitized)) clearFieldError(key);
  };

  const handleAlphabeticBlur = (key: 'name' | 'designation', validator: (v: string) => string | null) => {
    const raw = (formData[key] as string) || '';
    const trimmed = sanitizeAlphabeticOnBlur(raw, 30);
    if (trimmed !== raw) updateField({ [key]: trimmed });
    const err = validator(trimmed);
    if (err) setSingleFieldError(key, err);
    else clearFieldError(key);
  };

  const handleFieldChange = (key: keyof DirectorInfo, val: string, validator?: (v: string) => string | null) => {
    updateField({ [key]: val });
    if (validator && !validator(val)) clearFieldError(key as string);
  };

  const handleFieldBlur = (key: keyof DirectorInfo, validator: (v: string) => string | null) => {
    const raw = (formData[key] as string) || '';
    const trimmed = raw.trim();
    if (trimmed !== raw) updateField({ [key]: trimmed });
    const err = validator(trimmed);
    if (err) setSingleFieldError(key as string, err);
  };

  const handleDobChange = (val: string) => {
    updateField({ dob: val });
    const err = validateDirectorDob(val);
    if (err) setSingleFieldError('dob', err);
    else clearFieldError('dob');
  };

  const handleDobBlur = () => {
    const err = validateDirectorDob((formData.dob || '').trim());
    if (err) setSingleFieldError('dob', err);
    else clearFieldError('dob');
  };

  const handleEmailChange = (val: string) => {
    const { sanitized, error } = processEmailChange(val);
    updateField({ email: sanitized });
    if (error) {
      setSingleFieldError('email', error);
    } else {
      clearFieldError('email');
    }
  };

  const handleEmailBlur = () => {
    const raw = formData.email || '';
    const trimmed = sanitizeEmailOnBlur(raw);
    if (trimmed !== raw) updateField({ email: trimmed });
    const err = validateDirectorEmail(trimmed);
    if (err) setSingleFieldError('email', err);
    else clearFieldError('email');
  };

  const handlePhoneChange = (val: string) => {
    const { sanitized, error } = processIndianMobileChange(val);
    updateField({ phone: sanitized });
    if (error) setSingleFieldError('phone', error);
    else clearFieldError('phone');
  };

  const handlePhoneBlur = () => {
    const raw = (formData.phone || '').trim();
    const err = validateDirectorMobile(raw);
    if (err) setSingleFieldError('phone', err);
    else clearFieldError('phone');
  };

  const handleSavePress = () => {
    const trimmedData = trimDirectorData(formDataRef.current);
    formDataRef.current = trimmedData;
    setFormData(trimmedData);

    const { valid, fieldErrors: errs } = directorSchema.validateDirector(trimmedData, index);
    if (!valid || panVerifying || panVerifyError) {
      const current = useCompanyRegistrationStore.getState().fieldErrors;
      const merged = { ...current, ...errs };
      if (panVerifyError) {
        merged[`dir_${director.id}_pan`] = panVerifyError;
      }
      setFieldErrors(merged);
      setActiveDirectorDraft({ id: director.id, formData: trimmedData, isDirty: true });
      return;
    }
    const prefix = `dir_${director.id}_`;
    const current = useCompanyRegistrationStore.getState().fieldErrors;
    const nextErrors = Object.fromEntries(
      Object.entries(current).filter(([k]) => !k.startsWith(prefix))
    );
    setFieldErrors(nextErrors);
    setActiveDirectorDraft(null);
    onSave(trimmedData);
  };

  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <TouchableOpacity style={styles.cardHeaderLeft} onPress={onToggleExpand} activeOpacity={0.8}>
          <View style={styles.avatarBox}>
            <Ionicons name="person-outline" size={18} color="#FF8A00" />
          </View>
          <View style={styles.cardTitleGroup}>
            <Text style={styles.cardTitle}>
              {title || (isOpc ? 'Sole Member / Director Details' : `Director #${index + 1}`)}
            </Text>
            <Text style={styles.cardSubtitle} numberOfLines={1}>
              {director.name || (isOpc ? 'Enter Sole Member / Director Details' : 'Enter Director Details')}
            </Text>
          </View>
        </TouchableOpacity>
        <View style={styles.cardHeaderRight}>
          <TouchableOpacity style={styles.editBtnHeader} onPress={onToggleExpand} activeOpacity={0.7}>
            <Ionicons name={isExpanded ? 'chevron-up' : 'pencil'} size={16} color="#FF8A00" />
            <Text style={styles.editBtnHeaderText}>{isExpanded ? 'Collapse' : 'Edit'}</Text>
          </TouchableOpacity>
          {canRemove && (
            <TouchableOpacity style={styles.deleteBtnHeader} onPress={onDeleteRequest} activeOpacity={0.7}>
              <Ionicons name="trash-outline" size={16} color="#EF4444" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {!isExpanded && (
        <View style={styles.summaryBox}>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryText}>PAN: <Text style={styles.summaryBold}>{director.pan || 'N/A'}</Text></Text>
            <Text style={styles.summaryText}>Mobile: <Text style={styles.summaryBold}>{director.phone || 'N/A'}</Text></Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryText}>Email: <Text style={styles.summaryBold}>{director.email || 'N/A'}</Text></Text>
            <Text style={styles.summaryText}>Shareholding: <Text style={styles.summaryBold}>{shareholdingPct}</Text></Text>
          </View>
        </View>
      )}

      {isExpanded && (
        <View style={styles.cardContent}>
          <View style={styles.row}>
            <View style={[styles.fieldGroup, styles.halfField]}>
              <Text style={styles.label}>Full Name (as in PAN) *</Text>
              <TextInput
                style={[styles.input, !!getErr('name') && styles.inputError]}
                value={formData.name}
                onChangeText={(v) => handleAlphabeticChange('name', v, (val) => validatePersonName(val, true, 'Full name'))}
                onBlur={() => handleAlphabeticBlur('name', (val) => validatePersonName(val, true, 'Full name'))}
                placeholder="Full Legal Name"
                maxLength={30}
                placeholderTextColor="#94A3B8"
              />
              {!!getErr('name') && <Text style={styles.errorText}>{getErr('name')}</Text>}
            </View>

            <View style={[styles.fieldGroup, styles.halfField]}>
              <UniversalDatePicker
                label="Date of Birth"
                required
                value={formData.dob || ''}
                onChange={handleDobChange}
                onBlur={handleDobBlur}
                error={getErr('dob')}
                valueFormat="DD-MM-YYYY"
                placeholder="DD-MM-YYYY"
                iconColor="#FF8A00"
                showErrorText={false}
                containerStyle={styles.datePickerContainer}
                inputStyle={[styles.datePickerInput, !!getErr('dob') && styles.inputError]}
                textStyle={styles.datePickerText}
              />
              {!!getErr('dob') && <Text style={styles.errorText}>{getErr('dob')}</Text>}
            </View>
          </View>

          <View style={styles.row}>
            <View style={[styles.fieldGroup, styles.halfField]}>
              <Text style={styles.label}>PAN Number *</Text>
              <View style={styles.inputWrapper}>
                <TextInput
                  style={[
                    styles.input,
                    panVerified && !panVerifying && !panVerifyError && !getErr('pan')
                      ? styles.inputWithRightIcon
                      : null,
                    (!!getErr('pan') || !!panVerifyError) && styles.inputError,
                  ]}
                  value={formData.pan}
                  onChangeText={(v) => handleFieldChange('pan', v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10), validateDirectorPan)}
                  onBlur={() => handleFieldBlur('pan', validateDirectorPan)}
                  placeholder="10-character PAN"
                  autoCapitalize="characters"
                  maxLength={10}
                  placeholderTextColor="#94A3B8"
                />
                {panVerified && !panVerifying && !panVerifyError && !getErr('pan') ? (
                  <View style={styles.rightIconContainer} pointerEvents="none">
                    <Ionicons name="checkmark-circle" size={18} color="#16A34A" />
                  </View>
                ) : null}
              </View>
              {panVerifying ? (
                <Text style={styles.hintText}>Verifying PAN...</Text>
              ) : (getErr('pan') || panVerifyError) ? (
                <Text style={styles.errorText}>{getErr('pan') || panVerifyError}</Text>
              ) : null}
            </View>

            <View style={[styles.fieldGroup, styles.halfField]}>
              <Text style={styles.label}>Designation *</Text>
              <TextInput
                style={[styles.input, !!getErr('designation') && styles.inputError]}
                value={formData.designation || ''}
                onChangeText={(v) => handleAlphabeticChange('designation', v, (val) => validateDesignation(val, true))}
                onBlur={() => handleAlphabeticBlur('designation', (val) => validateDesignation(val, true))}
                placeholder="Select Designation"
                maxLength={30}
                placeholderTextColor="#94A3B8"
              />
              {!!getErr('designation') && <Text style={styles.errorText}>{getErr('designation')}</Text>}
            </View>
          </View>

          <View style={styles.row}>
            <View style={[styles.fieldGroup, styles.halfField]}>
              <Text style={styles.label}>Email Address *</Text>
              <TextInput
                style={[styles.input, !!getErr('email') && styles.inputError]}
                value={formData.email || ''}
                onChangeText={handleEmailChange}
                onBlur={handleEmailBlur}
                placeholder="Enter Email Address"
                keyboardType="email-address"
                autoCapitalize="none"
                maxLength={254}
                placeholderTextColor="#94A3B8"
              />
              {!!getErr('email') && <Text style={styles.errorText}>{getErr('email')}</Text>}
            </View>

            <View style={[styles.fieldGroup, styles.halfField]}>
              <Text style={styles.label}>Mobile Number *</Text>
              <TextInput
                style={[styles.input, !!getErr('phone') && styles.inputError]}
                value={formData.phone || ''}
                onChangeText={handlePhoneChange}
                onBlur={handlePhoneBlur}
                placeholder="Enter 10-digit Mobile"
                keyboardType="phone-pad"
                maxLength={10}
                placeholderTextColor="#94A3B8"
              />
              {!!getErr('phone') && <Text style={styles.errorText}>{getErr('phone')}</Text>}
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>DIN (if already allotted)</Text>
            <TextInput
              style={[styles.input, !!getErr('din') && styles.inputError]}
              value={formData.din || ''}
              onChangeText={(v) => {
                const { sanitized, error } = processDinChange(v);
                updateField({ din: sanitized, hasDin: !!sanitized.trim() });
                if (error) setSingleFieldError('din', error);
                else clearFieldError('din');
              }}
              onBlur={() => {
                const trimmed = (formData.din || '').trim();
                updateField({ din: trimmed, hasDin: !!trimmed });
                const err = validateDirectorDin(trimmed, !!trimmed);
                if (err) setSingleFieldError('din', err);
                else clearFieldError('din');
              }}
              placeholder="8-digit DIN (Optional)"
              keyboardType="numeric"
              maxLength={8}
              placeholderTextColor="#94A3B8"
            />
              {!!getErr('din') && <Text style={styles.errorText}>{getErr('din')}</Text>}
            </View>

          <View style={styles.cardActionsRow}>
            <TouchableOpacity style={styles.cancelFormBtn} onPress={onToggleExpand} activeOpacity={0.7}>
              <Text style={styles.cancelFormText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.saveFormBtn} onPress={handleSavePress} activeOpacity={0.7}>
              <Ionicons name="checkmark-sharp" size={16} color="#FFFFFF" />
              <Text style={styles.saveFormText}>Save Changes</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
};
