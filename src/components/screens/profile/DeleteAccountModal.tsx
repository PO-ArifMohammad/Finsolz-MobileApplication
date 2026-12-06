import React, { useState } from "react";
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
} from "react-native";
import { useRouter } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { styles } from "./DeleteAccountModal.styles";
import { ProfileModalHeader } from "./ProfileModalHeader";
import { useAuthStore } from "@/store/authStore";
import { deleteAccountApi } from "@/modules/customer/services/deleteAccountApi";
import { passcodeService } from "@/modules/authentication/services/passcodeService";

interface DeleteAccountModalProps {
  visible: boolean;
  onClose: () => void;
  colors: any;
}

const PRESET_REASONS = [
  "I no longer need this service",
  "Privacy & security concerns",
  "Too complex / hard to use",
  "Switching to another service",
  "Other reasons",
];

export function DeleteAccountModal({
  visible,
  onClose,
  colors,
}: DeleteAccountModalProps) {
  const router = useRouter();
  const logout = useAuthStore((state) => state.logout);
  const customer = useAuthStore((state) => state.customer);
  const mobileNumber = useAuthStore((state) => state.mobileNumber);
  const authenticatedUser = useAuthStore((state) => state.authenticatedUser);

  const [selectedChip, setSelectedChip] = useState<string>("");
  const [reasonText, setReasonText] = useState<string>("");
  const [confirmed, setConfirmed] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleClose = () => {
    if (isSubmitting) return;
    setConfirmed(false);
    setSelectedChip("");
    setReasonText("");
    onClose();
  };

  const handleSelectChip = (chip: string) => {
    if (selectedChip === chip) {
      setSelectedChip("");
    } else {
      setSelectedChip(chip);
      if (!reasonText.trim()) {
        setReasonText(chip);
      }
    }
  };

  const finalReason = reasonText.trim() || selectedChip;
  const isFormValid = confirmed && finalReason.length > 0 && !isSubmitting;

  const handleDelete = () => {
    if (!isFormValid) return;

    Alert.alert(
      "Confirm Account Deletion",
      "Your account and data will be scheduled for permanent deletion in 60 days. Your mobile number will be blocked from logging in during this period. Are you sure you want to proceed?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete Forever",
          style: "destructive",
          onPress: async () => {
            const custId =
              customer?.customerId ||
              authenticatedUser?.customerId ||
              "";
            const mobile =
              mobileNumber ||
              customer?.mobile ||
              authenticatedUser?.mobileNumber ||
              "";

            setIsSubmitting(true);
            try {
              const response = await deleteAccountApi.requestDeletion({
                custId,
                mobileNumber: mobile,
                reason: finalReason,
              });

              await passcodeService.removePasscode(mobile).catch(() => {});
              await useAuthStore.getState().setBiometricEnabled(false).catch(() => {});
              handleClose();
              await logout();
              router.replace("/(auth)/login");

              setTimeout(() => {
                Alert.alert(
                  "Account Deletion Scheduled",
                  response?.message ||
                    "Your account deletion request has been submitted. Your data will be permanently deleted after 60 days. Your mobile number is now blocked from logging in."
                );
              }, 400);
            } catch (err: any) {
              const errorMessage =
                err?.response?.data?.message ||
                err?.message ||
                "Failed to submit account deletion request. Please try again.";
              Alert.alert("Unable to Delete Account", errorMessage);
            } finally {
              setIsSubmitting(false);
            }
          },
        },
      ]
    );
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleClose}
    >
      <View style={styles.modalOverlay}>
        <View
          style={[
            styles.modalContainer,
            { backgroundColor: colors.backgroundElement },
          ]}
        >
          <ProfileModalHeader
            title="Delete Account"
            icon="trash-outline"
            iconColor="#DC2626"
            iconBg="#FDEBEB"
            onClose={handleClose}
            colors={colors}
          />

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.bodyScroll}
            keyboardShouldPersistTaps="handled"
          >
            {/* 1. Reason Selection Section (Top) */}
            <View style={styles.reasonSection}>
              <View style={styles.reasonHeaderRow}>
                <Text style={[styles.reasonLabel, { color: colors.text }]}>
                  Why are you deleting your account?
                </Text>
                <Text style={styles.reasonRequiredBadge}>Required</Text>
              </View>

              {/* Preset Reason Chips */}
              <View style={styles.chipsContainer}>
                {PRESET_REASONS.map((chip) => {
                  const isSelected = selectedChip === chip;
                  return (
                    <TouchableOpacity
                      key={chip}
                      style={[styles.chip, isSelected && styles.chipSelected]}
                      activeOpacity={0.7}
                      onPress={() => handleSelectChip(chip)}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          isSelected && styles.chipTextSelected,
                        ]}
                      >
                        {chip}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Custom Reason Input Field */}
              <TextInput
                style={[
                  styles.reasonInput,
                  {
                    color: colors.text,
                    backgroundColor: colors.background || "#F8FAFC",
                    borderColor: finalReason ? "#CBD5E1" : "#E2E8F0",
                  },
                ]}
                placeholder="Tell us more about your reason (optional additional details)..."
                placeholderTextColor="#94A3B8"
                multiline
                numberOfLines={3}
                maxLength={300}
                value={reasonText}
                onChangeText={setReasonText}
              />
              <Text style={styles.charCount}>
                {reasonText.length}/300
              </Text>
            </View>

            {/* 2. Unified Warning & Grace Period Card (Bottom) */}
            <View style={styles.combinedNoticeCard}>
              <View style={styles.combinedNoticeHeader}>
                <Ionicons name="warning" size={20} color="#DC2626" />
                <Text style={styles.combinedNoticeTitle}>
                  Permanent Action — 60-Day Grace Period
                </Text>
              </View>
              <Text style={styles.combinedNoticeSub}>
                Your data will be retained for 60 days before permanent erasure:
              </Text>

              <View style={styles.noticeBulletList}>
                <View style={styles.noticeBulletItem}>
                  <View style={styles.bulletDot} />
                  <Text style={styles.noticeBulletText}>
                    All profile records, application tracking, and filings will be permanently erased.
                  </Text>
                </View>
                <View style={styles.noticeBulletItem}>
                  <View style={styles.bulletDot} />
                  <Text style={styles.noticeBulletText}>
                    Your registered mobile number will be blocked from logging in during this period.
                  </Text>
                </View>
                <View style={styles.noticeBulletItem}>
                  <View style={styles.bulletDot} />
                  <Text style={styles.noticeBulletText}>
                    All KYC, PAN, and Aadhaar associations will be permanently unlinked.
                  </Text>
                </View>
                <View style={styles.noticeBulletItem}>
                  <View style={styles.bulletDot} />
                  <Text style={styles.noticeBulletText}>
                    Active mobile authentication sessions will be immediately revoked.
                  </Text>
                </View>
              </View>
            </View>

            {/* 3. Confirmation Checkbox */}
            <TouchableOpacity
              style={styles.confirmRow}
              activeOpacity={0.8}
              onPress={() => setConfirmed((prev) => !prev)}
            >
              <View
                style={[
                  styles.checkbox,
                  confirmed && styles.checkboxChecked,
                ]}
              >
                {confirmed ? (
                  <Ionicons name="checkmark" size={16} color="#FFFFFF" />
                ) : null}
              </View>
              <Text style={[styles.confirmLabel, { color: colors.text }]}>
                I understand that my account will be permanently deleted after 60 days, and my mobile number will be blocked.
              </Text>
            </TouchableOpacity>

            {/* Action Buttons */}
            <View style={styles.buttonRow}>
              <TouchableOpacity
                style={styles.cancelBtn}
                activeOpacity={0.7}
                onPress={handleClose}
                disabled={isSubmitting}
              >
                <Text style={[styles.cancelBtnText, { color: colors.text }]}>
                  Cancel
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.deleteBtn,
                  !isFormValid && styles.deleteBtnDisabled,
                ]}
                activeOpacity={0.8}
                disabled={!isFormValid}
                onPress={handleDelete}
              >
                {isSubmitting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.deleteBtnText}>Delete Account</Text>
                )}
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

export default DeleteAccountModal;
