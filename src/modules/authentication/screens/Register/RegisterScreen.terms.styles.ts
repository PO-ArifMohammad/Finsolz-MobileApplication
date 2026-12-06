/**
 * Screen: Create Profile / Register - Terms & Privacy Agreement Styles
 * Dedicated module styles matching the dual radio selection UI with zero inline styles.
 */

import { BrandColors, Spacing, Typography } from "@/shared/theme";

export const termsStyles = {
  termsContainer: {
    marginTop: Spacing.md,
    marginBottom: Spacing.xs,
  },
  termsRow: {
    flexDirection: "row" as const,
    alignItems: "flex-start" as const,
  },
  termsCheckbox: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: "#CBD5E1",
    alignItems: "center" as const,
    justifyContent: "center" as const,
    marginRight: 10,
    marginTop: 1,
    backgroundColor: BrandColors.WHITE,
  },
  termsCheckboxChecked: {
    borderColor: BrandColors.PRIMARY_ORANGE,
    backgroundColor: BrandColors.PRIMARY_ORANGE,
  },
  termsCheckboxError: {
    borderColor: "#EF4444",
  },
  termsRadio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: "#CBD5E1",
    alignItems: "center" as const,
    justifyContent: "center" as const,
    marginRight: 10,
    marginTop: 1,
    backgroundColor: BrandColors.WHITE,
  },
  termsRadioChecked: {
    borderColor: BrandColors.PRIMARY_ORANGE,
    backgroundColor: BrandColors.PRIMARY_ORANGE,
  },
  termsRadioError: {
    borderColor: "#EF4444",
  },
  termsText: {
    flex: 1,
    fontSize: Typography.fontSize.sm,
    lineHeight: 20,
    color: "#334155",
  },
  termsLink: {
    color: BrandColors.PRIMARY_ORANGE,
    fontWeight: Typography.fontWeight.semiBold,
  },
  termsErrorText: {
    fontSize: Typography.fontSize.xs + 0.5,
    color: "#DC2626",
    marginTop: 4,
    marginBottom: Spacing.xs,
    paddingHorizontal: 2,
  },
  screenContainer: {
    flex: 1,
    backgroundColor: BrandColors.BACKGROUND,
  },
  dropdownTextMuted: {
    color: BrandColors.TEXT_MUTED,
  },
  continueBtnDisabled: {
    opacity: 0.55,
  },
};
