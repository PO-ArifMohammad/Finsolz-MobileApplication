import React, { useState, useEffect, useRef } from 'react';
import { View, TouchableOpacity, Alert, Text, ActivityIndicator, BackHandler, Keyboard } from 'react-native';
import { useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KeyboardAwareScrollView } from '@/shared/components/KeyboardAwareFormLayout';
import { KeyboardStickyFooter } from '@/shared/components/KeyboardStickyFooter';
import { LoanStepIndicator } from '@/shared/components/LoanStepIndicator';
import { UniversalDraftModal } from '@/shared/components/UniversalDraftModal';
import { useCompanyRegistrationStore } from '../../store/companyRegistrationSlice';
import { useCompanyRegistrationDraftGuard } from '../../hooks/useCompanyRegistrationDraftGuard';
import { LinearGradient } from 'expo-linear-gradient';
import { validateRegistrationStep } from '../../validation/companyStepValidation';
import { validatePromotersNavigationGuard } from '../../validation/directorGuard';
import { showCompanyRegistrationErrorAlert, isConflictError } from '../../utils/companyRegistrationError';
import {
  executeCompanyTypeResetFlow, persistCompanyRegistrationStep, resolveConflictApplicationNumberV1,
  showExistingApplicationAlert, showStepValidationAlert, submitCompanyRegistrationV1,
} from '../../hooks/useCompanyRegistrationWorkflow';

import { StepCompanyType } from '../../components/steps/StepCompanyType';
import { StepCombinedDetails } from '../../components/steps/StepCombinedDetails';
import { StepRegisteredOffice } from '../../components/steps/StepRegisteredOffice';
import { StepPromoters } from '../../components/steps/StepPromoters';
import { StepCapitalShareholding } from '../../components/steps/StepCapitalShareholding';
import { StepDocumentsKYC } from '../../components/steps/StepDocumentsKYC';
import { StepReviewApplication } from '../../components/steps/StepReviewApplication';
import { StepSubmissionSuccess } from '../../components/steps/StepSubmissionSuccess';

import { getFooterInsetStyle, getTopPaddingStyle, styles } from './CompanyRegistrationScreen.styles';

const STEP_NAMES = [
  'Company Structure', 'Company Details & Names', 'Registered Office Details',
  'Promoter / Director Details', 'Shareholding & Capital', 'Documents & KYC Checklist',
  'Review Application', 'Submission Success',
];

const STEP_COMPONENTS = [
  StepCompanyType, StepCombinedDetails, StepRegisteredOffice, StepPromoters,
  StepCapitalShareholding, StepDocumentsKYC, StepReviewApplication, StepSubmissionSuccess,
];

export const CompanyRegistrationScreen: React.FC = () => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const draft = useCompanyRegistrationStore((state) => state.draft);
  const editingStep = useCompanyRegistrationStore((state) => state.editingStep);
  const editingSection = useCompanyRegistrationStore((state) => state.editingSection);
  const {
    setStep, clearEditingStep, submitRegistrationSuccess, resetRegistration,
    setFieldErrors, setExpandedDirectorId, saveActiveDirectorDraft,
  } = useCompanyRegistrationStore();

  const {
    showDraftModal, openDraftModal, handleSaveAndExit, handleDiscardAndExit,
    handleCancel, markSubmitted, hasAnyDataEntered, clearCompanyRegistrationDraft,
  } = useCompanyRegistrationDraftGuard();

  const [isSubmitting, setIsSubmitting] = useState(false);
  const isSubmittingRef = useRef(false);
  const scrollViewRef = useRef<any>(null);

  const currentStep = draft.currentStep;
  const totalSteps = STEP_NAMES.length;
  const isEditing = editingStep !== null && editingStep === currentStep;

  useEffect(() => {
    Keyboard.dismiss();
    const targetY = isEditing && currentStep === 1 && editingSection === 'activity' ? 550 : isEditing && currentStep === 3 && editingSection === 'nominee' ? 650 : 0;
    scrollViewRef.current?.scrollTo({ y: targetY, animated: false });
    const frameId = requestAnimationFrame(() => scrollViewRef.current?.scrollTo({ y: targetY, animated: false }));
    return () => cancelAnimationFrame(frameId);
  }, [currentStep, isEditing, editingSection]);

  useEffect(() => {
    const init = useCompanyRegistrationStore.getState().draft;
    if (init.status === 'Submitted' || init.currentStep === 7) resetRegistration();
    return () => {
      clearEditingStep();
      const curr = useCompanyRegistrationStore.getState().draft;
      if (curr.status === 'Submitted' || curr.currentStep === 7) resetRegistration();
    };
  }, [clearEditingStep, resetRegistration]);

  useEffect(() => {
    const onBackPress = () => {
      if (currentStep === 7) return false;
      if (showDraftModal) return true;
      if (hasAnyDataEntered()) {
        openDraftModal();
        return true;
      }
      return false;
    };
    const sub = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => sub.remove();
  }, [currentStep, showDraftModal, openDraftModal, hasAnyDataEntered]);

  const handleHeaderBack = () => {
    Keyboard.dismiss();
    if (isEditing || currentStep >= 6) return;
    if (currentStep === 3) {
      const activeDraft = useCompanyRegistrationStore.getState().activeDirectorDraft;
      if (activeDraft?.formData && activeDraft.isDirty) saveActiveDirectorDraft();
    }
    if (currentStep > 0) {
      setFieldErrors({});
      setStep(currentStep - 1);
      return;
    }
    if (hasAnyDataEntered()) {
      openDraftModal();
    } else {
      router.back();
    }
  };

  const handleUpdateAndContinue = async () => {
    if (isSubmitting || isSubmittingRef.current) return;

    if (currentStep === 0) {
      const initType = useCompanyRegistrationStore.getState().reviewEditInitialCompanyType;
      const curType = useCompanyRegistrationStore.getState().draft.company.companyType;
      if (initType && curType && curType !== initType) {
        await executeCompanyTypeResetFlow(curType, setIsSubmitting, isSubmittingRef);
        return;
      }
    }

    if (currentStep === 3) {
      const activeDraft = useCompanyRegistrationStore.getState().activeDirectorDraft;
      const guardResult = validatePromotersNavigationGuard({ draft, activeDirectorDraft: activeDraft });
      if (!guardResult.canNavigate) {
        if (guardResult.fieldErrors && Object.keys(guardResult.fieldErrors).length > 0) setFieldErrors(guardResult.fieldErrors);
        if (guardResult.firstInvalidDirectorId) setExpandedDirectorId(guardResult.firstInvalidDirectorId);
        Alert.alert('Incomplete Section', guardResult.errorMessage || 'Please fill all required fields correctly before proceeding.');
        return;
      }
      if (activeDraft?.formData && activeDraft.isDirty) saveActiveDirectorDraft();
    }

    const latestDraft = useCompanyRegistrationStore.getState().draft;
    const { valid, fieldErrors } = validateRegistrationStep(currentStep, latestDraft);
    if (!valid) {
      setFieldErrors(fieldErrors);
      const firstMsg = Object.values(fieldErrors).find((msg) => !!msg);
      if (firstMsg) Alert.alert('Incomplete Section', firstMsg);
      return;
    }

    Keyboard.dismiss();
    isSubmittingRef.current = true;
    setIsSubmitting(true);
    try {
      await persistCompanyRegistrationStep(currentStep, 6);
      setFieldErrors({});
      clearEditingStep();
      setStep(6);
    } catch (err: unknown) {
      showCompanyRegistrationErrorAlert(err);
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const handleNext = async () => {
    if (isSubmitting || isSubmittingRef.current) return;

    // STEP 6: Review Application -> Final Backend Submission
    if (currentStep === 6) {
      const activeDraft = useCompanyRegistrationStore.getState().activeDirectorDraft;
      if (activeDraft && activeDraft.formData && activeDraft.isDirty) {
        saveActiveDirectorDraft();
      }
      const latestDraft = useCompanyRegistrationStore.getState().draft;

      const invalidStepIndex = [0, 1, 2, 3, 4, 5].find((s) => {
        const { valid, fieldErrors: errs, firstInvalidDirectorId } = validateRegistrationStep(s, latestDraft);
        if (!valid) {
          setFieldErrors(errs);
          if (s === 3 && firstInvalidDirectorId) setExpandedDirectorId(firstInvalidDirectorId);
          setStep(s);
          const firstMsg = Object.values(errs).find((msg) => !!msg);
          Alert.alert('Incomplete Section', firstMsg || 'Please complete all required fields in this step before submitting.');
          return true;
        }
        return false;
      });
      if (invalidStepIndex !== undefined) return;

      if (latestDraft.status === 'Submitted') {
        setStep(7);
        return;
      }

      if (isSubmittingRef.current) return;
      isSubmittingRef.current = true;
      setIsSubmitting(true);
      setFieldErrors({});
      try {
        const res = await submitCompanyRegistrationV1();
        submitRegistrationSuccess(res.applicationNumber || res.applicationId, res.status || 'Submitted');
        clearCompanyRegistrationDraft();
        markSubmitted();
        setStep(7);
      } catch (err: unknown) {
        if (isConflictError(err)) {
          try {
            const appId = await resolveConflictApplicationNumberV1();
            if (appId) {
              showExistingApplicationAlert(() => {
                submitRegistrationSuccess(appId, 'Submitted');
                clearCompanyRegistrationDraft();
                markSubmitted();
                setStep(7);
              });
              return;
            }
          } catch {
            // list fetch failed, fall through to error alert
          }
        }
        showCompanyRegistrationErrorAlert(err);
      } finally {
        isSubmittingRef.current = false;
        setIsSubmitting(false);
      }
      return;
    }

    // STEP 3: Promoter / Director Details Guard
    if (currentStep === 3) {
      const activeDraft = useCompanyRegistrationStore.getState().activeDirectorDraft;
      const guardResult = validatePromotersNavigationGuard({ draft, activeDirectorDraft: activeDraft });
      if (!guardResult.canNavigate) {
        if (guardResult.fieldErrors && Object.keys(guardResult.fieldErrors).length > 0) setFieldErrors(guardResult.fieldErrors);
        if (guardResult.firstInvalidDirectorId) setExpandedDirectorId(guardResult.firstInvalidDirectorId);
        if (guardResult.hasUnsavedChanges && !guardResult.hasInvalidUnsavedEdits && guardResult.unsavedDirectorId) {
          Alert.alert(
            'Unsaved Changes',
            `You have unsaved changes in Director #${guardResult.unsavedDirectorIndex + 1}. Do you want to save them before proceeding?`,
            [
              { text: 'Keep Editing', style: 'cancel' },
              {
                text: 'Save & Continue',
                onPress: async () => {
                  const saved = saveActiveDirectorDraft();
                  if (!saved) return;
                  const nextDraft = useCompanyRegistrationStore.getState().draft;
                  const recheck = validatePromotersNavigationGuard({ draft: nextDraft });
                  if (!recheck.canNavigate) {
                    if (recheck.firstInvalidDirectorId) setExpandedDirectorId(recheck.firstInvalidDirectorId);
                    setFieldErrors(recheck.fieldErrors);
                    Alert.alert('Incomplete Section', recheck.errorMessage || 'Please complete all required fields.');
                    return;
                  }
                  isSubmittingRef.current = true;
                  setIsSubmitting(true);
                  try {
                    await persistCompanyRegistrationStep(3, 4);
                    setFieldErrors({});
                    setStep(4);
                  } catch (err: unknown) {
                    showCompanyRegistrationErrorAlert(err);
                  } finally {
                    isSubmittingRef.current = false;
                    setIsSubmitting(false);
                  }
                },
              },
            ]
          );
          return;
        }
        Alert.alert('Incomplete Section', guardResult.errorMessage || 'Please fill all required fields correctly before proceeding.');
        return;
      }
    }

    // STEPS 0, 1, 2, 4, 5: Validate and save section to Backend V1 before advancing
    if (currentStep === 0) {
      const initType = useCompanyRegistrationStore.getState().reviewEditInitialCompanyType;
      const curType = draft.company.companyType;
      if (initType && curType && curType !== initType) {
        await executeCompanyTypeResetFlow(curType, setIsSubmitting, isSubmittingRef);
        return;
      }
    }
    const { valid, fieldErrors } = validateRegistrationStep(currentStep, draft);
    if (!valid) {
      setFieldErrors(fieldErrors);
      showStepValidationAlert(currentStep, fieldErrors);
      return;
    }

    Keyboard.dismiss();
    isSubmittingRef.current = true;
    setIsSubmitting(true);
    try {
      const nextStep = currentStep < totalSteps - 1 ? currentStep + 1 : currentStep;
      await persistCompanyRegistrationStep(currentStep, nextStep);
      setFieldErrors({});
      if (currentStep < totalSteps - 1) setStep(currentStep + 1);
    } catch (err: unknown) {
      showCompanyRegistrationErrorAlert(err);
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const StepContent = STEP_COMPONENTS[currentStep] || StepCompanyType;

  return (
    <View style={[styles.container, getTopPaddingStyle(insets.top)]}>
      {currentStep < 7 ? (
        <LoanStepIndicator
          variant="linear"
          title="Company Incorporation"
          subtitle={STEP_NAMES[currentStep] || ''}
          currentStepIndex={currentStep}
          totalSteps={totalSteps}
          onBack={isEditing || currentStep >= 6 ? undefined : handleHeaderBack}
        />
      ) : (
        <View style={styles.successHeaderBar}>
          <Text style={styles.successHeaderTitle}>Application Status</Text>
        </View>
      )}

      <KeyboardAwareScrollView
        ref={scrollViewRef}
        style={styles.flexOne}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <StepContent />
      </KeyboardAwareScrollView>

      {currentStep < 7 && (
        <KeyboardStickyFooter style={[styles.footer, getFooterInsetStyle(insets.bottom)]}>
          {isEditing ? (
            <TouchableOpacity
              style={[styles.updateBtn, (isSubmitting || isSubmittingRef.current) && styles.btnDisabled]}
              onPress={handleUpdateAndContinue}
              disabled={isSubmitting || isSubmittingRef.current}
              activeOpacity={0.8}
            >
              <LinearGradient colors={['#FF8A00', '#FF5500']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.gradientBtn}>
                {isSubmitting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <View style={styles.btnContentRow}>
                    <Text style={styles.updateBtnText}>Update and Continue</Text>
                    <Ionicons name="arrow-forward" size={16} color="#FFFFFF" style={styles.btnIcon} />
                  </View>
                )}
              </LinearGradient>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[styles.nextBtn, (isSubmitting || isSubmittingRef.current) && styles.btnDisabled]}
              onPress={handleNext}
              disabled={isSubmitting || isSubmittingRef.current}
              activeOpacity={0.8}
            >
              <LinearGradient colors={['#FF8A00', '#FF5500']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.gradientBtn}>
                {isSubmitting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.nextBtnText}>{currentStep === 6 ? 'Submit Application' : 'Continue →'}</Text>
                )}
              </LinearGradient>
            </TouchableOpacity>
          )}
        </KeyboardStickyFooter>
      )}

      <UniversalDraftModal
        visible={showDraftModal}
        title="Save Filing Progress?"
        message="You have unsaved changes in your application. Save your progress so you can resume anytime without re-entering details."
        saveButtonText="Save as Draft & Exit" discardButtonText="Discard & Exit" cancelButtonText="Keep Editing"
        onSaveAndExit={handleSaveAndExit} onDiscardAndExit={handleDiscardAndExit} onCancel={handleCancel}
      />
    </View>
  );
};

export default CompanyRegistrationScreen;
