import { useEffect, useRef, useState } from "react";
import { apiClient } from "@/core/api/apiClient";

export const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

/**
 * Verifies a 15-character GSTIN against /api/v1/gst/verify.
 */
export async function verifyGstin(gstin: string): Promise<boolean> {
  const cleanGstin = (gstin || "").trim().toUpperCase();
  if (!GSTIN_REGEX.test(cleanGstin)) {
    return false;
  }

  const valid = await apiClient.post<boolean>("/api/v1/gst/verify", {
    gstin: cleanGstin,
  });
  return valid === true;
}

interface UseGstinVerificationOptions {
  gstin?: string | null;
  enabled?: boolean;
}

export interface UseGstinVerificationResult {
  gstinVerifying: boolean;
  gstinVerified: boolean;
  gstinVerifyError: string | null;
}

/**
 * Debounced GSTIN verification hook calling /api/v1/gst/verify.
 */
export function useGstinVerification({
  gstin,
  enabled = true,
}: UseGstinVerificationOptions): UseGstinVerificationResult {
  const [gstinVerifying, setGstinVerifying] = useState(false);
  const [gstinVerified, setGstinVerified] = useState(false);
  const [gstinVerifyError, setGstinVerifyError] = useState<string | null>(null);
  const seqRef = useRef(0);

  useEffect(() => {
    const cleanGstin = (gstin || "").trim().toUpperCase();

    if (!enabled || cleanGstin.length < 15) {
      seqRef.current += 1;
      setGstinVerifying(false);
      setGstinVerified(false);
      setGstinVerifyError(null);
      return;
    }

    if (!GSTIN_REGEX.test(cleanGstin)) {
      seqRef.current += 1;
      setGstinVerifying(false);
      setGstinVerified(false);
      setGstinVerifyError("Invalid GSTIN");
      return;
    }

    const seq = ++seqRef.current;
    setGstinVerifying(true);
    setGstinVerified(false);
    setGstinVerifyError(null);

    const timer = setTimeout(() => {
      verifyGstin(cleanGstin)
        .then((ok) => {
          if (seqRef.current !== seq) return;
          setGstinVerified(ok);
          setGstinVerifyError(ok ? null : "Invalid GSTIN");
        })
        .catch(() => {
          if (seqRef.current !== seq) return;
          setGstinVerified(false);
          setGstinVerifyError("Invalid GSTIN");
        })
        .finally(() => {
          if (seqRef.current === seq) {
            setGstinVerifying(false);
          }
        });
    }, 350);

    return () => clearTimeout(timer);
  }, [gstin, enabled]);

  return { gstinVerifying, gstinVerified, gstinVerifyError };
}

interface GstSearchAddrDto {
  bno?: string;
  bnm?: string;
  flno?: string;
  st?: string;
  loc?: string;
  locality?: string;
  landMark?: string;
  dst?: string;
  stcd?: string;
  pncd?: string;
}

interface GstSearchApiResponse {
  data?: {
    data?: {
      gstin?: string;
      lgnm?: string;
      tradeNam?: string;
      sts?: string;
      pradr?: { addr?: GstSearchAddrDto };
      adadr?: Array<{ addr?: GstSearchAddrDto; ntr?: string | string[] } & GstSearchAddrDto>;
    };
  };
}

export interface GstSearchDetails {
  gstin: string;
  legalBusinessName: string;
  tradeName: string;
  status: string;
  principalAddress: string;
  principalCity: string;
  principalDistrict: string;
  principalState: string;
  principalPincode: string;
  additionalAddress: string;
  additionalCity: string;
  additionalPincode: string;
  additionalNatureOfPremises: string;
}

function formatGstAddressLine(addr?: GstSearchAddrDto): string {
  if (!addr) return "";
  return [addr.bno, addr.bnm, addr.flno, addr.st, addr.landMark, addr.loc, addr.locality]
    .map((p) => (p || "").trim())
    .filter(Boolean)
    .join(", ");
}

/**
 * Fetches taxpayer details from /api/v1/gst/search for a 15-character GSTIN.
 */
export async function searchGstinDetails(gstin: string): Promise<GstSearchDetails | null> {
  const cleanGstin = (gstin || "").trim().toUpperCase();
  if (!GSTIN_REGEX.test(cleanGstin)) {
    return null;
  }

  const res = await apiClient.post<GstSearchApiResponse>("/api/v1/gst/search", {
    gstin: cleanGstin,
  });
  const d = res?.data?.data;
  if (!d || (!d.lgnm && !d.gstin)) {
    return null;
  }

  const prAddr = d.pradr?.addr;
  const firstAd = Array.isArray(d.adadr) && d.adadr.length > 0 ? d.adadr[0] : undefined;
  const adAddr = firstAd?.addr || firstAd;
  const adNature = Array.isArray(firstAd?.ntr) ? firstAd?.ntr[0] : firstAd?.ntr;

  return {
    gstin: (d.gstin || cleanGstin).trim().toUpperCase(),
    legalBusinessName: (d.lgnm || "").trim(),
    tradeName: (d.tradeNam || "").trim(),
    status: (d.sts || "").trim(),
    principalAddress: formatGstAddressLine(prAddr),
    principalCity: (prAddr?.loc || prAddr?.locality || prAddr?.dst || "").trim(),
    principalDistrict: (prAddr?.dst || "").trim(),
    principalState: (prAddr?.stcd || "").trim(),
    principalPincode: (prAddr?.pncd || "").trim(),
    additionalAddress: formatGstAddressLine(adAddr),
    additionalCity: (adAddr?.loc || adAddr?.locality || adAddr?.dst || "").trim(),
    additionalPincode: (adAddr?.pncd || "").trim(),
    additionalNatureOfPremises: (adNature || "").trim(),
  };
}

export interface UseGstinSearchResult {
  gstinSearching: boolean;
  gstinSearchVerified: boolean;
  gstinSearchError: string | null;
  gstinDetails: GstSearchDetails | null;
}

/**
 * Debounced GSTIN search hook calling /api/v1/gst/search.
 */
export function useGstinSearch({
  gstin,
  enabled = true,
}: UseGstinVerificationOptions): UseGstinSearchResult {
  const [gstinSearching, setGstinSearching] = useState(false);
  const [gstinSearchVerified, setGstinSearchVerified] = useState(false);
  const [gstinSearchError, setGstinSearchError] = useState<string | null>(null);
  const [gstinDetails, setGstinDetails] = useState<GstSearchDetails | null>(null);
  const seqRef = useRef(0);

  useEffect(() => {
    const cleanGstin = (gstin || "").trim().toUpperCase();

    if (!enabled || cleanGstin.length < 15) {
      seqRef.current += 1;
      setGstinSearching(false);
      setGstinSearchVerified(false);
      setGstinSearchError(null);
      setGstinDetails(null);
      return;
    }

    if (!GSTIN_REGEX.test(cleanGstin)) {
      seqRef.current += 1;
      setGstinSearching(false);
      setGstinSearchVerified(false);
      setGstinSearchError("Invalid GSTIN");
      setGstinDetails(null);
      return;
    }

    const seq = ++seqRef.current;
    setGstinSearching(true);
    setGstinSearchVerified(false);
    setGstinSearchError(null);

    const timer = setTimeout(() => {
      searchGstinDetails(cleanGstin)
        .then((details) => {
          if (seqRef.current !== seq) return;
          if (details) {
            setGstinDetails(details);
            setGstinSearchVerified(true);
            setGstinSearchError(null);
          } else {
            setGstinDetails(null);
            setGstinSearchVerified(false);
            setGstinSearchError("Invalid GSTIN");
          }
        })
        .catch(() => {
          if (seqRef.current !== seq) return;
          setGstinDetails(null);
          setGstinSearchVerified(false);
          setGstinSearchError("Invalid GSTIN");
        })
        .finally(() => {
          if (seqRef.current === seq) {
            setGstinSearching(false);
          }
        });
    }, 350);

    return () => clearTimeout(timer);
  }, [gstin, enabled]);

  return { gstinSearching, gstinSearchVerified, gstinSearchError, gstinDetails };
}
