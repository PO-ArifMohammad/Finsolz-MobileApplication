import React from "react";
import { View, Text, TouchableOpacity, Image, ScrollView } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTheme } from "@/hooks/use-theme";
import { useApplicationStore } from "@/store/applicationStore";
import { useServerPayments } from "@/modules/payments/hooks/useServerPayments";
import { applicationIdsOf, formatServerDateTime } from "@/modules/payments/utils/serverPayments";
import { useAuthStore } from "@/store/authStore";
import { HeaderGradientBackground } from "@/shared/components/HeaderGradientBackground/HeaderGradientBackground";
import { FocusAwareStatusBar } from "@/shared/components/FocusAwareStatusBar";
import { getServiceIconImage } from "@/utils/serviceImageUtils";
import { formatIndianCurrency } from "@/shared/formatters/currencyFormatter";
import {
  styles,
  getThemedCardStyle,
} from "@/styles/app/payment/success.styles";

export default function PaymentSuccessScreen() {
  const router = useRouter();
  const colors = useTheme();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();

  const applications = useApplicationStore((state) => state.applications);
  const customer = useAuthStore((state) => state.customer);

  const server = useServerPayments();
  const app = applications.find((a) => a.id === id);
  const payment = (server.payments ?? []).find(
    (p) =>
      p.status === "PAID" &&
      (p.applicationId === id || (app ? applicationIdsOf(app).includes(p.applicationId) : false))
  );

  const serviceName = app?.serviceName ?? "Tax & Compliance Service";
  const appId = app?.id ?? id ?? "N/A";
  const businessName =
    app?.formData?.businessName ?? customer?.name ?? "Finsolz Client";
  const serviceIcon = getServiceIconImage(
    app?.serviceId,
    serviceName,
    app?.category
  );

  const transactionId = payment?.razorpayPaymentId || payment?.razorpayOrderId || "";
  const formattedDateTime = formatServerDateTime(payment?.paidAt || payment?.assignedAt);

  const handleViewApplications = () => {
    router.replace("/(main)/applications");
  };

  const handleGoHome = () => {
    router.replace("/(main)/home");
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* ── Navy Gradient Header ── */}
      <View style={[styles.headerWrapper, { paddingTop: insets.top }]}>
        <HeaderGradientBackground />
        <FocusAwareStatusBar barStyle="light-content" backgroundColor="#061D3D" />
        <View style={styles.headerBar}>
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={handleGoHome}
            style={styles.headerBtn}
          >
            <Ionicons name="close" size={20} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Payment Receipt</Text>
          <View style={styles.headerPlaceholder} />
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Success Hero Card ── */}
        <View style={[styles.heroCard, getThemedCardStyle(colors)]}>
          <View style={styles.iconOuterRing}>
            <View style={styles.iconInnerCircle}>
              <Ionicons name="checkmark" size={32} color="#FFFFFF" />
            </View>
          </View>

          <Text style={styles.successTitle}>Payment Completed!</Text>
          <Text style={styles.successSubtitle}>{serviceName}</Text>
        </View>

        {/* ── Transaction Details & Receipt Card ── */}
        <View style={[styles.detailsCard, getThemedCardStyle(colors)]}>
          {/* Service Info Row */}
          <View style={styles.serviceRow}>
            <View style={styles.serviceImageContainer}>
              <Image
                source={serviceIcon}
                style={styles.serviceModuleImage}
                resizeMode="contain"
              />
            </View>
            <View style={styles.serviceInfo}>
              <Text style={styles.serviceName}>{serviceName}</Text>
              <Text style={styles.serviceMeta}>
                {businessName} • {appId}
              </Text>
            </View>
          </View>

          <View style={styles.divider} />

          {/* Breakdown items */}
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Payment Status</Text>
            <View style={styles.statusBadge}>
              <Text style={styles.statusBadgeText}>Completed</Text>
            </View>
          </View>

          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Amount Paid</Text>
            <Text style={styles.amountValue}>{formatIndianCurrency(payment?.totalAmount ?? 0)}</Text>
          </View>

          {transactionId ? (
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Transaction ID</Text>
              <Text style={styles.detailValue}>{transactionId}</Text>
            </View>
          ) : null}

          {formattedDateTime ? (
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Date</Text>
              <Text style={styles.detailValue}>{formattedDateTime}</Text>
            </View>
          ) : null}
        </View>

        {/* ── Next Steps Information Note ── */}
        <View style={styles.infoNotice}>
          <Ionicons name="shield-checkmark" size={18} color="#1E40AF" />
          <Text style={styles.infoNoticeText}>
            Our team has begun processing your application. You can monitor
            real-time verification and filing progress under My Applications.
          </Text>
        </View>

        {/* ── Navigation Actions ── */}
        <View style={styles.buttonContainer}>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={handleViewApplications}
            style={styles.primaryButton}
          >
            <Ionicons name="document-text-outline" size={18} color="#FFFFFF" />
            <Text style={styles.primaryButtonText}>View My Applications</Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={handleGoHome}
            style={styles.secondaryButton}
          >
            <Text style={styles.secondaryButtonText}>Back to Home</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}
