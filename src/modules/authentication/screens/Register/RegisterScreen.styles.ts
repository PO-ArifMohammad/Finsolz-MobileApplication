/**
 * Screen: Create Profile / Register Styles
 * Module-owned styles.
 * Preserves all styling keys with zero functional regression.
 */

import { StyleSheet } from "react-native";
import { Spacing } from "@/shared/theme";
import { formStyles } from "./RegisterScreen.form.styles";
import { modalStyles } from "./RegisterScreen.modal.styles";
import { termsStyles } from "./RegisterScreen.terms.styles";

export { formStyles, modalStyles, termsStyles };

export const styles = StyleSheet.create({
  ...formStyles,
  validTickContainer: {
    justifyContent: "center",
    alignItems: "center",
    paddingRight: 2,
    marginLeft: Spacing.sm,
  },
  ...modalStyles,
  ...termsStyles,
});

export const createDynamicHeaderStyles = (
  height: number,
  paddingTop: number,
  paddingBottom: number
) =>
  StyleSheet.create({
    headerWrapper: {
      height,
    },
    headerContent: {
      paddingTop,
    },
    scrollPadding: {
      paddingBottom,
    },
  });

export default styles;
