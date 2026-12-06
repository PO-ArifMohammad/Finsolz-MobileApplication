import React from 'react';
import { View, Text } from 'react-native';
import { GstDocumentCard } from '@/modules/gst/components/GstDocumentCard';
import { useCompanyRegistrationStore } from '../../store/companyRegistrationSlice';
import { MANDATORY_DOCUMENT_ERROR_MAP } from '../../validation/companyStepValidation';
import { CHECKLIST_ITEMS, SECTIONS, type KycChecklistItem } from '../../constants/companyDocumentConstants';
import { styles } from './StepDocumentsKYC.styles';

export type { KycChecklistItem };
export { CHECKLIST_ITEMS, SECTIONS };

export const StepDocumentsKYC: React.FC = () => {
  const storedDocs = useCompanyRegistrationStore((state) => state.draft.documents);
  const updateDocumentStatus = useCompanyRegistrationStore((state) => state.updateDocumentStatus);
  const fieldErrors = useCompanyRegistrationStore((state) => state.fieldErrors);
  const setFieldErrors = useCompanyRegistrationStore((state) => state.setFieldErrors);
  const clearFieldError = useCompanyRegistrationStore((state) => state.clearFieldError);

  const premisesOwnership = useCompanyRegistrationStore((state) => state.draft.company.premisesOwnership);
  const isNocMandatory = premisesOwnership === 'Rented' || premisesOwnership === 'Leased';

  const uploadedCount = CHECKLIST_ITEMS.reduce((count, item) => {
    const isDocUploaded = storedDocs.some(
      (d) => d.id === item.id && d.status === 'Uploaded' && Boolean(d.fileUri || d.fileName)
    );
    return isDocUploaded ? count + 1 : count;
  }, 0);
  const totalCount = CHECKLIST_ITEMS.length;

  const handleUploadSuccess = (
    id: string,
    asset: {
      uri: string;
      name: string;
      size: string;
      rawSizeBytes?: number;
      mimeType?: string;
      fileTypeLabel?: string;
    }
  ) => {
    updateDocumentStatus(
      id,
      'Uploaded',
      asset.uri,
      asset.name,
      asset.size || '1.26 MB',
      asset.mimeType,
      asset.fileTypeLabel
    );
    if (fieldErrors[id]) {
      clearFieldError(id);
    }
  };

  const handleUploadError = (id: string, message: string) => {
    setFieldErrors({
      ...fieldErrors,
      [id]: message,
    });
  };

  const handleRemove = (id: string) => {
    updateDocumentStatus(id, 'Pending', undefined, undefined);
    const isMandatory = id === 'doc-noc' ? isNocMandatory : MANDATORY_DOCUMENT_ERROR_MAP[id] !== undefined;
    const nextErrors = { ...fieldErrors };
    if (isMandatory) {
      nextErrors[id] = MANDATORY_DOCUMENT_ERROR_MAP[id] || 'Please upload this required document.';
    } else {
      delete nextErrors[id];
    }
    setFieldErrors(nextErrors);
  };

  return (
    <View style={styles.container}>
      <View style={styles.progressCard}>
        <View style={styles.progressRow}>
          <View style={styles.progressTitleCol}>
            <Text style={styles.progressTitle}>Documents & KYC Checklist</Text>
            <Text style={styles.progressSubtitle}>
              Upload original clear photos or scanned copies of promoter identity, office proofs, and statutory drafts.
            </Text>
          </View>
          <View style={styles.countBadge}>
            <Text style={styles.countText}>
              {uploadedCount}/{totalCount} Added
            </Text>
          </View>
        </View>
      </View>

      {SECTIONS.map((sectionName) => {
        const sectionItems = CHECKLIST_ITEMS.filter((item) => item.section === sectionName);
        if (sectionItems.length === 0) return null;

        return (
          <View key={sectionName} style={styles.categorySection}>
            <Text style={styles.categoryTitle}>{sectionName}</Text>
            <View style={styles.docsList}>
              {sectionItems.map((item) => {
                const stored = storedDocs.find((d) => d.id === item.id);
                const isUploaded = stored?.status === 'Uploaded' && Boolean(stored?.fileUri || stored?.fileName);
                const isItemMandatory = item.id === 'doc-noc' ? isNocMandatory : item.required;
                const itemSubtitle =
                  item.id === 'doc-noc' && premisesOwnership === 'Owned'
                    ? 'Not required for Owned premises'
                    : item.subtitle;

                return (
                  <GstDocumentCard
                    key={item.id}
                    item={{
                      id: item.id,
                      name: item.name,
                      subtitle: itemSubtitle,
                      required: isItemMandatory,
                      fileUri: stored?.fileUri,
                      fileName: stored?.fileName || (stored?.fileUri ? stored.fileUri.split('/').pop() : undefined),
                      fileSize: stored?.fileSize || (isUploaded ? '1.26 MB' : undefined),
                      fileTypeLabel: stored?.fileTypeLabel,
                      mimeType: stored?.mimeType,
                      status: isUploaded ? 'uploaded' : undefined,
                      errorMessage: fieldErrors[item.id],
                    }}
                    onUploadSuccess={handleUploadSuccess}
                    onUploadError={handleUploadError}
                    onRemove={handleRemove}
                  />
                );
              })}
            </View>
          </View>
        );
      })}
    </View>
  );
};

export default StepDocumentsKYC;
