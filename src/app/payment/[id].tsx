import React, { useState } from "react";
import { View, Text, TouchableOpacity, ScrollView, ActivityIndicator, Alert } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTheme } from "@/hooks/use-theme";
import { useApplicationStore } from "@/store/applicationStore";
import { useAuthStore } from "@/store/authStore";
import { HeaderGradientBackground } from "@/shared/components/HeaderGradientBackground/HeaderGradientBackground";
import { FocusAwareStatusBar } from "@/shared/components/FocusAwareStatusBar";
import { styles } from "@/styles/app/payment/[id].styles";
import { useServerPayments } from "@/modules/payments/hooks/useServerPayments";
import { findServerPayment } from "@/modules/payments/utils/serverPayments";
import { paymentService } from "@/modules/payments/services/paymentService";
import { OrderSummaryCard } from "@/components/screens/payment/OrderSummaryCard";
import {
  PaymentPayBar,
  PaymentSecurityNote,
} from "@/components/screens/payment/PaymentPayBar";
import {
  RazorpayCheckoutModal,
  type RazorpaySuccessData,
} from "@/components/screens/payment/RazorpayCheckoutModal";
import type { RazorpayOrderResponse } from "@/modules/payments/types/payment.types";

export default function PaymentScreen() {
  const router = useRouter();
  const colors = useTheme();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();

  const applications = useApplicationStore((state) => state.applications);
  const payApplication = useApplicationStore((state) => state.payApplication);
  const customer = useAuthStore((state) => state.customer);

  const app = applications.find((a) => a.id === id);
  const [processing, setProcessing] = useState(false);
  const [activeOrder, setActiveOrder] = useState<RazorpayOrderResponse | null>(null);
  const [showRazorpayModal, setShowRazorpayModal] = useState(false);

  // The payment request the manager sent for this application, matched by application id.
  const server = useServerPayments();
  const serverPayment = app && server.payments ? findServerPayment(server.payments, app) : null;

  // The bill is exactly what the manager's payment request holds; nothing is worked out on the phone.
  const subtotal = serverPayment?.subtotal ?? 0;
  const cgst = serverPayment?.cgstAmount ?? 0;
  const sgst = serverPayment?.sgstAmount ?? 0;
  const professionalFee = serverPayment?.professionalFee ?? 0;
  const documentProcessingFee = serverPayment?.documentProcessingFee ?? 0;
  const totalPayable = serverPayment?.totalAmount ?? 0;

  if (!app) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={[styles.headerWrapper, { paddingTop: insets.top }]}>
          <HeaderGradientBackground />
          <FocusAwareStatusBar barStyle="light-content" backgroundColor="#061D3D" />
          <View style={styles.headerBar}>
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => router.back()}
              style={styles.headerBtn}
            >
              <Ionicons name="arrow-back" size={20} color="#FFFFFF" />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>Complete Payment</Text>
            <View style={styles.headerPlaceholder} />
          </View>
        </View>

        <View style={styles.errorContent}>
          <Ionicons name="warning-outline" size={48} color={colors.error} />
          <Text style={[styles.errorText, { color: colors.text }]}>
            This payment could not be loaded.
          </Text>
        </View>
      </View>
    );
  }

  const businessName =
    app.formData?.businessName ?? customer?.name ?? "Finsolz Client";
  const alreadyPaid = serverPayment?.status === "PAID";

  // No bill until the manager sends the payment request; a failed load says so instead of showing an empty bill.
  const loadFailed = server.payments === null && server.failed;
  const notRequested = server.payments !== null && !serverPayment;
  const stillLoading = server.payments === null && !server.failed;

  const handlePay = async () => {
    if (!serverPayment || processing) return;
    setProcessing(true);
    try {
      // 1. Create a Razorpay Order on the backend
      const order = await paymentService.createRazorpayOrder(serverPayment.assignedId);
      if (!order || !order.orderId) {
        throw new Error("Unable to create payment order");
      }
      setActiveOrder(order);
      setShowRazorpayModal(true);
    } catch (err: any) {
      const msg = err?.response?.data?.message || err?.message || "Could not initialize payment with Razorpay. Please try again.";
      Alert.alert("Payment Initialization Failed", msg);
    } finally {
      setProcessing(false);
    }
  };

  const handlePaymentSuccess = async (data: RazorpaySuccessData) => {
    if (!serverPayment || !app) return;
    setShowRazorpayModal(false);
    setProcessing(true);
    try {
      // 2. Verify Razorpay signature on backend and transition payment to PAID
      await paymentService.verifyRazorpayPayment({
        assignedId: serverPayment.assignedId,
        razorpayOrderId: data.razorpayOrderId,
        razorpayPaymentId: data.razorpayPaymentId,
        razorpaySignature: data.razorpaySignature,
      });

      payApplication(app.id);
      await server.reload();
      router.push({
        pathname: "/payment/success",
        params: { id: app.id },
      });
    } catch (err: any) {
      const msg = err?.response?.data?.message || err?.message || "Payment could not be verified by the server. If amount was deducted, it will be credited back or updated shortly.";
      Alert.alert("Payment Verification Failed", msg);
    } finally {
      setProcessing(false);
    }
  };

  const handlePaymentDismiss = () => {
    setShowRazorpayModal(false);
    setProcessing(false);
  };

  const handlePaymentError = (errorMessage: string) => {
    setShowRazorpayModal(false);
    setProcessing(false);
    Alert.alert("Payment Incomplete", errorMessage);
  };

  if (stillLoading || notRequested || loadFailed) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={[styles.headerWrapper, { paddingTop: insets.top }]}>
          <HeaderGradientBackground />
          <FocusAwareStatusBar barStyle="light-content" backgroundColor="#061D3D" />
          <View style={styles.headerBar}>
            <TouchableOpacity activeOpacity={0.7} onPress={() => router.back()} style={styles.headerBtn}>
              <Ionicons name="arrow-back" size={20} color="#FFFFFF" />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>Complete Payment</Text>
            <View style={styles.headerPlaceholder} />
          </View>
        </View>
        <View style={styles.errorContent}>
          {stillLoading ? (
            <ActivityIndicator size="large" color={colors.primary} />
          ) : loadFailed ? (
            <>
              <Ionicons name="cloud-offline-outline" size={48} color={colors.error} />
              <Text style={[styles.errorText, { color: colors.text }]}>
                Your payment details could not be loaded. Check your connection and try again.
              </Text>
              <TouchableOpacity activeOpacity={0.8} onPress={() => void server.reload()} style={styles.headerBtn}>
                <Ionicons name="refresh" size={20} color="#FFFFFF" />
              </TouchableOpacity>
            </>
          ) : (
            <>
              <Ionicons name="time-outline" size={48} color={colors.textSecondary ?? colors.text} />
              <Text style={[styles.errorText, { color: colors.text }]}>
                Your CA manager has not sent the payment request for this application yet. You will be notified when it is ready.
              </Text>
            </>
          )}
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* ── Home-Themed Deep Navy Header ── */}
      <View style={[styles.headerWrapper, { paddingTop: insets.top }]}>
        <HeaderGradientBackground />
        <FocusAwareStatusBar barStyle="light-content" backgroundColor="#061D3D" />
        <View style={styles.headerBar}>
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => router.back()}
            style={styles.headerBtn}
          >
            <Ionicons name="arrow-back" size={20} color="#FFFFFF" />
          </TouchableOpacity>

          <Text style={styles.headerTitle}>Complete Payment</Text>

          {/* Symmetrical placeholder */}
          <View style={styles.headerPlaceholder} />
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Service Header & Payment Summary Card ── */}
        <OrderSummaryCard
          serviceId={app.serviceId}
          serviceName={app.serviceName}
          category={app.category}
          appId={app.id}
          businessName={businessName}
          professionalFee={professionalFee}
          documentProcessingFee={documentProcessingFee}
          subtotal={subtotal}
          cgst={cgst}
          sgst={sgst}
          totalPayable={totalPayable}
          colors={colors}
        />

        {/* ── Encrypted Connection Security Note ── */}
        <PaymentSecurityNote colors={colors} />
      </ScrollView>

      {/* ── Sticky Bottom Pay Bar ── */}
      <PaymentPayBar
        alreadyPaid={alreadyPaid}
        total={totalPayable}
        processing={processing}
        onPay={handlePay}
        colors={colors}
        bottomInset={insets.bottom}
      />

      {/* ── Razorpay Checkout Modal ── */}
      <RazorpayCheckoutModal
        visible={showRazorpayModal}
        order={activeOrder}
        onSuccess={handlePaymentSuccess}
        onDismiss={handlePaymentDismiss}
        onError={handlePaymentError}
      />
    </View>
  );
}
