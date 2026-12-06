import { apiClient } from '../../../core/api/apiClient';
import type {
  ServerPayment,
  ServerPaymentStatus,
  RazorpayOrderResponse,
  VerifyRazorpayPaymentRequest,
} from '../types/payment.types';

const STATUSES: ReadonlySet<string> = new Set(['AWAITING_PAYMENT', 'PAID', 'FAILED', 'CANCELLED', 'REFUNDED']);

const asText = (value: unknown): string => (typeof value === 'string' || typeof value === 'number' ? String(value).trim() : '');
const asAmount = (value: unknown): number => {
  const amount = typeof value === 'number' ? value : Number(asText(value));
  return Number.isFinite(amount) ? amount : 0;
};

/** One payment from the server's reply; rows without an id or an application are skipped. */
export function toServerPayment(raw: unknown): ServerPayment | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const row = raw as Record<string, unknown>;
  const assignedId = asText(row.assignedId);
  const applicationId = asText(row.applicationId);
  if (!assignedId || !applicationId) return null;
  const status = asText(row.status).toUpperCase();
  return {
    assignedId,
    customerId: asText(row.customerId),
    applicationId,
    professionalFee: asAmount(row.professionalFee),
    documentProcessingFee: asAmount(row.documentProcessingFee),
    subtotal: asAmount(row.subtotal),
    cgstAmount: asAmount(row.cgstAmount),
    sgstAmount: asAmount(row.sgstAmount),
    totalAmount: asAmount(row.totalAmount),
    status: (STATUSES.has(status) ? status : 'AWAITING_PAYMENT') as ServerPaymentStatus,
    assignedAt: asText(row.assignedAt) || null,
    razorpayOrderId: asText(row.razorpayOrderId) || undefined,
    razorpayPaymentId: asText(row.razorpayPaymentId) || undefined,
    paidAt: asText(row.paidAt) || null,
  };
}

export const paymentService = {
  /**
   * Create Razorpay Order on backend for standard checkout.
   */
  createRazorpayOrder: async (assignedId: string): Promise<RazorpayOrderResponse> => {
    return await apiClient.post<RazorpayOrderResponse>('/api/manager/payments/razorpay/create-order', { assignedId });
  },

  /**
   * Verify Razorpay payment signature on backend and mark payment as PAID.
   */
  verifyRazorpayPayment: async (payload: VerifyRazorpayPaymentRequest): Promise<ServerPayment | null> => {
    const row = await apiClient.post<unknown>('/api/manager/payments/razorpay/verify-payment', payload);
    return toServerPayment(row);
  },

  /**
   * Backwards-compatible aliases
   */
  createOrder: async (amount: number, serviceId: string): Promise<{ orderId: string } | null> => {
    try {
      return await apiClient.post<{ orderId: string }>('/api/manager/payments/razorpay/create-order', { amount, serviceId });
    } catch {
      return null;
    }
  },

  verifyPayment: async (paymentDetails: any): Promise<boolean> => {
    try {
      await apiClient.post('/api/manager/payments/razorpay/verify-payment', paymentDetails);
      return true;
    } catch {
      return false;
    }
  },

  /**
   * Fallback direct mark paid endpoint.
   */
  markPaid: async (assignedId: string): Promise<ServerPayment | null> => {
    const row = await apiClient.post<unknown>(`/api/manager/payments/pay/${encodeURIComponent(assignedId)}`, {});
    return toServerPayment(row);
  },

  /**
   * GET /api/manager/payments/customer/{customerId}: every payment request sent for this customer's applications.
   */
  getCustomerPayments: async (customerId: string): Promise<ServerPayment[]> => {
    const rows = await apiClient.get<unknown>(`/api/manager/payments/customer/${encodeURIComponent(customerId)}`);
    return (Array.isArray(rows) ? rows : []).map(toServerPayment).filter((row): row is ServerPayment => row !== null);
  },
};

export default paymentService;
