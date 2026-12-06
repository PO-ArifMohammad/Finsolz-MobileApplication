import React, { useCallback, useEffect, useMemo, useRef } from "react";
import { Alert, BackHandler, ScrollView, View } from "react-native";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CompleteProfileModal } from "@/shared/components/CompleteProfileModal";
import { UniversalDraftModal } from "@/shared/components/UniversalDraftModal";
import { useUniversalDraftGuard } from "@/shared/hooks/useUniversalDraftGuard";
import { useAuthStore } from "@/modules/authentication/store/authStore";
import { isProfileComplete } from "@/shared/guards/serviceAccess";
import { LoanCategoryCard } from "../../components/LoanCategoryCard";
import { LoansHeader } from "../../components/LoansHeader";
import { LOAN_CATEGORIES } from "../../constants/loanCategories";
import type { LoanCategory } from "../../types/loanCategory.types";
import { useLoansStore, type LoanStep } from "../../store/loansStore";
import { BusinessLoanScreen } from "../../businessWorkingCapital";
import { PersonalLoanScreen } from "../../personalLoan";
import { HomeLoanRequirementScreen } from "../../homeLoan";
import { PropertyLoanScreen } from "../../property";
import { VehicleLoanScreen } from "../../vehicle";
import { MachineryLoanScreen } from "../../machinery";
import { MsmeLoanScreen } from "../../msme";
import { ProjectFinanceScreen } from "../../projectFinance";
import { LoanNextStepPlaceholder } from "../../components/LoanNextStepPlaceholder";
import {
  getLoanDetailsStep,
  getLoanFlowDefinition,
  getLoanFlowTotalSteps,
  resolveLoanActiveStep,
} from "../../constants/loanFlow";
import { hasMsmeDocumentStep } from "../../msme/constants/msmeDocuments";
import { LoanDocumentUploadScreen } from "../LoanDocumentUploadScreen";
import { LoanReviewScreen } from "../LoanReviewScreen";
import { LoanUnderReviewScreen } from "../LoanUnderReviewScreen";
import { createInitialBusinessFormData, createInitialHomeLoanFormData, createInitialPersonalFormData } from "../../store/loansStore.types";
import { createInitialPropertyFormData } from "../../property/types/property.types";
import { createInitialVehicleLoanFormData } from "../../vehicle/types/vehicleLoan.types";
import { createInitialMachineryLoanFormData } from "../../machinery/types/machinery.types";
import { createInitialMsmeLoanFormData } from "../../msme/types/msmeLoan.types";
import { createInitialProjectFinanceFormData } from "../../projectFinance/types/projectFinance.types";
import {
  clearLocalLoanDraft,
  openLoanWithDraft,
  saveLocalLoanDraft,
} from "../../store/loanDraftStorage";
import { styles } from "./LoansMainScreen.styles";

/** True when the customer has typed anything into the selected loan's form. */
function hasEnteredLoanData(): boolean {
  const state = useLoansStore.getState();
  const changed = (current: unknown, initial: unknown) =>
    JSON.stringify(current) !== JSON.stringify(initial);
  switch (state.selectedCategory?.id) {
    case "personal-loan":
      return changed(state.personalFormData, createInitialPersonalFormData());
    case "home-loan":
      return changed(state.homeLoanFormData, createInitialHomeLoanFormData());
    case "property-loan":
      return changed(state.propertyFormData, createInitialPropertyFormData());
    case "vehicle-loan":
      return changed(state.vehicleFormData, createInitialVehicleLoanFormData());
    case "machinery-loan":
      return changed(state.machineryFormData, createInitialMachineryLoanFormData());
    case "msme-loan":
      return changed(state.msmeFormData, createInitialMsmeLoanFormData());
    case "project-finance":
      return changed(state.projectFinanceFormData, createInitialProjectFinanceFormData());
    case "business-loan":
      return changed(state.businessFormData, createInitialBusinessFormData());
    default:
      return false;
  }
}

/** Steps in which the customer may have unsaved work. */
const IN_PROGRESS_STEPS: readonly LoanStep[] = [
  "business-details",
  "personal-employment",
  "home-loan-requirement",
  "property-details",
  "vehicle-details",
  "machinery-details",
  "msme-details",
  "project-finance-details",
  "documents",
  "review",
];

export const LoansMainScreen: React.FC = () => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { category: categoryParam, loan: loanParam, resume: resumeParam } =
    useLocalSearchParams<{
      category?: string;
      loan?: string;
      resume?: string;
    }>();
  // Each route param is acted on once, so leaving an application never re-opens it.
  const consumedParamRef = useRef<string | null>(null);

  const selectedCategory = useLoansStore((state) => state.selectedCategory);
  const activeStep = useLoansStore((state) => state.activeStep);
  const selectCategory = useLoansStore((state) => state.selectCategory);
  const pendingCategory = useLoansStore((state) => state.pendingCategory);
  const returnToReview = useLoansStore((state) => state.returnToReview);
  const completedSteps = useLoansStore((state) => state.completedSteps);
  const setActiveStep = useLoansStore((state) => state.setActiveStep);
  const editFromReview = useLoansStore((state) => state.editFromReview);
  const advanceTo = useLoansStore((state) => state.advanceTo);
  const retreatTo = useLoansStore((state) => state.retreatTo);
  const resetAll = useLoansStore((state) => state.resetAll);

  const profileCompleted = useAuthStore((s) => s.profileCompleted);
  const isExistingUser = useAuthStore((s) => s.isExistingUser);
  const customerExists = useAuthStore((s) => s.customerExists);
  const customer = useAuthStore((s) => s.customer);
  const authenticatedUser = useAuthStore((s) => s.authenticatedUser);

  const isProfileCompleteAuth = useMemo(() => {
    return isProfileComplete({
      profileCompleted,
      isExistingUser,
      customerExists,
      customer,
      authenticatedUser,
    });
  }, [
    profileCompleted,
    isExistingUser,
    customerExists,
    customer,
    authenticatedUser,
  ]);

  // When returning from profile completion or when category param is passed
  useEffect(() => {
    const target = resumeParam || categoryParam || loanParam;
    if (target && activeStep === "categories") {
      if (consumedParamRef.current === target) return;
      consumedParamRef.current = target;
      openLoanWithDraft(target).catch(() => undefined);
    } else if (pendingCategory && isProfileCompleteAuth && activeStep === "categories") {
      selectCategory(pendingCategory);
      // Applicant details come from the profile now that the KYC screen is gone.
      useLoansStore.getState().populateFromUserProfile();
      useLoansStore.setState({ pendingCategory: null });
    }
  }, [
    categoryParam,
    loanParam,
    resumeParam,
    pendingCategory,
    isProfileCompleteAuth,
    activeStep,
    selectCategory,
  ]);

  // Shared Finsolz "Save as Draft & Exit / Discard & Exit / Keep Editing" prompt.
  // The application lives in the loans store, so saving keeps it there for this session.
  const draftGuard = useUniversalDraftGuard({
    isDirty: () =>
      IN_PROGRESS_STEPS.includes(useLoansStore.getState().activeStep) &&
      hasEnteredLoanData(),
    onSaveDraft: saveLocalLoanDraft,
    onDiscardDraft: () => {
      clearLocalLoanDraft(useLoansStore.getState().selectedCategory?.id);
      resetAll();
    },
    isSubmitted: () => useLoansStore.getState().activeStep === "submitted",
  });

  // Every fresh visit to Loans starts at the listing. Whatever was open when the
  // customer left is either saved as a draft (and reset) or discarded, so nothing
  // is carried over. A pending profile-completion detour keeps its selection.
  const resetIfNotInProgress = useCallback(() => {
    const { pendingCategory: pending, activeStep: step } = useLoansStore.getState();
    if (pending) return;
    if (!IN_PROGRESS_STEPS.includes(step) || !hasEnteredLoanData()) {
      useLoansStore.getState().resetAll();
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      return resetIfNotInProgress;
    }, [resetIfNotInProgress])
  );

  useEffect(
    () => () => {
      if (!useLoansStore.getState().pendingCategory) {
        useLoansStore.getState().resetAll();
      }
    },
    []
  );

  // Leaving a step with typed data asks to save a draft; saving or discarding returns
  // to the Loans listing (not Home).
  const exitToListing = useCallback(async (save: boolean) => {
    if (save) {
      // Best effort: sync to the server too, but the local draft is what guarantees
      // the customer can resume, so a network/auth failure must not block exiting.
      await useLoansStore.getState().saveDraftApplication().catch(() => undefined);
      saveLocalLoanDraft();
    } else {
      clearLocalLoanDraft(useLoansStore.getState().selectedCategory?.id);
    }
    draftGuard.handleCancel();
    resetAll();
  }, [draftGuard, resetAll]);

  const handleBackToListing = useCallback(() => {
    if (useLoansStore.getState().returnToReview) {
      retreatTo("categories");
    } else if (hasEnteredLoanData()) {
      draftGuard.openDraftModal();
    } else {
      resetAll();
    }
  }, [draftGuard, resetAll, retreatTo]);

  // Hardware back inside an application behaves like the on-screen back button.
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      const { selectedCategory: current, activeStep: step } = useLoansStore.getState();
      if (!current || step === "categories" || step === "submitted") return false;
      if (step === "documents" || step === "review") return false;
      handleBackToListing();
      return true;
    });
    return () => sub.remove();
  }, [handleBackToListing]);

  const handleCategoryPress = useCallback(
    (category: LoanCategory) => {
      openLoanWithDraft(category.id).catch(() => undefined);
    },
    []
  );

  const handleDone = useCallback(() => {
    draftGuard.markSubmitted();
    router.replace("/(main)/home");
  }, [draftGuard, router]);

  const renderStep = (): React.ReactElement => {
    if (selectedCategory && activeStep !== "categories") {
      const flow = getLoanFlowDefinition(selectedCategory.id);
      const screenStep = resolveLoanActiveStep(selectedCategory.id, activeStep);
      const screenIsRevisit = completedSteps.includes(screenStep);
      const screenIsEditMode = returnToReview && screenStep === activeStep;
      if (flow.availability === "coming-soon") {
        return (
          <LoanNextStepPlaceholder
            title={selectedCategory.title}
            stepTitle="Applications are coming soon"
            subtitle="Loan product unavailable"
            currentStep={1}
            totalSteps={getLoanFlowTotalSteps(selectedCategory.id)}
            onBack={() => retreatTo("categories")}
            message="Applications for this loan are not available yet. This selection will not open another loan product."
          />
        );
      }

      switch (screenStep) {
        case "property-details":
          return (
            <PropertyLoanScreen
              onBackToKyc={handleBackToListing}
              onContinue={async () => {
                try {
                  const draftId = await useLoansStore.getState().saveDraftApplication();
                  if (!draftId) {
                    Alert.alert(
                      "Server Sync Notice",
                      "Could not connect to the backend server to save your property loan details. Please check your network and make sure the server is reachable."
                    );
                    return;
                  }
                } catch (e: any) {
                  Alert.alert(
                    "Error Saving Property Loan Details",
                    e?.message || "Failed to save draft application to server."
                  );
                  return;
                }
                advanceTo("documents");
              }}
              isEditMode={screenIsEditMode}
              isRevisit={screenIsRevisit}
            />
          );
        case "vehicle-details":
          return (
            <VehicleLoanScreen
              onBackToKyc={handleBackToListing}
              onContinue={async () => {
                try {
                  const draftId = await useLoansStore.getState().saveDraftApplication();
                  if (!draftId) {
                    Alert.alert(
                      "Server Sync Notice",
                      "Could not connect to the backend server to save your vehicle loan details. Please check your network and make sure the server is reachable."
                    );
                    return;
                  }
                } catch (e: any) {
                  Alert.alert(
                    "Error Saving Vehicle Loan Details",
                    e?.message || "Failed to save draft application to server."
                  );
                  return;
                }
                advanceTo("documents");
              }}
              isEditMode={screenIsEditMode}
              isRevisit={screenIsRevisit}
            />
          );
        case "machinery-details":
          return (
            <MachineryLoanScreen
              onBackToKyc={handleBackToListing}
              onContinue={async () => {
                try {
                  const draftId = await useLoansStore.getState().saveDraftApplication();
                  if (!draftId) {
                    Alert.alert(
                      "Server Sync Notice",
                      "Could not connect to the backend server to save your machinery loan details. Please check your network and make sure the server is reachable."
                    );
                    return;
                  }
                } catch (e: any) {
                  Alert.alert(
                    "Error Saving Machinery Loan Details",
                    e?.message || "Failed to save draft application to server."
                  );
                  return;
                }
                advanceTo("documents");
              }}
              isEditMode={screenIsEditMode}
              isRevisit={screenIsRevisit}
            />
          );
        case "msme-details":
          return (
            <MsmeLoanScreen
              onBackToKyc={handleBackToListing}
              onContinue={async () => {
                try {
                  const draftId = await useLoansStore.getState().saveDraftApplication();
                  if (!draftId) {
                    Alert.alert(
                      "Server Sync Notice",
                      "Could not connect to the backend server to save your MSME loan details. Please check your network and make sure the server is reachable."
                    );
                    return;
                  }
                } catch (err: any) {
                  Alert.alert(
                    "Error Saving MSME Loan Details",
                    err?.message || "Failed to save MSME loan draft on server."
                  );
                  return;
                }
                // No Udyam / GST registration means no documents to collect: go to Review.
                advanceTo(
                  hasMsmeDocumentStep(useLoansStore.getState().msmeFormData)
                    ? "documents"
                    : "review"
                );
              }}
              isEditMode={screenIsEditMode}
              isRevisit={screenIsRevisit}
            />
          );
        case "project-finance-details":
          return (
            <ProjectFinanceScreen
              onBackToKyc={handleBackToListing}
              onContinue={async () => {
                try {
                  const draftId = await useLoansStore.getState().saveDraftApplication();
                  if (!draftId) {
                    Alert.alert(
                      "Could Not Save",
                      "Your project details could not be saved. Please try again."
                    );
                    return;
                  }
                } catch (err: any) {
                  Alert.alert(
                    "Error Saving Project Details",
                    err?.message || "Failed to save project finance draft."
                  );
                  return;
                }
                advanceTo("documents");
              }}
              isEditMode={screenIsEditMode}
              isRevisit={screenIsRevisit}
            />
          );
        case "home-loan-requirement":
          return (
            <HomeLoanRequirementScreen
              onBackToKyc={handleBackToListing}
              onContinue={async () => {
                try {
                  const draftId = await useLoansStore.getState().saveDraftApplication();
                  if (!draftId) {
                    Alert.alert(
                      "Server Sync Notice",
                      "Could not connect to the backend server to save your home loan requirements. Please check your network and make sure the server is reachable."
                    );
                    return;
                  }
                } catch (e: any) {
                  Alert.alert(
                    "Error Saving Home Loan Details",
                    e?.message || "Failed to save draft application to server."
                  );
                  return;
                }
                advanceTo("documents");
              }}
              isEditMode={screenIsEditMode}
              isRevisit={screenIsRevisit}
            />
          );
        case "home-employment-income":
          return (
            <LoanNextStepPlaceholder
              title="Tell us about your income"
              stepTitle="Employment & Income"
              subtitle="Home Loan Step 3"
              currentStep={3}
              totalSteps={getLoanFlowTotalSteps("home-loan")}
              onBack={() => retreatTo("home-loan-requirement")}
            />
          );
        case "personal-employment":
          return (
            <PersonalLoanScreen
              onBackToKyc={handleBackToListing}
              onContinue={async () => {
                try {
                  const draftId = await useLoansStore.getState().saveDraftApplication();
                  if (!draftId) {
                    Alert.alert(
                      "Server Sync Notice",
                      "Could not connect to the backend server to save your personal loan details. Please check your network and make sure the server is reachable."
                    );
                    return;
                  }
                } catch (e: any) {
                  Alert.alert(
                    "Error Saving Personal Loan Details",
                    e?.message || "Failed to save draft application to server."
                  );
                  return;
                }
                advanceTo("documents");
              }}
              isEditMode={screenIsEditMode}
              isRevisit={screenIsRevisit}
            />
          );
        case "business-details":
          return (
            <BusinessLoanScreen
              onBackToKyc={handleBackToListing}
              onContinue={async () => {
                try {
                  const draftId = await useLoansStore.getState().saveDraftApplication();
                  if (!draftId) {
                    Alert.alert(
                      "Server Sync Notice",
                      "Could not connect to the backend server to save your business details. Please check your network and make sure the server is reachable."
                    );
                    return;
                  }
                } catch (e: any) {
                  Alert.alert(
                    "Error Saving Business Details",
                    e?.message || "Failed to save draft application to server."
                  );
                  return;
                }
                advanceTo("documents");
              }}
              isEditMode={screenIsEditMode}
              isRevisit={screenIsRevisit}
            />
          );
        case "documents":
          return (
            <LoanDocumentUploadScreen
              onBackToBusinessDetails={() => {
                retreatTo(getLoanDetailsStep(selectedCategory.id) ?? "unavailable");
              }}
              onContinue={async () => {
                try {
                  const uploadOk = await useLoansStore.getState().uploadCurrentDocuments();
                  if (!uploadOk) {
                    Alert.alert(
                      "Document Upload Notice",
                      "Could not sync documents to the server. Please check your network and try again."
                    );
                    return;
                  }
                } catch (e: any) {
                  Alert.alert(
                    "Document Upload Notice",
                    e?.message || "Could not upload documents to the server."
                  );
                  return;
                }
                advanceTo("review");
              }}
              isEditMode={screenIsEditMode}
              isRevisit={screenIsRevisit}
            />
          );
        case "review":
          return (
            <LoanReviewScreen
              onBack={() =>
                selectedCategory.id === "msme-loan" &&
                !hasMsmeDocumentStep(useLoansStore.getState().msmeFormData)
                  ? setActiveStep("msme-details")
                  : setActiveStep("documents")
              }
              onEditKyc={() => undefined}
              onEditBusiness={() => {
                const detailsStep = getLoanDetailsStep(selectedCategory.id);
                if (detailsStep) editFromReview(detailsStep);
              }}
              onEditDocuments={() => editFromReview("documents")}
              onSubmitSuccess={() => {
                clearLocalLoanDraft(selectedCategory.id);
                setActiveStep("submitted");
              }}
            />
          );
        case "submitted":
          return (
            <LoanUnderReviewScreen
              onContactSupport={() => router.push("/chat/support")}
              onDone={handleDone}
            />
          );
        case "unavailable":
        default:
          return (
            <LoanNextStepPlaceholder
              title={selectedCategory.title}
              stepTitle="Applications are coming soon"
              subtitle="Loan product unavailable"
              currentStep={1}
              totalSteps={getLoanFlowTotalSteps(selectedCategory.id)}
              onBack={() => retreatTo("categories")}
              message="Applications for this loan are not available yet. This selection will not open another loan product."
            />
          );
      }
    }

    return (
      <View style={styles.container}>
        <LoansHeader onBack={() => router.back()} />
        <ScrollView
          contentContainerStyle={[
            styles.content,
            { paddingBottom: insets.bottom + 24 },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.cardList}>
            {LOAN_CATEGORIES.map((category) => (
              <LoanCategoryCard
                key={category.id}
                category={category}
                onPress={handleCategoryPress}
              />
            ))}
          </View>
        </ScrollView>
      </View>
    );
  };

  return (
    <>
      {renderStep()}
      <UniversalDraftModal
        visible={draftGuard.showDraftModal}
        title="Save Loan Application?"
        message="Save your progress so you can continue your loan application without re-entering details."
        onSaveAndExit={() => exitToListing(true)}
        onDiscardAndExit={() => exitToListing(false)}
        onCancel={draftGuard.handleCancel}
      />
    </>
  );
};

export default LoansMainScreen;
