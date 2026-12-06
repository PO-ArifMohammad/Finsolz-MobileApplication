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
import Ionicons from "@expo/vector-icons/Ionicons";
import { styles } from "./ChangePasswordModal.styles";
import { ProfileModalHeader } from "./ProfileModalHeader";
import { useAuthStore } from "@/store/authStore";
import { passcodeService } from "@/modules/authentication/services/passcodeService";
import { apiClient } from "@/core/api/apiClient";
import { ApiError } from "@/core/api/apiError";
import { authApi } from "@/modules/authentication/services/authApi";
import { validatePasscode } from "@/modules/authentication/validation/authSchema";

interface ChangePasswordModalProps {
  visible: boolean;
  onClose: () => void;
  colors: any;
}


interface PasscodeChange {
  mobileNumber: string;
  custId?: string;
  currentPasscode: string;
  newPasscode: string;
  confirmPasscode: string;
}

/** Why the server did not change the passcode, and which field it is about; null when it changed. */
type PasscodeRefusal = { field: "current" | "other"; message: string } | null;

/**
 * The server has no such route (an older backend): Spring answers "No static resource ..." (or 405). A 404 is not
 * that: the route answers 404 "Customer not found" for an unknown customer, which is a real refusal.
 */
const routeIsMissing = (error: unknown): boolean => {
  const status = error instanceof ApiError ? error.statusCode : undefined;
  const message = error instanceof Error ? error.message : "";
  return status === 405 || /no static resource|no handler found|no mapping/i.test(message);
};

const refusalFrom = (error: unknown): PasscodeRefusal => {
  const message = error instanceof Error && error.message.trim() ? error.message.trim() : "";
  if (/current|incorrect|invalid/i.test(message)) return { field: "current", message: message || "Incorrect current passcode." };
  return { field: "other", message: message || "Unable to update your passcode. Please check your connection and try again." };
};

/**
 * Changes the passcode on the server: PATCH /customer/change_passcode, which checks the current passcode itself.
 * A backend that does not have that route yet is handled with the routes every backend has: the current passcode is
 * proved by signing in with it (POST /customer/login), then PATCH /customer/update_password sets the new one.
 */
async function changePasscodeOnServer(change: PasscodeChange): Promise<PasscodeRefusal> {
  try {
    await apiClient.patch("/customer/change_passcode", change);
    return null;
  } catch (error) {
    if (!routeIsMissing(error)) return refusalFrom(error);
  }

  const mobile = change.mobileNumber.replace(/\D/g, "");
  try {
    await apiClient.post("/customer/login", { mobileNumber: mobile, password: change.currentPasscode });
  } catch (error) {
    if (error instanceof ApiError && (error.statusCode === 400 || error.statusCode === 401 || error.statusCode === 403)) {
      return { field: "current", message: "Incorrect current passcode. Please try again." };
    }
    return refusalFrom(error);
  }
  const updated = await authApi.updatePassword(mobile, change.newPasscode);
  return updated.success ? null : { field: "other", message: updated.message || "Unable to update your passcode. Please try again." };
}

export function ChangePasswordModal({
  visible,
  onClose,
  colors,
}: ChangePasswordModalProps) {
  const customer = useAuthStore((state) => state.customer);
  const mobileNumber = useAuthStore((state) => state.mobileNumber);
  const authenticatedUser = useAuthStore((state) => state.authenticatedUser);

  const activeMobile =
    mobileNumber ||
    customer?.mobile ||
    authenticatedUser?.mobileNumber ||
    "";

  const [currentPasscode, setCurrentPasscode] = useState("");
  const [newPasscode, setNewPasscode] = useState("");
  const [confirmPasscode, setConfirmPasscode] = useState("");

  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [focusedField, setFocusedField] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<{
    current?: string;
    new?: string;
    confirm?: string;
  }>({});

  const resetForm = () => {
    setCurrentPasscode("");
    setNewPasscode("");
    setConfirmPasscode("");
    setShowCurrent(false);
    setShowNew(false);
    setShowConfirm(false);
    setFocusedField(null);
    setErrors({});
    setIsSubmitting(false);
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const handleTextChange = (
    val: string,
    setter: (v: string) => void,
    fieldKey: "current" | "new" | "confirm"
  ) => {
    // Only allow digits and cap at 6 digits
    const cleaned = val.replace(/\D/g, "").slice(0, 6);
    setter(cleaned);
    if (errors[fieldKey]) {
      setErrors((prev) => ({ ...prev, [fieldKey]: undefined }));
    }
  };

  const handleSave = async () => {
    const newErrors: {
      current?: string;
      new?: string;
      confirm?: string;
    } = {};

    if (!currentPasscode) {
      newErrors.current = "Current passcode is required";
    } else if (currentPasscode.length !== 6) {
      newErrors.current = "Current passcode must be 6 digits";
    }

    if (!newPasscode) {
      newErrors.new = "New passcode is required";
    } else if (newPasscode.length !== 6) {
      newErrors.new = "New passcode must be 6 digits";
    } else if (newPasscode === currentPasscode) {
      newErrors.new = "New passcode cannot be the same as current passcode";
    } else {
      // Same rules as setting a passcode at registration: not part of the mobile number, not one repeated digit,
      // not a sequence (123456) and not a repeating pattern (121212).
      const strength = validatePasscode(newPasscode, activeMobile);
      if (!strength.valid) newErrors.new = strength.error;
    }

    if (!confirmPasscode) {
      newErrors.confirm = "Please confirm your new passcode";
    } else if (confirmPasscode.length !== 6) {
      newErrors.confirm = "Confirm passcode must be 6 digits";
    } else if (confirmPasscode !== newPasscode) {
      newErrors.confirm = "Passcodes do not match";
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setIsSubmitting(true);
    setErrors({});

    try {
      // 1. Update passcode on backend server
      const refusal = await changePasscodeOnServer({
        mobileNumber: activeMobile,
        custId: customer?.customerId,
        currentPasscode,
        newPasscode,
        confirmPasscode,
      });
      if (refusal) {
        if (refusal.field === "current") {
          setErrors({ current: refusal.message });
        } else {
          // Any other refusal also stops here: the passcode on this phone must never change when the server did not accept it.
          Alert.alert("Update Failed", refusal.message);
        }
        setIsSubmitting(false);
        return;
      }

      // 2. The server accepted it: keep the passcode this phone unlocks with in step (SecureStore).
      if (activeMobile) {
        await passcodeService.setPasscode(activeMobile, newPasscode);
      }

      handleClose();
      Alert.alert(
        "Passcode Updated",
        "Your security passcode has been updated successfully. Please use your new passcode for future logins."
      );
    } catch {
      // Something unexpected: nothing was confirmed, so the passcode on this phone is left as it was.
      Alert.alert("Update Failed", "Unable to update your passcode. Please check your connection and try again.");
    } finally {
      setIsSubmitting(false);
    }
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
            { backgroundColor: colors?.backgroundElement || "#FFFFFF" },
          ]}
        >
          <ProfileModalHeader
            title="Change Passcode"
            icon="lock-closed"
            iconColor="#2563EB"
            iconBg="#EAF1FE"
            onClose={handleClose}
            colors={colors}
          />

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.bodyScroll}
            keyboardShouldPersistTaps="handled"
          >
            <Text style={[styles.helperText, { color: colors?.textSecondary || "#64748B" }]}>
              Enter your current passcode to continue.
            </Text>

            {/* Current Passcode */}
            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: colors?.text || "#0F172A" }]}>
                Current Passcode
              </Text>
              <View
                style={[
                  styles.inputWrap,
                  focusedField === "current" && styles.inputWrapFocused,
                  errors.current ? styles.inputWrapError : null,
                  { borderColor: errors.current ? "#DC2626" : focusedField === "current" ? "#083B75" : colors?.border || "#E2E8F0" },
                ]}
              >
                <TextInput
                  style={[styles.textInput, currentPasscode ? styles.textInputFilled : null]}
                  secureTextEntry={!showCurrent}
                  keyboardType="number-pad"
                  maxLength={6}
                  value={currentPasscode}
                  onChangeText={(val) => handleTextChange(val, setCurrentPasscode, "current")}
                  placeholder="Enter your current passcode"
                  placeholderTextColor="#94A3B8"
                  onFocus={() => setFocusedField("current")}
                  onBlur={() => setFocusedField(null)}
                />
                <TouchableOpacity
                  style={styles.eyeButton}
                  onPress={() => setShowCurrent((p) => !p)}
                  hitSlop={8}
                >
                  <Ionicons
                    name={showCurrent ? "eye-outline" : "eye-off-outline"}
                    size={20}
                    color="#64748B"
                  />
                </TouchableOpacity>
              </View>
              {errors.current ? (
                <Text style={styles.errorText}>{errors.current}</Text>
              ) : null}
            </View>

            {/* New Passcode */}
            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: colors?.text || "#0F172A" }]}>
                New Passcode
              </Text>
              <View
                style={[
                  styles.inputWrap,
                  focusedField === "new" && styles.inputWrapFocused,
                  errors.new ? styles.inputWrapError : null,
                  { borderColor: errors.new ? "#DC2626" : focusedField === "new" ? "#083B75" : colors?.border || "#E2E8F0" },
                ]}
              >
                <TextInput
                  style={[styles.textInput, newPasscode ? styles.textInputFilled : null]}
                  secureTextEntry={!showNew}
                  keyboardType="number-pad"
                  maxLength={6}
                  value={newPasscode}
                  onChangeText={(val) => handleTextChange(val, setNewPasscode, "new")}
                  placeholder="Enter new passcode"
                  placeholderTextColor="#94A3B8"
                  onFocus={() => setFocusedField("new")}
                  onBlur={() => setFocusedField(null)}
                />
                <TouchableOpacity
                  style={styles.eyeButton}
                  onPress={() => setShowNew((p) => !p)}
                  hitSlop={8}
                >
                  <Ionicons
                    name={showNew ? "eye-outline" : "eye-off-outline"}
                    size={20}
                    color="#64748B"
                  />
                </TouchableOpacity>
              </View>
              {errors.new ? (
                <Text style={styles.errorText}>{errors.new}</Text>
              ) : null}
            </View>

            {/* Confirm Passcode */}
            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: colors?.text || "#0F172A" }]}>
                Confirm New Passcode
              </Text>
              <View
                style={[
                  styles.inputWrap,
                  focusedField === "confirm" && styles.inputWrapFocused,
                  errors.confirm ? styles.inputWrapError : null,
                  { borderColor: errors.confirm ? "#DC2626" : focusedField === "confirm" ? "#083B75" : colors?.border || "#E2E8F0" },
                ]}
              >
                <TextInput
                  style={[styles.textInput, confirmPasscode ? styles.textInputFilled : null]}
                  secureTextEntry={!showConfirm}
                  keyboardType="number-pad"
                  maxLength={6}
                  value={confirmPasscode}
                  onChangeText={(val) => handleTextChange(val, setConfirmPasscode, "confirm")}
                  placeholder="Confirm new passcode"
                  placeholderTextColor="#94A3B8"
                  onFocus={() => setFocusedField("confirm")}
                  onBlur={() => setFocusedField(null)}
                />
                <TouchableOpacity
                  style={styles.eyeButton}
                  onPress={() => setShowConfirm((p) => !p)}
                  hitSlop={8}
                >
                  <Ionicons
                    name={showConfirm ? "eye-outline" : "eye-off-outline"}
                    size={20}
                    color="#64748B"
                  />
                </TouchableOpacity>
              </View>
              {errors.confirm ? (
                <Text style={styles.errorText}>{errors.confirm}</Text>
              ) : null}
            </View>

            {/* Action Buttons */}
            <View style={styles.buttonRow}>
              <TouchableOpacity
                style={styles.cancelBtn}
                activeOpacity={0.7}
                onPress={handleClose}
                disabled={isSubmitting}
              >
                <Text style={[styles.cancelBtnText, { color: colors?.text || "#0F172A" }]}>
                  Cancel
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.saveBtn,
                  isSubmitting && styles.saveBtnDisabled,
                ]}
                activeOpacity={0.8}
                onPress={handleSave}
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.saveBtnText}>Update Passcode</Text>
                )}
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

export default ChangePasswordModal;
