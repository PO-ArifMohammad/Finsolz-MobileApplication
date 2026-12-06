import React from "react";
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Linking,
  Alert,
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { styles } from "./CustomerSupportModal.styles";
import { ProfileModalHeader } from "./ProfileModalHeader";

interface CustomerSupportModalProps {
  visible: boolean;
  onClose: () => void;
  colors: any;
}

const SUPPORT_PHONE = "+91 90308 91212";
const SUPPORT_PHONE_DIAL = "+919030891212";
const SUPPORT_EMAIL = "contact@taxedgefinsolutions.com";

export function CustomerSupportModal({
  visible,
  onClose,
  colors,
}: CustomerSupportModalProps) {
  const handleCall = async () => {
    try {
      const url = `tel:${SUPPORT_PHONE_DIAL}`;
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      } else {
        Alert.alert("Call Support", `Please dial ${SUPPORT_PHONE}`);
      }
    } catch {
      Alert.alert("Call Support", `Please dial ${SUPPORT_PHONE}`);
    }
  };

  const handleEmail = async () => {
    try {
      const url = `mailto:${SUPPORT_EMAIL}?subject=Support Request - Finsolz`;
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      } else {
        Alert.alert("Email Support", `Please email us at ${SUPPORT_EMAIL}`);
      }
    } catch {
      Alert.alert("Email Support", `Please email us at ${SUPPORT_EMAIL}`);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <View
          style={[
            styles.modalContainer,
            { backgroundColor: colors.backgroundElement },
          ]}
        >
          <ProfileModalHeader
            title="Customer Support"
            icon="headset"
            iconColor="#0891B2"
            iconBg="#E5F5F9"
            onClose={onClose}
            colors={colors}
          />

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.bodyScroll}
          >
            <Text style={[styles.introText, { color: colors.textSecondary }]}>
              Have questions regarding your GST, ITR, loan filings, or account? Our support team and dedicated Chartered Accountants are here to assist you.
            </Text>

            {/* Direct Contact Details */}
            <View
              style={[
                styles.card,
                {
                  backgroundColor: colors.background,
                  borderColor: colors.border,
                },
              ]}
            >
              <Text style={[styles.cardTitle, { color: colors.textSecondary }]}>
                Contact Channels
              </Text>

              {/* Phone */}
              <View style={styles.contactItem}>
                <View style={styles.contactInfo}>
                  <Text style={[styles.contactLabel, { color: colors.textSecondary }]}>
                    Helpline Number
                  </Text>
                  <Text style={[styles.contactValue, { color: colors.text }]}>
                    {SUPPORT_PHONE}
                  </Text>
                </View>
                <TouchableOpacity
                  style={[styles.actionBtn, { backgroundColor: colors.primary }]}
                  activeOpacity={0.8}
                  onPress={handleCall}
                >
                  <Ionicons name="call" size={14} color="#FFFFFF" />
                  <Text style={styles.actionBtnText}>Call</Text>
                </TouchableOpacity>
              </View>

              {/* Email */}
              <View style={[styles.contactItem, styles.contactItemBorder]}>
                <View style={styles.contactInfo}>
                  <Text style={[styles.contactLabel, { color: colors.textSecondary }]}>
                    Email Address
                  </Text>
                  <Text style={[styles.contactValue, { color: colors.text }]}>
                    {SUPPORT_EMAIL}
                  </Text>
                </View>
                <TouchableOpacity
                  style={[styles.actionBtn, { backgroundColor: "#0891B2" }]}
                  activeOpacity={0.8}
                  onPress={handleEmail}
                >
                  <Ionicons name="mail" size={14} color="#FFFFFF" />
                  <Text style={styles.actionBtnText}>Email</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Operating Hours */}
            <View
              style={[
                styles.card,
                {
                  backgroundColor: colors.background,
                  borderColor: colors.border,
                },
              ]}
            >
              <Text style={[styles.cardTitle, { color: colors.textSecondary }]}>
                Working Hours
              </Text>
              <View style={styles.hoursRow}>
                <Ionicons name="time-outline" size={16} color={colors.primary} />
                <Text style={[styles.hoursText, { color: colors.text }]}>
                  Monday to Saturday: 9:00 AM – 7:00 PM IST
                </Text>
              </View>
              <View style={styles.hoursRow}>
                <Ionicons name="calendar-outline" size={16} color={colors.textSecondary} />
                <Text style={[styles.hoursText, { color: colors.textSecondary }]}>
                  Sunday & National Holidays: Closed
                </Text>
              </View>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

export default CustomerSupportModal;
