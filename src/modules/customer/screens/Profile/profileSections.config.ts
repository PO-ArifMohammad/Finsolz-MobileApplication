import type { ComponentProps } from "react";
import type Ionicons from "@expo/vector-icons/Ionicons";

type IconName = ComponentProps<typeof Ionicons>["name"];

export type ProfileModalType =
  | "support"
  | "terms"
  | "privacy"
  | "refund"
  | "changePassword"
  | "deleteAccount";

export type RowAction =
  | { kind: "route"; href: any }
  | { kind: "modal"; modal: "personal" | "kyc" | ProfileModalType }
  | { kind: "soon" };

export interface MenuRow {
  label: string;
  icon: IconName;
  tint: string;
  tintBg: string;
  action: RowAction;
}

export interface MenuSection {
  title: string;
  rows: MenuRow[];
}

export const SECTIONS: MenuSection[] = [
  {
    title: "Account",
    rows: [
      {
        label: "Personal Information",
        icon: "person",
        tint: "#6D28D9",
        tintBg: "#F1ECFE",
        action: { kind: "modal", modal: "personal" },
      },
      {
        label: "KYC Details",
        icon: "card",
        tint: "#2563EB",
        tintBg: "#EAF1FE",
        action: { kind: "modal", modal: "kyc" },
      },
    ],
  },
  {
    title: "Customer Support",
    rows: [
      {
        label: "Customer Support",
        icon: "headset",
        tint: "#0891B2",
        tintBg: "#E5F5F9",
        action: { kind: "modal", modal: "support" },
      },
      {
        label: "Terms & Conditions",
        icon: "document-text",
        tint: "#475569",
        tintBg: "#EEF2F6",
        action: { kind: "modal", modal: "terms" },
      },
      {
        label: "Privacy Policy",
        icon: "shield-checkmark",
        tint: "#10B981",
        tintBg: "#ECFDF5",
        action: { kind: "modal", modal: "privacy" },
      },
      {
        label: "Refund & Cancellation Policy",
        icon: "receipt-outline",
        tint: "#D97706",
        tintBg: "#FEF3C7",
        action: { kind: "modal", modal: "refund" },
      },
    ],
  },
  {
    title: "Settings",
    rows: [
      {
        label: "Change Passcode",
        icon: "lock-closed",
        tint: "#2563EB",
        tintBg: "#EAF1FE",
        action: { kind: "modal", modal: "changePassword" },
      },
      {
        label: "Delete Account",
        icon: "trash-outline",
        tint: "#DC2626",
        tintBg: "#FDEBEB",
        action: { kind: "modal", modal: "deleteAccount" },
      },
    ],
  },
];
