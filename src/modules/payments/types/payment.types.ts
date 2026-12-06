export type PaymentMethodType = 'upi' | 'card' | 'netbanking' | 'wallet';

export interface PaymentTransaction {
  id: string;
  orderId: string;
  amount: number;
  status: 'PENDING' | 'SUCCESS' | 'FAILED';
  method: PaymentMethodType;
  date: string;
  serviceName: string;
  receiptUrl?: string;
}

export type ServerPaymentStatus = 'AWAITING_PAYMENT' | 'PAID' | 'FAILED' | 'CANCELLED' | 'REFUNDED';

/**
 * A payment request the customer's manager sent for one application (ServicePaymentController,
 * GET /api/manager/payments/customer/{customerId}). Amounts are rupees; the server works out the GST.
 */
export interface ServerPayment {
  assignedId: string;
  customerId: string;
  /** The application this payment is for: the backend id the application is known by. */
  applicationId: string;
  professionalFee: number;
  documentProcessingFee: number;
  subtotal: number;
  cgstAmount: number;
  sgstAmount: number;
  totalAmount: number;
  status: ServerPaymentStatus;
  assignedAt: string | null;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  paidAt?: string | null;
}

export interface RazorpayOrderResponse {
  assignedId: string;
  orderId: string;
  amount: number; // paise
  amountInRupees: number;
  currency: string;
  keyId: string;
  companyName: string;
  description: string;
  customerName: string;
  customerEmail: string;
  customerContact: string;
}

export interface VerifyRazorpayPaymentRequest {
  assignedId: string;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}
