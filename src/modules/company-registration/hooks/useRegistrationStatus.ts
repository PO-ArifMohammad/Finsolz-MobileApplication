import { useState, useEffect } from "react";
import { companyRegistrationV1Api } from "../services/companyRegistrationV1Api";
import { toNumericBackendId } from "../services/companyRegistrationV1Mappers";

export function useRegistrationStatus(applicationId?: string) {
  const [status, setStatus] = useState<string>("In Process");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!applicationId) return;
    let isCancelled = false;
    setLoading(true);

    const loadStatus = async () => {
      try {
        let numericId = toNumericBackendId(applicationId);
        if (!numericId) {
          const all = await companyRegistrationV1Api.listRegistrations();
          const match = all.find(
            (item) => (item.applicationNumber || "").toLowerCase() === applicationId.trim().toLowerCase(),
          );
          numericId = match?.id;
        }
        if (!numericId) return;
        const review = await companyRegistrationV1Api.getRegistration(numericId);
        if (!isCancelled && review?.application?.status) {
          setStatus(review.application.status);
        }
      } catch {
        // Keep default status on transient network failure
      } finally {
        if (!isCancelled) setLoading(false);
      }
    };

    void loadStatus();
    return () => {
      isCancelled = true;
    };
  }, [applicationId]);

  return {
    status,
    loading,
  };
}

export default useRegistrationStatus;
