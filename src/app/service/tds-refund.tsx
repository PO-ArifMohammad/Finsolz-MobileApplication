import React, { useEffect, useState } from "react";
import { useRouter } from "expo-router";
import { tdsDraftService } from "@/modules/itr/tds/services/tdsDraftService";
import { useApplicationStore } from "@/store/applicationStore";
import TdsRefundFormScreen from "@/modules/itr/tds/screens/TdsRefundFormScreen";

/**
 * TDS Refund Entry Route.
 * Directly renders TdsRefundFormScreen immediately (matching GST Filing)
 * with zero blank loading screen or intermediate spinners.
 * If an in-progress draft is at Review/Estimate step, resumes smoothly.
 */
export default function TdsRefundRoute() {
  const router = useRouter();
  const storeStep = useApplicationStore.getState().tdsDraft?.step;
  const isEstimateStep =
    storeStep === "ESTIMATE" || storeStep === "PAYMENT" || storeStep === "REVIEW";
  const [shouldRenderForm, setShouldRenderForm] = useState(!isEstimateStep);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const meta = await tdsDraftService.getDraftMetadata();
        if (cancelled) return;
        const effectiveStep = meta?.step || storeStep;
        if (
          effectiveStep === "ESTIMATE" ||
          effectiveStep === "PAYMENT" ||
          effectiveStep === "REVIEW"
        ) {
          router.replace("/service/tds-estimate" as any);
          return;
        }
      } catch {}
      if (!cancelled) {
        setShouldRenderForm(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [router, storeStep]);

  if (!shouldRenderForm) {
    return null;
  }

  return <TdsRefundFormScreen />;
}
