import React, { useState } from "react";
import { View, Text, TextInput, TouchableOpacity } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useTheme } from "../../../../hooks/use-theme";
import { PrimaryButton } from "../../../../shared/components/Button/PrimaryButton";
import { LockoutNotice } from "../LockoutNotice";
import { useCountdown } from "../../hooks/useCountdown";
import { useOtpDigits } from "../../hooks/useOtpDigits";
import { styles, getThemedStyles } from "./PasscodeLoginSection.styles";

interface PasscodeLoginSectionProps {
  passcode: string;
  onChangePasscode: (code: string) => void;
  onLogin: () => void;
  onForgotPasscode: () => void;
  loading: boolean;
  error?: string | null;
  onBiometricLogin?: () => void;
  isBiometricEnabled?: boolean;
  biometricTypeLabel?: string;
  /** If false, suppresses the automatic keyboard focus on mount. Defaults to true. */
  autoFocus?: boolean;
  /** Epoch ms until which passcode login is locked by the server. */
  lockoutUntil?: number | null;
}

export function PasscodeLoginSection({
  passcode,
  onChangePasscode,
  onLogin,
  onForgotPasscode,
  loading,
  error,
  onBiometricLogin,
  isBiometricEnabled,
  biometricTypeLabel = "Biometrics",
  autoFocus = true,
  lockoutUntil,
}: PasscodeLoginSectionProps) {
  const colors = useTheme();
  const lockRemaining = useCountdown(lockoutUntil);
  const locked = lockRemaining > 0;
  const themed = getThemedStyles(colors);
  const [showPasscode, setShowPasscode] = useState(false);

  const handlePasscodeChange = (newCode: string) => {
    onChangePasscode(newCode);
    if (newCode.length === 6) {
      setTimeout(() => {
        onLogin();
      }, 50);
    }
  };

  const otpDigits = useOtpDigits({
    otp: passcode,
    onChangeOtp: handlePasscodeChange,
    locked,
    autoFocus,
  });

  const renderDots = () => {
    return otpDigits.digits.map((digit, i) => {
      const isCurrent = i === otpDigits.currentIndex;
      const isFilled = digit !== "";
      const displayChar = showPasscode ? digit : (isFilled ? "•" : "");

      return (
        <TextInput
          key={i}
          ref={otpDigits.setBoxRef(i)}
          value={displayChar}
          onChangeText={(text) => otpDigits.handleChangeText(i, text)}
          onKeyPress={(e) => otpDigits.handleKeyPress(i, e.nativeEvent.key)}
          onFocus={() => otpDigits.handleFocus(i)}
          onBlur={() => otpDigits.handleBlur(i)}
          keyboardType="number-pad"
          selectTextOnFocus
          editable={!locked}
          accessibilityLabel={`Passcode digit ${i + 1} of 6`}
          style={[
            styles.dotBox,
            styles.otpBoxText,
            styles.otpBoxInput,
            themed.digitText,
            themed.getDotBoxStyle(isCurrent, error),
          ]}
        />
      );
    });
  };

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <Text style={[styles.title, themed.title]}>Enter 6-Digit Passcode</Text>
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() => {
            setShowPasscode((prev) => !prev);
          }}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          style={styles.eyeBtn}
          accessibilityRole="button"
          accessibilityLabel={showPasscode ? "Hide Passcode" : "Show Passcode"}
        >
          <Ionicons
            name={showPasscode ? "eye-off-outline" : "eye-outline"}
            size={22}
            color={colors.textSecondary || "#64748B"}
          />
        </TouchableOpacity>
      </View>

      <View style={styles.dotsRow}>{renderDots()}</View>

      <View style={styles.forgotRow}>
        <TouchableOpacity onPress={onForgotPasscode} activeOpacity={0.7} style={styles.forgotBtn}>
          <Text style={styles.forgotText}>
            Forgot Passcode?
          </Text>
        </TouchableOpacity>
      </View>

      <LockoutNotice kind="passcode" remainingSeconds={lockRemaining} />

      {error ? <Text style={[styles.error, themed.error]}>{error}</Text> : null}

      <PrimaryButton
        title="Login"
        onPress={onLogin}
        loading={loading}
        disabled={loading || locked || passcode.length !== 6}
        colorType="orange"
        style={styles.loginBtn}
      />

      {isBiometricEnabled && onBiometricLogin && (
        <TouchableOpacity
          onPress={onBiometricLogin}
          activeOpacity={0.75}
          style={[styles.biometricBtn, themed.biometricBtn]}
        >
          <Ionicons
            name={
              (biometricTypeLabel || "").toLowerCase().includes("face")
                ? "scan-outline"
                : "finger-print-outline"
            }
            size={20}
            color={colors.primary}
          />
          <Text style={[styles.biometricBtnText, themed.biometricBtnText]}>
            {`Login with ${biometricTypeLabel || "Biometrics"}`}
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

export default PasscodeLoginSection;

