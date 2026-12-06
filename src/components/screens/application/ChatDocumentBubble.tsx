import React from "react";
import { View, Text, TouchableOpacity, StyleSheet, Linking, Alert } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";

interface ChatDocumentBubbleProps {
  uri?: string;
  fileName?: string;
  mimeType?: string;
  isUser?: boolean;
  /** Opens the file; when given, it is used instead of the open link (chat files need the person's sign-in). */
  onOpen?: () => Promise<void> | void;
}

export function ChatDocumentBubble({
  uri,
  fileName,
  mimeType,
  isUser = false,
  onOpen,
}: ChatDocumentBubbleProps) {
  const name = fileName || "Document attachment";
  const lower = name.toLowerCase();

  let extension = "DOC";
  let iconName: keyof typeof Ionicons.glyphMap = "document-text";
  let iconColor = "#3B82F6";
  let iconBg = "#EFF6FF";

  if (lower.endsWith(".pdf") || mimeType?.includes("pdf")) {
    extension = "PDF";
    iconName = "document-text";
    iconColor = "#EF4444";
    iconBg = "#FEF2F2";
  } else if (
    lower.endsWith(".xlsx") ||
    lower.endsWith(".xls") ||
    lower.endsWith(".csv") ||
    mimeType?.includes("spreadsheet") ||
    mimeType?.includes("excel")
  ) {
    extension = lower.endsWith(".csv") ? "CSV" : "XLSX";
    iconName = "grid";
    iconColor = "#10B981";
    iconBg = "#ECFDF5";
  } else if (
    lower.endsWith(".docx") ||
    lower.endsWith(".doc") ||
    mimeType?.includes("word")
  ) {
    extension = "DOCX";
    iconName = "document";
    iconColor = "#2563EB";
    iconBg = "#EFF6FF";
  }

  const handleOpen = async () => {
    if (onOpen) {
      try {
        await onOpen();
      } catch (err) {
        Alert.alert("Cannot open file", err instanceof Error && err.message ? err.message : "Unable to open this file. Please try again.");
      }
      return;
    }
    if (!uri) {
      Alert.alert("Unavailable", "File link is not available.");
      return;
    }

    try {
      const supported = await Linking.canOpenURL(uri);
      if (supported) {
        await Linking.openURL(uri);
      } else {
        await Linking.openURL(uri);
      }
    } catch {
      Alert.alert("Cannot open file", "Unable to open document viewer. Please check your internet connection.");
    }
  };

  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={handleOpen}
      style={[
        styles.cardContainer,
        isUser ? styles.cardUser : styles.cardCA,
      ]}
      accessibilityRole="button"
      accessibilityLabel={`Open document ${name}`}
    >
      <View style={[styles.iconWrap, { backgroundColor: iconBg }]}>
        <Ionicons name={iconName} size={22} color={iconColor} />
      </View>

      <View style={styles.textWrap}>
        <Text
          style={[styles.fileName, isUser ? styles.textUser : styles.textCA]}
          numberOfLines={1}
          ellipsizeMode="middle"
        >
          {name}
        </Text>
        <View style={styles.metaRow}>
          <View style={[styles.badge, { borderColor: iconColor }]}>
            <Text style={[styles.badgeText, { color: iconColor }]}>{extension}</Text>
          </View>
          <Text style={[styles.metaAction, isUser ? styles.metaUser : styles.metaCA]}>
            Tap to view
          </Text>
        </View>
      </View>

      <View style={styles.downloadIconWrap}>
        <Ionicons
          name="open-outline"
          size={18}
          color={isUser ? "#94A3B8" : "#64748B"}
        />
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  cardContainer: {
    flexDirection: "row",
    alignItems: "center",
    padding: 10,
    borderRadius: 12,
    maxWidth: 260,
    minWidth: 200,
    marginBottom: 4,
  },
  cardUser: {
    backgroundColor: "rgba(255, 255, 255, 0.12)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.2)",
  },
  cardCA: {
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  iconWrap: {
    width: 38,
    height: 38,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  textWrap: {
    flex: 1,
    marginRight: 6,
  },
  fileName: {
    fontSize: 13,
    fontWeight: "600",
  },
  textUser: {
    color: "#FFFFFF",
  },
  textCA: {
    color: "#0F172A",
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 3,
    gap: 6,
  },
  badge: {
    borderWidth: 1,
    borderRadius: 4,
    paddingHorizontal: 4,
    paddingVertical: 1,
  },
  badgeText: {
    fontSize: 9,
    fontWeight: "700",
  },
  metaAction: {
    fontSize: 11,
  },
  metaUser: {
    color: "#CBD5E1",
  },
  metaCA: {
    color: "#64748B",
  },
  downloadIconWrap: {
    padding: 4,
  },
});
