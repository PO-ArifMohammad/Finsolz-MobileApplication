import React, { useState, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  BackHandler,
} from "react-native";
import { useRouter, useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { FocusAwareStatusBar } from "@/shared/components/FocusAwareStatusBar";
import { useTheme } from "@/hooks/use-theme";
import { useApplicationStore } from "@/store/applicationStore";
import { SCREEN_BOTTOM_PADDING } from "@/shared/components/ScreenLayout";
import { styles, getPaymentHeaderThemedStyle } from "./PaymentOverviewScreen.styles";
import { HeaderGradientBackground } from "@/shared/components/HeaderGradientBackground/HeaderGradientBackground";
import { getServiceIconImage } from "@/utils/serviceImageUtils";
import { Image } from "react-native";
import type { Application } from "@/types/domain";
import { useServerPayments } from "../hooks/useServerPayments";
import { applicationIdsOf, formatServerDateTime } from "../utils/serverPayments";
import type { ServerPayment } from "../types/payment.types";

/** One payment the customer still has to make: a payment request the manager sent, or (before any request loads) a local pending application. */
interface PendingItem {
  key: string;
  app: Application | undefined;
  /** The id the payment screen opens: the local application id when we have it, else the backend id. */
  appId: string;
  serviceName: string;
  amount: number;
  date: string;
}

export function PaymentOverviewScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const colors = useTheme();

  const applications = useApplicationStore((s) => s.applications);
  const loadApplications = useApplicationStore((s) => s.loadApplications);
  // The payment requests the manager sent, matched to applications by application id.
  const server = useServerPayments();

  useFocusEffect(
    useCallback(() => {
      const onBackPress = () => {
        router.replace("/(main)/home");
        return true;
      };

      const sub = BackHandler.addEventListener("hardwareBackPress", onBackPress);
      return () => sub.remove();
    }, [router])
  );

  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all([loadApplications(), server.reload()]);
    } catch {
      // ignore
    } finally {
      setRefreshing(false);
    }
  }, [loadApplications, server]);

  const matchApp = (payment: ServerPayment) => applications.find((app) => applicationIdsOf(app).includes(payment.applicationId));

  // What is due strictly comes from payment requests the manager sent from the backend
  const pendingItems: PendingItem[] = (server.payments ?? [])
    .filter((payment) => payment.status === "AWAITING_PAYMENT")
    .map((payment) => {
      const app = matchApp(payment);
      return {
        key: payment.assignedId,
        app,
        appId: app?.id ?? payment.applicationId,
        serviceName: app?.serviceName || "Service Application",
        amount: payment.totalAmount,
        date: formatServerDateTime(payment.assignedAt),
      };
    });

  // Completed payments strictly from confirmed PAID server payments (no local storage)
  const allPaidItems = (server.payments ?? [])
    .filter((payment) => payment.status === "PAID")
    .map((payment) => {
      const app = matchApp(payment);
      return {
        id: payment.assignedId,
        app,
        appId: app?.id ?? payment.applicationId,
        serviceName: app?.serviceName || "Service Application",
        amount: payment.totalAmount,
        date: formatServerDateTime(payment.paidAt || payment.assignedAt),
      };
    });

  const totalPaid = allPaidItems.reduce((sum, item) => sum + item.amount, 0);
  const pendingAmount = pendingItems.reduce((sum, item) => sum + item.amount, 0);
  const totalTransactions = allPaidItems.length + pendingItems.length;

  const handlePayNow = (item: PendingItem) => {
    router.push({
      pathname: `/payment/${item.appId}` as any,
    });
  };

  const handleOpenReceipt = (appId: string) => {
    router.push({ pathname: "/payment/success" as any, params: { id: appId } });
  };

  return (
    <View style={styles.container}>
      <FocusAwareStatusBar
        barStyle="light-content"
        backgroundColor={colors.primaryDark}
      />

      {/* ── Navy Curved Header Matching My Applications ── */}
      <View style={[styles.navyHeader, getPaymentHeaderThemedStyle(insets.top)]}>
        <HeaderGradientBackground />
        <View style={styles.headerTopRow}>
          <View style={styles.headerTitleWrap}>
            <Text style={styles.headerTitle}>Payments</Text>
            <Text style={styles.headerSubtitle}>
              View dues, payments and receipts in one place.
            </Text>
          </View>
        </View>

        {/* ── Payment Overview Card (Inside Navy Header) ── */}
        <View style={styles.overviewCardWrapper}>
          <View style={styles.overviewCard}>
            <View style={styles.overviewHeaderRow}>
              <View style={styles.overviewIconBox}>
                <Ionicons name="card" size={18} color="#0284C7" />
              </View>
              <Text style={styles.overviewTitle}>Payment Overview</Text>
            </View>

            <View style={styles.statsRow}>
              <View style={styles.statCol}>
                <Text style={styles.statLabel}>Total Paid</Text>
                <Text style={styles.statValue}>
                  ₹{totalPaid.toLocaleString("en-IN")}
                </Text>
              </View>

              <View style={[styles.statCol, styles.statColDivider]}>
                <Text style={styles.statLabel}>Pending</Text>
                <Text
                  style={[
                    styles.statValue,
                    pendingAmount > 0 ? styles.statValuePending : null,
                  ]}
                >
                  ₹{pendingAmount.toLocaleString("en-IN")}
                </Text>
              </View>

              <View style={[styles.statCol, styles.statColDivider]}>
                <Text style={styles.statLabel}>Transactions</Text>
                <Text style={styles.statValue}>{totalTransactions}</Text>
              </View>
            </View>
          </View>
        </View>
      </View>

      {/* Main Content */}
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: SCREEN_BOTTOM_PADDING },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
          />
        }
      >
        {/* 2. Dues Section: Pending Applications or "No payments yet" */}
        {pendingItems.length === 0 && allPaidItems.length === 0 ? (
          <View style={styles.emptyDuesCard}>
            <View style={styles.emptyDuesRow}>
              <View style={styles.receiptIconCircle}>
                <Ionicons name="receipt" size={24} color="#EA580C" />
              </View>
              <View style={styles.emptyDuesTextCol}>
                <Text style={styles.emptyDuesTitle}>No payments yet</Text>
                <TouchableOpacity
                  style={styles.exploreServicesBtn}
                  activeOpacity={0.8}
                  onPress={() => router.push("/(main)/home")}
                >
                  <Text style={styles.exploreServicesBtnText}>
                    Explore Services
                  </Text>
                  <Ionicons name="arrow-forward" size={14} color="#0B2545" />
                </TouchableOpacity>
              </View>
            </View>
          </View>
        ) : pendingItems.length > 0 ? (
          <View style={styles.pendingContainer}>
            <View style={styles.pendingSectionHeader}>
              <Text style={styles.sectionHeading}>Pending Payments</Text>
            </View>
            {pendingItems.map((item) => (
              <TouchableOpacity
                key={item.key}
                style={styles.pendingCard}
                activeOpacity={0.85}
                onPress={() => handlePayNow(item)}
              >
                <View style={styles.pendingCardHeader}>
                  <View style={styles.pendingTitleGroup}>
                    <Image
                      source={getServiceIconImage(item.app?.serviceId, item.app?.serviceName, item.app?.category)}
                      style={styles.pendingServiceIcon}
                      resizeMode="contain"
                    />
                    <Text style={styles.pendingServiceName} numberOfLines={1}>
                      {item.serviceName}
                    </Text>
                  </View>
                  <View style={styles.dueBadge}>
                    <Text style={styles.dueBadgeText}>Payment Due</Text>
                  </View>
                </View>

                <Text style={styles.pendingAppId}>
                  {item.date}
                </Text>

                <View style={styles.pendingCardFooter}>
                  <View>
                    <Text style={styles.pendingAmountLabel}>Amount Due</Text>
                    <Text style={styles.pendingAmountValue}>
                      ₹{item.amount.toLocaleString("en-IN")}
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={styles.payNowBtn}
                    activeOpacity={0.8}
                    onPress={() => handlePayNow(item)}
                  >
                    <Text style={styles.payNowBtnText}>Pay Now</Text>
                    <Ionicons name="arrow-forward" size={14} color="#FFFFFF" />
                  </TouchableOpacity>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        ) : null}

        {/* 3. Payment History Section */}
        {allPaidItems.length > 0 ? (
          <View style={styles.activitySection}>
            <Text style={styles.sectionHeading}>Payment History</Text>
            {allPaidItems.map((item) => (
              <TouchableOpacity
                key={item.id}
                style={styles.activityCard}
                activeOpacity={0.8}
                onPress={() => handleOpenReceipt(item.appId)}
              >
                <Image
                  source={getServiceIconImage(item.app?.serviceId, item.app?.serviceName, item.app?.category)}
                  style={styles.activityServiceIcon}
                  resizeMode="contain"
                />
                <View style={styles.activityLeft}>
                  <Text style={styles.activityTitle}>{item.serviceName}</Text>
                  <Text style={styles.activityDate}>
                    {item.date}
                  </Text>
                </View>
                <View style={styles.activityRight}>
                  <Text style={styles.activityAmount}>₹{item.amount.toLocaleString("en-IN")}</Text>
                  <Text style={styles.activityStatus}>Paid ✓</Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

export default PaymentOverviewScreen;
