import { apiClient } from "@/core/api/apiClient";
import { normalizeBankName } from "@/modules/gst/utils/gstSpaceValidation";

export const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/;

interface IfscLookupResponse {
  IFSC?: string;
  BANK?: string;
  BRANCH?: string;
  ifsc?: string;
  bank?: string;
  branch?: string;
}

export interface IfscVerificationResult {
  valid: boolean;
  ifscCode: string;
  bankName: string;
  branchName: string;
}

/**
 * Verifies an 11-character IFSC code via /api/v1/kyc/bank/ifsc.
 */
export async function verifyIfscCode(ifsc: string): Promise<IfscVerificationResult> {
  const cleanIfsc = (ifsc || "").trim().toUpperCase();
  if (!IFSC_REGEX.test(cleanIfsc)) {
    return { valid: false, ifscCode: cleanIfsc, bankName: "", branchName: "" };
  }

  const res = await apiClient.post<IfscLookupResponse>("/api/v1/kyc/bank/ifsc", {
    ifsc: cleanIfsc,
  });

  const rawBank = (res?.BANK || res?.bank || "").trim();
  const rawBranch = (res?.BRANCH || res?.branch || "").trim();
  if (rawBank.toUpperCase() === "SANDBOX_BYPASS" || rawBranch.toUpperCase() === "SANDBOX_BYPASS") {
    return { valid: true, ifscCode: cleanIfsc, bankName: "", branchName: "" };
  }

  const bankName = normalizeBankName(rawBank).trim();
  const branchName = normalizeBankName(rawBranch).trim();
  if (!bankName && !branchName) {
    return { valid: false, ifscCode: cleanIfsc, bankName: "", branchName: "" };
  }

  return { valid: true, ifscCode: cleanIfsc, bankName, branchName };
}
