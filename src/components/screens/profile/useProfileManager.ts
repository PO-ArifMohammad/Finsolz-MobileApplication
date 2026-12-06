import { useState, useEffect, useCallback, useRef } from "react";
import { Alert } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import { useAuthStore } from "@/store/authStore";
import authApi, { resolveCustomerAvatarUri } from "@/modules/authentication/services/authApi";
import { logger } from "@/core/logging/logger";
import {
  validatePersonalForm,
  buildPersonalUpdatePayload,
  type PersonalFormState,
} from "./profileManager.helpers";
import { formatProfileDate } from "./ProfileModalHeader";

export type { PersonalFormState };

export function useProfileManager() {
  const router = useRouter();
  const { customer, logout, setAvatar, fetchAndSyncProfile } = useAuthStore();

  const [pickingPhoto, setPickingPhoto] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [showPhotoModal, setShowPhotoModal] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [photoSavedNotice, setPhotoSavedNotice] = useState(false);
  const photoNoticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [showKycModal, setShowKycModal] = useState(false);
  const [showPersonalModal, setShowPersonalModal] = useState(false);
  const [fetchingPersonal, setFetchingPersonal] = useState(false);
  const [personalDetails, setPersonalDetails] = useState<any>(null);
  const [isEditingPersonal, setIsEditingPersonal] = useState(false);
  const [savingPersonal, setSavingPersonal] = useState(false);
  const [personalErrors, setPersonalErrors] = useState<Record<string, string>>({});
  const [personalForm, setPersonalForm] = useState<PersonalFormState>({
    name: "",
    email: "",
    dob: "",
    address: "",
  });

  const fetchPersonalDetails = useCallback(async () => {
    const custId = customer?.customerId;
    const canFetch = Boolean(custId);
    canFetch && setFetchingPersonal(true);
    custId &&
      (async () => {
        try {
          const res = await authApi.getCustomerDetails(custId);
          if (res.success && res.data) {
            setPersonalDetails(res.data);
            setPersonalForm({
              name: res.data.name || customer?.name || "",
              email: res.data.email || customer?.email || "",
              dob:
                formatProfileDate(res.data.dob || customer?.dob) !== "Not provided"
                  ? formatProfileDate(res.data.dob || customer?.dob)
                  : "",
              address: res.data.address || customer?.address || "",
            });
            const serverAvatarUri = resolveCustomerAvatarUri(res.data);
            if (serverAvatarUri && serverAvatarUri !== customer?.avatarUri) {
              setAvatar(serverAvatarUri);
            }
          } else {
            logger.warn("[useProfileManager] Failed to fetch personal details", {
              message: "message" in res ? res.message : undefined,
            });
          }
        } catch (err) {
          logger.error("[useProfileManager] Error fetching personal details:", { error: err });
        } finally {
          setFetchingPersonal(false);
        }
      })();
  }, [customer, setAvatar]);

  const updatePersonalField = (field: keyof PersonalFormState, value: string) => {
    setPersonalForm((current) => ({ ...current, [field]: value }));
    Boolean(personalErrors[field]) &&
      setPersonalErrors((current) => ({ ...current, [field]: "" }));
  };

  const handleSavePersonal = async () => {
    const errors = validatePersonalForm(personalForm);

    const hasErrors = Object.keys(errors).length > 0;
    hasErrors
      ? setPersonalErrors(errors)
      : (async () => {
          setSavingPersonal(true);
          setPersonalErrors({});
          try {
            const payload = buildPersonalUpdatePayload(personalDetails, customer, personalForm);
            const result = await authApi.updateCustomerProfile(payload);
            result.success
              ? (await fetchAndSyncProfile(customer?.mobile),
                await fetchPersonalDetails(),
                setIsEditingPersonal(false),
                Alert.alert(
                  "Profile updated",
                  "Your personal information was updated successfully."
                ))
              : setPersonalErrors({
                  form: "Unable to update personal information. Please try again.",
                });
          } catch (err) {
            logger.warn("[useProfileManager] Failed to update personal profile:", { error: err });
            setPersonalErrors({
              form: "Unable to update personal information. Please try again.",
            });
          } finally {
            setSavingPersonal(false);
          }
        })();
  };

  const closePersonalModal = () => {
    !savingPersonal &&
      (setIsEditingPersonal(false),
      setPersonalErrors({}),
      setShowPersonalModal(false));
  };

  useEffect(() => {
    const custId = customer?.customerId;
    const timer = custId
      ? setTimeout(() => {
          void fetchPersonalDetails();
        }, 0)
      : undefined;
    return () => {
      timer && clearTimeout(timer);
      if (photoNoticeTimerRef.current) clearTimeout(photoNoticeTimerRef.current);
    };
  }, [customer?.customerId, fetchPersonalDetails]);

  const showTemporaryPhotoSaved = () => {
    setPhotoSavedNotice(true);
    if (photoNoticeTimerRef.current) clearTimeout(photoNoticeTimerRef.current);
    photoNoticeTimerRef.current = setTimeout(() => {
      setPhotoSavedNotice(false);
    }, 2800);
  };

  /* Profile Photo Actions */
  const uploadSelectedAsset = async (asset: ImagePicker.ImagePickerAsset) => {
    const custId = (
      personalDetails?.custId ||
      personalDetails?.customerId ||
      customer?.customerId ||
      customer?.mobile ||
      ""
    ).trim();

    if (!custId) {
      setPhotoError("Complete your profile first before uploading a profile photo.");
      return;
    }

    setPhotoError(null);
    setUploadingPhoto(true);
    try {
      const uploadRes = await authApi.uploadProfilePhoto(custId, {
        uri: asset.uri,
        fileName: asset.fileName,
        mimeType: asset.mimeType,
        fileSize: asset.fileSize,
      });

      if (!uploadRes.success) {
        setPhotoError(uploadRes.message);
        return;
      }

      const nextAvatarUri = uploadRes.avatarUri || asset.uri;
      setAvatar(nextAvatarUri);
      setPersonalDetails((prev: any) => (prev ? { ...prev, ...uploadRes.data } : uploadRes.data));
      setShowPhotoModal(false);
      showTemporaryPhotoSaved();
    } catch (err) {
      logger.error("[useProfileManager] Unexpected error uploading profile photo:", { error: err });
      setPhotoError("Unable to upload profile photo. Please try again.");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const pickAndUploadPhoto = async (
    requestPermission: () => Promise<ImagePicker.PermissionResponse>,
    launchPicker: () => Promise<ImagePicker.ImagePickerResult>,
    permissionTitle: string,
    permissionMessage: string,
  ) => {
    const perm = await requestPermission();
    if (!perm.granted) {
      Alert.alert(permissionTitle, permissionMessage);
      return;
    }

    setPhotoError(null);
    setPickingPhoto(true);
    let pickedAsset: ImagePicker.ImagePickerAsset | undefined;
    try {
      const result = await launchPicker();
      if (!result.canceled && result.assets?.[0]?.uri) {
        pickedAsset = result.assets[0];
      }
    } catch (err) {
      logger.warn("[useProfileManager] Image picker error:", { error: err });
      setPhotoError("Unable to access image. Please try again.");
    } finally {
      setPickingPhoto(false);
    }

    if (pickedAsset) {
      await uploadSelectedAsset(pickedAsset);
    }
  };

  const pickFromLibrary = () =>
    pickAndUploadPhoto(
      ImagePicker.requestMediaLibraryPermissionsAsync,
      () =>
        ImagePicker.launchImageLibraryAsync({
          mediaTypes: ["images"],
          allowsEditing: true,
          aspect: [1, 1],
          quality: 0.7,
        }),
      "Permission needed",
      "Allow photo access to choose a profile picture.",
    );

  const takePhoto = () =>
    pickAndUploadPhoto(
      ImagePicker.requestCameraPermissionsAsync,
      () =>
        ImagePicker.launchCameraAsync({
          allowsEditing: true,
          aspect: [1, 1],
          quality: 0.7,
        }),
      "Permission needed",
      "Allow camera access to take a photo.",
    );

  const handleChangePhoto = () => {
    setPhotoError(null);
    setShowPhotoModal(true);
  };

  const closePhotoModal = () => {
    if (pickingPhoto || uploadingPhoto) return;
    setPhotoError(null);
    setShowPhotoModal(false);
  };

  const handleLogout = () => {
    Alert.alert("Logout", "Are you sure you want to log out of Finsolz?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Logout",
        style: "destructive",
        onPress: () => {
          logout();
          router.replace("/(auth)/login");
        },
      },
    ]);
  };

  return {
    customer,
    pickingPhoto,
    uploadingPhoto,
    showPhotoModal,
    photoError,
    photoSavedNotice,
    showKycModal,
    setShowKycModal,
    showPersonalModal,
    setShowPersonalModal,
    fetchingPersonal,
    personalDetails,
    isEditingPersonal,
    setIsEditingPersonal,
    savingPersonal,
    personalErrors,
    setPersonalErrors,
    personalForm,
    fetchPersonalDetails,
    updatePersonalField,
    handleSavePersonal,
    closePersonalModal,
    handleChangePhoto,
    closePhotoModal,
    takePhoto,
    pickFromLibrary,
    handleLogout,
  };
}
