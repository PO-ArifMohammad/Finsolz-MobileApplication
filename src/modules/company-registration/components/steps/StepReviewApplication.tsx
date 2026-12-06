import React, { useState, useMemo, useRef } from 'react';
import { View, Text } from 'react-native';
import { useCompanyRegistrationStore } from '../../store/companyRegistrationSlice';
import { isOpcCompanyType } from '../../validation/companySchema';
import { isClassificationApplicable } from '../../validation/classificationRules';
import {
  GstReviewUploadedDocsCard,
  GstReviewUploadedDocItem,
  GstReviewEditButton,
} from '@/modules/gst/components/common';
import { GstViewDocumentModal } from '@/modules/gst/components/GstDocumentCard';
import { styles } from './StepReviewApplication.styles';

interface ReviewRowProps {
  label: string;
  value?: string | number | null;
  multiline?: boolean;
}

const ReviewRow: React.FC<ReviewRowProps> = ({ label, value, multiline = false }) => {
  const displayVal =
    value !== undefined && value !== null && String(value).trim() !== ''
      ? String(value)
      : '-';

  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Text
        style={[styles.value, multiline && styles.valueMultiline]}
        numberOfLines={multiline ? undefined : 1}
      >
        {displayVal}
      </Text>
    </View>
  );
};

interface ReviewCardProps {
  title: string;
  onEdit: () => void;
  accessibilityLabel?: string;
  children: React.ReactNode;
}

const ReviewCard: React.FC<ReviewCardProps> = ({
  title,
  onEdit,
  accessibilityLabel,
  children,
}) => (
  <View style={styles.card}>
    <View style={styles.cardHeader}>
      <Text style={styles.cardTitle}>{title}</Text>
      <GstReviewEditButton
        onPress={onEdit}
        accessibilityLabel={accessibilityLabel || `Edit ${title}`}
      />
    </View>
    <View style={styles.divider} />
    {children}
  </View>
);

const normalizePreviewUri = (uri?: string): string | undefined => {
  if (!uri) return undefined;
  const trimmed = uri.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('/')) {
    return `file://${trimmed}`;
  }
  return trimmed;
};

export const StepReviewApplication: React.FC = () => {
  const draft = useCompanyRegistrationStore((state) => state.draft);
  const startEditingStep = useCompanyRegistrationStore((state) => state.startEditingStep);
  const { company, directors, opcNominee, documents } = draft;

  const [previewDoc, setPreviewDoc] = useState<GstReviewUploadedDocItem | null>(null);
  const isNavigatingRef = useRef(false);

  const isOpc = isOpcCompanyType(company.companyType);

  const handleEdit = (stepIndex: number, section?: string) => {
    if (isNavigatingRef.current) return;
    isNavigatingRef.current = true;
    startEditingStep(stepIndex, section);
    setTimeout(() => {
      isNavigatingRef.current = false;
    }, 400);
  };

  const handlePreviewDoc = (item: GstReviewUploadedDocItem) => {
    const matched = (documents || []).find((d) => d.id === item.id);
    const targetUri = normalizePreviewUri(matched?.fileUri || item.fileUri);
    const rawFileName = matched?.fileName || item.fileName || (targetUri ? targetUri.split('/').pop()?.split('?')[0] : undefined);
    const ext = rawFileName?.includes('.') ? rawFileName.split('.').pop()?.toLowerCase() : undefined;
    const isPdf = ext === 'pdf' || matched?.mimeType === 'application/pdf' || item.mimeType === 'application/pdf';
    const fileTypeLabel = matched?.fileTypeLabel || item.fileTypeLabel || (ext ? ext.toUpperCase() : (isPdf ? 'PDF' : 'IMAGE'));
    const mimeType = matched?.mimeType || item.mimeType || (isPdf ? 'application/pdf' : 'image/jpeg');

    setPreviewDoc({
      id: matched?.id || item.id,
      name: matched?.name || item.name,
      fileUri: targetUri,
      fileName: rawFileName,
      fileSize: matched?.fileSize || item.fileSize,
      fileTypeLabel,
      mimeType,
    });
  };

  const uploadedDocItems: GstReviewUploadedDocItem[] = useMemo(() => {
    return (documents || [])
      .filter((doc) => doc.status === 'Uploaded')
      .map((doc) => {
        const rawFileName = doc.fileName || (doc.fileUri ? doc.fileUri.split('/').pop()?.split('?')[0] : undefined);
        const ext = rawFileName?.includes('.') ? rawFileName.split('.').pop()?.toLowerCase() : undefined;
        const isPdf = ext === 'pdf' || doc.mimeType === 'application/pdf';
        const fileTypeLabel = doc.fileTypeLabel || (ext ? ext.toUpperCase() : (isPdf ? 'PDF' : 'IMAGE'));
        const mimeType = doc.mimeType || (isPdf ? 'application/pdf' : 'image/jpeg');

        return {
          id: doc.id,
          name: doc.name || doc.id,
          fileUri: normalizePreviewUri(doc.fileUri),
          fileName: rawFileName || doc.name,
          fileSize: doc.fileSize,
          fileTypeLabel,
          mimeType,
        };
      });
  }, [documents]);

  return (
    <View style={styles.container}>
      <Text style={styles.heading}>Review Application</Text>
      <Text style={styles.subheading}>
        Review your application details thoroughly before proceeding to payment.
      </Text>

      {/* 1. Company Type */}
      <ReviewCard
        title="Company Type"
        onEdit={() => handleEdit(0)}
      >
        <ReviewRow label="Company Type" value={company.companyType} />
      </ReviewCard>

      {/* 2. Proposed Company Names / Company Classification */}
      <ReviewCard
        title="Proposed Company Names / Company Classification"
        onEdit={() => handleEdit(1, 'names')}
      >
        {isClassificationApplicable(company.companyType) && (
          <>
            <ReviewRow label="Category of Company" value={company.companyCategory} />
            <ReviewRow label="Sub-Category of Company" value={company.companySubCategory} />
          </>
        )}
        <ReviewRow label="First Preferred Name" value={company.proposedName1} multiline />
        <ReviewRow label="Second Preferred Name" value={company.proposedName2} multiline />
        <ReviewRow label="Mandatory Suffix" value={company.nameSuffix} />
      </ReviewCard>

      {/* 3. Business Activity & NIC */}
      <ReviewCard
        title="Business Activity & NIC"
        onEdit={() => handleEdit(1, 'activity')}
      >
        <ReviewRow label="Primary Business Activity" value={company.primaryActivity} multiline />
        <ReviewRow label="NIC 5-Digit Code" value={company.nicCode} />
        {!!company.secondaryActivity && (
          <ReviewRow label="Secondary Business Activity" value={company.secondaryActivity} multiline />
        )}
      </ReviewCard>

      {/* 4. Registered Office Details */}
      <ReviewCard
        title="Registered Office Details"
        onEdit={() => handleEdit(2)}
      >
        <ReviewRow label="Building / Address Line" value={company.registeredAddressLine} multiline />
        <ReviewRow label="City" value={company.registeredCity} />
        <ReviewRow label="District" value={company.registeredDistrict} />
        <ReviewRow label="State" value={company.registeredState} />
        <ReviewRow label="PIN Code" value={company.registeredPincode} />
        <ReviewRow label="Premises Ownership Status" value={company.premisesOwnership} />
        <ReviewRow label="Company Email" value={company.companyEmail} multiline />
        <ReviewRow label="Company Mobile" value={company.companyMobile} />
      </ReviewCard>

      {/* 5. Promoter / Director Details */}
      <ReviewCard
        title={isOpc ? "Sole Member / Director Details" : "Promoter / Director Details"}
        onEdit={() => handleEdit(3, 'directors')}
      >
        {directors.length === 0 ? (
          <ReviewRow label="Promoter / Director" value="Not added" />
        ) : (
          directors.map((director, idx) => (
            <View key={director.id || `dir_${idx}`}>
              {directors.length > 1 && (
                <View style={idx > 0 ? styles.directorHeaderWrap : undefined}>
                  {idx > 0 && <View style={styles.subDivider} />}
                  <Text style={styles.directorSubheading}>
                    Director #{idx + 1}
                  </Text>
                </View>
              )}
              <ReviewRow label="Full Name (as in PAN)" value={director.name} multiline />
              <ReviewRow label="PAN Number" value={director.pan} />
              <ReviewRow label="Date of Birth" value={director.dob} />
              <ReviewRow label="Designation" value={director.designation} multiline />
              <ReviewRow label="Email Address" value={director.email} multiline />
              <ReviewRow label="Mobile Number" value={director.phone} />
              {!!director.din && (
                <ReviewRow label="DIN (if allotted)" value={director.din} />
              )}
            </View>
          ))
        )}
      </ReviewCard>

      {/* 6. OPC Nominee Details – only for One Person Company */}
      {isOpc && (
        <ReviewCard
          title="OPC Nominee Details"
          onEdit={() => handleEdit(3, 'nominee')}
        >
          {opcNominee?.name ? (
            <>
              <ReviewRow label="Nominee Full Name" value={opcNominee.name} multiline />
              <ReviewRow label="Nominee PAN" value={opcNominee.pan} />
              <ReviewRow label="Date of Birth" value={opcNominee.dob} />
              {!!opcNominee.relationship && (
                <ReviewRow label="Relationship" value={opcNominee.relationship} />
              )}
              <ReviewRow label="Nominee Email" value={opcNominee.email} multiline />
              <ReviewRow label="Nominee Mobile" value={opcNominee.phone} />
            </>
          ) : (
            <ReviewRow label="OPC Nominee" value="Not added" />
          )}
        </ReviewCard>
      )}

      {/* 7. Capital & Shareholding */}
      <ReviewCard
        title="Capital & Shareholding"
        onEdit={() => handleEdit(4)}
      >
        <ReviewRow
          label="Authorised Capital"
          value={company.authorizedCapital ? `\u20B9${company.authorizedCapital.toLocaleString('en-IN')}` : '-'}
        />
        <ReviewRow
          label="Face Value per Share"
          value={company.faceValuePerShare ? `\u20B9${company.faceValuePerShare}` : '-'}
        />
        <ReviewRow
          label="Total Number of Shares"
          value={company.numberOfShares ? company.numberOfShares.toLocaleString('en-IN') : '-'}
        />
        <ReviewRow
          label="Subscribed Capital"
          value={company.paidUpCapital ? `\u20B9${company.paidUpCapital.toLocaleString('en-IN')}` : '-'}
        />
      </ReviewCard>

      {/* 8. Uploaded Documentation Card */}
      <GstReviewUploadedDocsCard
        title="Uploaded Documents"
        documents={uploadedDocItems}
        onEdit={() => handleEdit(5)}
        onPreviewDoc={handlePreviewDoc}
        emptyText="No documents uploaded"
      />

      {/* In-App Full-Screen Document Preview Modal */}
      <GstViewDocumentModal
        visible={Boolean(previewDoc)}
        title={previewDoc?.name || 'Document Preview'}
        fileUri={previewDoc?.fileUri}
        fileName={previewDoc?.fileName}
        fileSize={previewDoc?.fileSize}
        fileTypeLabel={previewDoc?.fileTypeLabel}
        mimeType={previewDoc?.mimeType}
        onClose={() => setPreviewDoc(null)}
      />
    </View>
  );
};

export default StepReviewApplication;
