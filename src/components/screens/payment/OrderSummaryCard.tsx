import React from "react";
import { View, Text, Image } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { formatIndianCurrency } from "@/shared/formatters/currencyFormatter";
import { getServiceIconImage } from "@/utils/serviceImageUtils";
import {
  styles,
  getThemedCardStyle,
} from "@/styles/app/payment/[id].styles";
import type { useTheme } from "@/hooks/use-theme";

export interface FeeRowItem {
  id: string;
  label: string;
  amount: number;
  isSubtotal?: boolean;
}

export interface OrderSummaryCardProps {
  serviceId?: string;
  serviceName: string;
  category?: string;
  appId: string;
  businessName: string;
  professionalFee?: number;
  documentProcessingFee?: number;
  subtotal?: number;
  cgst?: number;
  sgst?: number;
  totalPayable?: number;
  colors: ReturnType<typeof useTheme>;
}

export function OrderSummaryCard({
  serviceId,
  serviceName,
  category,
  appId,
  businessName,
  professionalFee = 0,
  documentProcessingFee = 0,
  subtotal = 0,
  cgst = 0,
  sgst = 0,
  totalPayable = 0,
  colors,
}: OrderSummaryCardProps) {
  const serviceIconSource = getServiceIconImage(serviceId, serviceName, category);

  const feeRows: FeeRowItem[] = [
    {
      id: "professional-fee",
      label: "Professional Fee",
      amount: professionalFee,
    },
    {
      id: "doc-processing-filing",
      label: "Document Processing & Filing",
      amount: documentProcessingFee,
    },
    {
      id: "subtotal",
      label: "Subtotal",
      amount: subtotal,
      isSubtotal: true,
    },
    {
      id: "cgst",
      label: "CGST @ 9%",
      amount: cgst,
    },
    {
      id: "sgst",
      label: "SGST @ 9%",
      amount: sgst,
    },
  ];

  const renderFeeRow = (item: FeeRowItem) => (
    <View key={item.id} style={styles.summaryRow}>
      <Text
        style={[
          styles.summaryLabel,
          item.isSubtotal ? styles.subtotalText : null,
          { color: colors.text },
        ]}
      >
        {item.label}
      </Text>
      <Text
        style={[
          styles.summaryValue,
          item.isSubtotal ? styles.subtotalText : null,
          { color: colors.text },
        ]}
      >
        {formatIndianCurrency(item.amount)}
      </Text>
    </View>
  );

  return (
    <View style={styles.summaryContainer}>
      {/* ── Top Standalone Service Card with Module Image Icon (Image 1) ── */}
      <View style={[styles.serviceBoxCard, getThemedCardStyle(colors)]}>
        <View style={styles.serviceImageContainer}>
          <Image
            source={serviceIconSource}
            style={styles.serviceModuleImage}
            resizeMode="contain"
          />
        </View>
        <View style={styles.serviceText}>
          <Text style={[styles.serviceName, { color: colors.text }]}>
            {serviceName}
          </Text>
          <Text style={[styles.serviceMeta, { color: colors.textSecondary }]}>
            {businessName} • {appId}
          </Text>
        </View>
      </View>

      {/* ── Payment Summary Card with Orange Underline (Image 1) ── */}
      <View style={[styles.card, getThemedCardStyle(colors)]}>
        <View style={styles.sectionTitleWithUnderline}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>
            Payment Summary
          </Text>
          <View style={styles.orangeUnderline} />
        </View>

        {/* Primary fee rows */}
        {feeRows.slice(0, 2).map(renderFeeRow)}

        <View style={[styles.divider, { backgroundColor: colors.border }]} />

        {/* Subtotal and taxes */}
        {feeRows.slice(2).map(renderFeeRow)}

        {/* Total Payable Banner */}
        <View style={styles.totalPayableBanner}>
          <View style={styles.totalPayableLabelGroup}>
            <Ionicons name="wallet-outline" size={20} color="#0F2C59" />
            <Text style={styles.totalPayableLabel}>Total Payable</Text>
          </View>
          <Text style={styles.totalPayableValue}>
            {formatIndianCurrency(totalPayable)}
          </Text>
        </View>
      </View>
    </View>
  );
}
