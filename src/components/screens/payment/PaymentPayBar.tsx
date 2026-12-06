import React from "react";
import { View, Text, TouchableOpacity, ActivityIndicator } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { formatIndianCurrency } from "@/shared/formatters/currencyFormatter";
import {
  styles,
  getPayBarThemedStyle,
} from "@/styles/app/payment/[id].styles";
import type { useTheme } from "@/hooks/use-theme";

interface PaymentPayBarProps {
  alreadyPaid: boolean;
  total: number;
  processing: boolean;
  onPay: () => void;
  colors: ReturnType<typeof useTheme>;
  bottomInset: number;
}

export function PaymentPayBar({
  alreadyPaid,
  total = 0,
  processing,
  onPay,
  colors,
  bottomInset,
}: PaymentPayBarProps) {
  const getButtonTitle = () => {
    if (alreadyPaid) return "Already Paid";
    return `Pay Securely ${formatIndianCurrency(total)}`;
  };

  return (
    <View style={[styles.payBar, getPayBarThemedStyle(colors, bottomInset)]}>
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={onPay}
        disabled={alreadyPaid || processing}
        style={[styles.payButton, alreadyPaid ? { opacity: 0.6 } : null]}
      >
        {processing ? (
          <ActivityIndicator color="#FFFFFF" size="small" />
        ) : (
          <View style={styles.payBtnRow}>
            <Ionicons name="lock-closed" size={16} color="#FFFFFF" />
            <Text style={styles.payButtonText}>{getButtonTitle()}</Text>
          </View>
        )}
      </TouchableOpacity>
    </View>
  );
}

export function PaymentSecurityNote({
  colors,
}: {
  colors: ReturnType<typeof useTheme>;
}) {
  return (
    <View style={[styles.secureNote, { backgroundColor: "#FFF4EC" }]}>
      <Ionicons name="shield-checkmark" size={16} color={colors.orange} />
      <Text style={[styles.secureText, { color: colors.textSecondary }]}>
        Payments are processed over an encrypted connection. Finsolz never
        stores your card or UPI credentials.
      </Text>
    </View>
  );
}
