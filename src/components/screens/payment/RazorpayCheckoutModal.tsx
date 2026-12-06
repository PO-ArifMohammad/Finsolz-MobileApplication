import React, { useMemo } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Platform,
  Linking,
} from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { RazorpayOrderResponse } from '@/modules/payments/types/payment.types';

export interface RazorpaySuccessData {
  razorpayPaymentId: string;
  razorpayOrderId: string;
  razorpaySignature: string;
}

interface RazorpayCheckoutModalProps {
  visible: boolean;
  order: RazorpayOrderResponse | null;
  onSuccess: (data: RazorpaySuccessData) => void;
  onDismiss: () => void;
  onError: (errorMessage: string) => void;
}

/** intent://pay?pa=... #Intent;scheme=upi;... -> upi://pay?pa=... */
function toUpiUrl(intentUrl: string): string {
  const scheme = /scheme=([a-z0-9.+-]+);/i.exec(intentUrl)?.[1] ?? 'upi';
  const body = intentUrl.replace(/^intent:\/\//i, '').replace(/#Intent;.*$/i, '');
  return `${scheme}://${body}`;
}

export function RazorpayCheckoutModal({
  visible,
  order,
  onSuccess,
  onDismiss,
  onError,
}: RazorpayCheckoutModalProps) {
  const insets = useSafeAreaInsets();

  const isSimulated = order?.orderId.startsWith('order_sim_');

  const checkoutHtml = useMemo(() => {
    if (!order) return '';

    return `
      <!DOCTYPE html>
      <html>
        <head>
          <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
          <style>
            body {
              margin: 0;
              padding: 0;
              background-color: #061D3D;
              display: flex;
              align-items: center;
              justify-content: center;
              height: 100vh;
              font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
              color: #ffffff;
            }
            .loader {
              text-align: center;
            }
            .spinner {
              border: 4px solid rgba(255, 255, 255, 0.2);
              width: 40px;
              height: 40px;
              border-radius: 50%;
              border-left-color: #F97316;
              animation: spin 1s linear infinite;
              margin: 0 auto 16px auto;
            }
            @keyframes spin {
              0% { transform: rotate(0deg); }
              100% { transform: rotate(360deg); }
            }
          </style>
          <script src="https://checkout.razorpay.com/v1/checkout.js"></script>
        </head>
        <body>
          <div class="loader">
            <div class="spinner"></div>
            <p>Connecting to Razorpay Secure Gateway...</p>
          </div>
          <script>
            function postToApp(data) {
              if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
                window.ReactNativeWebView.postMessage(JSON.stringify(data));
              }
            }

            var options = {
              key: "${order.keyId}",
              amount: "${order.amount}",
              currency: "${order.currency || 'INR'}",
              name: "${order.companyName || 'Finsolz'}",
              description: "${order.description || 'Application Fee'}",
              order_id: "${order.orderId}",
              prefill: {
                name: "${order.customerName || ''}",
                email: "${order.customerEmail || ''}",
                contact: "${order.customerContact || ''}"
              },
              theme: {
                color: "#061D3D"
              },
              handler: function(response) {
                postToApp({
                  status: 'SUCCESS',
                  data: {
                    razorpay_payment_id: response.razorpay_payment_id,
                    razorpay_order_id: response.razorpay_order_id,
                    razorpay_signature: response.razorpay_signature
                  }
                });
              },
              modal: {
                ondismiss: function() {
                  postToApp({ status: 'DISMISSED' });
                }
              }
            };

            try {
              var rzp = new Razorpay(options);
              rzp.on('payment.failed', function(resp) {
                postToApp({
                  status: 'FAILED',
                  error: (resp && resp.error && resp.error.description) || 'Payment failed'
                });
              });
              rzp.open();
            } catch (err) {
              postToApp({
                status: 'FAILED',
                error: err.message || 'Failed to initialize Razorpay'
              });
            }
          </script>
        </body>
      </html>
    `;
  }, [order]);

  /** UPI apps (GPay, PhonePe, Paytm...) open through upi:// or intent:// links: hand those to the phone. */
  const handleShouldStartLoad = (request: { url: string }) => {
    const url = request.url || '';
    if (/^(https?:|about:|data:|blob:|javascript:)/i.test(url)) return true;
    const target = /^intent:/i.test(url) ? toUpiUrl(url) : url;
    Linking.openURL(target).catch(() => onError('No UPI app found to complete this payment. Choose another payment method.'));
    return false;
  };

  const handleMessage = (event: WebViewMessageEvent) => {
    try {
      const payload = JSON.parse(event.nativeEvent.data);
      if (payload.status === 'SUCCESS' && payload.data) {
        onSuccess({
          razorpayPaymentId: payload.data.razorpay_payment_id,
          razorpayOrderId: payload.data.razorpay_order_id,
          razorpaySignature: payload.data.razorpay_signature,
        });
      } else if (payload.status === 'DISMISSED') {
        onDismiss();
      } else if (payload.status === 'FAILED') {
        onError(payload.error || 'Payment failed or cancelled.');
      }
    } catch {
      onError('Unexpected response from payment gateway.');
    }
  };

  const handleSimulatedSuccess = () => {
    if (!order) return;
    const now = Date.now();
    onSuccess({
      razorpayPaymentId: `pay_sim_${now}`,
      razorpayOrderId: order.orderId,
      razorpaySignature: `sig_sim_${now}`,
    });
  };

  if (!visible || !order) return null;

  return (
    <Modal visible={visible} animationType="slide" transparent={false} onRequestClose={onDismiss}>
      <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        {/* Modal Top Bar */}
        <View style={styles.topBar}>
          <TouchableOpacity activeOpacity={0.7} onPress={onDismiss} style={styles.closeBtn}>
            <Ionicons name="close" size={24} color="#0B2240" />
          </TouchableOpacity>
          <View style={styles.topTitleContainer}>
            <Text style={styles.topTitle}>{order.companyName || 'Finsolz'} Payment</Text>
            <Text style={styles.topSubtitle}>₹{order.amountInRupees.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</Text>
          </View>
          <View style={styles.topPlaceholder} />
        </View>

        {isSimulated ? (
          <View style={styles.simulatedContainer}>
            <View style={styles.simulatedCard}>
              <Ionicons name="card-outline" size={48} color="#F97316" />
              <Text style={styles.simulatedTitle}>Test Mode Simulator</Text>
              <Text style={styles.simulatedSubtitle}>
                Running with placeholder test keys. You can simulate completing this test payment.
              </Text>

              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Order ID:</Text>
                <Text style={styles.detailValue}>{order.orderId}</Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Amount:</Text>
                <Text style={styles.detailValue}>₹{order.amountInRupees.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</Text>
              </View>

              <TouchableOpacity
                activeOpacity={0.8}
                onPress={handleSimulatedSuccess}
                style={styles.simulateSuccessBtn}
              >
                <Ionicons name="checkmark-circle" size={20} color="#FFFFFF" style={{ marginRight: 8 }} />
                <Text style={styles.simulateSuccessBtnText}>Simulate Successful Payment</Text>
              </TouchableOpacity>

              <TouchableOpacity activeOpacity={0.8} onPress={onDismiss} style={styles.simulateCancelBtn}>
                <Text style={styles.simulateCancelBtnText}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <WebView
            originWhitelist={['*']}
            source={{ html: checkoutHtml }}
            onMessage={handleMessage}
            onShouldStartLoadWithRequest={handleShouldStartLoad}
            style={styles.webView}
            javaScriptEnabled={true}
            domStorageEnabled={true}
            startInLoadingState={true}
            renderLoading={() => (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color="#0B2240" />
                <Text style={styles.loadingText}>Opening Razorpay Checkout...</Text>
              </View>
            )}
          />
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  topBar: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F1F5F9',
  },
  topTitleContainer: {
    alignItems: 'center',
  },
  topTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0B2240',
  },
  topSubtitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#F97316',
    marginTop: 2,
  },
  topPlaceholder: {
    width: 36,
  },
  webView: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  loadingContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#64748B',
    fontWeight: '500',
  },
  simulatedContainer: {
    flex: 1,
    padding: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  simulatedCard: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  simulatedTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0B2240',
    marginTop: 12,
  },
  simulatedSubtitle: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 18,
    marginBottom: 20,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  detailLabel: {
    fontSize: 13,
    color: '#64748B',
    fontWeight: '500',
  },
  detailValue: {
    fontSize: 13,
    color: '#0B2240',
    fontWeight: '700',
  },
  simulateSuccessBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    backgroundColor: '#10B981',
    borderRadius: 10,
    paddingVertical: 14,
    marginTop: 24,
  },
  simulateSuccessBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 15,
  },
  simulateCancelBtn: {
    paddingVertical: 12,
    marginTop: 8,
  },
  simulateCancelBtnText: {
    color: '#64748B',
    fontWeight: '600',
    fontSize: 14,
  },
});
