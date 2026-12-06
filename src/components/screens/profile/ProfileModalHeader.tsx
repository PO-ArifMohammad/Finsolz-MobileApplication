import React from "react";
import { View, Text, TouchableOpacity } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { styles } from "@/styles/app/(main)/profile.styles";

interface ProfileModalHeaderProps {
  title: string;
  icon: keyof typeof Ionicons.glyphMap;
  iconColor: string;
  iconBg: string;
  onClose: () => void;
  colors: any;
}

/**
 * Title row shared by the profile dialogs. The close button sits in this row, not on top of the content,
 * so it can never cover the first detail (it used to overlap the name and PAN once a profile was complete).
 */
export function ProfileModalHeader({ title, icon, iconColor, iconBg, onClose, colors }: ProfileModalHeaderProps) {
  return (
    <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
      <View style={[styles.modalHeaderIcon, { backgroundColor: iconBg }]}>
        <Ionicons name={icon} size={18} color={iconColor} />
      </View>
      <Text style={[styles.modalHeaderTitle, { color: colors.text }]} numberOfLines={1}>
        {title}
      </Text>
      <TouchableOpacity
        style={styles.modalHeaderClose}
        onPress={onClose}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel="Close"
      >
        <Ionicons name="close" size={22} color={colors.textSecondary} />
      </TouchableOpacity>
    </View>
  );
}

const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2000-11-23" -> "23 Nov 2000"; anything else is formatted to DD MMM YYYY or shown as is. */
export function formatProfileDate(value?: string | null): string {
  if (!value) return "Not provided";
  const clean = value.trim();
  if (!clean) return "Not provided";

  // If already in "DD MMM YYYY" or "D MMM YYYY" (e.g. "23 Nov 2000")
  if (/^\d{1,2}\s+[A-Za-z]{3}\s+\d{4}$/.test(clean)) return clean;

  // Check YYYY-MM-DD
  const ymdMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(clean);
  if (ymdMatch) {
    const y = Number(ymdMatch[1]);
    const m = Number(ymdMatch[2]) - 1;
    const d = Number(ymdMatch[3]);
    if (m >= 0 && m < 12) {
      return `${d} ${MONTHS_SHORT[m]} ${y}`;
    }
  }

  // Check DD-MM-YYYY
  const dmyMatch = /^(\d{1,2})-(\d{2})-(\d{4})$/.exec(clean);
  if (dmyMatch) {
    const d = Number(dmyMatch[1]);
    const m = Number(dmyMatch[2]) - 1;
    const y = Number(dmyMatch[3]);
    if (m >= 0 && m < 12) {
      return `${d} ${MONTHS_SHORT[m]} ${y}`;
    }
  }

  return clean;
}

/** "PROPRIETORSHIP" -> "Proprietorship", "PRIVATE_LIMITED" -> "Private Limited", "LLP" -> "LLP". */
export function formatProfileCode(value?: string | null): string {
  if (!value) return "";
  const upper = value.trim().toUpperCase();
  if (upper === "LLP") return "LLP";
  if (upper === "HUF") return "HUF";
  if (upper === "AOP_BOI" || upper === "AOP / BOI") return "AOP / BOI";
  if (upper === "NGO_TRUST" || upper === "NGO / TRUST") return "NGO / Trust";

  return /^[A-Z_ ]+$/i.test(value)
    ? value
        .toLowerCase()
        .split(/[_ ]+/)
        .filter(Boolean)
        .map((word) => {
          const wUpper = word.toUpperCase();
          if (wUpper === "LLP" || wUpper === "HUF" || wUpper === "KYC") return wUpper;
          return word.charAt(0).toUpperCase() + word.slice(1);
        })
        .join(" ")
    : value;
}
