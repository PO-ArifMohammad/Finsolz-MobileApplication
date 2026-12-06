import React, { useState } from "react";
import { View, Text, TouchableOpacity, ActivityIndicator, Alert } from "react-native";
import { useRouter } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useTheme } from "@/hooks/use-theme";
import { styles } from "@/styles/app/application/[id].styles";
import { useApplicationStore } from "@/store/applicationStore";
import { useAuthStore } from "@/store/authStore";
import type { Application } from "@/types/domain";
import { useServerPayments } from "@/modules/payments/hooks/useServerPayments";
import { findServerPayment } from "@/modules/payments/utils/serverPayments";
import { paymentService } from "@/modules/payments/services/paymentService";
import { OrderSummaryCard } from "@/components/screens/payment/OrderSummaryCard";
import { PaymentPayBar, PaymentSecurityNote } from "@/components/screens/payment/PaymentPayBar";

interface PaymentsTabProps {
  app: Application;
  isGstAmendment?: boolean;
  appliedDate?: string;
  onInitiatePayment?: (app: Application) => void;
}

/**
 * The Payments tab shows exactly what the manager's payment request holds (GET /api/v1/manager/payments/customer/{id}):
 * the same bill as the Complete Payment screen, with Pay on it. Until a request is sent there is nothing to show.
 */
export function PaymentsTab({ app }: PaymentsTabProps) {
  const router = useRouter();
  const colors = useTheme();
  const customer = useAuthStore((state) => state.customer);
  const payApplication = useApplicationStore((state) => state.payApplication);
  const server = useServerPayments();
  const [processing, setProcessing] = useState(false);

  const payment = server.payments ? findServerPayment(server.payments, app) : null;

  if (server.payments === null && !server.failed) {
    return (
      <View style={styles.card}>
        <ActivityIndicator size="small" color={colors.primary} />
      </View>
    );
  }

  if (server.payments === null) {
    return (
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Payments</Text>
        <Text style={styles.paymentNoticeText}>Your payments could not be loaded. Check your connection and try again.</Text>
        <TouchableOpacity activeOpacity={0.8} onPress={() => void server.reload()} style={styles.paymentActionBtn}>
          <Ionicons name="refresh" size={18} color="#FFFFFF" />
          <Text style={styles.paymentActionBtnText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (!payment) {
    return (
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Payments</Text>
        <View style={styles.paymentNoticeBanner}>
          <Ionicons name="receipt-outline" size={18} color={colors.textSecondary ?? colors.text} />
          <Text style={styles.paymentNoticeText}>No payments</Text>
        </View>
      </View>
    );
  }

  const pay = async () => {
    if (processing || payment.status === "PAID") return;
    setProcessing(true);
    try {
      // The server marks the request paid, and the manager's dashboard moves the application on by itself.
      await paymentService.markPaid(payment.assignedId);
      payApplication(app.id);
      await server.reload();
      router.push({ pathname: "/payment/success", params: { id: app.id } });
    } catch {
      Alert.alert("Payment not recorded", "We could not record your payment. Check your connection and try again.");
    } finally {
      setProcessing(false);
    }
  };

  return (
    <View>
      <OrderSummaryCard
        serviceId={app.serviceId}
        serviceName={app.serviceName}
        category={app.category}
        appId={app.id}
        businessName={app.formData?.businessName ?? customer?.name ?? "Finsolz Client"}
        professionalFee={payment.professionalFee}
        documentProcessingFee={payment.documentProcessingFee}
        subtotal={payment.subtotal}
        cgst={payment.cgstAmount}
        sgst={payment.sgstAmount}
        totalPayable={payment.totalAmount}
        colors={colors}
      />
      <PaymentSecurityNote colors={colors} />
      <PaymentPayBar
        alreadyPaid={payment.status === "PAID"}
        total={payment.totalAmount}
        processing={processing}
        onPay={pay}
        colors={colors}
        bottomInset={0}
      />
    </View>
  );
}
