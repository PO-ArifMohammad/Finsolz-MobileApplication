import React, { useState, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  Alert,
  BackHandler,
} from "react-native";
import { useRouter, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useTheme } from "@/hooks/use-theme";
import { useApplicationStore } from "@/store/applicationStore";
import { FocusAwareStatusBar } from "@/shared/components/FocusAwareStatusBar";
import { SCREEN_BOTTOM_PADDING } from "@/shared/components/ScreenLayout";
import {
  styles,
  getProfileScrollStyle,
  getKycPillStyle,
  getProfileHeroThemedStyle,
} from "./ProfileScreen.styles";
import { HeaderGradientBackground } from "@/shared/components/HeaderGradientBackground/HeaderGradientBackground";

import { useProfileManager } from "@/components/screens/profile/useProfileManager";
import { PersonalDetailsModal } from "@/components/screens/profile/PersonalDetailsModal";
import { ProfilePhotoModal } from "@/components/screens/profile/ProfilePhotoModal";
import { KycDetailsModal } from "@/components/screens/profile/KycDetailsModal";
import { CustomerSupportModal } from "@/components/screens/profile/CustomerSupportModal";
import { LegalPolicyModal } from "@/components/screens/profile/LegalPolicyModal";
import { ChangePasswordModal } from "@/components/screens/profile/ChangePasswordModal";
import { DeleteAccountModal } from "@/components/screens/profile/DeleteAccountModal";
import { formatProfileCode } from "@/components/screens/profile/ProfileModalHeader";
import { useAuthStore } from "@/store/authStore";
import { isPlaceholderCustomerName } from "@/modules/authentication/store/authStore.helpers";
import { SECTIONS, type MenuRow, type RowAction, type ProfileModalType } from "./profileSections.config";

export function ProfileScreen() {
  const colors = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const applications = useApplicationStore((state) => state.applications);

  const {
    customer,
    pickingPhoto,
    uploadingPhoto,
    showPhotoModal,
    photoError,
    photoSavedNotice,
    showKycModal,
    setShowKycModal,
    showPersonalModal,
    setShowPersonalModal,
    fetchingPersonal,
    personalDetails,
    isEditingPersonal,
    setIsEditingPersonal,
    savingPersonal,
    personalErrors,
    setPersonalErrors,
    personalForm,
    fetchPersonalDetails,
    updatePersonalField,
    handleSavePersonal,
    closePersonalModal,
    handleChangePhoto,
    closePhotoModal,
    takePhoto,
    pickFromLibrary,
    handleLogout,
  } = useProfileManager();
  const photoBusy = pickingPhoto || uploadingPhoto;

  const profileCompleted = useAuthStore((state) => state.profileCompleted);
  const isProfileComplete = Boolean(
    profileCompleted &&
    customer?.profileCompleted !== false &&
    customer?.name &&
    !isPlaceholderCustomerName(customer.name)
  );

  const [activeProfileModal, setActiveProfileModal] = useState<ProfileModalType | null>(null);

  // Home's "Need Help? Chat" card lands here with ?openSupport=... to show the support popup.
  const { openSupport } = useLocalSearchParams<{ openSupport?: string }>();
  React.useEffect(() => {
    if (openSupport) {
      setActiveProfileModal("support");
      router.setParams({ openSupport: undefined });
    }
  }, [openSupport, router]);

  const activePan = isProfileComplete ? personalDetails?.pan || customer?.pan : undefined;
  const activeAadhaar = isProfileComplete ? personalDetails?.aadhaar || customer?.aadhaar : undefined;
  const allDocuments = applications.flatMap((app) => app.documents);
  const hasUploaded = (keyword: string) =>
    allDocuments.some(
      (doc) => doc.name.toLowerCase().includes(keyword) && doc.status === "Uploaded"
    );
  const kycVerified = (hasUploaded("pan") && hasUploaded("aadhaar")) || Boolean(activePan && activeAadhaar);
  const kycPillStyle = getKycPillStyle(kycVerified, colors);

  const ACTION_HANDLERS: Record<string, (action: RowAction, label: string) => void> = {
    route: (act) => act.kind === "route" && router.push(act.href),
    modal: (act) => {
      if (act.kind === "modal") {
        if (act.modal === "kyc") {
          setShowKycModal(true);
        } else if (act.modal === "personal") {
          setShowPersonalModal(true);
          fetchPersonalDetails();
        } else {
          setActiveProfileModal(act.modal as ProfileModalType);
        }
      }
    },
    soon: (_, label) => Alert.alert(label, "This section isn't available yet."),
  };

  const runAction = (row: MenuRow) => {
    ACTION_HANDLERS[row.action.kind]?.(row.action, row.label);
  };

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

  return (
    <View style={[styles.container, { backgroundColor: colors.primaryDark }]}>
      <FocusAwareStatusBar barStyle="light-content" />

      {/* ── Fixed Navy Blue Header (Image 1 reference) ── */}
      <View
        style={[
          styles.hero,
          getProfileHeroThemedStyle(colors.primaryDark, insets.top),
        ]}
      >
        <HeaderGradientBackground />

        {/* Center: User Avatar */}
        <TouchableOpacity
          activeOpacity={0.85}
          disabled={photoBusy}
          onPress={handleChangePhoto}
          accessibilityRole="button"
          accessibilityLabel={customer?.avatarUri ? "Update profile photo" : "Upload profile photo"}
          style={styles.avatarWrap}
        >
          <View style={styles.avatarBg}>
            {customer?.avatarUri ? (
              <Image source={{ uri: customer.avatarUri }} style={styles.avatarImage} resizeMode="cover" />
            ) : (
              <Ionicons name="person" size={38} color="#FFFFFF" />
            )}
            {photoBusy ? (
              <View style={styles.avatarLoading}>
                <ActivityIndicator size="small" color="#FFFFFF" />
              </View>
            ) : null}
          </View>
          <View style={[styles.editBadge, { backgroundColor: colors.orange }]}>
            <Ionicons name={customer?.avatarUri ? "pencil" : "camera"} size={12} color="#FFFFFF" />
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.8}
          disabled={photoBusy}
          onPress={handleChangePhoto}
          style={styles.heroPhotoAction}
        >
          <Ionicons
            name={photoSavedNotice ? "checkmark-circle" : "camera-outline"}
            size={13}
            color={photoSavedNotice ? "#7BE0A8" : "#E0F2FE"}
          />
          <Text style={[styles.heroPhotoActionText, photoSavedNotice ? { color: "#7BE0A8" } : null]}>
            {uploadingPhoto
              ? "Uploading photo..."
              : photoSavedNotice
                ? "Photo updated"
                : customer?.avatarUri
                  ? "Change photo"
                  : "Upload photo"}
          </Text>
        </TouchableOpacity>

        {/* Name */}
        <Text style={styles.heroName}>
          {isProfileComplete
            ? (personalDetails?.name || customer?.name || "Customer Profile")
            : (customer?.mobile
              ? `User (+91 ${String(customer.mobile).replace(/\D/g, "").slice(-10)})`
              : "Finsolz Customer")}
        </Text>

        {/* Customer ID */}
        <Text style={styles.heroId}>
          {isProfileComplete
            ? `Customer ID: ${personalDetails?.custId || personalDetails?.customerId || customer?.customerId || "N/A"}`
            : (customer?.mobile
              ? `Customer ID: TX-${String(customer.mobile).replace(/\D/g, "").slice(-6)}`
              : "Profile setup pending")}
        </Text>

        {/* Pills */}
        <View style={styles.pillRow}>
          <View style={styles.pill}>
            <Text style={styles.pillText}>
              {isProfileComplete
                ? (formatProfileCode(personalDetails?.customerType || customer?.customerType) || "Individual")
                : "Profile Incomplete"}
            </Text>
          </View>
          <View style={[styles.pill, styles.pillOutline, { borderColor: kycPillStyle.borderColor }]}>
            <Text style={[styles.pillText, { color: kycPillStyle.color }]}>
              {kycVerified ? "KYC Verified ✓" : "KYC Pending"}
            </Text>
          </View>
        </View>

      </View>

      {/* ── Scrollable Body ── */}
      <ScrollView
        style={{ flex: 1, backgroundColor: colors.background }}
        contentContainerStyle={getProfileScrollStyle(SCREEN_BOTTOM_PADDING)}
        showsVerticalScrollIndicator={false}
      >
        {/* Incomplete Profile Action Banner */}
        {!isProfileComplete && (
          <View
            style={[
              styles.completeProfileBanner,
              { backgroundColor: colors.backgroundElement, borderColor: colors.orange },
            ]}
          >
            <View style={styles.bannerHeader}>
              <View style={[styles.bannerIconCircle, { backgroundColor: "#FEF0E6" }]}>
                <Ionicons name="person-add" size={20} color={colors.orange} />
              </View>
              <View style={styles.bannerHeaderText}>
                <Text style={[styles.bannerTitle, { color: colors.text }]}>Complete Your Profile</Text>
                <Text style={[styles.bannerSubtitle, { color: colors.textSecondary }]}>
                  Set up your personal and KYC details to unlock loans, GST, ITR, and financial services.
                </Text>
              </View>
            </View>
            <TouchableOpacity
              style={[styles.bannerBtn, { backgroundColor: colors.orange }]}
              activeOpacity={0.85}
              onPress={() => router.push("/(auth)/createprofile")}
            >
              <Text style={styles.bannerBtnText}>Complete Profile Now</Text>
              <Ionicons name="arrow-forward" size={16} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        )}

        {/* Menu Sections (Account, Settings, Customer Support) */}
        <View style={styles.menuArea}>
          {SECTIONS.map((section) => (
            <View key={section.title}>
              <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
                {section.title.toUpperCase()}
              </Text>

              <View
                style={[
                  styles.sectionCard,
                  { backgroundColor: colors.backgroundElement, borderColor: colors.border },
                ]}
              >
                {section.rows.map((row, index) => (
                  <TouchableOpacity
                    key={row.label}
                    activeOpacity={0.75}
                    onPress={() => runAction(row)}
                    style={[
                      styles.row,
                      index > 0 ? [styles.rowBorderTop, { borderTopColor: colors.border }] : null,
                    ]}
                  >
                    <View style={[styles.rowIcon, { backgroundColor: row.tintBg }]}>
                      <Ionicons name={row.icon} size={17} color={row.tint} />
                    </View>
                    <Text style={[styles.rowLabel, { color: colors.text }]}>{row.label}</Text>
                    <Ionicons name="chevron-forward" size={17} color={colors.textSecondary} />
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          ))}

          {/* Logout Button */}
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={handleLogout}
            style={[
              styles.logoutBtn,
              { borderColor: colors.error, backgroundColor: colors.backgroundElement },
            ]}
          >
            <Ionicons name="log-out-outline" size={19} color={colors.error} />
            <Text style={[styles.logoutText, { color: colors.error }]}>Logout</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Personal Information Modal */}
      <PersonalDetailsModal
        visible={showPersonalModal}
        onClose={closePersonalModal}
        colors={colors}
        fetchingPersonal={fetchingPersonal}
        isEditingPersonal={isEditingPersonal}
        setIsEditingPersonal={setIsEditingPersonal}
        savingPersonal={savingPersonal}
        personalDetails={personalDetails}
        customer={customer}
        personalForm={personalForm}
        personalErrors={personalErrors}
        updatePersonalField={updatePersonalField}
        handleSavePersonal={handleSavePersonal}
        onCancelEdit={() => {
          setIsEditingPersonal(false);
          setPersonalErrors({});
        }}
        isProfileComplete={isProfileComplete}
        onCompleteProfile={() => {
          closePersonalModal();
          router.push("/(auth)/createprofile");
        }}
      />

      {/* KYC Details Modal */}
      <KycDetailsModal
        visible={showKycModal}
        onClose={() => setShowKycModal(false)}
        colors={colors}
        activePan={activePan}
        activeAadhaar={activeAadhaar}
        kycVerified={kycVerified}
        isProfileComplete={isProfileComplete}
        onCompleteProfile={() => {
          setShowKycModal(false);
          router.push("/(auth)/createprofile");
        }}
      />

      {/* Customer Support Modal */}
      <CustomerSupportModal
        visible={activeProfileModal === "support"}
        onClose={() => setActiveProfileModal(null)}
        colors={colors}
      />

      {/* Legal Policies Modal (Terms, Privacy, Refund) */}
      <LegalPolicyModal
        visible={
          activeProfileModal === "terms" ||
          activeProfileModal === "privacy" ||
          activeProfileModal === "refund"
        }
        initialTab={
          activeProfileModal === "privacy"
            ? "privacy"
            : activeProfileModal === "refund"
              ? "refund"
              : "terms"
        }
        onClose={() => setActiveProfileModal(null)}
        colors={colors}
      />

      {/* Change Password Modal */}
      <ChangePasswordModal
        visible={activeProfileModal === "changePassword"}
        onClose={() => setActiveProfileModal(null)}
        colors={colors}
      />

      {/* Delete Account Modal */}
      <DeleteAccountModal
        visible={activeProfileModal === "deleteAccount"}
        onClose={() => setActiveProfileModal(null)}
        colors={colors}
      />

      {/* Profile Photo Modal */}
      <ProfilePhotoModal
        visible={showPhotoModal}
        onClose={closePhotoModal}
        colors={colors}
        avatarUri={customer?.avatarUri}
        busy={photoBusy}
        uploading={uploadingPhoto}
        photoError={photoError}
        onTakePhoto={takePhoto}
        onPickFromGallery={pickFromLibrary}
      />
    </View>
  );
}

export default ProfileScreen;
