import { useEffect, useRef, useState } from "react";
import { apiClient } from "@/core/api/apiClient";

export const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]$/;

/**
 * Normalizes DD-MM-YYYY, DD/MM/YYYY, or YYYY-MM-DD into DD/MM/YYYY for PAN verification.
 */
export function toPanDobFormat(rawDob?: string | null): string {
  const clean = (rawDob || "").trim();
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(clean)) return clean;
  if (/^\d{2}-\d{2}-\d{4}$/.test(clean)) return clean.replace(/-/g, "/");
  const iso = /^(\d{4})[-/](\d{2})[-/](\d{2})$/.exec(clean);
  if (iso) return `${iso[3]}/${iso[2]}/${iso[1]}`;
  return "";
}

/**
 * Verifies a PAN against /api/v1/kyc/pan/verify using name and DOB.
 */
export async function verifyPanWithDetails(
  pan: string,
  nameAsPerPan: string,
  dateOfBirth: string,
): Promise<boolean> {
  const cleanPan = (pan || "").trim().toUpperCase();
  const cleanName = (nameAsPerPan || "").trim();
  const cleanDob = toPanDobFormat(dateOfBirth);

  if (!PAN_REGEX.test(cleanPan) || !cleanName || !cleanDob) {
    return false;
  }

  const valid = await apiClient.post<boolean>("/api/v1/kyc/pan/verify", {
    pan: cleanPan,
    name_as_per_pan: cleanName,
    date_of_birth: cleanDob,
  });
  return valid === true;
}

interface UsePanVerificationOptions {
  pan?: string | null;
  name?: string | null;
  dob?: string | null;
  enabled?: boolean;
}

export interface UsePanVerificationResult {
  panVerifying: boolean;
  panVerified: boolean;
  panVerifyError: string | null;
}

/**
 * Debounced PAN verification hook keyed on pan + name + dob.
 */
export function usePanVerification({
  pan,
  name,
  dob,
  enabled = true,
}: UsePanVerificationOptions): UsePanVerificationResult {
  const [panVerifying, setPanVerifying] = useState(false);
  const [panVerified, setPanVerified] = useState(false);
  const [panVerifyError, setPanVerifyError] = useState<string | null>(null);
  const seqRef = useRef(0);

  useEffect(() => {
    const cleanPan = (pan || "").trim().toUpperCase();
    const cleanName = (name || "").trim();
    const cleanDob = toPanDobFormat(dob);

    if (!enabled || !PAN_REGEX.test(cleanPan) || !cleanName || !cleanDob) {
      seqRef.current += 1;
      setPanVerifying(false);
      setPanVerified(false);
      setPanVerifyError(null);
      return;
    }

    const seq = ++seqRef.current;
    setPanVerifying(true);
    setPanVerified(false);
    setPanVerifyError(null);

    const timer = setTimeout(() => {
      verifyPanWithDetails(cleanPan, cleanName, cleanDob)
        .then((ok) => {
          if (seqRef.current !== seq) return;
          setPanVerified(ok);
          setPanVerifyError(
            ok ? null : "PAN verification failed. Please check your Name, DOB, and PAN.",
          );
        })
        .catch(() => {
          if (seqRef.current !== seq) return;
          setPanVerified(false);
          setPanVerifyError(
            "Could not verify PAN right now. Please check your details and try again.",
          );
        })
        .finally(() => {
          if (seqRef.current === seq) {
            setPanVerifying(false);
          }
        });
    }, 350);

    return () => clearTimeout(timer);
  }, [pan, name, dob, enabled]);

  return { panVerifying, panVerified, panVerifyError };
}
