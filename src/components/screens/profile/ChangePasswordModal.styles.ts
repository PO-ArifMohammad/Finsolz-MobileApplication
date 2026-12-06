import { StyleSheet } from "react-native";
import { BorderRadius, BrandColors, Spacing, Typography } from "@/shared/theme";

export const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(5, 39, 80, 0.45)",
    justifyContent: "center",
    padding: Spacing.lg,
  },
  modalContainer: {
    borderRadius: 20,
    padding: Spacing.base,
    maxHeight: "90%",
    alignSelf: "center",
    width: "100%",
    maxWidth: 420,
  },
  bodyScroll: {
    paddingVertical: Spacing.xs,
  },
  helperText: {
    fontSize: Typography.fontSize.sm,
    lineHeight: 20,
    marginBottom: Spacing.base,
  },
  fieldGroup: {
    marginBottom: Spacing.base,
  },
  fieldLabel: {
    fontSize: Typography.fontSize.sm,
    fontWeight: Typography.fontWeight.semiBold,
    marginBottom: 8,
  },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 14,
    borderColor: "#E2E8F0",
    paddingHorizontal: 14,
    height: 50,
    backgroundColor: BrandColors.WHITE,
  },
  inputWrapFocused: {
    borderColor: BrandColors.PRIMARY_BLUE,
    backgroundColor: "#F8FAFC",
  },
  inputWrapError: {
    borderColor: "#DC2626",
  },
  textInput: {
    flex: 1,
    fontSize: Typography.fontSize.base,
    color: "#0F172A",
  },
  // iOS also applies letterSpacing to the placeholder, which spread out its dots, so only typed digits get it.
  textInputFilled: {
    letterSpacing: 3,
  },
  eyeButton: {
    padding: 6,
    marginLeft: 4,
  },
  errorText: {
    color: "#DC2626",
    fontSize: Typography.fontSize.xs,
    marginTop: 6,
  },
  buttonRow: {
    flexDirection: "row",
    gap: Spacing.sm,
    marginTop: Spacing.sm,
    marginBottom: Spacing.xs,
  },
  cancelBtn: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    alignItems: "center",
    justifyContent: "center",
  },
  cancelBtnText: {
    fontSize: Typography.fontSize.sm + 1,
    fontWeight: Typography.fontWeight.bold,
  },
  saveBtn: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    backgroundColor: BrandColors.PRIMARY_BLUE,
    alignItems: "center",
    justifyContent: "center",
  },
  saveBtnDisabled: {
    opacity: 0.65,
  },
  saveBtnText: {
    color: BrandColors.WHITE,
    fontSize: Typography.fontSize.sm + 1,
    fontWeight: Typography.fontWeight.bold,
  },
});
