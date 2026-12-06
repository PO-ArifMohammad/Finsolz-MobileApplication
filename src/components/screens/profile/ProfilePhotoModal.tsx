import React from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { styles } from "@/styles/app/(main)/profile.styles";
import { ProfileModalHeader } from "./ProfileModalHeader";

interface ProfilePhotoModalProps {
  visible: boolean;
  onClose: () => void;
  colors: any;
  avatarUri?: string | null;
  busy: boolean;
  uploading: boolean;
  photoError: string | null;
  onTakePhoto: () => void;
  onPickFromGallery: () => void;
}

export function ProfilePhotoModal({
  visible,
  onClose,
  colors,
  avatarUri,
  busy,
  uploading,
  photoError,
  onTakePhoto,
  onPickFromGallery,
}: ProfilePhotoModalProps) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={busy ? undefined : onClose}>
      <View style={styles.modalOverlay}>
        <View style={[styles.modalContainer, { backgroundColor: colors.backgroundElement }]}>
          <ProfileModalHeader
            title="Profile Photo"
            icon="camera-outline"
            iconColor={colors.orange}
            iconBg="#FEF0E6"
            onClose={() => {
              if (!busy) onClose();
            }}
            colors={colors}
          />

          <View style={styles.photoPreviewWrap}>
            <View style={[styles.photoPreviewCircle, { borderColor: colors.border }]}>
              {avatarUri ? (
                <Image source={{ uri: avatarUri }} style={styles.avatarImage} resizeMode="cover" />
              ) : (
                <Ionicons name="person" size={44} color={colors.textSecondary} />
              )}
              {busy ? (
                <View style={styles.avatarLoading}>
                  <ActivityIndicator size="small" color="#FFFFFF" />
                </View>
              ) : null}
            </View>
            <Text style={[styles.photoHintText, { color: colors.textSecondary }]}>
              {uploading
                ? "Uploading photo to your profile..."
                : "Choose a picture for your profile (JPG, PNG, WEBP, HEIC up to 5 MB)"}
            </Text>
          </View>

          {photoError ? (
            <View style={styles.photoErrorBox}>
              <Ionicons name="alert-circle" size={16} color="#DC2626" />
              <Text style={styles.photoErrorText}>{photoError}</Text>
            </View>
          ) : null}

          <View style={styles.photoOptionsList}>
            <TouchableOpacity
              activeOpacity={0.78}
              disabled={busy}
              onPress={onTakePhoto}
              style={[
                styles.photoOptionBtn,
                { borderColor: colors.border, backgroundColor: colors.background },
                busy && styles.photoOptionDisabled,
              ]}
            >
              <View style={[styles.photoOptionIcon, { backgroundColor: "#FEF0E6" }]}>
                <Ionicons name="camera" size={20} color={colors.orange} />
              </View>
              <View style={styles.flexOne}>
                <Text style={[styles.photoOptionTitle, { color: colors.text }]}>Take Photo</Text>
                <Text style={[styles.photoOptionSubtitle, { color: colors.textSecondary }]}>
                  Use your camera to capture a new picture
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.78}
              disabled={busy}
              onPress={onPickFromGallery}
              style={[
                styles.photoOptionBtn,
                { borderColor: colors.border, backgroundColor: colors.background },
                busy && styles.photoOptionDisabled,
              ]}
            >
              <View style={[styles.photoOptionIcon, { backgroundColor: "#EFF6FF" }]}>
                <Ionicons name="images" size={20} color="#2563EB" />
              </View>
              <View style={styles.flexOne}>
                <Text style={[styles.photoOptionTitle, { color: colors.text }]}>Choose from Gallery</Text>
                <Text style={[styles.photoOptionSubtitle, { color: colors.textSecondary }]}>
                  Select an existing photo from your device
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            activeOpacity={0.8}
            disabled={busy}
            onPress={onClose}
            style={[styles.photoCancelBtn, { borderColor: colors.border }]}
          >
            <Text style={[styles.photoCancelText, { color: colors.textSecondary }]}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}
