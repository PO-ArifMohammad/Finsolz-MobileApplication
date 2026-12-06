import React, { useState, useCallback, useRef } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  BackHandler,
} from "react-native";
import { UniversalDraftModal } from "@/shared/components/UniversalDraftModal";
import { useUniversalDraftGuard } from "@/shared/hooks/useUniversalDraftGuard";
import { FocusAwareStatusBar } from "@/shared/components/FocusAwareStatusBar";
import { useRouter, useLocalSearchParams, useFocusEffect, useNavigation } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { BrandColors } from "@/shared/theme";
import { useApplicationStore } from "@/store/applicationStore";
import { TdsCustomerIncomeFormData } from "../../types/customerIncome.types";
import { TdsChecklistItem } from "../../types/checklist.types";
import { TaxCalculationBreakdown } from "../../types/estimate.types";
import { formatCurrency } from "../../utils/tdsValidation";
import { tdsDraftService, INITIAL_TDS_FORM_DATA } from "../../services/tdsDraftService";
import { tdsApiService } from "../../services/tdsApiService";
import { useTdsProgressStore } from "../../store/tdsProgressStore";
import { loadTdsReviewData, loadLocalTdsReviewData } from "./tdsEstimateHelpers";
import { GstViewDocumentModal } from "@/modules/gst/components/GstDocumentCard/GstViewDocumentModal";
import { styles } from "./TdsRefundEstimateScreen.styles";

/** Longest wait for the slide-in animation to report that it finished. */
const TRANSITION_FALLBACK_MS = 700;

export const TdsRefundEstimateScreen: React.FC = () => {
  const router = useRouter();
  const navigation = useNavigation();
  const { applicationId: routeAppId, id: routeId } = useLocalSearchParams<{ applicationId?: string; id?: string }>();
  const insets = useSafeAreaInsets();

  const [formData, setFormData] = useState<TdsCustomerIncomeFormData>(INITIAL_TDS_FORM_DATA);
  const [documents, setDocuments] = useState<TdsChecklistItem[]>([]);
  const [calculation, setCalculation] = useState<TaxCalculationBreakdown | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedPreviewDoc, setSelectedPreviewDoc] = useState<{
    title?: string;
    fileUri?: string;
    fileName?: string;
    fileSize?: string | number;
    fileTypeLabel?: string;
    mimeType?: string;
  } | null>(null);
  const [currentAppId, setCurrentAppId] = useState<string | null>((routeId || routeAppId) as string | null);
  const loadCountRef = useRef(0);
  // Newest rendered values, so Save as Draft stores what is on screen and not a stale closure.
  const formDataRef = useRef(formData);
  formDataRef.current = formData;
  const documentsRef = useRef(documents);
  documentsRef.current = documents;

  // Saves the draft locally at the Review step. It only writes local draft storage and never calls
  // the submit APIs.
  const persistDraftOnBack = async () => {
    const latestForm = formDataRef.current;
    const latestDocs = documentsRef.current;
    if (!(await tdsDraftService.saveFormDraft(latestForm, "ESTIMATE"))) {
      throw new Error("Could not write the TDS form draft");
    }
    if (latestDocs.length > 0 && !(await tdsDraftService.saveDocumentsDraft(latestDocs as any))) {
      throw new Error("Could not write the TDS documents draft");
    }
    useApplicationStore.getState().saveTdsDraft({
      formData: latestForm,
      documents: latestDocs as any,
      step: "ESTIMATE",
      updatedAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    });
  };

  const {
    showDraftModal,
    openDraftModal,
    markSubmitted,
    handleSaveAndExit,
    handleDiscardAndExit,
    handleCancel,
  } = useUniversalDraftGuard({
    // Exiting the review step returns the user directly to the ITR services hub.
    saveDestination: "/service/itr",
    discardDestination: "/service/itr",
    // Back from Review (hardware Back or gesture; this header has no Back button) asks to save the
    // draft. `calculation` is only set after a successful load, so an unloaded form is never offered.
    isDirty: () => calculation !== null,
    onSaveDraft: async () => {
      try {
        await persistDraftOnBack();
      } catch (err) {
        console.warn("[TDS Review] Saving draft failed:", err);
        Alert.alert("Could not save your progress", "Your changes could not be saved as a draft. Please try again.");
        throw err; // keeps the prompt open so nothing is lost silently
      }
    },
    onDiscardDraft: async () => {
      await tdsDraftService.clearDraft();
      try {
        useApplicationStore.getState().clearTdsDraft();
      } catch {}
      useTdsProgressStore.getState().reset();
    },
    isSubmitted: () => isSubmitting || useTdsProgressStore.getState().isSubmitted,
  });

  // This review screen has no header Back arrow; Android's own back (below) asks to save the draft.
  useFocusEffect(
    useCallback(() => {
      const onBackPress = () => {
        openDraftModal();
        return true;
      };
      const sub = BackHandler.addEventListener("hardwareBackPress", onBackPress);
      return () => sub.remove();
    }, [openDraftModal])
  );

  // Set when the user opens a section edit. Update & Continue has already saved the new values to
  // the draft and the server, so the next focus only re-reads the draft instead of repeating every
  // server request.
  const skipRemoteRefreshRef = useRef(false);

  const loadReviewData = useCallback(async () => {
    const loadId = ++loadCountRef.current;
    // Returning from an edit only re-reads the saved draft, which is instant, so no loader is shown.
    if (!skipRemoteRefreshRef.current) setIsLoading(true);
    const apply = (data: Awaited<ReturnType<typeof loadTdsReviewData>>) => {
      if (data.appId) {
        setCurrentAppId(data.appId);
      }
      setFormData(data.formData);
      setDocuments(data.documents);
      setCalculation(data.calculation);
    };
    try {
      // Show the draft saved on the device straight away; the server refresh below replaces it.
      try {
        const local = await loadLocalTdsReviewData(routeId, routeAppId);
        if (loadId !== loadCountRef.current) return;
        apply(local);
        setIsLoading(false);
      } catch (localErr) {
        console.warn("[TDS Estimate] Local draft load warning:", localErr);
      }

      if (skipRemoteRefreshRef.current) {
        skipRemoteRefreshRef.current = false;
        return;
      }

      const data = await loadTdsReviewData(routeId, routeAppId);
      if (loadId !== loadCountRef.current) return;
      apply(data);
    } catch (err) {
      console.error("[TDS Estimate] Error loading review data:", err);
    } finally {
      if (loadId === loadCountRef.current) {
        setIsLoading(false);
      }
    }
  }, [routeId, routeAppId]);

  useFocusEffect(
    useCallback(() => {
      useTdsProgressStore.getState().setMaxStepReached(3);
      // Load once the slide-in animation has finished. Reading storage and calculating while the screen
      // is still sliding in kept the JS thread busy, so the screen showed blank and the animation lagged.
      let started = false;
      const start = () => {
        if (started) return;
        started = true;
        loadReviewData();
      };
      const unsubscribe = (navigation as { addListener: (e: string, cb: () => void) => () => void }).addListener("transitionEnd", start);
      // Safety net: if the transition event never arrives (no animation), still load.
      const fallback = setTimeout(start, TRANSITION_FALLBACK_MS);
      return () => {
        unsubscribe();
        clearTimeout(fallback);
      };
    }, [loadReviewData, navigation])
  );

  const handleEditSection = async (section: "personal" | "business" | "bank" | "income") => {
    try {
      await tdsDraftService.saveFormDraft(formData, "REVIEW");
      useApplicationStore.getState().saveTdsDraft({
        formData,
        step: "ESTIMATE",
        updatedAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      });
    } catch (e) {
      console.warn("[TDS Review] Error saving draft before edit navigation:", e);
    }
    skipRemoteRefreshRef.current = true;
    router.push({
      pathname: "/service/tds-form" as any,
      params: {
        isEditing: "true",
        id: currentAppId || routeId || routeAppId || "",
        section,
      },
    });
  };

  const handleEditDocuments = async () => {
    try {
      await tdsDraftService.saveFormDraft(formData, "REVIEW");
      await tdsDraftService.saveDocumentsDraft(documents as any);
      useApplicationStore.getState().saveTdsDraft({
        formData,
        documents: documents as any,
        step: "ESTIMATE",
        updatedAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      });
    } catch (e) {
      console.warn("[TDS Review] Error saving docs draft before edit navigation:", e);
    }
    // Documents are edited on the screen where they were uploaded (the first application screen),
    // not on a separate document screen. Update & Continue there returns to this Review page.
    skipRemoteRefreshRef.current = true;
    router.push({
      pathname: "/service/tds-form" as any,
      params: {
        isEditing: "true",
        id: currentAppId || routeId || routeAppId || "",
        section: "documents",
      },
    });
  };

  const handleSubmitApplication = async () => {
    if (!calculation || isSubmitting) return;
    setIsSubmitting(true);

    try {
      const existingAppId = await tdsDraftService.getApplicationId();
      const response = await tdsApiService.submitApplicationDraft(
        formData,
        documents as any,
        calculation,
        existingAppId || undefined
      );

      const targetAppId = response?.applicationId || existingAppId;
      if (!targetAppId) {
        throw new Error("Unable to create application record on server. Please try again.");
      }

      await tdsDraftService.saveApplicationId(targetAppId);

      // 1. Get Push Token (bounded by 600ms timeout so slow notifications never block submit)
      let pushToken: string | undefined;
      try {
        const { registerForPushNotificationsAsync } = await import(
          "@/utils/pushNotificationService"
        );
        pushToken = (await Promise.race([
          registerForPushNotificationsAsync(),
          new Promise<undefined>((resolve) => setTimeout(() => resolve(undefined), 600)),
        ])) || undefined;
      } catch (pushErr) {
        console.warn("[TDS Review] Push token warning:", pushErr);
      }

      // 2. Submit to backend /tds-refund/submit
      try {
        await tdsApiService.submitTdsRefund(targetAppId, pushToken);
        console.log("✅ [TDS Review] Successfully submitted TDS refund to backend:", targetAppId);
      } catch (subErr: any) {
        console.warn("[TDS Review] Backend submit warning:", subErr);
      }

      // 3. Update global application store
      try {
        const submittedDocs = (documents || [])
          .filter((d: any) => d.status === "uploaded" || Boolean(d.fileUri))
          .map((d: any) => ({
            name: d.title || (d.id === "pan" ? "Business PAN Document" : "Aadhaar Document"),
            status: "Uploaded" as const,
            fileUri: d.fileUri,
            fileName: d.fileName || d.title,
            fileSize: d.fileSize,
            mimeType: d.mimeType,
          }));

        useApplicationStore.getState().addApplication({
          id: targetAppId,
          serviceId: "tds-refund",
          serviceName: "TDS Refund Claim",
          category: "ITR",
          status: "Submitted",
          progress: 25,
          createdAt: new Date().toISOString(),
          paymentAmount: calculation.estimatedRefund || 499,
          paymentStatus: "Pending",
          formData: {
            legalBusinessName: formData.business.legalName,
            businessPan: formData.business.pan,
            aadhaarNumber: formData.business.aadhaar,
            mobileNumber: formData.business.mobileNumber,
            accountHolderName: formData.bank.accountHolderName,
            accountNumber: formData.bank.accountNumber,
            ifscCode: formData.bank.ifscCode,
            bankName: formData.bank.bankName,
            branchName: formData.bank.branchName,
            accountType: formData.bank.accountType,
            applicantName: formData.business.legalName || formData.personal.fullName || `PAN: ${formData.business.pan}`,
            businessName: formData.business.legalName || `PAN: ${formData.business.pan}`,
            pan: formData.business.pan,
            tdsRefundId: targetAppId,
            id: targetAppId,
            arn: targetAppId,
            documents: submittedDocs,
          },
          documents: submittedDocs,
          timeline: [
            {
              title: "TDS Refund Claim Submitted",
              description: "Your TDS refund application has been submitted for scrutiny.",
              status: "completed",
              date: new Date().toISOString(),
            },
            {
              title: "TDS 26AS Reconciliation",
              description: "TDS deductions are being verified against TRACES & IT portal records.",
              status: "current",
            },
            {
              title: "Refund Processed by ITD",
              description: "Refund amount will be directly credited to verified bank account.",
              status: "pending",
            },
          ],
        } as any);
      } catch (storeErr) {
        console.warn("[TDS Review] Application store update error:", storeErr);
      }

      // 4. In-App Notification
      try {
        const { useNotificationStore } = await import("@/store/notificationStore");
        useNotificationStore.getState().addNotification(
          "TDS Refund Submitted",
          `Your TDS refund application (${targetAppId}) has been successfully submitted for CA review.`,
          "itr"
        );
      } catch (notifErr) {
        console.warn("[TDS Review] Notification dispatch warning:", notifErr);
      }

      // 5. Clear draft & mark submitted in progress store
      await tdsDraftService.clearDraft();
      useApplicationStore.getState().clearTdsDraft();
      useTdsProgressStore.getState().setIsSubmitted(true);

      // Disable draft prevention upon successful submission
      markSubmitted();

      // 6. Navigate directly to Application Status screen
      router.replace({
        pathname: "/service/tds-status" as any,
        params: {
          applicationId: targetAppId,
          refundAmount: formatCurrency(calculation.estimatedRefund),
          isAdditionalPayable: calculation.isAdditionalTaxPayable ? "1" : "0",
        },
      });
    } catch (err: any) {
      // Only a failure re-enables the button. On success the screen stays in its submitting state
      // until the status screen replaces it, so the Submit button does not reappear mid-transition.
      setIsSubmitting(false);
      Alert.alert(
        "Application Submission Failed",
        err?.message || "Failed to submit application to the server. Please check your network and try again."
      );
    }
  };

  const uploadedDocs = documents.filter((d) => (d.status === "uploaded" || d.status === "verified") || !!d.fileUri || !!d.fileName);

  const maskAccount = (num: string) => {
    if (!num || num.length < 4) return "••••";
    return `••••${num.slice(-4)}`;
  };

  return (
    <View style={styles.container}>
      <FocusAwareStatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />

      {/* Screen Header */}
      <View style={[styles.headerBar, { paddingTop: Math.max(insets.top, 12) + 6 }]}>
        <View style={{ width: 38, height: 38 }} />

        <View style={styles.headerTitleGroup}>
          <Text style={styles.headerTitle}>Review Application</Text>
          <Text style={styles.headerSubtitle}>Step 2 of 2: Review & Submit</Text>
        </View>

        <View style={{ width: 38, height: 38 }} />
      </View>

      {/* Progress Track */}
      <View style={styles.progressTrack}>
        <View style={styles.progressFill} />
      </View>

      {/* Loading overlay while data fetches */}
      {isLoading && (
        <View style={{ position: "absolute", top: 80, left: 0, right: 0, bottom: 80, justifyContent: "center", alignItems: "center", zIndex: 10 }}>
          <ActivityIndicator size="large" color={BrandColors.PRIMARY_BLUE} />
        </View>
      )}

      {/* Main Scroll Content */}
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: insets.bottom + 85 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* ========================================================
            SECTION 1: BUSINESS DETAILS
        ======================================================== */}
        <View style={styles.reviewCard}>
          <View style={styles.cardHeaderRow}>
            <View style={styles.cardTitleGroup}>
              <Ionicons name="briefcase-outline" size={18} color={BrandColors.PRIMARY_BLUE} />
              <Text style={styles.cardTitle}>Business Details</Text>
            </View>
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => handleEditSection("business")}
              style={styles.editButton}
            >
              <Ionicons name="pencil" size={12} color={BrandColors.PRIMARY_ORANGE_DARK} />
              <Text style={styles.editButtonText}>Edit</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.infoGrid}>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Legal Name</Text>
              <Text style={styles.infoValue}>{formData.business?.legalName || "—"}</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>PAN</Text>
              <Text style={styles.infoValue}>{formData.business?.pan || "—"}</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Aadhaar</Text>
              <Text style={styles.infoValue}>{formData.business?.aadhaar || "—"}</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Mobile Number</Text>
              <Text style={styles.infoValue}>{formData.business?.mobileNumber ? `+91 ${formData.business.mobileNumber}` : "—"}</Text>
            </View>
          </View>
        </View>

        {/* ========================================================
            SECTION 2: BANK DETAILS
        ======================================================== */}
        <View style={styles.reviewCard}>
          <View style={styles.cardHeaderRow}>
            <View style={styles.cardTitleGroup}>
              <Ionicons name="business-outline" size={18} color={BrandColors.PRIMARY_BLUE} />
              <Text style={styles.cardTitle}>Bank Details</Text>
            </View>
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => handleEditSection("bank")}
              style={styles.editButton}
            >
              <Ionicons name="pencil" size={12} color={BrandColors.PRIMARY_ORANGE_DARK} />
              <Text style={styles.editButtonText}>Edit</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.infoGrid}>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Account Holder Name</Text>
              <Text style={styles.infoValue}>{formData.bank.accountHolderName || "—"}</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Bank Name</Text>
              <Text style={styles.infoValue}>{formData.bank.bankName || "—"}</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Branch</Text>
              <Text style={styles.infoValue}>{formData.bank.branchName || "—"}</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Account Number</Text>
              <Text style={styles.infoValue}>{formData.bank.accountNumber || "—"}</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>IFSC Code</Text>
              <Text style={styles.infoValue}>{formData.bank.ifscCode || "—"}</Text>
            </View>
          </View>
        </View>

        {/* ========================================================
            SECTION 3: UPLOADED DOCUMENTS (MATCHING IMAGE 5)
        ======================================================== */}
        <View style={styles.reviewCard}>
          <View style={styles.cardHeaderRow}>
            <View style={styles.cardTitleGroup}>
              <Text style={styles.cardTitle}>Uploaded Documents</Text>
            </View>
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={handleEditDocuments}
              style={styles.editButton}
            >
              <Ionicons name="pencil" size={12} color={BrandColors.PRIMARY_ORANGE_DARK} />
              <Text style={styles.editButtonText}>Edit</Text>
            </TouchableOpacity>
          </View>

          {uploadedDocs.length > 0 ? (
            <View style={styles.uploadedDocList}>
              {uploadedDocs.map((doc) => (
                <View key={doc.id} style={styles.uploadedDocItem}>
                  <Ionicons name="checkmark-circle" size={18} color="#059669" />
                  <View style={styles.uploadedDocTextCol}>
                    <Text style={styles.uploadedDocName} numberOfLines={1}>
                      {doc.title?.replace("\n", " ")}
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={styles.eyeIconBox}
                    activeOpacity={0.7}
                    onPress={() => {
                      setSelectedPreviewDoc({
                        title: doc.title?.replace("\n", " "),
                        fileUri: doc.fileUri,
                        fileName: doc.fileName || doc.title,
                        fileSize: (doc as any).fileSize,
                        mimeType: (doc as any).mimeType,
                      });
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`Preview ${doc.title}`}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Ionicons
                      name="eye-outline"
                      size={18}
                      color={BrandColors.PRIMARY_BLUE}
                    />
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          ) : (
            <Text style={styles.emptyDocsText}>No documents uploaded yet</Text>
          )}
        </View>

      </ScrollView>

      {/* Sticky Bottom CTA */}
      <View style={[styles.bottomBar, { paddingBottom: insets.bottom > 0 ? insets.bottom : 12 }]}>
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={handleSubmitApplication}
          disabled={isSubmitting}
          style={styles.proceedButton}
        >
          {isSubmitting ? (
            <ActivityIndicator size="small" color={BrandColors.WHITE} />
          ) : (
            <>
              <Text style={styles.proceedButtonText}>Submit for CA Review</Text>
              <Ionicons name="checkmark-circle" size={18} color={BrandColors.WHITE} />
            </>
          )}
        </TouchableOpacity>
      </View>
      <UniversalDraftModal
        visible={showDraftModal}
        onSaveAndExit={handleSaveAndExit}
        onDiscardAndExit={handleDiscardAndExit}
        onCancel={handleCancel}
      />

      {/* Document Preview Modal */}
      {selectedPreviewDoc && (
        <GstViewDocumentModal
          visible={Boolean(selectedPreviewDoc)}
          title={selectedPreviewDoc.title || "Document Preview"}
          fileUri={selectedPreviewDoc.fileUri}
          fileName={selectedPreviewDoc.fileName}
          fileSize={selectedPreviewDoc.fileSize}
          fileTypeLabel={selectedPreviewDoc.fileTypeLabel}
          mimeType={selectedPreviewDoc.mimeType}
          onClose={() => setSelectedPreviewDoc(null)}
        />
      )}
    </View>
  );
};

export default TdsRefundEstimateScreen;


