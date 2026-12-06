import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { UniversalDatePicker } from '@/shared/components/UniversalDatePicker';
import { useCompanyRegistrationStore } from '../../store/companyRegistrationSlice';
import type { DirectorInfo, OpcNomineeInfo } from '../../types/director.types';
import {
  validatePersonName, validateDirectorPan, validateNomineeRelationship,
  validateDirectorEmail, validateDirectorMobile, validateNomineeAadhaar, validateDirectorDob,
} from '../../validation/directorSchema';
import { isOpcCompanyType, getMinRequiredPromoters, getMaxAllowedPromoters } from '../../validation/companySchema';
import {
  sanitizeAlphabeticInput, sanitizeAlphabeticOnBlur, sanitizeEmailInput,
  sanitizeEmailOnBlur, sanitizeIndianMobileInput, processEmailChange, processIndianMobileChange,
} from '@/shared/validators/nameValidator';
import { PromoterDirectorCard } from './PromoterDirectorCard';
import { DeleteDirectorModal } from './DeleteDirectorModal';
import { styles } from './StepPromoters.styles';

const createBlankDirector = (id: string, isOpc: boolean): DirectorInfo => ({
  id, name: '', pan: '', dob: '', fatherName: '', gender: '', nationality: 'Indian',
  occupation: '', educationalQualification: '', designation: '', category: '',
  email: '', phone: '', hasDin: false, hasDsc: false, sharesPercentage: isOpc ? 100 : undefined,
  isResidentInIndia: true, sameAsPermanentAddress: true,
});

export const StepPromoters: React.FC = () => {
  const company = useCompanyRegistrationStore((state) => state.draft.company);
  const directors = useCompanyRegistrationStore((state) => state.draft.directors);
  const opcNominee = useCompanyRegistrationStore((state) => state.draft.opcNominee);
  const setOpcNominee = useCompanyRegistrationStore((state) => state.setOpcNominee);
  const addDirector = useCompanyRegistrationStore((state) => state.addDirector);
  const updateDirector = useCompanyRegistrationStore((state) => state.updateDirector);
  const removeDirector = useCompanyRegistrationStore((state) => state.removeDirector);
  const setFieldErrors = useCompanyRegistrationStore((state) => state.setFieldErrors);
  const clearFieldErrorInStore = useCompanyRegistrationStore((state) => state.clearFieldError);
  const expandedDirectorId = useCompanyRegistrationStore((state) => state.expandedDirectorId);
  const setExpandedDirectorId = useCompanyRegistrationStore((state) => state.setExpandedDirectorId);
  const directorsCountError = useCompanyRegistrationStore((s) => s.fieldErrors.directorsCount);
  useCompanyRegistrationStore((s) => {
    if (!isOpcCompanyType(s.draft.company.companyType)) return '';
    return `${s.fieldErrors.nominee_name || ''}|${s.fieldErrors.nominee_pan || ''}|${s.fieldErrors.nominee_email || ''}|${s.fieldErrors.nominee_phone || ''}|${s.fieldErrors.nominee_dob || ''}|${s.fieldErrors.nominee_aadhaar || ''}|${s.fieldErrors.nominee_relationship || ''}`;
  });

  const isOpc = isOpcCompanyType(company.companyType);
  const minRequiredDirectors = getMinRequiredPromoters(company.companyType);
  const maxAllowedDirectors = getMaxAllowedPromoters(company.companyType);
  const isMaxDirectorsReached = maxAllowedDirectors !== null && directors.length >= maxAllowedDirectors;
  const visibleDirectors = isOpc ? directors.slice(0, 1) : directors;

  const getNomineeError = (k: string) => useCompanyRegistrationStore.getState().fieldErrors[k];
  const setNomineeError = (k: string, msg: string) => {
    const current = useCompanyRegistrationStore.getState().fieldErrors;
    if (current[k] !== msg) setFieldErrors({ ...current, [k]: msg });
  };
  const clearFieldError = (key: string) => clearFieldErrorInStore(key);

  React.useEffect(() => {
    if (directors.length === 0) {
      const initialId = `dir-${Date.now()}`;
      addDirector(createBlankDirector(initialId, isOpc));
      setExpandedDirectorId(initialId);
    } else if (expandedDirectorId === null && directors.length > 0) {
      setExpandedDirectorId(directors[0].id);
    }
  }, []);

  const [deletingDirector, setDeletingDirector] = useState<DirectorInfo | null>(null);

  // Auto-recalculate total subscribed shares & individual percentage
  const totalSubscribedShares = directors.reduce(
    (sum, d) => sum + (Number(d.numberOfShares) || 0),
    0
  );

  const getShareholdingPct = (shares: number | undefined | null): string => {
    if (isOpc) return '100%';
    if (shares === undefined || shares === null) return 'N/A';
    if (shares === 0) return '0%';
    if (!totalSubscribedShares || totalSubscribedShares <= 0) return 'N/A';
    const pct = (Number(shares) / totalSubscribedShares) * 100;
    if (isNaN(pct)) return 'N/A';
    return pct % 1 === 0 ? `${pct.toFixed(0)}%` : `${pct.toFixed(1)}%`;
  };

  const handleAddPromoter = () => {
    if (isMaxDirectorsReached) return;
    const newId = `dir-${Date.now()}`;
    addDirector(createBlankDirector(newId, false));
    setExpandedDirectorId(newId);
  };

  const handleSaveDirector = (id: string, updatedFields: Partial<DirectorInfo>) => {
    updateDirector(id, updatedFields);
    setExpandedDirectorId(null);
  };

  const handleConfirmDelete = () => {
    if (deletingDirector) {
      const dirId = deletingDirector.id;
      removeDirector(dirId);
      if (expandedDirectorId === dirId) setExpandedDirectorId(null);
      const prefix = `dir_${dirId}_`;
      const currentErrors = useCompanyRegistrationStore.getState().fieldErrors;
      const nextErrors = Object.fromEntries(
        Object.entries(currentErrors).filter(([k]) => !k.startsWith(prefix))
      );
      setFieldErrors(nextErrors);
      setDeletingDirector(null);
    }
  };

  const handleNomineeAlphabeticChange = (key: 'name' | 'relationship', val: string, validator?: (v: string) => string | null) => {
    const sanitized = sanitizeAlphabeticInput(val, 30);
    setOpcNominee({ ...opcNominee, [key]: sanitized } as any);
    if (validator && !validator(sanitized)) clearFieldError(`nominee_${key}`);
  };

  const handleNomineeAlphabeticBlur = (key: 'name' | 'relationship', validator: (v: string) => string | null) => {
    const raw = (opcNominee?.[key] as string) || '';
    const trimmed = sanitizeAlphabeticOnBlur(raw, 30);
    if (trimmed !== raw) setOpcNominee({ ...opcNominee, [key]: trimmed } as any);
    const err = validator(trimmed);
    if (err) setNomineeError(`nominee_${key}`, err);
    else clearFieldError(`nominee_${key}`);
  };

  const handleNomineeChange = (key: keyof OpcNomineeInfo, val: string, validator?: (v: string) => string | null) => {
    setOpcNominee({ ...opcNominee, [key]: val } as any);
    if (validator && !validator(val)) clearFieldError(`nominee_${key}`);
  };

  const handleNomineeDobChange = (val: string) => {
    setOpcNominee({ ...opcNominee, dob: val } as any);
    const err = validateDirectorDob(val);
    if (err) setNomineeError('nominee_dob', err);
    else clearFieldError('nominee_dob');
  };

  const handleNomineeBlur = (key: keyof OpcNomineeInfo, validator: (v: string) => string | null) => {
    const raw = (opcNominee?.[key] as string) || '';
    const trimmed = raw.trim();
    if (trimmed !== raw) setOpcNominee({ ...opcNominee, [key]: trimmed } as any);
    const err = validator(trimmed);
    if (err) setNomineeError(`nominee_${key}`, err);
    else clearFieldError(`nominee_${key}`);
  };

  const handleNomineeEmailChange = (val: string) => {
    const { sanitized, error } = processEmailChange(val);
    setOpcNominee({ ...opcNominee, email: sanitized } as any);
    if (error) setNomineeError('nominee_email', error);
    else clearFieldError('nominee_email');
  };

  const handleNomineeEmailBlur = () => {
    const raw = (opcNominee?.email as string) || '';
    const trimmed = sanitizeEmailOnBlur(raw);
    if (trimmed !== raw) setOpcNominee({ ...opcNominee, email: trimmed } as any);
    const err = validateDirectorEmail(trimmed);
    if (err) setNomineeError('nominee_email', err);
    else clearFieldError('nominee_email');
  };

  const handleNomineePhoneChange = (val: string) => {
    const { sanitized, error } = processIndianMobileChange(val);
    setOpcNominee({ ...opcNominee, phone: sanitized } as any);
    if (error) setNomineeError('nominee_phone', error);
    else clearFieldError('nominee_phone');
  };

  const handleNomineePhoneBlur = () => {
    const raw = (opcNominee?.phone as string) || '';
    const trimmed = raw.trim();
    const err = validateDirectorMobile(trimmed);
    if (err) setNomineeError('nominee_phone', err);
    else clearFieldError('nominee_phone');
  };

  return (
    <View style={styles.container}>
      <View style={styles.sectionHeaderRow}>
        <View style={styles.sectionIconBox}>
          <Ionicons name="people-outline" size={18} color="#FF8A00" />
        </View>
        <View style={styles.sectionTitleWrap}>
          <Text style={styles.heading}>
            {isOpc ? 'Sole Member / Director Details' : 'Promoter / Director Details'}
          </Text>
          <Text style={styles.subheading}>
            {isOpc
              ? 'Enter essential details of the sole member/director for CA processing.'
              : 'Enter essential details of all promoters/directors for CA processing.'}
          </Text>
        </View>
      </View>

      {!!directorsCountError && (
        <Text style={[styles.errorText, { marginBottom: 12 }]}>{directorsCountError}</Text>
      )}

      {visibleDirectors.map((director, idx) => (
        <PromoterDirectorCard
          key={director.id}
          director={director}
          index={idx}
          isOpc={isOpc}
          isExpanded={expandedDirectorId === director.id}
          canRemove={!isOpc && directors.length > minRequiredDirectors}
          shareholdingPct={getShareholdingPct(director.numberOfShares)}
          onToggleExpand={() =>
            setExpandedDirectorId(expandedDirectorId === director.id ? null : director.id)
          }
          onSave={(updatedFields) => handleSaveDirector(director.id, updatedFields)}
          onDeleteRequest={() => setDeletingDirector(director)}
        />
      ))}

      {!isOpc && (
        isMaxDirectorsReached ? (
          <View style={{ marginTop: 8, padding: 12, backgroundColor: '#F1F5F9', borderRadius: 8 }}>
            <Text style={{ fontSize: 13, color: '#475569', textAlign: 'center' }}>
              Maximum of {maxAllowedDirectors} promoters reached.
            </Text>
          </View>
        ) : (
          <TouchableOpacity style={styles.addBtn} onPress={handleAddPromoter} activeOpacity={0.7}>
            <Ionicons name="add-circle-outline" size={20} color="#083B75" />
            <Text style={styles.addBtnText}>+ Add Promoter / Director</Text>
          </TouchableOpacity>
        )
      )}

      {isOpc && (
        <View style={[styles.card, { marginTop: 8 }]}>
          <View style={styles.cardHeader}>
            <View style={styles.cardHeaderLeft}>
              <View style={styles.avatarBox}>
                <Ionicons name="shield-checkmark-outline" size={18} color="#FF8A00" />
              </View>
              <View style={styles.cardTitleGroup}>
                <Text style={styles.cardTitle}>OPC Nominee Details *</Text>
                <Text style={styles.cardSubtitle}>
                  Mandatory under Companies Act §3(1)(c) for sole member succession
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.cardContent}>
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Nominee Full Name (as in PAN) *</Text>
              <TextInput
                style={[styles.input, !!getNomineeError('nominee_name') && styles.inputError]}
                value={opcNominee?.name || ''}
                onChangeText={(v) => handleNomineeAlphabeticChange('name', v, (val) => validatePersonName(val, true, 'Nominee full name'))}
                onBlur={() => handleNomineeAlphabeticBlur('name', (val) => validatePersonName(val, true, 'Nominee full name'))}
                placeholder="Enter nominee's full legal name"
                placeholderTextColor="#94A3B8"
                maxLength={30}
              />
              {!!getNomineeError('nominee_name') && (
                <Text style={styles.errorText}>{getNomineeError('nominee_name')}</Text>
              )}
            </View>

            <View style={styles.row}>
              <View style={[styles.fieldGroup, styles.halfField]}>
                <Text style={styles.label}>Nominee PAN *</Text>
                <TextInput
                  style={[styles.input, !!getNomineeError('nominee_pan') && styles.inputError]}
                  value={opcNominee?.pan || ''}
                  onChangeText={(v) => handleNomineeChange('pan', v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10), validateDirectorPan)}
                  onBlur={() => handleNomineeBlur('pan', validateDirectorPan)}
                  placeholder="10-character PAN"
                  placeholderTextColor="#94A3B8"
                  autoCapitalize="characters"
                  maxLength={10}
                />
                {!!getNomineeError('nominee_pan') && (
                  <Text style={styles.errorText}>{getNomineeError('nominee_pan')}</Text>
                )}
              </View>

              <View style={[styles.fieldGroup, styles.halfField]}>
                <Text style={styles.label}>Relationship</Text>
                <TextInput
                  style={[styles.input, !!getNomineeError('nominee_relationship') && styles.inputError]}
                  value={opcNominee?.relationship || ''}
                  onChangeText={(v) => handleNomineeAlphabeticChange('relationship', v, validateNomineeRelationship)}
                  onBlur={() => handleNomineeAlphabeticBlur('relationship', validateNomineeRelationship)}
                  placeholder="e.g. Spouse / Brother"
                  placeholderTextColor="#94A3B8"
                  maxLength={30}
                />
                {!!getNomineeError('nominee_relationship') && (
                  <Text style={styles.errorText}>{getNomineeError('nominee_relationship')}</Text>
                )}
              </View>
            </View>

            <View style={styles.row}>
              <View style={[styles.fieldGroup, styles.halfField]}>
                <Text style={styles.label}>Nominee Email *</Text>
                <TextInput
                  style={[styles.input, !!getNomineeError('nominee_email') && styles.inputError]}
                  value={opcNominee?.email || ''}
                  onChangeText={handleNomineeEmailChange}
                  onBlur={handleNomineeEmailBlur}
                  placeholder="Enter Email Address"
                  placeholderTextColor="#94A3B8"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  maxLength={254}
                />
                {!!getNomineeError('nominee_email') && (
                  <Text style={styles.errorText}>{getNomineeError('nominee_email')}</Text>
                )}
              </View>

              <View style={[styles.fieldGroup, styles.halfField]}>
                <Text style={styles.label}>Nominee Mobile *</Text>
                <TextInput
                  style={[styles.input, !!getNomineeError('nominee_phone') && styles.inputError]}
                  value={opcNominee?.phone || ''}
                  onChangeText={handleNomineePhoneChange}
                  onBlur={handleNomineePhoneBlur}
                  placeholder="Enter 10-digit Mobile"
                  placeholderTextColor="#94A3B8"
                  keyboardType="phone-pad"
                  maxLength={10}
                />
                {!!getNomineeError('nominee_phone') && (
                  <Text style={styles.errorText}>{getNomineeError('nominee_phone')}</Text>
                )}
              </View>
            </View>

            <View style={styles.row}>
              <View style={[styles.fieldGroup, styles.halfField]}>
                <UniversalDatePicker
                  label="Nominee Date of Birth"
                  required
                  value={opcNominee?.dob || ''}
                  onChange={handleNomineeDobChange}
                  error={getNomineeError('nominee_dob')}
                  valueFormat="DD-MM-YYYY"
                  placeholder="DD-MM-YYYY"
                  iconColor="#FF8A00"
                  showErrorText={false}
                  containerStyle={styles.datePickerContainer}
                  inputStyle={[styles.datePickerInput, !!getNomineeError('nominee_dob') && styles.inputError]}
                  textStyle={styles.datePickerText}
                />
                {!!getNomineeError('nominee_dob') && (
                  <Text style={styles.errorText}>{getNomineeError('nominee_dob')}</Text>
                )}
              </View>

              <View style={[styles.fieldGroup, styles.halfField]}>
                <Text style={styles.label}>Nominee Aadhaar (Optional)</Text>
                <TextInput
                  style={[styles.input, !!getNomineeError('nominee_aadhaar') && styles.inputError]}
                  value={opcNominee?.aadhaar || ''}
                  onChangeText={(v) => handleNomineeChange('aadhaar', v.replace(/\D/g, '').slice(0, 12), validateNomineeAadhaar)}
                  onBlur={() => handleNomineeBlur('aadhaar', validateNomineeAadhaar)}
                  placeholder="12-digit Aadhaar"
                  placeholderTextColor="#94A3B8"
                  keyboardType="numeric"
                  maxLength={12}
                />
                {!!getNomineeError('nominee_aadhaar') && (
                  <Text style={styles.errorText}>{getNomineeError('nominee_aadhaar')}</Text>
                )}
              </View>
            </View>
          </View>
        </View>
      )}

      {/* Delete Confirmation Modal */}
      <DeleteDirectorModal
        visible={!!deletingDirector}
        directorName={deletingDirector?.name || ''}
        onCancel={() => setDeletingDirector(null)}
        onConfirm={handleConfirmDelete}
      />
    </View>
  );
};
