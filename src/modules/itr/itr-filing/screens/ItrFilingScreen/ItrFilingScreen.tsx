import React, { useRef, useEffect, useState, useCallback } from "react";
import { View, Text, TouchableOpacity, Alert, BackHandler, ActivityIndicator, ScrollView } from "react-native";
import { BrandColors } from "@/shared/theme";
import { KeyboardAwareScrollView } from "@/shared/components/KeyboardAwareFormLayout";
import { FocusAwareStatusBar } from "@/shared/components/FocusAwareStatusBar";
import { useRouter, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Step0CategorySelect } from "../../components/Step0CategorySelect/Step0CategorySelect";
import { ItrStepIndicator } from "../../components/ItrStepIndicator/ItrStepIndicator";
import { Step1PersonalInfo } from "../../components/Step1PersonalInfo/Step1PersonalInfo";
import { Step2IncomeSources } from "../../components/Step2IncomeSources/Step2IncomeSources";
import { Step4DocumentChecklist } from "../../components/Step4DocumentChecklist/Step4DocumentChecklist";
import { Step5TaxSummaryReview } from "../../components/Step5TaxSummaryReview/Step5TaxSummaryReview";
import { useITRStore } from "@/modules/itr/store/itrStore";
import { useApplicationStore } from "@/store/applicationStore";
import { UniversalDraftModal } from "@/shared/components/UniversalDraftModal";
import { useUniversalDraftGuard } from "@/shared/hooks/useUniversalDraftGuard";
import { useItrFilingWorkflow } from "../../hooks/useItrFilingWorkflow";
import { useItrFormDirty } from "../../hooks/useItrFormDirty";
import { useItrSectionScroll } from "../../hooks/useItrSectionScroll";
import { useItrFilingHandlers } from "../../hooks/useItrFilingHandlers";
import { styles } from "./ItrFilingScreen.styles";

export const ItrFilingScreen: React.FC = () => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ step?: string; resume?: string }>();
  const scrollViewRef = useRef<ScrollView | null>(null);

  const currentStep = useITRStore((state) => state.currentStep);
  const maxStepReached = useITRStore((state) => state.maxStepReached);
  const setStep = useITRStore((state) => state.setStep);
  const setBackendIds = useITRStore((state) => state.setBackendIds);
  const formData = useITRStore((state) => state.formData);
  const setDeclarationAccepted = useITRStore((state) => state.setDeclarationAccepted);

  const saveItrDraft = useITRStore((state) => state.saveItrDraft);
  const clearItrDraft = useITRStore((state) => state.clearItrDraft);
  const resetForm = useITRStore((state) => state.resetForm);

  const createApplication = useApplicationStore((state) => state.createApplication);

  const [isHydrating, setIsHydrating] = useState<boolean>(true);
  const [isCategoryConfirmed, setIsCategoryConfirmed] = useState<boolean>(false);
  const [isEditMode, setIsEditMode] = useState<boolean>(false);

  const { isFormDirty, markUserEdited, markCategorySelected } = useItrFormDirty({
    formData,
    isCategoryConfirmed,
    currentStep,
  });

  const {
    handleSelectCategory,
    handleUpdatePersonalInfo,
    handleSelectRefundBank,
    handleAddBankAccount,
    handleUpdateBankAccount,
    handleUpdatePriorItrNotice,
    handleImportPriorItrData,
    handleUpdateSalary,
    handleUpdateHouseProperty,
    handleUpdateBusiness,
    handleUpdateCapitalGains,
    handleUpdateOtherSources,
    handleUpdateDocument,
  } = useItrFilingHandlers({
    markUserEdited,
    markCategorySelected,
  });

  const {
    handleSectionLayout,
    handleStep1ContainerLayout,
    handleEditStep: handleSectionScrollEditStep,
  } = useItrSectionScroll({
    scrollViewRef,
    currentStep,
    setStep,
  });

  const handleEditStep = useCallback(
    (stepIdx: number, section?: string) => {
      setIsEditMode(true);
      handleSectionScrollEditStep(stepIdx, section);
    },
    [handleSectionScrollEditStep]
  );

  // Universal Draft Guard Hook
  const {
    showDraftModal,
    openDraftModal,
    markSubmitted,
    handleSaveAndExit,
    handleDiscardAndExit,
    handleCancel,
  } = useUniversalDraftGuard({
    isDirty: isFormDirty,
    onSaveDraft: async () => {
      try {
        await saveItrDraft();
      } catch (error) {
        Alert.alert("Save Failed", "Could not save your draft. Please try again.");
        throw error;
      }
    },
    onDiscardDraft: () => {
      clearItrDraft();
    },
    isSubmitted: () => currentStep >= 4,
    saveDestination: "/service/itr",
    discardDestination: "/service/itr",
  });

  const {
    isSubmitting,
    handleStep1Continue,
    handleStep1Update,
    handleStep2Continue,
    handleStep2Update,
    handleStep3Continue,
    handleStep3Update,
    handleSubmitApplication,
  } = useItrFilingWorkflow({
    formData,
    setStep,
    setBackendIds,
    createApplication,
    markSubmitted,
    clearItrDraft,
    resetForm,
    onFinishEdit: () => setIsEditMode(false),
  });

  useEffect(() => {
    let isMounted = true;
    async function init() {
      try {
        const restored = await useITRStore.getState().restoreItrDraft();
        if (!isMounted) return;
        if (restored) {
          setIsCategoryConfirmed(true);
          const state = useITRStore.getState();
          const targetStep = params.step !== undefined && !isNaN(Number(params.step))
            ? Number(params.step)
            : (state.currentStep ?? 0);
          setStep(targetStep);
        } else {
          useITRStore.getState().resetForm();
          setIsCategoryConfirmed(false);
          await useITRStore.getState().fetchAndPopulateUserProfile();
        }
      } catch {
        if (isMounted) {
          setIsCategoryConfirmed(false);
        }
      } finally {
        if (isMounted) {
          setIsHydrating(false);
        }
      }
    }
    init();
    return () => {
      isMounted = false;
    };
  }, [params.step, setStep]);

  // Header Back: steps 2-4 (and editing from Review) go to the previous screen; Step 1 asks to save the
  // draft because it leaves the module. Hardware/gesture back (below) shows the draft popup on every step.
  const handleBack = useCallback(() => {
    if (showDraftModal) return;
    if (isEditMode) {
      setIsEditMode(false);
      setStep(3);
      return;
    }
    if (currentStep > 0) {
      setStep(currentStep - 1);
      return;
    }
    if (isFormDirty()) {
      openDraftModal();
    } else if (!isCategoryConfirmed) {
      resetForm(); router.back();
    } else {
      setIsCategoryConfirmed(false);
    }
  }, [showDraftModal, currentStep, isEditMode, openDraftModal, isFormDirty, isCategoryConfirmed, router, resetForm, setStep]);

  // Hardware Back / Swipe Back gesture handling (Android/iOS) - matching Revised ITR exactly
  useFocusEffect(
    useCallback(() => {
      const onBackPress = () => {
        if (showDraftModal) return true;

        // Review screen, Edit mode, or any step with entered data: trigger draft modal
        if (currentStep === 3 || isEditMode || isFormDirty()) {
          openDraftModal();
          return true;
        }

        if (!isCategoryConfirmed) {
          return false;
        }
        setIsCategoryConfirmed(false);
        return true;
      };

      const subscription = BackHandler.addEventListener("hardwareBackPress", onBackPress);
      return () => subscription.remove();
    }, [showDraftModal, currentStep, isEditMode, isFormDirty, openDraftModal, isCategoryConfirmed])
  );

  if (isHydrating) {
    return (
      <View
        style={[
          styles.container,
          { paddingTop: insets.top, justifyContent: "center", alignItems: "center" },
        ]}
      >
        <FocusAwareStatusBar barStyle="dark-content" />
        <ActivityIndicator size="large" color={BrandColors.PRIMARY_BLUE} testID="itr-hydration-loader" />
      </View>
    );
  }

  if (!isCategoryConfirmed) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <FocusAwareStatusBar barStyle="dark-content" />
        <View style={styles.categoryHeader}>
          {currentStep === 4 ? (
            <View style={styles.headerSpacer} />
          ) : (
            <TouchableOpacity
              activeOpacity={0.7}
              style={styles.headerLeftBtn}
              onPress={handleBack}
            >
              <Ionicons name="chevron-back" size={20} color="#0F172A" />
            </TouchableOpacity>
          )}
          <Text style={styles.categoryHeaderTitle}>ITR Filing</Text>
          <TouchableOpacity
            activeOpacity={0.7}
            style={styles.headerRightBtn}
            onPress={() =>
              Alert.alert("Finsolz Support", "Need help with your ITR? Contact support@finsolz.in")
            }
          >
            <Ionicons name="settings-outline" size={18} color="#64748B" />
          </TouchableOpacity>
        </View>

        <Step0CategorySelect
          selectedCategory={formData.category}
          accountType={formData.accountType}
          onSelectCategory={handleSelectCategory}
          onStartApplication={() => {
            setIsCategoryConfirmed(true);
            setStep(0);
          }}
        />

        <UniversalDraftModal
          visible={showDraftModal}
          title="Save Filing Progress?"
          message="You have unsaved changes in your application. Save your progress so you can resume anytime without re-entering details."
          saveButtonText="Save as Draft & Exit"
          discardButtonText="Discard & Exit"
          cancelButtonText="Keep Editing"
          onSaveAndExit={handleSaveAndExit}
          onDiscardAndExit={handleDiscardAndExit}
          onCancel={handleCancel}
          onKeepEditing={handleCancel}
        />
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <FocusAwareStatusBar barStyle="dark-content" />

      {/* Top Header & Step Progress Bar */}
      <ItrStepIndicator
        currentStep={currentStep}
        totalSteps={4}
        stepTitle={formData.determinedForm.form}
        hideBackButton={isEditMode || currentStep === 3}
        onBack={handleBack}
        onSettings={() => Alert.alert("Finsolz Support", "Need help with your ITR? Contact support@finsolz.in")}
      />

      {/* Main Content Area */}
      <KeyboardAwareScrollView
        ref={scrollViewRef as any}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: insets.bottom + 40 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Step 1: Personal Information, AY & Bank */}
        {currentStep === 0 && (
          <View onLayout={handleStep1ContainerLayout}>
            <Step1PersonalInfo
              isLoading={isSubmitting}
              isEditing={isEditMode || maxStepReached >= 3}
              personalInfo={formData.personalInfo}
              onUpdatePersonalInfo={handleUpdatePersonalInfo}
              bankDetails={formData.bankDetails}
              bankAccountsList={formData.bankAccountsList}
              onSelectRefundBank={handleSelectRefundBank}
              onAddBankAccount={handleAddBankAccount}
              onUpdateBankAccount={handleUpdateBankAccount}
              priorItrNotice={formData.priorItrNotice}
              onUpdatePriorItrNotice={handleUpdatePriorItrNotice}
              onImportPriorItrData={handleImportPriorItrData}
              onContinue={handleStep1Continue}
              onUpdateAndContinue={handleStep1Update}
              onSectionLayout={handleSectionLayout}
            />
          </View>
        )}

        {/* Step 2: Income Sources & Smart ITR Form Determination */}
        {currentStep === 1 && (
          <Step2IncomeSources
            isLoading={isSubmitting}
            isEditing={isEditMode || maxStepReached >= 3}
            sources={formData.incomeSources}
            determinedForm={formData.determinedForm}
            gstReconciliation={formData.gstReconciliation}
            category={formData.category}
            onSwitchCategory={handleSelectCategory}
            onUpdateSalary={handleUpdateSalary}
            onUpdateHouseProperty={handleUpdateHouseProperty}
            onUpdateBusiness={handleUpdateBusiness}
            onUpdateCapitalGains={handleUpdateCapitalGains}
            onUpdateOtherSources={handleUpdateOtherSources}
            onContinue={handleStep2Continue}
            onUpdateAndContinue={handleStep2Update}
          />
        )}

        {/* Step 3: Dynamic Document Checklist & Upload */}
        {currentStep === 2 && (
          <Step4DocumentChecklist
            isLoading={isSubmitting}
            isEditing={isEditMode || maxStepReached >= 3}
            documents={formData.documents}
            onUpdateDocument={handleUpdateDocument}
            onContinue={handleStep3Continue}
            onUpdateAndContinue={handleStep3Update}
          />
        )}

        {/* Step 4: Tax Calculation Engine & Pre-Submission Review */}
        {currentStep === 3 && (
          <Step5TaxSummaryReview
            formData={formData}
            isSubmitting={isSubmitting}
            onEditStep={handleEditStep}
            onToggleDeclaration={setDeclarationAccepted}
            onSubmit={handleSubmitApplication}
          />
        )}
      </KeyboardAwareScrollView>

      {/* Universal Draft Guard Modal */}
      <UniversalDraftModal
        visible={showDraftModal}
        title="Save Filing Progress?"
        message="You have unsaved changes in your application. Save your progress so you can resume anytime without re-entering details."
        saveButtonText="Save as Draft & Exit"
        discardButtonText="Discard & Exit"
        cancelButtonText="Keep Editing"
        onSaveAndExit={handleSaveAndExit}
        onDiscardAndExit={handleDiscardAndExit}
        onCancel={handleCancel}
        onKeepEditing={handleCancel}
      />
    </View>
  );
};

export default ItrFilingScreen;
