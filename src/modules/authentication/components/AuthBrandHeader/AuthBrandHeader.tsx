import React from "react";
import { View, Text, Image, type StyleProp, type TextStyle } from "react-native";
import { styles } from "./AuthBrandHeader.styles";

interface AuthBrandHeaderProps {
  /** Theme-dependent text colours from the screen. */
  titleStyle?: StyleProp<TextStyle>;
  subtitleStyle?: StyleProp<TextStyle>;
}

/** Finsolz logo and wordmark at the top of the authentication screen. */
export function AuthBrandHeader(_props: AuthBrandHeaderProps) {
  return (
    <View style={styles.header}>
      <Image
        source={require("../../../../../assets/images/logo.png")}
        style={styles.logo}
        resizeMode="contain"
      />
      <View style={styles.brandTitleRow}>
        <Text style={styles.brandTitleFin}>Fin</Text>
        <Text style={styles.brandTitleSolz}>solz</Text>
      </View>
      <View style={styles.taglineRow}>
        <View style={styles.taglineDash} />
        <Text style={styles.brandTagline}>Simplifying Your Fin Journey</Text>
        <View style={styles.taglineDash} />
      </View>
    </View>
  );
}

export default AuthBrandHeader;
