import React from "react";
import { GstViewDocumentModal } from "@/modules/gst/components/GstDocumentCard";
import { UploadedDocInfo } from "@/modules/gst/validation/complianceSchema";
import { GstReviewUploadedDocItem } from "@/modules/gst/components/common";

export interface ComplianceDocPreviewModalProps {
  previewDoc:
    | (UploadedDocInfo & { title?: string; fileName?: string; fileTypeLabel?: string })
    | GstReviewUploadedDocItem
    | null;
  onClose: () => void;
  isDark?: boolean;
  isSharing?: boolean;
  shareError?: string | null;
  isIframeError?: boolean;
  onOpenInNewTab?: () => void;
  onOpenOrShareFile?: () => void;
  onIframeError?: () => void;
}

export const ComplianceDocPreviewModal: React.FC<ComplianceDocPreviewModalProps> = ({
  previewDoc,
  onClose,
}) => {
  if (!previewDoc) return null;

  const rawDoc = previewDoc as unknown as Record<string, unknown>;
  const title =
    (rawDoc.title as string) ||
    (rawDoc.docTitle as string) ||
    (typeof rawDoc.name === "string" ? rawDoc.name : "Document Preview");
  const fileName =
    (rawDoc.fileName as string) ||
    (rawDoc.name as string) ||
    title;
  const fileUri = (rawDoc.fileUri as string) || (rawDoc.uri as string);
  const fileSize = (rawDoc.fileSize as string) || (rawDoc.sizeFormatted as string);
  const mimeType = rawDoc.mimeType as string | undefined;
  const fileTypeLabel =
    (rawDoc.fileTypeLabel as string) ||
    fileName?.split(".").pop()?.toUpperCase();

  return (
    <GstViewDocumentModal
      visible={Boolean(previewDoc)}
      title={title}
      fileUri={fileUri}
      fileName={fileName}
      fileSize={fileSize}
      fileTypeLabel={fileTypeLabel}
      mimeType={mimeType}
      onClose={onClose}
    />
  );
};

export default ComplianceDocPreviewModal;
