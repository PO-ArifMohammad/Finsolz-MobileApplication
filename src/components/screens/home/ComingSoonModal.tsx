import React from "react";
import { Modal, Pressable, View, Text, TouchableOpacity } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { styles } from "./ComingSoonModal.styles";

export interface ComingSoonModalProps {
  serviceTitle: string | null;
  isDark?: boolean;
  onClose: () => void;
}

/** Informational modal shown when tapping a locked Coming Soon service card on the Home screen. */
export function ComingSoonModal({
  serviceTitle,
  isDark = false,
  onClose,
}: ComingSoonModalProps) {
  const visible = Boolean(serviceTitle);

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent={true}
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          style={[styles.modalCard, isDark && styles.modalCardDark]}
          onPress={(e) => e.stopPropagation()}
        >
          <View style={[styles.iconCircle, isDark && styles.iconCircleDark]}>
            <Ionicons name="lock-closed-outline" size={24} color="#EA580C" />
          </View>

          <Text style={[styles.title, isDark && styles.titleDark]}>
            {serviceTitle} — Coming Soon
          </Text>

          <Text style={[styles.message, isDark && styles.messageDark]}>
            We are working hard to bring this service to you. It will be available in an upcoming update.
          </Text>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={onClose}
            style={styles.gotItBtn}
            accessibilityRole="button"
            accessibilityLabel="Got It"
          >
            <Text style={styles.gotItBtnText}>Got It</Text>
          </TouchableOpacity>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

export default ComingSoonModal;
