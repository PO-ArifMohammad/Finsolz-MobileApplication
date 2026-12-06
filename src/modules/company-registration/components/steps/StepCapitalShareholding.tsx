import React, { useEffect, useState } from 'react';
import { View, Text, TextInput } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useCompanyRegistrationStore } from '../../store/companyRegistrationSlice';
import { CompanySectionCard } from '../CompanySectionCard/CompanySectionCard';
import { validateCapitalNumeric, isOpcCompanyType } from '../../validation/companySchema';
import {
  processCapitalAmountChange,
  sanitizeCapitalOnBlur,
  validateFaceValueAgainstCapital,
  computeAuthorisedShares,
  computeSubscribedCapital,
  formatCapitalShares,
  formatCapitalCurrency,
  processAllocatedSharesChange,
  validateAllocatedShares,
  formatTotalAllocationExcessError,
  getShareholdingSuccessSubtitle,
  DEFAULT_AUTH_CAPITAL_LIMITS,
  DEFAULT_FACE_VALUE_LIMITS,
} from '@/shared/validators/capitalValidator';
import { styles } from './StepCapitalShareholding.styles';

export const StepCapitalShareholding: React.FC = () => {
  const company = useCompanyRegistrationStore((state) => state.draft.company);
  const directors = useCompanyRegistrationStore((state) => state.draft.directors);
  const updateDetails = useCompanyRegistrationStore((state) => state.updateCompanyDetails);
  const updateDirector = useCompanyRegistrationStore((state) => state.updateDirector);
  const fieldErrors = useCompanyRegistrationStore((state) => state.fieldErrors);
  const setFieldErrors = useCompanyRegistrationStore((state) => state.setFieldErrors);

  const [rawAuthCapital, setRawAuthCapital] = useState<string | undefined>(undefined);
  const [rawFaceValue, setRawFaceValue] = useState<string | undefined>(undefined);
  const [rawShares, setRawShares] = useState<Record<string, string>>({});

  const displayAuthCapital = rawAuthCapital !== undefined ? rawAuthCapital : (company.authorizedCapital ? String(company.authorizedCapital) : '');
  const displayFaceValue = rawFaceValue !== undefined ? rawFaceValue : (company.faceValuePerShare ? String(company.faceValuePerShare) : '');

  const isOpc = isOpcCompanyType(company.companyType);
  const faceValue = Number(company.faceValuePerShare) || 0;
  const authCapital = Number(company.authorizedCapital) || 0;
  const hasAuthError = !!fieldErrors.authorizedCapital;
  const hasFaceError = !!fieldErrors.faceValuePerShare;

  const totalAuthShares = computeAuthorisedShares(authCapital, faceValue, hasAuthError || hasFaceError);
  const totalSubscribedShares = isOpc
    ? totalAuthShares
    : directors.reduce((sum, d) => sum + (Number(d.numberOfShares) || 0), 0);
  const derivedSubscribedCapital = computeSubscribedCapital(
    isOpc,
    authCapital,
    totalSubscribedShares,
    faceValue,
    hasAuthError || hasFaceError
  );

  const formattedAuthShares = formatCapitalShares(totalAuthShares);
  const formattedSubscribedCapital = formatCapitalCurrency(derivedSubscribedCapital);

  // Auto-update derived values in store
  useEffect(() => {
    updateDetails({ numberOfShares: totalAuthShares, paidUpCapital: derivedSubscribedCapital });
  }, [authCapital, faceValue, totalSubscribedShares, isOpc]);

  // For OPC, automatically assign 100% shares to the single promoter if present
  useEffect(() => {
    if (isOpc && directors.length > 0 && totalAuthShares > 0 && directors[0].numberOfShares !== totalAuthShares) {
      updateDirector(directors[0].id, { numberOfShares: totalAuthShares, amountSubscribed: totalAuthShares * faceValue });
    }
  }, [isOpc, totalAuthShares, directors, faceValue]);

  const handleAuthCapitalChange = (val: string) => {
    const res = processCapitalAmountChange(val, DEFAULT_AUTH_CAPITAL_LIMITS, 'Authorised Capital');
    setRawAuthCapital(res.sanitized);
    const next = { ...fieldErrors };
    if (res.error) next.authorizedCapital = res.error; else delete next.authorizedCapital;
    updateDetails({ authorizedCapital: res.sanitized === '' ? undefined : res.numericValue });
    const fvErr = validateFaceValueAgainstCapital(Number(company.faceValuePerShare) || 0, res.numericValue);
    if (fvErr) next.faceValuePerShare = fvErr;
    else if (next.faceValuePerShare?.startsWith('Authorised Capital')) delete next.faceValuePerShare;
    setFieldErrors(next);
  };

  const handleAuthCapitalBlur = () => {
    const current = rawAuthCapital !== undefined ? rawAuthCapital : (company.authorizedCapital ? String(company.authorizedCapital) : '');
    const blurred = sanitizeCapitalOnBlur(current, DEFAULT_AUTH_CAPITAL_LIMITS);
    setRawAuthCapital(blurred);
    const numVal = blurred === '' ? undefined : (Number(blurred) || 0);
    updateDetails({ authorizedCapital: numVal });
    const err = validateCapitalNumeric(blurred, 'Authorised Capital', DEFAULT_AUTH_CAPITAL_LIMITS);
    const next = { ...fieldErrors };
    if (err) next.authorizedCapital = err; else delete next.authorizedCapital;
    const fvErr = validateFaceValueAgainstCapital(Number(company.faceValuePerShare) || 0, numVal);
    if (fvErr) next.faceValuePerShare = fvErr;
    else if (next.faceValuePerShare?.startsWith('Authorised Capital')) delete next.faceValuePerShare;
    setFieldErrors(next);
  };

  const handleFaceValueChange = (val: string) => {
    const res = processCapitalAmountChange(val, DEFAULT_FACE_VALUE_LIMITS, 'Face Value per Share');
    setRawFaceValue(res.sanitized);
    const next = { ...fieldErrors };
    if (res.error) {
      next.faceValuePerShare = res.error;
    } else {
      delete next.faceValuePerShare;
      const fvErr = validateFaceValueAgainstCapital(res.numericValue, Number(company.authorizedCapital) || 0);
      if (fvErr) next.faceValuePerShare = fvErr;
    }
    updateDetails({ faceValuePerShare: res.sanitized === '' ? undefined : res.numericValue });
    setFieldErrors(next);
  };

  const handleFaceValueBlur = () => {
    const current = rawFaceValue !== undefined ? rawFaceValue : (company.faceValuePerShare ? String(company.faceValuePerShare) : '');
    const blurred = sanitizeCapitalOnBlur(current, DEFAULT_FACE_VALUE_LIMITS);
    setRawFaceValue(blurred);
    const numVal = blurred === '' ? undefined : (Number(blurred) || 0);
    updateDetails({ faceValuePerShare: numVal });
    const err = validateCapitalNumeric(blurred, 'Face Value per Share', DEFAULT_FACE_VALUE_LIMITS);
    const next = { ...fieldErrors };
    if (err) {
      next.faceValuePerShare = err;
    } else {
      delete next.faceValuePerShare;
      const fvErr = validateFaceValueAgainstCapital(numVal, Number(company.authorizedCapital) || 0);
      if (fvErr) next.faceValuePerShare = fvErr;
    }
    setFieldErrors(next);
  };

  const handleShareAllocationChange = (dirId: string, sharesInput: string) => {
    const errorKey = `dir_${dirId}_shares`;
    const res = processAllocatedSharesChange(sharesInput, totalAuthShares);
    setRawShares((prev) => ({ ...prev, [dirId]: res.sanitized }));
    const next = { ...fieldErrors };
    if (res.error) next[errorKey] = res.error; else delete next[errorKey];

    const updatedShares = res.sanitized === '' ? undefined : res.numericValue;
    const newTotalAllocated = directors.reduce((sum, d) => {
      const s = d.id === dirId ? (updatedShares || 0) : (Number(d.numberOfShares) || 0);
      return sum + s;
    }, 0);
    const excessErr = formatTotalAllocationExcessError(newTotalAllocated, totalAuthShares);
    if (excessErr) next.shareholdingTotal = excessErr; else delete next.shareholdingTotal;

    setFieldErrors(next);
    const allocatedAmt = updatedShares ? Math.round(updatedShares * faceValue * 100) / 100 : 0;
    updateDirector(dirId, { numberOfShares: updatedShares, amountSubscribed: allocatedAmt });
  };

  const handleShareAllocationBlur = (dirId: string) => {
    const errorKey = `dir_${dirId}_shares`;
    if (rawShares[dirId] !== undefined) {
      const err = validateAllocatedShares(rawShares[dirId], totalAuthShares, true);
      const next = { ...fieldErrors };
      if (err) next[errorKey] = err; else delete next[errorKey];
      setFieldErrors(next);
    }
  };

  const getSharePercentageStr = (shares: number | undefined): string => {
    if (isOpc) return '100%';
    if (!shares || !totalSubscribedShares || totalSubscribedShares <= 0) return '--';
    const pct = (Number(shares) / totalSubscribedShares) * 100;
    if (isNaN(pct)) return '--';
    return pct % 1 === 0 ? `${pct.toFixed(0)}%` : `${pct.toFixed(1)}%`;
  };

  const totalAllocationExcessError = !isOpc && totalAuthShares > 0
    ? formatTotalAllocationExcessError(totalSubscribedShares, totalAuthShares)
    : null;
  const isFaceValueNotExceedingAuth = authCapital > 0 && faceValue > 0 ? (faceValue <= authCapital && authCapital % faceValue === 0) : true;
  const isCapitalValid = authCapital > 0 && derivedSubscribedCapital <= authCapital && !hasAuthError;
  const isFaceValueValid = faceValue > 0 && isFaceValueNotExceedingAuth && !hasFaceError;
  const hasEmptyAllocations = !isOpc && directors.some((d) => d.numberOfShares === undefined || d.numberOfShares === null || String(d.numberOfShares).trim() === '');
  const hasZeroOrNegativeAllocations = !isOpc && directors.some((d) => Number(d.numberOfShares) <= 0);
  const isShareholdingValid = isOpc || (directors.length > 0 && totalSubscribedShares > 0 && !totalAllocationExcessError && !hasEmptyAllocations && !hasZeroOrNegativeAllocations && Object.keys(fieldErrors).length === 0);
  const isAllValid = isCapitalValid && isFaceValueValid && isShareholdingValid && totalAuthShares > 0;

  return (
    <View style={styles.container}>
      {/* Capital Details */}
      <CompanySectionCard
        iconName="cash-outline"
        title="Capital Details"
        description="Define authorized capital, face value, and view derived subscribed capital."
      >
        <View style={styles.row}>
          <View style={[styles.fieldGroup, styles.halfField]}>
            <View style={styles.labelContainer}>
              <Text style={styles.label} numberOfLines={2}>
                Authorised Capital <Text style={styles.currencySymbol}>(₹)</Text> <Text style={styles.requiredAsterisk}>*</Text>
              </Text>
            </View>
            <TextInput
              style={[styles.input, !!fieldErrors.authorizedCapital && styles.inputError]}
              value={displayAuthCapital}
              onChangeText={handleAuthCapitalChange}
              onBlur={handleAuthCapitalBlur}
              keyboardType="decimal-pad"
              maxLength={15}
              placeholder="e.g. 100000"
              placeholderTextColor="#94A3B8"
            />
            {!!fieldErrors.authorizedCapital && <Text style={styles.errorText}>{fieldErrors.authorizedCapital}</Text>}
          </View>

          <View style={[styles.fieldGroup, styles.halfField]}>
            <View style={styles.labelContainer}>
              <Text style={styles.label} numberOfLines={2}>
                Face Value per Share <Text style={styles.currencySymbol}>(₹)</Text> <Text style={styles.requiredAsterisk}>*</Text>
              </Text>
            </View>
            <TextInput
              style={[styles.input, !!fieldErrors.faceValuePerShare && styles.inputError]}
              value={displayFaceValue}
              onChangeText={handleFaceValueChange}
              onBlur={handleFaceValueBlur}
              keyboardType="decimal-pad"
              maxLength={8}
              placeholder="e.g. 10"
              placeholderTextColor="#94A3B8"
            />
            {!!fieldErrors.faceValuePerShare && <Text style={styles.errorText}>{fieldErrors.faceValuePerShare}</Text>}
          </View>
        </View>

        <View style={styles.row}>
          <View style={[styles.fieldGroup, styles.halfField]}>
            <View style={styles.labelContainer}>
              <Text style={styles.label} numberOfLines={2}>
                Authorised Shares (Calculated)
              </Text>
            </View>
            <View style={styles.readOnlyInput}>
              <Text style={styles.readOnlyText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
                {formattedAuthShares}
              </Text>
            </View>
          </View>
          <View style={[styles.fieldGroup, styles.halfField]}>
            <View style={styles.labelContainer}>
              <Text style={styles.label} numberOfLines={2}>
                Subscribed Capital (Calculated)
              </Text>
            </View>
            <View style={styles.readOnlyInput}>
              <Text style={styles.readOnlyText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
                {formattedSubscribedCapital}
              </Text>
            </View>
          </View>
        </View>
      </CompanySectionCard>

      {/* Shareholding Pattern */}
      <CompanySectionCard
        iconName="pie-chart-outline"
        title="Shareholding Pattern"
        description="Equity subscription and allocation percentage among founders."
      >
        {isOpc && (
          <Text style={styles.opcNote}>
            In a One Person Company (OPC), 100% equity shareholding is automatically allocated to the single member.
          </Text>
        )}

        {isOpc ? (
          <View style={styles.shareCard}>
            <View style={styles.shareRow}>
              <View style={styles.shareInfo}>
                <Text style={styles.shareName}>Single Member / Shareholder</Text>
                <Text style={styles.shareDetailText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
                  Shares: {formattedAuthShares} • Subscribed Amount: {formattedSubscribedCapital}
                </Text>
              </View>
              <View style={styles.shareStatsRight}>
                <View style={styles.shareBadge}>
                  <Text style={styles.shareBadgeText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>100%</Text>
                </View>
              </View>
            </View>
          </View>
        ) : directors.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="people-outline" size={32} color="#94A3B8" />
            <Text style={styles.emptyText}>No promoter/share subscription details added yet.</Text>
          </View>
        ) : (
          directors.map((dir, idx) => {
            const allocatedShares = dir.numberOfShares || 0;
            const allocatedAmount = allocatedShares * faceValue;
            return (
              <View key={dir.id || `dir-${idx}`} style={styles.shareCard}>
                <View style={styles.shareRow}>
                  <View style={styles.shareInfo}>
                    <Text style={styles.shareName} numberOfLines={1}>{dir.name || `Promoter / Director #${idx + 1}`}</Text>
                    <Text style={styles.shareDetailText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
                      PAN: {dir.pan || 'N/A'} • Subscribed Amount: {formatCapitalCurrency(allocatedAmount)}
                    </Text>
                  </View>
                  <View style={styles.shareStatsRight}>
                    <View style={styles.shareBadge}>
                      <Text style={styles.shareBadgeText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
                        {getSharePercentageStr(dir.numberOfShares)}
                      </Text>
                    </View>
                  </View>
                </View>

                <View style={styles.shareInputRow}>
                  <View style={styles.halfField}>
                    <Text style={styles.shareInputLabel}>
                      Allocated Shares <Text style={styles.requiredAsterisk}>*</Text>
                    </Text>
                    <TextInput
                      style={[styles.smallInput, !!fieldErrors[`dir_${dir.id}_shares`] && styles.inputError]}
                      value={rawShares[dir.id] !== undefined ? rawShares[dir.id] : (dir.numberOfShares ? String(dir.numberOfShares) : '')}
                      onChangeText={(val) => handleShareAllocationChange(dir.id, val)}
                      onBlur={() => handleShareAllocationBlur(dir.id)}
                      keyboardType="number-pad"
                      maxLength={12}
                      placeholder="Enter shares"
                      placeholderTextColor="#94A3B8"
                    />
                    {!!fieldErrors[`dir_${dir.id}_shares`] && (
                      <Text style={[styles.errorText, { fontSize: 11, marginTop: 2 }]}>
                        {fieldErrors[`dir_${dir.id}_shares`]}
                      </Text>
                    )}
                  </View>
                  <View style={styles.halfField}>
                    <Text style={styles.shareInputLabel}>Amount (Calculated)</Text>
                    <View style={styles.readOnlySmallInput}>
                      <Text style={styles.readOnlySmallText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
                        {formatCapitalCurrency(allocatedAmount)}
                      </Text>
                    </View>
                  </View>
                </View>
              </View>
            );
          })
        )}

        {/* Dynamic Totals Summary */}
        <View style={styles.totalsCard}>
          <View style={styles.totalsRow}>
            <Text style={styles.totalsLabel}>Total Subscribed Shares</Text>
            <Text style={styles.totalsValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
              {totalSubscribedShares > 0 ? `${totalSubscribedShares.toLocaleString('en-IN')} shares` : '—'}
            </Text>
          </View>
          <View style={styles.totalsRow}>
            <Text style={styles.totalsLabel}>Total Subscribed Capital</Text>
            <Text style={styles.totalsValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
              {formatCapitalCurrency(derivedSubscribedCapital)}
            </Text>
          </View>
          <View style={styles.totalsRow}>
            <Text style={styles.totalsLabel}>Total Share Allocation</Text>
            <Text style={styles.totalsValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
              {totalSubscribedShares > 0 ? '100%' : '—'}
            </Text>
          </View>
        </View>

        {/* Validation Status Banner */}
        <View style={[styles.validationBox, isAllValid ? styles.validBox : styles.invalidBox]}>
          <Ionicons name={isAllValid ? 'checkmark-circle' : 'alert-circle'} size={20} color={isAllValid ? '#166534' : '#991B1B'} />
          <View style={{ flex: 1 }}>
            {isAllValid ? (
              <>
                <Text style={styles.validationTitle}>Capital and share allocation validated successfully.</Text>
                <Text style={styles.validationSubtitle}>
                  {getShareholdingSuccessSubtitle(totalSubscribedShares, totalAuthShares, derivedSubscribedCapital, isOpc)}
                </Text>
              </>
            ) : (
              <Text style={[styles.validationText, { color: '#991B1B' }]}>
                {fieldErrors.shareholdingTotal || totalAllocationExcessError || fieldErrors.authorizedCapital || fieldErrors.faceValuePerShare ||
                  (hasEmptyAllocations ? 'Please enter allocated shares for all promoters/shareholders.' : '') ||
                  (!isFaceValueNotExceedingAuth ? (validateFaceValueAgainstCapital(faceValue, authCapital) || 'Authorised Capital must be at least equal to Face Value per Share.') : '') ||
                  (!isCapitalValid ? 'Subscribed Capital cannot exceed Authorised Capital.' : '') ||
                  'Please fill all required capital and share allocation details.'}
              </Text>
            )}
          </View>
        </View>
      </CompanySectionCard>
    </View>
  );
};

export default StepCapitalShareholding;
