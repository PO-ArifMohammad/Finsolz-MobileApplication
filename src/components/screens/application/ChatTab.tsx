import React, { useRef, useEffect, useState } from "react";
import {
  View, Text, TextInput, TouchableOpacity, ActivityIndicator,
  FlatList, ScrollView, KeyboardAvoidingView, Platform, Image, Alert,
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as ImagePicker from "expo-image-picker";
import * as DocumentPicker from "expo-document-picker";
import {
  chatStyles, getComposerInsetStyle,
} from "./ChatTab.styles";
import { ChatSecureImage } from "./ChatSecureImage";
import { downloadChatFile } from "@/modules/communication/services/chatService";
import { ChatDocumentBubble } from "./ChatDocumentBubble";
import { GstViewDocumentModal } from "@/modules/gst/components/GstDocumentCard/GstViewDocumentModal";
import { logger } from "@/core/logging/logger";
import {
  validatePickedAttachment, sanitizeMessageText, formatFileSize,
  getDynamicDateDivider, type SelectedChatAttachment,
} from "@/modules/applications/utils/chatAttachmentUtils";
import type { ChatMessage } from "@/types/domain";

import { DocumentUploadBottomSheet } from "@/shared/components/DocumentUploadBottomSheet/DocumentUploadBottomSheet";
import { KeyboardStickyFooter } from "@/shared/components/KeyboardStickyFooter";
export { getDynamicDateDivider };

interface ChatTabProps {
  chatHistory?: ChatMessage[];
  assignedCA?: string;
  isLoans?: boolean;
  appliedDate?: string;
  chatInput: string;
  setChatInput: (text: string) => void;
  isSendingChat: boolean;
  onSendMessage: (attachment?: SelectedChatAttachment | null) => Promise<void> | void;
  formatDisplayDate: (dateStr?: string) => string;
  bottomInset?: number;
  /** The manager who took the application, once there is one; named in the empty state and the input hint. */
  managerName?: string | null;
  /**
   * Where the backend chat stands: "ready" (default) lets the customer write; "loading" and "no-manager" show a
   * note and keep the composer off; "error" shows `chatError` above the composer.
   */
  chatStatus?: "ready" | "loading" | "no-manager" | "error";
  chatError?: string | null;
}

export function ChatTab({
  chatHistory = [],
  assignedCA,
  isLoans,
  chatInput,
  setChatInput,
  isSendingChat,
  onSendMessage,
  formatDisplayDate,
  bottomInset = 0,
  managerName,
  chatStatus = "ready",
  chatError,
}: ChatTabProps) {
  const flatListRef = useRef<FlatList<ChatMessage>>(null);
  const [selectedAttachment, setSelectedAttachment] = useState<SelectedChatAttachment | null>(null);
  const [attachSheetVisible, setAttachSheetVisible] = useState(false);
  const [previewModalVisible, setPreviewModalVisible] = useState(false);
  const [previewUri, setPreviewUri] = useState<string | undefined>(undefined);
  const [previewFileName, setPreviewFileName] = useState<string | undefined>(undefined);
  const [previewMime, setPreviewMime] = useState<string | undefined>(undefined);

  const chatOpen = chatStatus === "ready" || chatStatus === "error";
  const canSend = chatOpen && (Boolean(chatInput.trim()) || Boolean(selectedAttachment)) && !isSendingChat;
  const caInitials = isLoans ? "LO" : "CA";
  const roleName = isLoans ? "Loan Officer" : "CA Manager";
  const who = managerName?.trim() || `your ${roleName}`;
  const emptyTitle = managerName?.trim() ? `Chat with ${managerName.trim()}` : isLoans ? "Chat with your Loan Officer" : "Chat with your CA Manager";
  const placeholderText = chatOpen ? `Ask ${who} anything...` : "Chat opens when a manager takes your application";
  const emptyText =
    chatStatus === "loading"
      ? "Loading your conversation..."
      : chatStatus === "no-manager"
        ? "A manager hasn't taken your application yet. You can chat here as soon as one does."
        : `Have questions or need updates about your application? Send a message below to connect directly with ${who}.`;

  const hasMessages = Array.isArray(chatHistory) && chatHistory.length > 0;

  const scrollToBottom = () => {
    if (hasMessages) {
      flatListRef.current?.scrollToEnd({ animated: true });
    }
  };

  useEffect(() => {
    if (hasMessages) {
      const timer = setTimeout(scrollToBottom, 120);
      return () => clearTimeout(timer);
    }
  }, [chatHistory.length, hasMessages]);

  const pickImage = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert("Permission Required", "Please allow photo gallery access to attach images to your chat.");
        return;
      }

      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: false,
        quality: 0.85,
      });

      if (res.canceled || !res.assets || res.assets.length === 0) return;

      const asset = res.assets[0];
      const validation = validatePickedAttachment({
        fileSize: asset.fileSize ?? undefined,
        mimeType: asset.mimeType ?? undefined,
        fileName: asset.fileName ?? undefined,
      });
      if (!validation.valid) {
        Alert.alert("Invalid Image", validation.error || "Please select a valid image.");
        return;
      }

      setSelectedAttachment({
        uri: asset.uri,
        fileName: asset.fileName || `attachment_${Date.now()}.jpg`,
        fileSize: asset.fileSize ?? undefined,
        mimeType: asset.mimeType || "image/jpeg",
        isDocument: false,
      });
    } catch (err) {
      logger.warn("[ChatTab] Image picker error", { error: err });
      Alert.alert("Attachment Error", "Unable to open image gallery. Please try again.");
    }
  };

  const pickDocument = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: [
          "application/pdf",
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "application/vnd.ms-excel",
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          "application/msword",
          "text/csv",
          "text/plain",
        ],
        copyToCacheDirectory: true,
      });

      if (res.canceled || !res.assets || res.assets.length === 0) return;

      const asset = res.assets[0];
      const validation = validatePickedAttachment({
        fileSize: asset.size,
        mimeType: asset.mimeType,
        fileName: asset.name,
      });
      if (!validation.valid) {
        Alert.alert("Invalid Document", validation.error || "Please select a supported document.");
        return;
      }

      setSelectedAttachment({
        uri: asset.uri,
        fileName: asset.name || `document_${Date.now()}.pdf`,
        fileSize: asset.size,
        mimeType: asset.mimeType || "application/pdf",
        isDocument: true,
      });
    } catch (err) {
      logger.warn("[ChatTab] Document picker error", { error: err });
      Alert.alert("Document Error", "Unable to select document. Please try again.");
    }
  };

  const takePhoto = async () => {
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        Alert.alert("Permission Required", "Please allow camera access to take a photo.");
        return;
      }
      const res = await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.85 });
      if (res.canceled || !res.assets || res.assets.length === 0) return;
      const asset = res.assets[0];
      const validation = validatePickedAttachment({
        fileSize: asset.fileSize ?? undefined,
        mimeType: asset.mimeType ?? undefined,
        fileName: asset.fileName ?? undefined,
      });
      if (!validation.valid) {
        Alert.alert("Invalid Image", validation.error || "Please select a valid image.");
        return;
      }
      setSelectedAttachment({
        uri: asset.uri,
        fileName: asset.fileName || `attachment_${Date.now()}.jpg`,
        fileSize: asset.fileSize ?? undefined,
        mimeType: asset.mimeType || "image/jpeg",
        isDocument: false,
      });
    } catch (err) {
      logger.warn("[ChatTab] Camera error", { error: err });
      Alert.alert("Attachment Error", "Unable to open camera. Please try again.");
    }
  };

  const handleAttachment = () => {
    if (isSendingChat) return;
    setAttachSheetVisible(true);
  };

  // Close the sheet first, then open the picker so the two modals don't clash.
  const runAfterSheetClose = (fn: () => void) => {
    setAttachSheetVisible(false);
    setTimeout(fn, 350);
  };

  const handleSend = async () => {
    if (!canSend || isSendingChat) return;
    const attachmentToSend = selectedAttachment;
    try {
      await onSendMessage(attachmentToSend);
      setSelectedAttachment(null);
    } catch (err) {
      logger.warn("[ChatTab] Send message error", { error: err });
      Alert.alert("Failed to Send", err instanceof Error && err.message ? err.message : "Unable to send your message. Please check your connection and try again.");
    }
  };

  const handleOpenPreview = (uri: string, name?: string, mime?: string) => {
    setPreviewUri(uri);
    setPreviewFileName(name);
    setPreviewMime(mime);
    setPreviewModalVisible(true);
  };

  const renderChatMessage = ({ item }: { item: ChatMessage }) => {
    const isUser = item.sender === "user";
    const timeStr = formatDisplayDate(item.timestamp);
    const cleanText = sanitizeMessageText(item.text);
    const isImage = Boolean(item.imageUrl) || item.messageType === "IMAGE" || Boolean(item.attachmentMime && item.attachmentMime.startsWith("image/"));
    const isDoc = !isImage && Boolean(item.attachmentUrl || item.attachmentName || item.messageType === "DOCUMENT");

    return (
      <View style={isUser ? chatStyles.chatRowUser : chatStyles.chatRowCA}>
        {!isUser && (
          <View style={chatStyles.chatAvatarCA}>
            <Text style={chatStyles.chatAvatarTextCA}>{caInitials}</Text>
          </View>
        )}
        <View style={!isUser ? chatStyles.chatContentCA : undefined}>
          <Text style={isUser ? chatStyles.senderLabelUser : chatStyles.senderLabelCA}>
            {isUser ? "You" : assignedCA || roleName}
          </Text>
          <View style={isUser ? chatStyles.chatBubbleUser : chatStyles.chatBubbleCA}>
            {isImage && item.imageUrl ? (
              <ChatSecureImage
                url={item.imageUrl}
                fileName={item.attachmentName}
                onPress={(localUri) => handleOpenPreview(localUri, item.attachmentName, item.attachmentMime)}
              />
            ) : isDoc && item.attachmentUrl ? (
              <ChatDocumentBubble
                uri={item.attachmentUrl}
                fileName={item.attachmentName}
                mimeType={item.attachmentMime}
                isUser={isUser}
                onOpen={async () => {
                  const localUri = await downloadChatFile(item.attachmentUrl!, item.attachmentName);
                  handleOpenPreview(localUri, item.attachmentName, item.attachmentMime);
                }}
              />
            ) : null}
            {cleanText ? (
              <Text
                style={
                  isImage || isDoc
                    ? isUser
                      ? chatStyles.chatImageCaptionUser
                      : chatStyles.chatImageCaptionCA
                    : isUser
                      ? chatStyles.chatTextUser
                      : chatStyles.chatTextCA
                }
              >
                {cleanText}
              </Text>
            ) : null}
          </View>
          {isUser ? (
            <View style={chatStyles.userDeliveryRow}>
              <Text style={chatStyles.chatTimestampUser}>{timeStr}</Text>
              <Ionicons name="checkmark-done" size={13} color="#94A3B8" />
            </View>
          ) : (
            <Text style={chatStyles.chatTimestampCA}>{timeStr}</Text>
          )}
        </View>
      </View>
    );
  };

  return (
    <KeyboardAvoidingView
      style={chatStyles.chatScreenContainer}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      {/* ── Date Divider ── */}
      <View style={chatStyles.dateDividerWrap}>
        <Text style={chatStyles.dateDividerText}>{getDynamicDateDivider()}</Text>
      </View>

      {/* ── Conversation Thread ── */}
      {hasMessages ? (
        <FlatList
          ref={flatListRef}
          data={chatHistory}
          keyExtractor={(item) => item.id}
          renderItem={renderChatMessage}
          contentContainerStyle={chatStyles.chatMessagesContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={scrollToBottom}
        />
      ) : (
        <ScrollView
          contentContainerStyle={chatStyles.chatEmptyContainer}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={chatStyles.chatEmptyIconCircle}>
            <Ionicons name="chatbubbles-outline" size={28} color="#0284C7" />
          </View>
          <Text style={chatStyles.chatEmptyTitle}>{emptyTitle}</Text>
          <Text style={chatStyles.chatEmptySubtitle}>{emptyText}</Text>
        </ScrollView>
      )}

      {/* ── Quick Question Chips ── */}
      <View style={chatStyles.quickQuestionsSection}>
        <View style={chatStyles.quickQuestionsHeader}>
          <Ionicons name="flash-outline" size={13} color="#EA580C" />
          <Text style={chatStyles.quickQuestionsTitle}>Quick questions</Text>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={chatStyles.quickChipsScroll}>
          <TouchableOpacity
            style={chatStyles.quickChip}
            activeOpacity={0.7}
            onPress={() => setChatInput("What is the current status of my application?")}
          >
            <Ionicons name="chatbubble-ellipses-outline" size={12} color="#EA580C" />
            <Text style={chatStyles.quickChipText}>Application status</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={chatStyles.quickChip}
            activeOpacity={0.7}
            onPress={() => setChatInput("What documents are required for my application?")}
          >
            <Ionicons name="document-text-outline" size={12} color="#EA580C" />
            <Text style={chatStyles.quickChipText}>Required documents</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={chatStyles.quickChip}
            activeOpacity={0.7}
            onPress={() => setChatInput("I have a question regarding my application payment.")}
          >
            <Ionicons name="card-outline" size={12} color="#EA580C" />
            <Text style={chatStyles.quickChipText}>Payment query</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>

      {/* ── Fixed Message Composer ── */}
      <KeyboardStickyFooter style={[chatStyles.chatComposerWrap, getComposerInsetStyle(bottomInset)]}>
        {/* ── Thumbnail Preview (Before Sending) ── */}
        {selectedAttachment && (
          <View style={chatStyles.attachmentPreviewBar}>
            <View style={[chatStyles.attachmentPreviewThumbWrap, selectedAttachment.isDocument && { alignItems: "center", justifyContent: "center", backgroundColor: "#EFF6FF" }]}>
              {selectedAttachment.isDocument ? (
                <Ionicons
                  name={selectedAttachment.fileName.toLowerCase().endsWith(".pdf") ? "document-text" : "grid"}
                  size={24}
                  color={selectedAttachment.fileName.toLowerCase().endsWith(".pdf") ? "#EF4444" : "#10B981"}
                />
              ) : (
                <Image source={{ uri: selectedAttachment.uri }} style={chatStyles.attachmentPreviewThumb} resizeMode="cover" />
              )}
            </View>
            <View style={chatStyles.attachmentPreviewInfo}>
              <Text style={chatStyles.attachmentPreviewName} numberOfLines={1}>{selectedAttachment.fileName}</Text>
              {selectedAttachment.fileSize ? (
                <Text style={chatStyles.attachmentPreviewMeta}>{formatFileSize(selectedAttachment.fileSize)}</Text>
              ) : null}
            </View>
            <TouchableOpacity
              style={chatStyles.attachmentRemoveBtn}
              onPress={() => setSelectedAttachment(null)}
              accessibilityRole="button"
              accessibilityLabel="Remove attachment"
            >
              <Ionicons name="close-circle" size={20} color="#64748B" />
            </TouchableOpacity>
          </View>
        )}

        {chatStatus === "error" && chatError ? <Text style={chatStyles.chatSecurityNoteText}>{chatError}</Text> : null}

        <View style={chatStyles.chatInputRow}>
          <TouchableOpacity
            style={chatStyles.chatAttachBtn}
            activeOpacity={0.7}
            onPress={handleAttachment}
            disabled={isSendingChat}
          >
            <Ionicons name="attach-outline" size={20} color="#64748B" />
          </TouchableOpacity>

          <TextInput
            style={chatStyles.chatTextInput}
            placeholder={placeholderText}
            placeholderTextColor="#94A3B8"
            value={chatInput}
            onChangeText={setChatInput}
            multiline
            maxLength={1000}
            editable={chatOpen && !isSendingChat}
          />

          <TouchableOpacity
            activeOpacity={0.8}
            onPress={handleSend}
            disabled={!canSend}
            style={[chatStyles.chatSendBtn, !canSend && chatStyles.chatSendBtnDisabled]}
          >
            {isSendingChat ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Ionicons name="send" size={15} color="#FFFFFF" />
            )}
          </TouchableOpacity>
        </View>

        {/* ── Subtle Security Note ── */}
        <View style={chatStyles.chatSecurityNote}>
          <Ionicons name="shield-checkmark-outline" size={12} color="#94A3B8" />
          <Text style={chatStyles.chatSecurityNoteText}>Secure professional support</Text>
        </View>
      </KeyboardStickyFooter>

      <DocumentUploadBottomSheet
        visible={attachSheetVisible}
        documentTitle="Attach File"
        onClose={() => setAttachSheetVisible(false)}
        onPickFiles={() => runAfterSheetClose(pickDocument)}
        onPickGallery={() => runAfterSheetClose(pickImage)}
        onTakePhoto={() => runAfterSheetClose(takePhoto)}
        filesOptionDesc="PDF, Word, Excel & other documents"
      />

      {/* ── Document / Image Preview Modal ── */}
      <GstViewDocumentModal
        visible={previewModalVisible}
        title="Attachment Preview"
        fileUri={previewUri}
        fileName={previewFileName}
        mimeType={previewMime}
        onClose={() => setPreviewModalVisible(false)}
      />
    </KeyboardAvoidingView>
  );
}
