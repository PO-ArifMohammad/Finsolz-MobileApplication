import React, { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, Text, TouchableOpacity, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { KeyboardAwareScrollView } from "@/shared/components/KeyboardAwareFormLayout";
import { KeyboardStickyFooter } from "@/shared/components/KeyboardStickyFooter";
import { FormInput } from "@/shared/components/Input/FormInput";
import { Dropdown } from "@/shared/components/Dropdown";
import { UniversalDraftModal } from "@/shared/components/UniversalDraftModal";
import { useUniversalDraftGuard } from "@/shared/hooks/useUniversalDraftGuard";
import { BrandColors } from "@/shared/theme";
import { MoneyInputField } from "@/modules/loans/components/MoneyInputField/MoneyInputField";
import { GstDocumentCard } from "@/modules/gst/components/GstDocumentCard";
import type { IdeaApplicationConfig } from "./config";
import {
  clearIdeaDraft,
  emptyIdeaForm,
  loadIdeaDraft,
  saveIdeaDraft,
  saveSubmittedIdeaDocuments,
  type IdeaFormState,
} from "./ideaDraftStorage";
import { hasIdeaData, sanitizeIdeaText, validateIdeaForm, type IdeaErrors } from "./validation";
import { submitIdeaApplication } from "./ideaApplicationApi";
import { IdeaSubmittedScreen } from "./IdeaSubmittedScreen";
import { styles } from "./IdeaApplicationScreen.styles";

interface IdeaApplicationScreenProps {
  config: IdeaApplicationConfig;
}

const snapshot = (form: IdeaFormState) => JSON.stringify(form);

const formatFileSize = (bytes?: number): string => {
  if (!bytes || bytes <= 0) return "250 KB";
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / 1024).toFixed(1)} KB`;
};

/**
 * Single-page card UI application form (Business / Projects) with on-page documents and draft saving.
 * Styled matching the GST Registration card UI (Image 5 style) and GST Amendment document cards (Images 3 & 4 style).
 */
export const IdeaApplicationScreen: React.FC<IdeaApplicationScreenProps> = ({ config }) => {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [submittedId, setSubmittedId] = useState<string | null | undefined>(undefined);
  const isSubmittedRef = useRef(false);
  const [form, setForm] = useState<IdeaFormState>(emptyIdeaForm);
  const [errors, setErrors] = useState<IdeaErrors>({});
  const [docErrors, setDocErrors] = useState<Record<string, string>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [isRestored, setIsRestored] = useState(false);

  const formRef = useRef(form);
  formRef.current = form;
  const savedSnapshotRef = useRef(snapshot(emptyIdeaForm()));
  const scrollRef = useRef<any>(null);

  useEffect(() => {
    let active = true;
    loadIdeaDraft(config).then((draft) => {
      if (!active) return;
      if (draft) {
        setForm(draft);
        savedSnapshotRef.current = snapshot(draft);
      }
      setIsRestored(true);
    });
    return () => {
      active = false;
    };
  }, [config]);

  const setValue = useCallback((key: string, value: string) => {
    setForm((prev) => ({ ...prev, values: { ...prev.values, [key]: value } }));
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const { [key]: _removed, ...rest } = prev;
      return rest;
    });
  }, []);

  const setDocError = useCallback((id: string, message: string | null) => {
    setDocErrors((prev) => {
      const next = { ...prev };
      if (message) next[id] = message;
      else delete next[id];
      return next;
    });
  }, []);

  const removeDocument = useCallback(
    (docId: string) => {
      setDocError(docId, null);
      setForm((prev) => {
        const { [docId]: _removed, ...rest } = prev.documents;
        return { ...prev, documents: rest };
      });
    },
    [setDocError]
  );

  const persistDraft = useCallback(async () => {
    await saveIdeaDraft(config, formRef.current);
    savedSnapshotRef.current = snapshot(formRef.current);
  }, [config]);

  const draftGuard = useUniversalDraftGuard({
    isDirty: () => hasIdeaData(formRef.current),
    onSaveDraft: persistDraft,
    isSubmitted: () => isSubmittedRef.current,
    onDiscardDraft: () => clearIdeaDraft(config),
  });

  const handleSubmit = useCallback(async () => {
    const found = validateIdeaForm(config, formRef.current);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      scrollRef.current?.scrollTo?.({ y: 0, animated: true });
      return;
    }
    setIsSaving(true);
    try {
      const result = await submitIdeaApplication(config, formRef.current);
      if (result.sent) {
        if (result.applicationId) {
          await saveSubmittedIdeaDocuments(result.applicationId, formRef.current.documents);
        }
        await clearIdeaDraft(config);
      }
      isSubmittedRef.current = true;
      setSubmittedId(result.applicationId);
    } catch {
      Alert.alert(
        "Could not submit",
        "We couldn't submit your application right now. Your details are saved as a draft, please try again."
      );
      await persistDraft().catch(() => undefined);
    } finally {
      setIsSaving(false);
    }
  }, [config, persistDraft]);

  const handleBack = () => {
    router.back();
  };

  if (submittedId !== undefined) {
    return (
      <IdeaSubmittedScreen
        applicationId={submittedId}
        serviceName={config.serviceName}
        onGoHome={() => router.replace("/(main)/home")}
      />
    );
  }

  const headerPadding = { paddingTop: insets.top };
  const footerPadding = { paddingBottom: Math.max(insets.bottom, 16) };

  return (
    <View style={styles.container}>
      {/* ── Top Header Bar (Image 5 style) ── */}
      <View style={[styles.headerBar, headerPadding]}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={handleBack}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Ionicons name="chevron-back" size={22} color="#0F172A" />
        </TouchableOpacity>

        <View style={styles.headerTitleWrap}>
          <Text style={styles.headerTitle}>{config.serviceName}</Text>
          <Text style={styles.headerSubtitle}>{config.subtitle}</Text>
        </View>

        <View style={styles.headerRightSpacer} />
      </View>

      <KeyboardAwareScrollView
        ref={scrollRef}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {!isRestored ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator color={BrandColors.PRIMARY_BLUE} />
          </View>
        ) : (
          <>
            {/* ── Sections as structured cards (Image 5 style, no accordions) ── */}
            {config.sections.map((section) => (
              <View key={section.id} style={styles.sectionCard}>
                <View style={styles.sectionHeader}>
                  <View style={styles.sectionIconBox}>
                    <Ionicons name={section.icon} size={18} color="#EA580C" />
                  </View>
                  <View style={styles.sectionTitleWrap}>
                    <Text style={styles.sectionMainTitle}>{section.title}</Text>
                    {Boolean(section.subtitle) && (
                      <Text style={styles.sectionSubtitle}>{section.subtitle}</Text>
                    )}
                  </View>
                </View>

                <View style={styles.sectionBody}>
                  {section.fields.map((field) => {
                    const value = form.values[field.key] ?? "";
                    const error = errors[field.key];
                    if (field.type === "amount") {
                      return (
                        <View key={field.key} style={styles.fieldGap}>
                          <MoneyInputField
                            label={field.label}
                            value={value}
                            onChange={(digits) => setValue(field.key, digits)}
                            placeholder={field.placeholder}
                            error={error}
                            required={field.required}
                          />
                        </View>
                      );
                    }
                    if (field.type === "dropdown") {
                      return (
                        <Dropdown
                          key={field.key}
                          label={field.label}
                          value={value}
                          options={field.options ?? []}
                          placeholder={`Select ${field.label.toLowerCase()}`}
                          onSelect={(v) => setValue(field.key, v)}
                          error={error}
                          required={field.required}
                          style={styles.fieldGap}
                        />
                      );
                    }
                    return (
                      <FormInput
                        key={field.key}
                        label={field.label}
                        value={value}
                        onChangeText={(t) => setValue(field.key, sanitizeIdeaText(t))}
                        placeholder={field.placeholder}
                        maxLength={field.maxLength}
                        error={error}
                        required={field.required}
                        multiline={field.type === "multiline"}
                        inputStyle={field.type === "multiline" ? styles.multilineInput : undefined}
                        autoCapitalize="sentences"
                        style={styles.fieldGap}
                      />
                    );
                  })}
                </View>
              </View>
            ))}

            {/* ── Documents Section Card (Images 3 & 4 GstDocumentCard style) ── */}
            <View style={styles.sectionCard}>
              <View style={styles.sectionHeader}>
                <View style={styles.sectionIconBox}>
                  <Ionicons name="cloud-upload-outline" size={18} color="#EA580C" />
                </View>
                <View style={styles.sectionTitleWrap}>
                  <Text style={styles.sectionMainTitle}>Documents</Text>
                  <Text style={styles.sectionSubtitle}>
                    Identity, address proofs and supporting files
                  </Text>
                </View>
              </View>

              <View style={styles.sectionBody}>
                <Text style={styles.docHint}>
                  PDF, JPG or PNG up to 10 MB. Documents marked Required must be uploaded to submit.
                </Text>
                {config.documents.map((doc) => {
                  const stored = form.documents[doc.id];
                  return (
                    <View key={doc.id} style={styles.docGap}>
                      <GstDocumentCard
                        item={{
                          id: doc.id,
                          name: doc.name,
                          subtitle: doc.description,
                          required: doc.required,
                          fileUri: stored?.fileUri,
                          fileName: stored?.fileName,
                          fileSize: stored ? formatFileSize(stored.fileSize) : undefined,
                          mimeType: stored?.mimeType,
                          iconName: (doc.icon as any) || "document-text",
                          iconBg: "#FFF1E8",
                          iconColor: BrandColors.PRIMARY_ORANGE,
                          errorMessage: docErrors[doc.id] || errors[`doc:${doc.id}`],
                        }}
                        onUploadSuccess={(docId, asset) => {
                          setDocError(docId, null);
                          setErrors((prev) => {
                            const { [`doc:${docId}`]: _removed, ...rest } = prev;
                            return rest;
                          });
                          setForm((prev) => ({
                            ...prev,
                            documents: {
                              ...prev.documents,
                              [docId]: {
                                fileName: asset.name,
                                fileUri: asset.uri,
                                fileSize: asset.rawSizeBytes || 102400,
                                mimeType: asset.mimeType || "application/pdf",
                              },
                            },
                          }));
                        }}
                        onUploadError={(docId, errMsg) => {
                          setDocError(docId, errMsg);
                        }}
                        onRemove={(docId) => {
                          removeDocument(docId);
                        }}
                      />
                    </View>
                  );
                })}
              </View>
            </View>
          </>
        )}
      </KeyboardAwareScrollView>

      <KeyboardStickyFooter>
        <View style={[styles.footer, footerPadding]}>
          <TouchableOpacity
            style={[styles.submitButton, isSaving && styles.buttonDisabled]}
            disabled={isSaving}
            onPress={handleSubmit}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Submit application"
          >
            {isSaving ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.submitButtonText}>Submit Application</Text>
            )}
          </TouchableOpacity>
        </View>
      </KeyboardStickyFooter>

      <UniversalDraftModal
        visible={draftGuard.showDraftModal}
        title={`Save ${config.serviceName} Application?`}
        message="Save your progress so you can continue later without re-entering details."
        onSaveAndExit={draftGuard.handleSaveAndExit}
        onDiscardAndExit={draftGuard.handleDiscardAndExit}
        onCancel={draftGuard.handleCancel}
      />
    </View>
  );
};

export default IdeaApplicationScreen;
