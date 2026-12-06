import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Keyboard,
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { PrimaryButton } from "../../../../shared/components/Button/PrimaryButton";
import { useOtpDigits } from "../../hooks/useOtpDigits";
import { styles, getThemedStyles } from "./ResetPasscodeSection.styles";

interface ResetPasscodeSectionProps {
  passcode: string;
  confirmPasscode: string;
  onChangePasscode: (p: string) => void;
  onChangeConfirmPasscode: (cp: string) => void;
  onSubmit: () => void;
  onBack?: () => void;
  title?: string;
  subtitle?: string;
  submitButtonTitle?: string;
  loading: boolean;
  error?: string | null;
  mobileNumber?: string;
}

export function ResetPasscodeSection({
  passcode,
  confirmPasscode,
  onChangePasscode,
  onChangeConfirmPasscode,
  onSubmit,
  loading,
  error,
}: ResetPasscodeSectionProps) {
  const themed = getThemedStyles(false);

  const [activeSection, setActiveSection] = useState<"new" | "confirm">("new");
  const [showPasscode, setShowPasscode] = useState(false);
  const [showConfirmPasscode, setShowConfirmPasscode] = useState(false);

  const handleNewPasscodeChange = (code: string) => {
    onChangePasscode(code);
    if (code.length === 6) {
      setTimeout(() => {
        confirmOtp.focusBox(0);
        setActiveSection("confirm");
      }, 50);
    }
  };

  const handleConfirmPasscodeChange = (code: string) => {
    onChangeConfirmPasscode(code);
    if (code.length === 6 && passcode === code) {
      Keyboard.dismiss();
    }
  };

  const newOtp = useOtpDigits({
    otp: passcode,
    onChangeOtp: handleNewPasscodeChange,
    locked: false,
    autoFocus: true,
  });

  const confirmOtp = useOtpDigits({
    otp: confirmPasscode,
    onChangeOtp: handleConfirmPasscodeChange,
    locked: false,
    autoFocus: false,
  });

  const isPasscodeComplete = passcode.length === 6;
  const isConfirmComplete = confirmPasscode.length === 6;
  const doPasscodesMatch = passcode === confirmPasscode;

  const isFormValid = isPasscodeComplete && isConfirmComplete && doPasscodesMatch;
  const showMismatchError = isConfirmComplete && !doPasscodesMatch;

  const renderBoxes = (
    otpDigits: ReturnType<typeof useOtpDigits>,
    isActive: boolean,
    hasError: boolean,
    showCode: boolean,
    sectionType: "new" | "confirm",
    accessibilityPrefix: string
  ) => {
    return (
      <View style={styles.otpGrid}>
        {otpDigits.digits.map((digit, i) => {
          const isFilled = digit !== "";
          const isCurrent = isActive && i === otpDigits.currentIndex;
          const boxTheme = themed.getBoxStyle(isCurrent, isFilled, hasError);
          const displayChar = showCode ? digit : (isFilled ? "•" : "");

          return (
            <TextInput
              key={i}
              ref={otpDigits.setBoxRef(i)}
              value={displayChar}
              onChangeText={(text) => otpDigits.handleChangeText(i, text)}
              onKeyPress={(e) => otpDigits.handleKeyPress(i, e.nativeEvent.key)}
              onFocus={() => {
                setActiveSection(sectionType);
                otpDigits.handleFocus(i);
              }}
              onBlur={() => otpDigits.handleBlur(i)}
              keyboardType="number-pad"
              selectTextOnFocus
              accessibilityLabel={`${accessibilityPrefix} digit ${i + 1} of 6`}
              style={[
                styles.otpBox,
                styles.digitText,
                styles.otpBoxInput,
                boxTheme,
              ]}
            />
          );
        })}
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {/* 1. New Passcode Section */}
      <View style={styles.section}>
        <View style={styles.sectionHeaderRow}>
          <Text style={[styles.sectionTitle, themed.title]}>
            New Passcode
          </Text>
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => {
              setShowPasscode((prev) => !prev);
            }}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={styles.eyeToggleBtn}
            accessibilityLabel={showPasscode ? "Hide passcode" : "Show passcode"}
          >
            <Ionicons
              name={showPasscode ? "eye-outline" : "eye-off-outline"}
              size={20}
              color="#64748B"
            />
          </TouchableOpacity>
        </View>
        {renderBoxes(
          newOtp,
          activeSection === "new",
          false,
          showPasscode,
          "new",
          "New Passcode"
        )}
      </View>

      {/* 2. Confirm Passcode Section */}
      <View style={styles.section}>
        <View style={styles.sectionHeaderRow}>
          <Text style={[styles.sectionTitle, themed.title]}>
            Confirm Passcode
          </Text>
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => {
              setShowConfirmPasscode((prev) => !prev);
            }}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={styles.eyeToggleBtn}
            accessibilityLabel={showConfirmPasscode ? "Hide confirm passcode" : "Show confirm passcode"}
          >
            <Ionicons
              name={showConfirmPasscode ? "eye-outline" : "eye-off-outline"}
              size={20}
              color="#64748B"
            />
          </TouchableOpacity>
        </View>
        {renderBoxes(
          confirmOtp,
          activeSection === "confirm",
          showMismatchError,
          showConfirmPasscode,
          "confirm",
          "Confirm Passcode"
        )}
      </View>

      {/* Inline Validation Error Message */}
      {showMismatchError ? (
        <Text style={styles.inlineErrorText}>Passcodes do not match.</Text>
      ) : null}
      {error && !showMismatchError ? (
        <Text style={styles.inlineErrorText}>{error}</Text>
      ) : null}

      {/* Reset Passcode Button */}
      <PrimaryButton
        title="Reset Passcode"
        onPress={onSubmit}
        loading={loading}
        disabled={!isFormValid || loading}
        colorType="orange"
        style={styles.submitBtn}
      />
    </View>
  );
}

export default ResetPasscodeSection;
