import React, { useRef, useState } from "react";
import { View, Text, ScrollView, TouchableOpacity, TextInput, Animated, Image, Platform } from "react-native";
import type { WebViewMessageEvent } from "react-native-webview";
import { KeyboardAwareScrollView } from "@/shared/components/KeyboardAwareFormLayout";
import { FocusAwareStatusBar } from "@/shared/components/FocusAwareStatusBar";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { GstinInfoIcon } from "@/modules/gst/components/common";
import { useGstinVerification } from "@/shared/services/lookup/gstinLookup";
import { UniversalDraftModal } from "@/shared/components/UniversalDraftModal";
import { PdfViewerModal } from "@/shared/components/PdfViewerModal/PdfViewerModal";
import { PDF_VIEWER_BASE_URL, PDF_VIEWER_HTML } from "@/shared/components/PdfViewerModal/pdfViewerHtml";

import { useGstCertificateFlow } from "../../hooks/useGstCertificateFlow";
import {
  st,
  getTopBarStyle,
  getScaleTransformStyle,
} from "./GstCertificateScreen.styles";

interface InlineWebViewHandle {
  injectJavaScript: (script: string) => void;
}
type InlineWebViewComponent = React.ComponentType<
  Record<string, unknown> & { ref?: React.Ref<InlineWebViewHandle> }
>;

function getInlineWebView(): InlineWebViewComponent | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require("react-native-webview").WebView as InlineWebViewComponent;
  } catch {
    return null;
  }
}

export function GstCertificateScreen() {
  const insets = useSafeAreaInsets();
  const flow = useGstCertificateFlow();
  const { gstinVerifying, gstinVerified, gstinVerifyError } = useGstinVerification({
    gstin: flow.gstin,
  });
  const [isNavigating, setIsNavigating] = useState(false);
  const [showPdfModal, setShowPdfModal] = useState(false);
  const inlineWebViewRef = useRef<InlineWebViewHandle>(null);
  const InlineWebView = Platform.OS !== "web" ? getInlineWebView() : null;

  const getButtonText = () =>
    flow.isProcessing ? "SUBMITTING REQUEST..." : "CONTINUE";

  const handleTrackPress = () => {
    if (isNavigating) return;
    setIsNavigating(true);
    flow.handleTrackApplication();
  };

  return (
    <View style={st.root}>
      <FocusAwareStatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />

      {/* Top Header */}
      <View style={[st.topBar, getTopBarStyle(insets.top)]}>
        {!flow.isCompleted ? (
          <TouchableOpacity
            style={st.backBtn}
            activeOpacity={0.7}
            onPress={() => flow.router.back()}
          >
            <Ionicons name="chevron-back" size={24} color="#0F172A" />
          </TouchableOpacity>
        ) : (
          <View style={st.headerPlaceholder} />
        )}
        <Text style={st.headerTitle}>GST Certificate (REG-06)</Text>
        <View style={st.headerPlaceholder} />
      </View>

      {!flow.isCompleted ? (
        <KeyboardAwareScrollView
          contentContainerStyle={st.inputScroll}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Hero Banner */}
          <View style={st.heroContainer}>
            <View style={st.heroLeft}>
              <Text style={st.heroKicker}>OFFICIAL GOVERNMENT COPY</Text>
              <Text style={st.heroTitle}>Download GST Registration Certificate</Text>
              <Text style={st.heroSub}>
                Form GST REG-06 issued under Goods and Services Tax Act, 2017.
              </Text>
            </View>
            <View style={st.heroGraphicWrap}>
              <View style={st.heroGlowCircle} />
              <View style={st.heroDoc}>
                <View style={st.heroDocHeader} />
                <Text style={st.heroDocGst}>GST</Text>
                <View style={st.heroDocLine} />
                <View style={st.heroDocLineShort} />
              </View>
              <View style={st.heroDownloadCircle}>
                <Ionicons name="arrow-down" size={14} color="#FFFFFF" />
              </View>
            </View>
          </View>

          {/* GSTIN Input Card */}
          <View style={st.card}>
            <View style={st.cardHeaderRow}>
              <View style={st.cardIconBox}>
                <Ionicons name="barcode-outline" size={18} color="#1E5EFF" />
              </View>
              <View style={st.labelWithIcon}>
                <Text style={st.cardLabel}>
                  GSTIN Number <Text style={st.star}>*</Text>
                </Text>
                <GstinInfoIcon />
              </View>
            </View>
            <View style={st.inputWrapper}>
              <TextInput
                style={[
                  st.input,
                  gstinVerified && !gstinVerifying && !gstinVerifyError && !flow.gstinError
                    ? st.inputWithRightIcon
                    : null,
                  flow.isFocused && st.inputFocused,
                  (Boolean(flow.gstinError) || Boolean(gstinVerifyError)) && st.inputError,
                ]}
                placeholder="Enter your GSTIN number"
                placeholderTextColor="#94A3B8"
                value={flow.gstin}
                onChangeText={flow.handleGstinChange}
                autoCapitalize="characters"
                maxLength={15}
                onFocus={() => flow.setIsFocused(true)}
                onBlur={flow.handleGstinBlur}
              />
              {gstinVerified && !gstinVerifying && !gstinVerifyError && !flow.gstinError ? (
                <View style={st.rightIconContainer} pointerEvents="none">
                  <Ionicons name="checkmark-circle" size={20} color="#16A34A" />
                </View>
              ) : null}
            </View>
            {gstinVerifying ? (
              <Text style={st.hintText}>Verifying GSTIN...</Text>
            ) : Boolean(flow.gstinError) || Boolean(gstinVerifyError) ? (
              <Text style={st.errorText}>{flow.gstinError || gstinVerifyError}</Text>
            ) : null}
            <Text style={st.helperText}>Enter 15-character GSTIN for certificate download</Text>
          </View>

          {/* Purpose Selector */}
          <View style={st.card}>
            <View style={st.cardHeaderRow}>
              <View style={st.cardIconBox}>
                <Ionicons name="options-outline" size={18} color="#1E5EFF" />
              </View>
              <Text style={st.cardLabel}>
                Request Purpose <Text style={st.star}>*</Text>
              </Text>
            </View>
            <View style={st.selectedOptionBox}>
              <Text style={st.selectedOptionText}>{flow.requestType}</Text>
              <Ionicons name="checkmark-circle" size={20} color="#FF7A00" />
            </View>
            {Boolean(flow.error) && <Text style={st.errorText}>{flow.error}</Text>}
          </View>

          {/* Dispatch Channel */}
          <View style={st.card}>
            <View style={st.contactHeaderRow}>
              <View style={st.cardHeaderRow}>
                <View style={st.cardIconBox}>
                  <Ionicons name="shield-checkmark-outline" size={18} color="#1E5EFF" />
                </View>
                <Text style={st.cardLabel}>Verified Delivery Channel</Text>
              </View>
            </View>
            <Text style={st.contactPhone}>{flow.registeredMobile}</Text>
            <Text style={st.contactEmail}>{flow.registeredEmail}</Text>
            <Text style={st.contactSubText}>
              A notification will also be sent to your registered contact upon download.
            </Text>
          </View>

          {/* Continue CTA Button */}
          <Animated.View style={getScaleTransformStyle(flow.btnScale)}>
            <TouchableOpacity
              style={[st.orangeCta, flow.isProcessing && st.orangeCtaDisabled]}
              activeOpacity={0.9}
              onPress={() => {
                if (gstinVerifying || gstinVerifyError) return;
                flow.handleGenerateCertificate();
              }}
              disabled={flow.isProcessing || gstinVerifying}
            >
              <Text style={st.orangeCtaText}>{getButtonText()}</Text>
              <Ionicons name="arrow-forward" size={18} color="#FFF" style={st.iconMarginRight6} />
            </TouchableOpacity>
          </Animated.View>
        </KeyboardAwareScrollView>
      ) : (
        /* Fetched GST Certificate Ready View */
        <View style={st.verificationContainer}>
          <ScrollView
            contentContainerStyle={st.verificationScroll}
            showsVerticalScrollIndicator={false}
          >
            <View style={st.illustrationContainer}>
              <View style={st.illustrationOuterGlow}>
                <View style={st.illustrationMidRing}>
                  <View style={st.illustrationCoreBadge}>
                    <Ionicons name="shield-checkmark" size={36} color="#FFFFFF" />
                  </View>
                </View>
              </View>
              <View style={st.illustrationOrangePill}>
                <Ionicons name="checkmark" size={18} color="#FFFFFF" />
              </View>
            </View>

            <View style={st.textBlock}>
              <Text style={st.screenHeading}>GST Certificate Ready</Text>
              <Text style={st.screenDescription}>
                Your uploaded GST Registration Certificate has been fetched from the server.
              </Text>
            </View>

            {flow.fetchedCertificate ? (
              <View style={st.fetchedMetaCard}>
                <View style={st.fetchedMetaRow}>
                  <Text style={st.fetchedMetaLabel}>Certificate ID</Text>
                  <Text style={st.fetchedMetaValue}>{flow.fetchedCertificate.certificateId}</Text>
                </View>
                <View style={st.fetchedMetaRow}>
                  <Text style={st.fetchedMetaLabel}>Application ID</Text>
                  <Text style={st.fetchedMetaValue}>
                    {flow.fetchedCertificate.applicationId || flow.createdApplicationId}
                  </Text>
                </View>
                <View style={st.fetchedMetaRow}>
                  <Text style={st.fetchedMetaLabel}>GST Number</Text>
                  <Text style={st.fetchedMetaValue}>
                    {flow.fetchedCertificate.gstNumber || flow.gstin}
                  </Text>
                </View>
              </View>
            ) : null}

            <View style={st.certificateCardWrapper}>
              <View style={st.certificateOuterCard}>
                {flow.isImagePreview && flow.certificatePdfUri ? (
                  <Image
                    source={{ uri: flow.certificatePdfUri }}
                    style={st.certificateInnerImage}
                    resizeMode="contain"
                  />
                ) : flow.certificatePdfUri ? (
                  <View style={st.pdfPreviewContainer}>
                    {InlineWebView && flow.certificateBase64 ? (
                      <InlineWebView
                        ref={inlineWebViewRef}
                        originWhitelist={["*"]}
                        source={{ html: PDF_VIEWER_HTML, baseUrl: PDF_VIEWER_BASE_URL }}
                        style={st.pdfWebView}
                        javaScriptEnabled
                        domStorageEnabled
                        nestedScrollEnabled
                        onMessage={(event: WebViewMessageEvent) => {
                          try {
                            const msg = JSON.parse(event.nativeEvent.data);
                            if (msg.type === "ready" && flow.certificateBase64) {
                              inlineWebViewRef.current?.injectJavaScript(
                                `window.loadPdf && window.loadPdf(${JSON.stringify(flow.certificateBase64)}); true;`
                              );
                            }
                          } catch {
                            // Ignore malformed messages
                          }
                        }}
                      />
                    ) : (
                      <TouchableOpacity
                        style={st.pdfFallbackBox}
                        activeOpacity={0.85}
                        onPress={() => setShowPdfModal(true)}
                      >
                        <Ionicons name="document-text-outline" size={44} color="#1E5EFF" />
                        <Text style={st.pdfFallbackTitle}>{flow.generatedFileName || "GST Certificate (PDF)"}</Text>
                        <Text style={st.pdfFallbackSub}>Tap to view full document</Text>
                      </TouchableOpacity>
                    )}
                    <TouchableOpacity
                      style={st.pdfExpandBtn}
                      activeOpacity={0.85}
                      onPress={() => setShowPdfModal(true)}
                    >
                      <Ionicons name="expand-outline" size={14} color="#FFFFFF" />
                      <Text style={st.pdfExpandBtnText}>View Full Screen</Text>
                    </TouchableOpacity>
                  </View>
                ) : null}
              </View>
            </View>
          </ScrollView>

          <View
            style={[
              st.bottomBarWrapper,
              { paddingBottom: Math.max(insets.bottom, 16) + 8 },
            ]}
          >
            {flow.certificatePdfUri ? (
              <TouchableOpacity
                style={st.trackAppBtn}
                activeOpacity={0.88}
                onPress={() =>
                  flow.downloadAndSharePdf(
                    flow.certificatePdfUri!,
                    flow.generatedFileName,
                    flow.fetchedMimeType
                  )
                }
              >
                <Ionicons name="download-outline" size={19} color="#FFFFFF" style={st.iconMarginRight8} />
                <Text style={st.trackAppBtnText}>Download Certificate</Text>
              </TouchableOpacity>
            ) : null}
            <TouchableOpacity
              style={[st.secondaryActionBtn, isNavigating && st.trackAppBtnDisabled]}
              activeOpacity={0.88}
              onPress={handleTrackPress}
              disabled={isNavigating}
            >
              <Text style={st.secondaryActionBtnText}>Track Application</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      <PdfViewerModal
        visible={showPdfModal}
        fileUri={flow.certificatePdfUri || undefined}
        fileName={flow.generatedFileName}
        title="GST Registration Certificate"
        onClose={() => setShowPdfModal(false)}
        allowShare
      />

      <UniversalDraftModal
        visible={flow.draftGuard.showDraftModal}
        title="Save Certificate Draft?"
        message="You have unsaved changes in your certificate request. Save your progress so you can resume anytime."
        saveButtonText="Save as Draft & Exit"
        discardButtonText="Discard & Exit"
        cancelButtonText="Keep Editing"
        onSaveAndExit={flow.draftGuard.handleSaveAndExit}
        onDiscardAndExit={flow.draftGuard.handleDiscardAndExit}
        onCancel={flow.draftGuard.handleCancel}
      />
    </View>
  );
}

export default GstCertificateScreen;
