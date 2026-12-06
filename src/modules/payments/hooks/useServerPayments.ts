import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { logger } from '@/core/logging/logger';
import { useAuthStore } from '@/store/authStore';
import { paymentService } from '../services/paymentService';
import type { ServerPayment } from '../types/payment.types';

export interface ServerPayments {
  /** The customer's payment requests, or null until they have loaded (or when they could not be). */
  payments: ServerPayment[] | null;
  loading: boolean;
  /** True when the last load failed; any earlier result stays in `payments`. */
  failed: boolean;
  reload: () => Promise<void>;
}

/**
 * The payment requests the customer's manager has sent, from GET /api/manager/payments/customer/{customerId},
 * reloaded each time the screen comes into focus. Nothing is stored on the phone.
 */
export function useServerPayments(): ServerPayments {
  const customerId = useAuthStore((state) => state.customer?.customerId);
  const [payments, setPayments] = useState<ServerPayment[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const latest = useRef(0);

  const reload = useCallback(async () => {
    if (!customerId) return;
    const request = ++latest.current;
    setLoading(true);
    try {
      const result = await paymentService.getCustomerPayments(customerId);
      if (request === latest.current) {
        setPayments(result);
        setFailed(false);
      }
    } catch (error) {
      logger.warn('[payments] could not load the payment requests', { error });
      if (request === latest.current) setFailed(true);
    } finally {
      if (request === latest.current) setLoading(false);
    }
  }, [customerId]);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload])
  );

  return { payments, loading, failed, reload };
}

export default useServerPayments;
