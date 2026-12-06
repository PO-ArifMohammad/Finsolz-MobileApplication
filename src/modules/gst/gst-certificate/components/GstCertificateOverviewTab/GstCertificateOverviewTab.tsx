import React, { useState } from "react";
import { View, Text, Image, TouchableOpacity, ActivityIndicator, Alert, Platform } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import type { Application } from "@/types/domain";
import { getStatusBadgeStyle } from "@/components/screens/applications/ApplicationCardItem";
import { buildCertificateHtml } from "../../utils/gstCertificateHtml";
import { mapRegistrationDataToCertificate } from "../../utils/gstCertificateMapper";
import { useAuthStore } from "@/store/authStore";
import { useApplicationStore } from "@/store/applicationStore";
import { useGstStore } from "@/modules/gst/store/gstStore";
import { getErrorMessage } from "@/core/error-handling/errorMessage";
import { logger } from "@/core/logging/logger";
import { styles } from "./GstCertificateOverviewTab.styles";

const BLURRED_CERTIFICATE_IMAGE = require("@/../assets/images/services/gst/gst_reg06_blurred_card.png");

interface GstCertificateOverviewTabProps {
  app: Application;
  appliedDate: string;
}

export function GstCertificateOverviewTab({
  app,
  appliedDate,
}: GstCertificateOverviewTabProps) {
  const [isDownloading, setIsDownloading] = useState(false);
  const customer = useAuthStore((s) => s.customer);
  const applications = useApplicationStore((s) => s.applications);
  const gstDraft = useApplicationStore((s) => s.gstDraft);
  const registrationDraft = useGstStore((s) => s.registrationDraft);

  const statusBadge = getStatusBadgeStyle(app.status);
  const rawStatus = (app.status || "").trim().toLowerCase();
  const isApproved =
    rawStatus.includes("approv") ||
    rawStatus.includes("complet") ||
    rawStatus === "certificate issued";

  const formData = (app.formData || {}) as Record<string, any>;
  const gstin = String(formData.gstin || "GST Registration").trim();

  const handleDownload = async () => {
    if (!isApproved) return;
    setIsDownloading(true);
    try {
      const regData = mapRegistrationDataToCertificate(
        formData.gstin || "",
        {
          gstin: formData.gstin,
          legalName: formData.legalName,
          tradeName: formData.tradeName,
          constitution: formData.constitution,
        },
        applications,
        gstDraft,
        registrationDraft,
        customer
      );

      const html = buildCertificateHtml(regData);
      const cleanGstin = (formData.gstin || "").replace(/[^a-zA-Z0-9]/g, "");
      const fileName = cleanGstin ? `GST-Certificate-${cleanGstin}.pdf` : "GST-Certificate.pdf";

      const { uri } = await Print.printToFileAsync({ html, base64: false });

      if (Platform.OS === "web") {
        const link = document.createElement("a");
        link.href = uri;
        link.download = fileName;
        link.click();
        return;
      }

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, {
          mimeType: "application/pdf",
          dialogTitle: fileName,
          UTI: "com.adobe.pdf",
        });
      } else {
        Alert.alert("Certificate Ready", `PDF downloaded successfully as ${fileName}`);
      }
    } catch (err) {
      if (getErrorMessage(err)?.includes("cancel") || getErrorMessage(err)?.includes("dismiss")) return;
      logger.error("[GstCertificateOverviewTab] Download failed:", { error: err });
      Alert.alert("Download Failed", "Unable to download the GST Certificate. Please try again.");
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <View style={styles.card}>
      {/* 1. Certificate Preview (Blurred & Locked while pending, or unlocked if approved) */}
      <View style={styles.previewWrapper}>
        <Image
          source={BLURRED_CERTIFICATE_IMAGE}
          style={styles.previewImage}
          resizeMode="contain"
        />
        {!isApproved && (
          <View style={styles.lockOverlay}>
            <View style={styles.lockCircle}>
              <Ionicons name="lock-closed" size={24} color="#EA580C" />
            </View>
            <Text style={styles.lockLabel}>Under Verification</Text>
          </View>
        )}
      </View>

      {/* 2. Heading and Description */}
      <Text style={styles.heading}>
        {isApproved
          ? "Your GST Certificate Is Ready"
          : "Your Certificate Is Under Verification"}
      </Text>
      <Text style={styles.message}>
        {isApproved
          ? "Your GST Registration Certificate (REG-06) has been verified and approved by your manager. You can now download the official copy below."
          : "Your GST Registration Certificate request has been submitted successfully. Our manager is currently reviewing your application. You will be notified once your certificate is approved and available for download."}
      </Text>

      {/* 3. Metadata Card (GSTIN, Submission Date, Backend Status) */}
      <View style={styles.metaCard}>
        <View style={styles.metaRow}>
          <Text style={styles.metaLabel}>GSTIN</Text>
          <Text style={styles.metaValue}>{gstin}</Text>
        </View>

        <View style={styles.metaRow}>
          <Text style={styles.metaLabel}>Submission Date</Text>
          <Text style={styles.metaValue}>{appliedDate}</Text>
        </View>

        <View style={styles.metaRow}>
          <Text style={styles.metaLabel}>Application Status</Text>
          <View style={[styles.statusBadge, { backgroundColor: statusBadge.bg }]}>
            <Text style={[styles.statusText, { color: statusBadge.text }]}>
              {app.status || "Under Verification"}
            </Text>
          </View>
        </View>
      </View>

      {/* 4. Download Button (Only enabled when confirmed approved) */}
      {isApproved && (
        <TouchableOpacity
          style={[styles.downloadButton, isDownloading && styles.downloadButtonDisabled]}
          activeOpacity={0.85}
          onPress={handleDownload}
          disabled={isDownloading}
        >
          {isDownloading ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Ionicons name="download-outline" size={20} color="#FFFFFF" />
          )}
          <Text style={styles.downloadButtonText}>
            {isDownloading ? "DOWNLOADING..." : "Download Certificate (REG-06)"}
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

export default GstCertificateOverviewTab;
