import React, { useState, useEffect } from "react";
import { View, Text } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { styles } from "@/styles/app/application/[id].styles";
import type { Application, ApplicationDocument } from "@/types/domain";
import { extractAllApplicationDocuments } from "@/store/applicationDraftMappers";
import { applicationService } from "@/modules/applications/services/applicationService";

interface DocumentsTabProps {
  app?: Application;
  isGstAmendment?: boolean;
  formData?: Record<string, any>;
  documents?: ApplicationDocument[];
}

export function DocumentsTab({
  app,
  isGstAmendment,
  formData = {},
  documents = [],
}: DocumentsTabProps) {
  const [remoteFetchedDocs, setRemoteFetchedDocs] = useState<ApplicationDocument[]>([]);

  // Fetch documents directly from unified endpoint if available
  useEffect(() => {
    const appId = app?.id || (formData as any)?.applicationId || (formData as any)?.gstId || (formData as any)?.itrId;
    if (appId) {
      let isMounted = true;
      if (typeof applicationService?.getApplicationDocuments === "function") {
        applicationService
          .getApplicationDocuments(String(appId).trim(), app?.serviceId)
          .then((backendDocs) => {
            if (!isMounted) return;
            if (Array.isArray(backendDocs) && backendDocs.length > 0) {
              const mapped: ApplicationDocument[] = backendDocs.map((bd) => ({
                name: bd.documentType || bd.fileName,
                fileName: bd.fileName,
                status: "Uploaded",
                fileSize: bd.fileSize || "250 KB",
                fileUri: bd.fileUrl,
                uploadedAt: bd.uploadedAt,
                mimeType: bd.fileType,
                documentKey: bd.documentKey,
              }));
              setRemoteFetchedDocs(mapped);
            }
          })
          .catch(() => {
            // Handled via local fallback
          });
      }
      return () => {
        isMounted = false;
      };
    }
  }, [app?.id, app?.serviceId, formData]);

  // Extract all associated documents across any application type
  const localDocs = extractAllApplicationDocuments(
    app || { formData, documents, serviceId: isGstAmendment ? "gst-amendment" : undefined },
    documents,
  );

  const combinedDocs = remoteFetchedDocs.length > 0 ? remoteFetchedDocs : localDocs;

  // Display only documents actually associated and uploaded for this application
  const uploadedDocs = combinedDocs.filter(
    (doc) => doc.status === "Uploaded" || Boolean(doc.fileUri),
  );

  const hasNoDocs = uploadedDocs.length === 0;
  const isImageFile = (uri?: string, name?: string, mimeType?: string) => {
    if (mimeType && mimeType.toLowerCase().startsWith("image/")) return true;
    if (uri && (uri.startsWith("data:image") || uri.includes("iVBORw0KGgo") || uri.includes("/9j/"))) return true;
    const target = `${name || ""} ${uri && !uri.startsWith("data:") ? uri : ""}`.toLowerCase();
    return /\.(jpg|jpeg|png|webp|gif)/.test(target) || target.includes("image/") || target.includes("photo") || target.includes("passport");
  };

  const isSpreadsheetFile = (uri?: string, name?: string) => {
    if (uri && (uri.includes("spreadsheet") || uri.includes("excel") || uri.includes("UEsDB"))) return true;
    const target = `${name || ""} ${uri && !uri.startsWith("data:") ? uri : ""}`.toLowerCase();
    return /\.(xlsx|xls|csv)/.test(target) || target.includes("sheet") || target.includes("excel");
  };

  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>Uploaded Documents</Text>

      {hasNoDocs ? (
        <View style={styles.emptyDocsContainer}>
          <Ionicons name="document-text-outline" size={40} color="#94A3B8" />
          <Text style={styles.emptyDocsText}>
            No uploaded documents associated with this application.
          </Text>
        </View>
      ) : (
        <View style={styles.uploadedDocsList}>
          {uploadedDocs.map((doc, idx) => {
            const fileName = doc.fileName || doc.fileUri?.split("/").pop()?.split("?")[0] || doc.name;
            const isSheet = isSpreadsheetFile(doc.fileUri, fileName);
            const isImage = !isSheet && isImageFile(doc.fileUri, fileName, doc.mimeType);
            return (
              <View key={`${doc.name}-${idx}`} style={styles.docItemRow}>
                <View style={styles.docPdfIconBox}>
                  <Ionicons
                    name={isImage ? "image" : isSheet ? "grid" : "document-text"}
                    size={20}
                    color={isSheet ? "#0284C7" : isImage ? "#10B981" : "#EF4444"}
                  />
                </View>
                <View style={styles.docItemContent}>
                  <Text style={styles.docItemTitle} numberOfLines={2}>
                    {doc.name}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}
