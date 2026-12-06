/**
 * Screen: RevisedItrScreen
 * Unified Multi-Step Container for Revised ITR Flow.
 * Directly mirrors the GST Filing architecture (`GstFilingScreen.tsx`).
 *
 * Integrates:
 * - Step 1: Find Original Return
 * - Step 2: Choose Reason for Revision
 * - Step 3: Update Revised Details
 * - Step 4: Upload Supporting Documents
 * - Step 5: Review & Submit
 * - Single Top-Level UniversalDraftModal
 * - Android BackHandler & Swipe Back coordination
 */

import React from "react";
import { View, StyleSheet } from "react-native";
import { useRouter } from "expo-router";
import { useRevisedItrWorkflow } from "../../hooks/useRevisedItrWorkflow";
import { FindOriginalReturnScreen } from "../FindOriginalReturnScreen/FindOriginalReturnScreen";
import { RevisionReasonScreen } from "../RevisionReasonScreen/RevisionReasonScreen";
import { UpdateRevisedDetailsScreen } from "../UpdateRevisedDetailsScreen/UpdateRevisedDetailsScreen";
import { RevisedDocumentsScreen } from "../RevisedDocumentsScreen/RevisedDocumentsScreen";
import { ReviewRevisedComputationScreen } from "../ReviewRevisedComputationScreen/ReviewRevisedComputationScreen";
import { UniversalDraftModal } from "@/shared/components/UniversalDraftModal";
import { CommonPostSubmissionScreen } from "@/modules/itr/components/submission/CommonPostSubmissionScreen";
import { useApplicationStore } from "@/store/applicationStore";

export const RevisedItrScreen: React.FC = () => {
  const router = useRouter();
  const workflow = useRevisedItrWorkflow();

  return (
    <View style={styles.container}>
      {workflow.currentStep === 1 && (
        <FindOriginalReturnScreen
          onContinue={workflow.handleContinueToNext}
          onBack={workflow.handleBack}
          isEditMode={workflow.isEditMode}
        />
      )}

      {workflow.currentStep === 2 && (
        <RevisionReasonScreen
          onContinue={workflow.handleContinueToNext}
          onBack={workflow.handleBack}
          isEditMode={workflow.isEditMode}
        />
      )}

      {workflow.currentStep === 3 && (
        <UpdateRevisedDetailsScreen
          onContinue={workflow.handleContinueToNext}
          onBack={workflow.handleBack}
          isEditMode={workflow.isEditMode}
        />
      )}

      {workflow.currentStep === 4 && (
        <RevisedDocumentsScreen
          onContinue={workflow.handleContinueToNext}
          onBack={workflow.handleBack}
          isEditMode={workflow.isEditMode}
        />
      )}

      {workflow.currentStep === 5 && (
        <ReviewRevisedComputationScreen
          onEditStep={workflow.handleEditStep}
          onBack={workflow.handleBack}
          onSubmitSuccess={workflow.handleSubmissionSuccess}
        />
      )}

      {workflow.currentStep === 6 && (
        <CommonPostSubmissionScreen
          config={
            workflow.submissionConfig || {
              moduleType: "revised-itr",
              referenceId: workflow.submittedAppId || "",
              customerName: "Valued Client",
              serviceName: "Revised ITR",
              headerTitle: "Revised ITR",
              headerSubtitle: "Application Status",
              title: "Application Submitted!",
              description: "Your Revised ITR application has been successfully filed with Finsolz.",
              status: "Submitted",
            }
          }
          onGoHome={() => router.replace("/(main)/home" as any)}
          onTrackStatus={() => {
            const appId = workflow.submittedAppId;
            if (appId) {
              useApplicationStore.getState().setSelectedApplicationId(appId);
              router.push(`/application/${encodeURIComponent(appId)}` as any);
            } else {
              router.replace("/(main)/applications" as any);
            }
          }}
          onContactSupport={() => router.push("/chat/support" as any)}
        />
      )}

      {/* Universal Save As Draft Confirmation Modal (Single Root Instance) */}
      <UniversalDraftModal
        visible={workflow.showDraftModal}
        title="Save Filing Progress?"
        message="You have unsaved changes in your application. Save your progress so you can resume anytime without re-entering details."
        saveButtonText="Save as Draft & Exit"
        discardButtonText="Discard & Exit"
        cancelButtonText="Keep Editing"
        onSaveAndExit={workflow.handleSaveAndExit}
        onDiscardAndExit={workflow.handleDiscardAndExit}
        onCancel={workflow.handleCancel}
        onKeepEditing={workflow.handleCancel}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8FAFC",
  },
});

export default RevisedItrScreen;
