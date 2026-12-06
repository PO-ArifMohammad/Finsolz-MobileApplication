import React, { useEffect } from "react";
import { BackHandler, ScrollView, Text, TouchableOpacity, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { BrandColors } from "@/shared/theme";
import { FocusAwareStatusBar } from "@/shared/components/FocusAwareStatusBar";
import {
  styles,
  getHeaderBarStyle,
  getContentBottomStyle,
} from "./IdeaSubmittedScreen.styles";

interface IdeaSubmittedScreenProps {
  applicationId: string | null;
  serviceName?: string;
  onGoHome: () => void;
  onTrackApplications?: () => void;
  onContactSupport?: () => void;
}

export const IdeaSubmittedScreen: React.FC<IdeaSubmittedScreenProps> = ({
  applicationId,
  serviceName = "Business",
  onGoHome,
  onTrackApplications,
  onContactSupport,
}) => {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const handleGoHome = () => {
    if (onGoHome) {
      onGoHome();
    } else {
      router.replace("/(main)/home");
    }
  };

  const handleTrackApplications = () => {
    if (onTrackApplications) {
      onTrackApplications();
    } else if (applicationId && applicationId.trim()) {
      router.push(`/application/${encodeURIComponent(applicationId.trim())}` as any);
    } else {
      router.replace("/(main)/applications");
    }
  };

  const handleContactSupport = () => {
    if (onContactSupport) {
      onContactSupport();
    } else {
      router.push("/chat/support");
    }
  };

  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      handleGoHome();
      return true;
    });
    return () => sub.remove();
  }, [handleGoHome]);

  const todayStr = new Date().toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  const headerInset = getHeaderBarStyle(insets.top);
  const contentInset = getContentBottomStyle(insets.bottom);

  return (
    <View style={styles.container}>
      <FocusAwareStatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />

      {/* Top Header Bar matching GST Application Status */}
      <View style={[styles.headerBar, headerInset]}>
        <View style={styles.headerSpacer} />
        <Text style={styles.headerTitle}>Application Status</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[styles.content, contentInset]}
        showsVerticalScrollIndicator={false}
      >
        {/* Success Celebration Banner */}
        <View style={styles.successBanner}>
          <View style={styles.successIconCircle}>
            <Ionicons name="checkmark" size={24} color="#FFFFFF" />
          </View>
          <View style={styles.successTextContainer}>
            <Text style={styles.successTitle}>Application Submitted!</Text>
            <Text style={styles.successSubtitle}>
              Your {serviceName} application has been successfully filed with Finsolz.
            </Text>
          </View>
        </View>

        {/* Hero Application Status Card */}
        <View style={styles.heroCard}>
          <View style={styles.heroTopRow}>
            <Text style={styles.heroAppIdLabel}>APPLICATION ID</Text>
            <View style={styles.statusBadge}>
              <Text style={styles.statusBadgeText}>Under Verification</Text>
            </View>
          </View>

          <Text
            style={styles.heroAppIdValue}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.75}
          >
            {applicationId || "Under Assignment"}
          </Text>

          <View style={styles.heroDivider} />

          <View style={styles.heroRow}>
            <Text style={styles.rowLabel}>Service</Text>
            <Text style={styles.rowValue} numberOfLines={1}>
              {serviceName}
            </Text>
          </View>

          <View style={styles.heroDivider} />

          <View style={styles.heroRow}>
            <Text style={styles.rowLabel}>Applied On</Text>
            <Text style={styles.rowValue}>{todayStr}</Text>
          </View>

          <View style={styles.heroDivider} />

          <View style={styles.heroRow}>
            <Text style={styles.rowLabel}>Est. Review</Text>
            <Text style={styles.rowValue}>1-2 Business Days</Text>
          </View>
        </View>

        {/* Navigation & Action Buttons */}
        <View style={styles.actionButtonsCol}>
          <TouchableOpacity
            style={styles.primaryHomeBtn}
            activeOpacity={0.85}
            onPress={handleGoHome}
            accessibilityRole="button"
            accessibilityLabel="Go to Home Dashboard"
          >
            <Ionicons name="home" size={19} color="#FFFFFF" />
            <Text style={styles.primaryHomeBtnText}>Go to Home Dashboard</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondaryAppBtn}
            activeOpacity={0.8}
            onPress={handleTrackApplications}
            accessibilityRole="button"
            accessibilityLabel="Track My Applications"
          >
            <Ionicons name="folder-outline" size={19} color={BrandColors.PRIMARY_BLUE} />
            <Text style={styles.secondaryAppBtnText}>Track My Applications</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.contactSupportBtn}
            activeOpacity={0.8}
            onPress={handleContactSupport}
            accessibilityRole="button"
            accessibilityLabel="Contact Support / CA"
          >
            <Ionicons name="chatbubble-outline" size={18} color="#64748B" />
            <Text style={styles.contactSupportBtnText}>Contact Support / CA</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
};

export default IdeaSubmittedScreen;
