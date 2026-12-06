import React, { useState, useCallback, useEffect } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  Image,
  TouchableWithoutFeedback,
  Platform,
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import {
  resolveDocType,
} from "../../gst-compliance/utils/gstPreviewUtils";
import { styles } from "./GstViewDocumentModal.styles";
import * as Sharing from "expo-sharing";
export interface GstViewDocumentModalProps {
  visible: boolean;
  title: string;
  fileUri?: string;
  fileName?: string;
  fileSize?: string;
  fileTypeLabel?: string;
  mimeType?: string;
  onClose: () => void;
}

export const GstViewDocumentModal: React.FC<GstViewDocumentModalProps> = ({
  visible,
  title,
  fileUri,
  fileName,
  fileSize,
  fileTypeLabel,
  mimeType,
  onClose,
}) => {
  const [actionError, setActionError] = useState<string | null>(null);
  const [isIframeError, setIsIframeError] = useState<boolean>(false);
  const [isImageError, setIsImageError] = useState<boolean>(false);

  // Cache last active valid document on iOS during dismissal fade animation
  const [cachedDoc, setCachedDoc] = useState<{
    fileUri?: string;
    fileName?: string;
    fileSize?: string;
    fileTypeLabel?: string;
    mimeType?: string;
    title?: string;
  }>({});

  useEffect(() => {
    if (visible && fileUri) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setCachedDoc({
        fileUri,
        fileName,
        fileSize,
        fileTypeLabel,
        mimeType,
        title,
      });
    }
  }, [visible, fileUri, fileName, fileSize, fileTypeLabel, mimeType, title]);

  // Synchronously reset error flags on prop change to eliminate 1-frame error icon flashes on iOS
  const [prevUri, setPrevUri] = useState<string | undefined>(fileUri);
  const [prevVisible, setPrevVisible] = useState<boolean>(visible);
  if (fileUri !== prevUri || visible !== prevVisible) {
    setPrevUri(fileUri);
    setPrevVisible(visible);
    if (isImageError) setIsImageError(false);
    if (isIframeError) setIsIframeError(false);
    if (actionError) setActionError(null);
  }

  const handleClose = useCallback(() => {
    setActionError(null);
    setIsIframeError(false);
    setIsImageError(false);
    onClose();
  }, [onClose]);

  useEffect(() => {
    if (visible) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setActionError(null);
      setIsIframeError(false);
      setIsImageError(false);
    }
  }, [visible, fileUri]);

  useEffect(() => {
    if (
      Platform.OS === "web" &&
      typeof window !== "undefined" &&
      fileUri?.startsWith("blob:")
    ) {
      fetch(fileUri, { method: "HEAD" }).catch(() => {
        setIsIframeError(true);
      });
    }
  }, [fileUri]);

  const isIos = Platform.OS === "ios";
  const activeFileUri =
    fileUri || (isIos && !visible ? cachedDoc.fileUri : undefined);
  const activeFileName =
    fileName || (isIos && !visible ? cachedDoc.fileName : undefined);
  const activeMimeType =
    mimeType || (isIos && !visible ? cachedDoc.mimeType : undefined);
  const activeFileTypeLabel =
    fileTypeLabel ||
    (isIos && !visible ? cachedDoc.fileTypeLabel : undefined);

  const docType = resolveDocType({
    name: activeFileName,
    uri: activeFileUri,
    mimeType: activeMimeType,
    fileTypeLabel: activeFileTypeLabel,
  });

  const renderPreviewContent = () => {
    if (!activeFileUri) {
      if (isIos && !visible) {
        return <View style={styles.fallbackBox} />;
      }
      return (
        <View style={styles.fallbackBox}>
          <Ionicons name="document-text-outline" size={48} color="#083B75" />
          <Text style={[styles.fallbackTitle, { color: "#083B75" }]}>{title}</Text>
          <Text style={styles.fallbackNotice}>
            Document is uploaded and securely recorded for this application.
          </Text>
        </View>
      );
    }

    if (docType.isSpreadsheet) {
      return (
        <View style={styles.fallbackBox}>
          <Ionicons name="grid-outline" size={50} color="#0284C7" />
          <Text style={[styles.fallbackTitle, { color: "#0F2C59" }]}>{activeFileName || title}</Text>
          <Text style={styles.fallbackNotice}>
            {activeFileUri
              ? "Spreadsheet file ready. You can open or export this file."
              : "Spreadsheet document is uploaded and verified."}
          </Text>
          {activeFileUri ? (
            <TouchableOpacity
              style={styles.openActionButton}
              activeOpacity={0.8}
              onPress={async () => {
                try {
                  if (await Sharing.isAvailableAsync()) {
                    await Sharing.shareAsync(activeFileUri, {
                      dialogTitle: title || activeFileName,
                    });
                  } else if (Platform.OS === "web" && typeof window !== "undefined") {
                    window.open(activeFileUri, "_blank");
                  }
                } catch {
                  setActionError("Could not open spreadsheet externally.");
                }
              }}
            >
              <Ionicons name="share-outline" size={16} color="#FFFFFF" />
              <Text style={styles.openActionButtonText}>Open Spreadsheet</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      );
    }

    if (docType.isImage) {
      if (isImageError) {
        return (
          <View style={styles.fallbackBox}>
            <Ionicons name="image-outline" size={44} color="#EF4444" />
            <Text style={styles.fallbackTitle}>Image Preview Unavailable</Text>
            <Text style={styles.fallbackNotice}>
              Could not display the image preview.
            </Text>
          </View>
        );
      }
      return (
        <Image
          source={{ uri: activeFileUri }}
          style={styles.previewImage}
          resizeMode="contain"
          fadeDuration={Platform.OS === "android" ? 300 : 0}
          onError={() => setIsImageError(true)}
        />
      );
    }

    return (
      <View style={styles.fallbackBox}>
        <Ionicons
          name={docType.isSpreadsheet ? "grid-outline" : "document-text-outline"}
          size={52}
          color={docType.isSpreadsheet ? "#0284C7" : "#0F2C59"}
        />
        <Text style={[styles.fallbackTitle, { color: "#0F2C59" }]}>{activeFileName || title}</Text>
        <Text style={styles.fallbackNotice}>
          Document is uploaded and securely recorded for this application.
        </Text>
      </View>
    );
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleClose}
    >
      <TouchableWithoutFeedback onPress={handleClose}>
        <View style={styles.overlay}>
          <TouchableWithoutFeedback>
            <View style={styles.modalContainer}>
              {/* Header */}
              <View style={styles.header}>
                <Text style={styles.title} numberOfLines={2} ellipsizeMode="middle">
                  {title}
                </Text>
                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={handleClose}
                  style={styles.closeButton}
                >
                  <Ionicons name="close" size={18} color="#64748B" />
                </TouchableOpacity>
              </View>

              {/* Preview Area */}
              <View style={styles.previewBox}>
                {renderPreviewContent()}
              </View>

              {/* Action Error Banner */}
              {actionError ? (
                <View style={styles.actionErrorBox}>
                  <Ionicons name="alert-circle" size={14} color="#DC2626" />
                  <Text style={styles.actionErrorText}>{actionError}</Text>
                </View>
              ) : null}

              {/* Done Button */}
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={handleClose}
                style={styles.doneButton}
              >
                <Text style={styles.doneButtonText}>Done</Text>
              </TouchableOpacity>
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
};

export default GstViewDocumentModal;
