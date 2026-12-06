import React, { useRef, useCallback, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  BackHandler,
  Platform,
} from "react-native";
import { FocusAwareStatusBar } from "@/shared/components/FocusAwareStatusBar";
import { KeyboardAwareScrollView } from "@/shared/components/KeyboardAwareFormLayout";
import { useRouter, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { BrandColors } from "@/shared/theme";
import { UniversalDraftModal } from "@/shared/components/UniversalDraftModal";
import {
  BusinessDetailsSection,
  RefundBankAccountSection,
  TdsFormInputRefs,
} from "./TdsRefundFormSections";
import { styles } from "./TdsRefundFormScreen.styles";
import { useTdsRefundForm } from "./useTdsRefundForm";

export const TdsRefundFormScreen: React.FC = () => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { section: paramSection } = useLocalSearchParams<{ section?: string }>();
  const scrollViewRef = useRef<any>(null);
  const businessSectionY = useRef(0);
  const bankSectionY = useRef(0);
  const panDocY = useRef(0);
  const aadhaarDocY = useRef(0);

  const handleValidationError = (firstKey: string) => {
    if (
      firstKey === "business.legalName" ||
      firstKey === "business.pan" ||
      firstKey === "documents.pan"
    ) {
      const offset = firstKey === "documents.pan" && panDocY.current > 0 ? panDocY.current : 0;
      const targetY = Math.max(0, businessSectionY.current + offset - 20);
      scrollViewRef.current?.scrollToPosition?.(0, targetY, true) ??
        scrollViewRef.current?.scrollTo?.({ y: targetY, animated: true });
    } else if (
      firstKey === "business.aadhaar" ||
      firstKey === "documents.aadhaar" ||
      firstKey === "business.mobileNumber"
    ) {
      const offset = aadhaarDocY.current > 0 ? aadhaarDocY.current : 220;
      const targetY = Math.max(0, businessSectionY.current + offset - 20);
      scrollViewRef.current?.scrollToPosition?.(0, targetY, true) ??
        scrollViewRef.current?.scrollTo?.({ y: targetY, animated: true });
    } else if (firstKey.startsWith("bank.")) {
      const targetY = Math.max(0, bankSectionY.current - 12);
      scrollViewRef.current?.scrollToPosition?.(0, targetY, true) ??
        scrollViewRef.current?.scrollTo?.({ y: targetY, animated: true });
    }
  };

  const {
    formData,
    errors,
    updateBusiness,
    updateBank,
    handleIfscChange,
    ifscLoading,
    ifscVerified,
    ifscError,
    handleBlurField,
    handleContinue,
    handleBack,
    isDirtyNow,
    draftGuard,
    documents,
    handleUploadSuccess,
    handleUploadError,
    handleRemove,
    isEditing,
    isSaving,
    isHydrating,
  } = useTdsRefundForm({ onValidationError: handleValidationError });

  // Auto-scroll to target section if navigated from Review screen
  useEffect(() => {
    if (!paramSection) return;
    const timer = setTimeout(() => {
      if (paramSection === "bank" && bankSectionY.current > 0) {
        scrollViewRef.current?.scrollToPosition?.(0, Math.max(0, bankSectionY.current - 12), true) ??
          scrollViewRef.current?.scrollTo?.({ y: Math.max(0, bankSectionY.current - 12), animated: true });
      } else if (paramSection === "documents") {
        const offset = panDocY.current > 0 ? panDocY.current : 140;
        scrollViewRef.current?.scrollToPosition?.(0, Math.max(0, businessSectionY.current + offset - 20), true) ??
          scrollViewRef.current?.scrollTo?.({ y: Math.max(0, businessSectionY.current + offset - 20), animated: true });
      } else if (paramSection === "business" && businessSectionY.current >= 0) {
        scrollViewRef.current?.scrollToPosition?.(0, Math.max(0, businessSectionY.current - 12), true) ??
          scrollViewRef.current?.scrollTo?.({ y: Math.max(0, businessSectionY.current - 12), animated: true });
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [paramSection]);

  const {
    showDraftModal,
    openDraftModal,
    handleSaveAndExit,
    handleDiscardAndExit,
    handleCancel,
  } = draftGuard;

  useFocusEffect(
    useCallback(() => {
      const onBackPress = () => {
        if (isDirtyNow()) {
          openDraftModal();
          return true;
        }
        return false;
      };
      const sub = BackHandler.addEventListener("hardwareBackPress", onBackPress);
      return () => sub.remove();
    }, [isDirtyNow, openDraftModal])
  );

  // Bank Input refs
  const accHolderRef = useRef<TextInput>(null);
  const accNumRef = useRef<TextInput>(null);
  const confirmAccNumRef = useRef<TextInput>(null);
  const ifscRef = useRef<TextInput>(null);

  const inputRefs: TdsFormInputRefs = {
    accHolderRef,
    accNumRef,
    confirmAccNumRef,
    ifscRef,
  };

  return (
    <View
      style={styles.container}


    >
      <FocusAwareStatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />

      {/* Top Header Bar */}
      <View style={[styles.headerBar, { paddingTop: Math.max(insets.top, 12) + 6 }]}>
        {!isEditing ? (
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={handleBack}
            style={styles.backButton}
          >
            <Ionicons name="chevron-back" size={20} color={BrandColors.PRIMARY_BLUE_DARK} />
          </TouchableOpacity>
        ) : (
          <View style={styles.backButtonPlaceholder} />
        )}

        <View style={styles.headerTitleGroup}>
          <Text style={styles.headerTitle}>TDS Refund</Text>
          <Text style={styles.headerSubtitle}>Step 1 of 2: Application Details</Text>
        </View>

        <View style={styles.headerRightSpacer} />
      </View>

      {/* Progress Track */}
      <View style={styles.progressTrack}>
        <View style={styles.progressFill} />
      </View>

      <KeyboardAwareScrollView
        ref={scrollViewRef}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 24) + 20 },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        extraScrollHeight={Platform.select({ ios: 90, android: 110 })}
        enableOnAndroid={true}
      >
        <View
          onLayout={(e) => {
            businessSectionY.current = e.nativeEvent.layout.y;
          }}
        >
          <BusinessDetailsSection
            business={formData.business}
            errors={errors}
            updateBusiness={updateBusiness}
            documents={documents}
            onUploadSuccess={handleUploadSuccess}
            onUploadError={handleUploadError}
            onRemove={handleRemove}
            onBlurField={handleBlurField}
            onPanDocLayout={(y) => {
              panDocY.current = y;
            }}
            onAadhaarDocLayout={(y) => {
              aadhaarDocY.current = y;
            }}
          />
        </View>

        <View
          onLayout={(e) => {
            bankSectionY.current = e.nativeEvent.layout.y;
          }}
        >
          <RefundBankAccountSection
            bank={formData.bank}
            errors={errors}
            inputs={inputRefs}
            updateBank={updateBank}
            onIfscChange={handleIfscChange}
            ifscLoading={ifscLoading}
            ifscVerified={ifscVerified}
            ifscError={ifscError}
            onBlurField={handleBlurField}
          />
        </View>

        {/* Action Button — In Scroll Flow (Matching GST Filing Step 1) */}
        <View style={styles.buttonWrapper}>
          {isEditing ? (
            /* Separate Button 1: Update & Continue (PUT Method) */
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={handleContinue}
              style={styles.ctaButton}
              disabled={isSaving}
            >
              {isSaving ? (
                <ActivityIndicator color={BrandColors.WHITE} />
              ) : (
                <>
                  <Text style={styles.ctaButtonText}>Update & Continue</Text>
                  <Ionicons name="arrow-forward" size={18} color={BrandColors.WHITE} />
                </>
              )}
            </TouchableOpacity>
          ) : (
            /* Separate Button 2: Continue (POST Method) */
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={handleContinue}
              style={styles.ctaButton}
              disabled={isSaving}
            >
              {isSaving ? (
                <ActivityIndicator color={BrandColors.WHITE} />
              ) : (
                <>
                  <Text style={styles.ctaButtonText}>Review & Continue</Text>
                  <Ionicons name="arrow-forward" size={18} color={BrandColors.WHITE} />
                </>
              )}
            </TouchableOpacity>
          )}
        </View>
      </KeyboardAwareScrollView>

      {/* Universal Save As Draft Confirmation Modal */}
      <UniversalDraftModal
        visible={showDraftModal}
        title="Save Application Progress?"
        message="You have unsaved changes in your TDS refund application. Save your progress so you can resume anytime without re-entering details."
        saveButtonText="Save as Draft & Exit"
        discardButtonText="Discard & Exit"
        cancelButtonText="Keep Editing"
        onSaveAndExit={handleSaveAndExit}
        onDiscardAndExit={handleDiscardAndExit}
        onCancel={handleCancel}
      />
    </View>
  );
};

export default TdsRefundFormScreen;


