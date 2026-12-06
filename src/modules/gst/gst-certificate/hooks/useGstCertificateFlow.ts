import { useState, useRef, useEffect, useCallback } from "react";
import { Alert, Animated, Platform, BackHandler } from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { getActiveCustomerMobile } from "@/store/applicationStorage";
import * as FileSystemLegacy from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";

import { useAuthStore } from "@/store/authStore";
import { useApplicationStore } from "@/store/applicationStore";
import { gstApi, type GstCertificateResponseDto } from "@/modules/gst/services/gstApi";
import { useUniversalDraftGuard } from "@/shared/hooks/useUniversalDraftGuard";
import { validateGstinFull, validateGstinLive } from "@/modules/gst/utils/gstValidation";
import { normalizeStructuredCode } from "@/modules/gst/utils/gstSpaceValidation";

import { CertificateRequestParams } from "../types/gstCertificateTypes";
import { getErrorMessage } from "@/core/error-handling/errorMessage";
import { logger } from "@/core/logging/logger";

function detectCertificateFileInfo(base64?: string | null): { mimeType: string; extension: string; isImage: boolean } {
  const clean = (base64 || "").trim();
  if (clean.startsWith("iVBOR")) {
    return { mimeType: "image/png", extension: "png", isImage: true };
  }
  if (clean.startsWith("/9j/")) {
    return { mimeType: "image/jpeg", extension: "jpg", isImage: true };
  }
  if (clean.startsWith("R0lGOD")) {
    return { mimeType: "image/gif", extension: "gif", isImage: true };
  }
  return { mimeType: "application/pdf", extension: "pdf", isImage: false };
}

export function useGstCertificateFlow() {
  const router = useRouter();
  const rawParams = useLocalSearchParams();
  const params: CertificateRequestParams = {
    applicationId: typeof rawParams.applicationId === "string" ? rawParams.applicationId : undefined,
    gstin: typeof rawParams.gstin === "string" ? rawParams.gstin : undefined,
    legalName: typeof rawParams.legalName === "string" ? rawParams.legalName : undefined,
    tradeName: typeof rawParams.tradeName === "string" ? rawParams.tradeName : undefined,
    constitution: typeof rawParams.constitution === "string" ? rawParams.constitution : undefined,
    address: typeof rawParams.address === "string" ? rawParams.address : undefined,
    signatoryName: typeof rawParams.signatoryName === "string" ? rawParams.signatoryName : undefined,
    director: typeof rawParams.director === "string" ? rawParams.director : undefined,
    state: typeof rawParams.state === "string" ? rawParams.state : undefined,
  };

  const customer = useAuthStore((s) => s.customer);
  const applications = useApplicationStore((s) => s.applications);
  const saveGstCertificateDraft = useApplicationStore((s) => s.saveGstCertificateDraft);
  const clearGstCertificateDraft = useApplicationStore((s) => s.clearGstCertificateDraft);
  const gstCertificateDraft = useApplicationStore((s) => s.gstCertificateDraft);

  const registeredMobile = customer?.mobile ? `+91 ${customer.mobile}` : "+91 9347074726";
  const registeredEmail = customer?.email || "user@finsolz.in";

  const [gstin, setGstin] = useState(params.gstin || "");
  const [applicationId, setApplicationId] = useState(params.applicationId || "");
  const [requestType, setRequestType] = useState("Download Existing Certificate (Form REG-06)");
  const [showTypeModal, setShowTypeModal] = useState(false);
  const [error, setError] = useState("");
  const [gstinError, setGstinError] = useState("");
  const [applicationIdError, setApplicationIdError] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [isCompleted, setIsCompleted] = useState(false);
  const [createdApplicationId, setCreatedApplicationId] = useState<string>("");
  const [certificatePdfUri, setCertificatePdfUri] = useState<string | null>(null);
  const [certificateBase64, setCertificateBase64] = useState<string | null>(null);
  const [generatedFileName, setGeneratedFileName] = useState<string>("");
  const [fetchedCertificate, setFetchedCertificate] = useState<GstCertificateResponseDto | null>(null);
  const [fetchedMimeType, setFetchedMimeType] = useState<string>("application/pdf");
  const [isImagePreview, setIsImagePreview] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [isAppIdFocused, setIsAppIdFocused] = useState(false);

  const floatAnim = useRef(new Animated.Value(0)).current;
  const btnScale = useRef(new Animated.Value(1)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (gstCertificateDraft?.formData) {
      if (gstCertificateDraft.formData.gstin && !gstin) {
        setGstin(String(gstCertificateDraft.formData.gstin));
      }
      if (gstCertificateDraft.formData.applicationId && !applicationId) {
        setApplicationId(String(gstCertificateDraft.formData.applicationId));
      }
      if (gstCertificateDraft.formData.requestType) {
        setRequestType(String(gstCertificateDraft.formData.requestType));
      }
    } else {
      void (async () => {
        const clean = getActiveCustomerMobile();
        try {
          const raw = await AsyncStorage.getItem(`@finsolz_draft_${clean}_gst-certificate`);
          if (!raw) return;
          const parsed = JSON.parse(raw) as { formData?: Record<string, unknown> };
          if (parsed.formData?.gstin && !gstin) {
            setGstin(String(parsed.formData.gstin));
          }
          if (parsed.formData?.applicationId && !applicationId) {
            setApplicationId(String(parsed.formData.applicationId));
          }
          if (parsed.formData?.requestType) {
            setRequestType(String(parsed.formData.requestType));
          }
        } catch {}
      })();
    }
  }, [gstCertificateDraft]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (applicationId.trim()) return;
    let active = true;
    void (async () => {
      try {
        const apps = await gstApi.getMyApplications();
        if (active && Array.isArray(apps) && apps.length > 0 && apps[0].gstId) {
          setApplicationId(apps[0].gstId);
        }
      } catch {
        // User can still enter Application ID manually.
      }
    })();
    return () => {
      active = false;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!isCompleted) return;
    const backAction = () => {
      router.replace("/(main)/home");
      return true;
    };
    const backHandler = BackHandler.addEventListener("hardwareBackPress", backAction);
    return () => backHandler.remove();
  }, [isCompleted, router]);

  useEffect(() => {
    Animated.timing(fadeAnim, { toValue: 1, duration: 450, useNativeDriver: true }).start();
    Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim, { toValue: -6, duration: 1800, useNativeDriver: true }),
        Animated.timing(floatAnim, { toValue: 0, duration: 1800, useNativeDriver: true }),
      ])
    ).start();
  }, [fadeAnim, floatAnim, isCompleted]);

  const draftGuard = useUniversalDraftGuard({
    isDirty: () => Boolean(gstin || applicationId),
    onSaveDraft: () => {
      saveGstCertificateDraft({
        formData: { gstin, applicationId, requestType },
        step: 0,
        updatedAt: new Date().toISOString().split("T")[0],
      });
    },
    onDiscardDraft: () => {
      clearGstCertificateDraft();
    },
    isSubmitted: () => isCompleted,
  });

  const handleApplicationIdChange = useCallback((text: string) => {
    const cleaned = text.trimStart().toUpperCase();
    setApplicationId(cleaned);
    if (cleaned.trim()) {
      setApplicationIdError("");
    }
  }, []);

  const handleGstinChange = useCallback((text: string) => {
    const cleaned = normalizeStructuredCode(text).slice(0, 15);
    setGstin(cleaned);
    if (cleaned.length === 15) {
      setGstinError(validateGstinFull(cleaned) ?? "");
    } else {
      setGstinError(validateGstinLive(cleaned) ?? "");
    }
  }, []);

  const handleGstinBlur = useCallback(() => {
    setIsFocused(false);
    const err = validateGstinFull(gstin);
    setGstinError(err ?? "");
  }, [gstin]);

  const downloadAndSharePdf = useCallback(async (uri: string, fileName: string, mimeType = "application/pdf") => {
    try {
      if (Platform.OS === "web") {
        const link = document.createElement("a");
        link.href = uri;
        link.download = fileName;
        link.click();
        return;
      }

      if (Platform.OS === "android" && FileSystemLegacy.StorageAccessFramework) {
        const DOWNLOAD_DIR_KEY = "@finsolz_download_dir_uri";
        const base64Data =
          certificateBase64 ||
          (await FileSystemLegacy.readAsStringAsync(uri, {
            encoding: "base64" as FileSystemLegacy.EncodingType.Base64,
          }));

        const saveToSafDirectory = async (dirUri: string) => {
          const destUri = await FileSystemLegacy.StorageAccessFramework.createFileAsync(
            dirUri,
            fileName,
            mimeType
          );
          await FileSystemLegacy.writeAsStringAsync(destUri, base64Data, {
            encoding: "base64" as FileSystemLegacy.EncodingType.Base64,
          });
        };

        const cachedDirUri = await AsyncStorage.getItem(DOWNLOAD_DIR_KEY);
        if (cachedDirUri) {
          try {
            await saveToSafDirectory(cachedDirUri);
            Alert.alert("Downloaded", `${fileName} saved directly to your device.`);
            return;
          } catch {
            // Permission may have been revoked; clear and request again
            await AsyncStorage.removeItem(DOWNLOAD_DIR_KEY);
          }
        }

        const downloadsInitialUri =
          FileSystemLegacy.StorageAccessFramework.getUriForDirectoryInRoot?.("Download");
        const permissions =
          await FileSystemLegacy.StorageAccessFramework.requestDirectoryPermissionsAsync(
            downloadsInitialUri
          );
        if (!permissions.granted) {
          return;
        }

        await AsyncStorage.setItem(DOWNLOAD_DIR_KEY, permissions.directoryUri);
        await saveToSafDirectory(permissions.directoryUri);

        Alert.alert("Downloaded", `${fileName} saved directly to your device.`);
        return;
      }

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, {
          mimeType,
          dialogTitle: fileName,
          UTI: mimeType === "application/pdf" ? "com.adobe.pdf" : undefined,
        });
      } else {
        Alert.alert("Certificate Ready", `Certificate saved as ${fileName}`);
      }
    } catch (err) {
      if (getErrorMessage(err)?.includes?.("cancel") || getErrorMessage(err)?.includes?.("dismiss")) return;
      logger.error("[useGstCertificateFlow] Download failed:", { error: err });
      Alert.alert("Download Failed", getErrorMessage(err) || `Could not download ${fileName}.`);
    }
  }, [certificateBase64]);

  const handleGenerateCertificate = useCallback(async () => {
    const gstinValidationError = validateGstinFull(gstin);
    if (gstinValidationError) {
      setGstinError(gstinValidationError);
      Alert.alert("Invalid GSTIN", "Please enter a valid 15-character GSTIN to continue.");
      return;
    }
    if (!requestType) {
      setError("Please select a request purpose.");
      return;
    }

    setApplicationIdError("");
    setError("");
    setIsProcessing(true);

    try {
      const certDto = await gstApi.getGstCertificate();

      if (!certDto?.certificateFile) {
        Alert.alert(
          "Certificate Not Available",
          "No GST certificate file has been uploaded for your account yet."
        );
        return;
      }

      const rawBase64 = certDto.certificateFile.includes("base64,")
        ? certDto.certificateFile.split("base64,")[1]
        : certDto.certificateFile;

      const { mimeType, extension, isImage } = detectCertificateFileInfo(rawBase64);
      const cleanGstin = (certDto.gstNumber || gstin).replace(/[^a-zA-Z0-9]/g, "");
      const fileName = cleanGstin
        ? `GST-Certificate-${cleanGstin}.${extension}`
        : `GST-Certificate-${certDto.certificateId || "REG06"}.${extension}`;

      let localUri: string;
      if (Platform.OS === "web") {
        localUri = `data:${mimeType};base64,${rawBase64}`;
      } else {
        const baseDir = FileSystemLegacy.cacheDirectory || FileSystemLegacy.documentDirectory;
        if (!baseDir) {
          throw new Error("Local storage directory unavailable");
        }
        localUri = `${baseDir}${fileName}`;
        await FileSystemLegacy.writeAsStringAsync(localUri, rawBase64, {
          encoding: "base64" as FileSystemLegacy.EncodingType.Base64,
        });
      }

      setFetchedCertificate(certDto);
      setFetchedMimeType(mimeType);
      setIsImagePreview(isImage);
      setCertificatePdfUri(localUri);
      setCertificateBase64(rawBase64);
      setGeneratedFileName(fileName);
      setCreatedApplicationId(certDto.applicationId || applicationId.trim());

      draftGuard.markSubmitted();
      clearGstCertificateDraft();
      setIsCompleted(true);
    } catch (err) {
      const status = (err as { status?: number; statusCode?: number; response?: { status?: number } })?.status
        ?? (err as { statusCode?: number })?.statusCode
        ?? (err as { response?: { status?: number } })?.response?.status;
      const msg = getErrorMessage(err) || "";

      if (status === 404 || msg.toLowerCase().includes("not found")) {
        Alert.alert(
          "Certificate Not Available",
          "No GST certificate has been uploaded for your account yet."
        );
      } else {
        logger.error("[useGstCertificateFlow] Failed to fetch GST certificate:", { error: err });
        Alert.alert(
          "Fetch Failed",
          msg || "Could not fetch your GST certificate. Please try again."
        );
      }
    } finally {
      setIsProcessing(false);
    }
  }, [
    applicationId,
    clearGstCertificateDraft,
    downloadAndSharePdf,
    draftGuard,
    gstin,
    requestType,
  ]);

  const handleTrackApplication = useCallback(() => {
    const targetId = createdApplicationId.trim();
    if (targetId) {
      router.push({ pathname: "/application/[id]", params: { id: targetId } });
    } else {
      router.replace("/(main)/applications");
    }
  }, [createdApplicationId, router]);

  return {
    router,
    gstin,
    setGstin,
    applicationId,
    setApplicationId,
    requestType,
    setRequestType,
    showTypeModal,
    setShowTypeModal,
    error,
    setError,
    gstinError,
    setGstinError,
    applicationIdError,
    isProcessing,
    isCompleted,
    createdApplicationId,
    certificatePdfUri,
    setCertificatePdfUri,
    certificateBase64,
    generatedFileName,
    fetchedCertificate,
    fetchedMimeType,
    isImagePreview,
    isFocused,
    setIsFocused,
    isAppIdFocused,
    setIsAppIdFocused,
    floatAnim,
    btnScale,
    fadeAnim,
    registeredMobile,
    registeredEmail,
    draftGuard,
    handleGstinChange,
    handleGstinBlur,
    handleApplicationIdChange,
    downloadAndSharePdf,
    handleGenerateCertificate,
    handleTrackApplication,
  };
}
