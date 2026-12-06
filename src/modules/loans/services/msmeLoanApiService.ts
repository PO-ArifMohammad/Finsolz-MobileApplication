import { roundToPaise } from "../utils/moneyInput";
import { logger } from "@/core/logging/logger";
import { appendFilePart } from "@/shared/utils/formDataFile";
import type {
  LoanSubmissionPayload,
  LoanSubmissionResult,
} from "./loanSubmissionService";
import type { MsmeLoanFormData } from "../msme/types/msmeLoan.types";
import type { LoanDocumentUpload } from "../types/loanReview.types";
import {
  resolveBaseUrl,
  normalizeUri,
  resolveMimeType,
  parseAmount,
  authenticatedFetch,
  uploadViaXhr,
} from "./loanApiHelper";

/**
 * Maps frontend MSME Constitution to backend enum.
 */
function mapConstitution(constitution?: string): string {
  if (!constitution) return "PROPRIETORSHIP";
  const norm = constitution.trim().toLowerCase();
  if (norm.includes("proprietor")) return "PROPRIETORSHIP";
  if (norm.includes("partnership")) return "PARTNERSHIP";
  if (norm === "llp" || norm.includes("limited liability")) return "LLP";
  if (norm.includes("private") || norm.includes("pvt")) return "PVT_LTD";
  if (norm.includes("public")) return "PUBLIC_LTD";
  if (norm.includes("one person") || norm.includes("opc")) return "ONE_PERSON_COMPANY";
  return "OTHER";
}

/**
 * Maps frontend MSME Business Activity to backend enum.
 */
function mapBusinessActivity(activity?: string): string {
  if (!activity) return "SERVICE_PROVIDER";
  const norm = activity.trim().toLowerCase();
  if (norm.includes("manufactur")) return "MANUFACTURING";
  if (norm.includes("software") || norm.includes("it ")) return "IT_SOFTWARE_SERVICES";
  if (norm.includes("wholesale")) return "WHOLESALE_TRADING";
  if (norm.includes("retail")) return "RETAIL_TRADING";
  if (norm.includes("trad")) return "TRADING";
  if (norm.includes("food") || norm.includes("agro")) return "FOOD_AGRO_PROCESSING";
  if (norm.includes("textile") || norm.includes("apparel")) return "TEXTILES_APPAREL";
  if (norm.includes("automotive") || norm.includes("engineer")) return "AUTOMOTIVE_ENGINEERING";
  if (norm.includes("service")) return "SERVICE_PROVIDER";
  return "OTHER";
}

/**
 * MSME Loan API Service (aligned with Machinery, Vehicle, Property, GST & ITR service architecture).
 */
export const msmeLoanApiService = {
  buildMsmeLoanDto(payload: LoanSubmissionPayload, existingDraftId?: string | null) {
    const form = payload.msmeFormData as MsmeLoanFormData | undefined;
    const kyc = payload.kycData;

    const rawTurnover = parseAmount(form?.annualTurnover) || 1000000;
    const annualTurnover = Math.max(10000, roundToPaise(rawTurnover));

    // Calculate sensible requested amount (approx 20-30% of annual turnover, min 50,000)
    const requestedLoanAmount = Math.max(50000, roundToPaise(annualTurnover * 0.25));

    const businessName = (
      form?.businessName?.trim() ||
      (kyc?.fullName ? `${kyc.fullName} Enterprise` : "MSME Enterprise")
    ).slice(0, 150);

    const constitution = mapConstitution(form?.constitution);
    const constitutionOther =
      constitution === "OTHER" ? form?.constitutionOther?.trim()?.slice(0, 50) || undefined : undefined;

    const businessActivity = mapBusinessActivity(form?.businessActivity);
    const businessActivityOther =
      businessActivity === "OTHER" ? form?.businessActivityOther?.trim()?.slice(0, 60) || undefined : undefined;

    const rawPincode = (
      form?.operatingAddress?.pincode ||
      kyc?.currentAddress?.pincode ||
      "500001"
    ).replace(/\D/g, "");
    const pincode = rawPincode.slice(0, 6) || "500001";

    const operatingAddress = {
      houseNumber: (
        form?.operatingAddress?.houseNumber?.trim() ||
        kyc?.currentAddress?.houseNumber?.trim() ||
        "1"
      ).slice(0, 100),
      street: (
        form?.operatingAddress?.street?.trim() ||
        kyc?.currentAddress?.street?.trim() ||
        "Main Road"
      ).slice(0, 120),
      city: (
        form?.operatingAddress?.city?.trim() ||
        kyc?.currentAddress?.city?.trim() ||
        "Hyderabad"
      ).slice(0, 50),
      state: (
        form?.operatingAddress?.state?.trim() ||
        kyc?.currentAddress?.state?.trim() ||
        "Telangana"
      ).slice(0, 100),
      pincode,
    };

    const rawDate = String(form?.establishmentDate || "2020-01-01").trim();
    const establishmentDate = rawDate.length > 10 ? rawDate.slice(0, 10) : (rawDate || "2020-01-01");

    return {
      id: existingDraftId || undefined,
      businessName,
      constitution,
      constitutionOther,
      businessActivity,
      businessActivityOther,
      requestedLoanAmount,
      tenureMonths: 24,
      annualTurnover,
      yearsInBusiness: (form?.operatingDuration || "1–3 years").slice(0, 50),
      establishmentDate,
      operatingAddress,
      numberOfEmployees: (form?.numberOfEmployees || "5").slice(0, 10),
      ownershipType: (form?.ownershipType || "Sole Owner").slice(0, 40),
      ownershipTypeOther: form?.ownershipTypeOther?.trim()?.slice(0, 50) || undefined,
      udyamStatus: (form?.udyamStatus || "Not Registered").slice(0, 30),
      udyamRegistrationNumber: form?.udyamRegistrationNumber?.trim()?.slice(0, 30) || undefined,
      gstStatus: (form?.gstStatus || "Not Registered").slice(0, 30),
      gstin: form?.gstin?.trim()?.slice(0, 15) || undefined,
      panNumber: (kyc?.pan || form?.businessName || "").trim().slice(0, 10) || undefined,
      status: "DRAFT",
    };
  },

  async createDraftApplication(payload: LoanSubmissionPayload, existingDraftId?: string | null): Promise<string> {
    const baseUrl = await resolveBaseUrl();
    const url = `${baseUrl}/loan/msme/application/save`;
    const dto = this.buildMsmeLoanDto(payload, existingDraftId);

    logger.info("[MsmeLoanApi] Saving MSME draft via POST...", { url, businessName: dto.businessName, draftId: dto.id });
    const responseText = await authenticatedFetch(url, "POST", dto);

    try {
      const parsed = JSON.parse(responseText);
      return parsed.id || responseText.replace(/^"|"$/g, "").trim();
    } catch {
      return responseText.replace(/^"|"$/g, "").trim();
    }
  },

  async updateDraftApplication(
    msmeLoanId: string,
    payload: LoanSubmissionPayload
  ): Promise<string> {
    const baseUrl = await resolveBaseUrl();
    const url = `${baseUrl}/loan/msme/application/update/${encodeURIComponent(msmeLoanId)}`;
    const dto = this.buildMsmeLoanDto(payload, msmeLoanId);

    logger.info("[MsmeLoanApi] Updating application via PUT...", { url });
    await authenticatedFetch(url, "PUT", dto);
    return msmeLoanId;
  },

  async saveDraftApplication(
    payload: LoanSubmissionPayload,
    existingDraftId?: string | null
  ): Promise<string> {
    // Single fast POST handles both new creation and draft update by ID seamlessly
    return this.createDraftApplication(payload, existingDraftId);
  },

  async uploadDocuments(
    msmeLoanId: string,
    documents: LoanDocumentUpload[]
  ): Promise<void> {
    if (!documents || documents.length === 0) return;

    const baseUrl = await resolveBaseUrl();
    const uploadUrl = `${baseUrl}/loan/msme/application/${encodeURIComponent(msmeLoanId)}/documents`;

    const formData = new FormData();
    let hasFiles = false;

    for (const doc of documents) {
      const docId = doc.documentId || doc.id;
      if (!doc.fileUri) continue;

      const fileUri = normalizeUri(doc.fileUri);
      const fileName = doc.fileName || `${docId}.pdf`;
      const mimeType = resolveMimeType(fileName, doc.mimeType);

      let partName: string | null = null;
      if (docId.includes("udyam")) {
        partName = "udyamCertificate";
      } else if (docId.includes("gst")) {
        partName = "gstCertificate";
      } else if (docId.includes("pan")) {
        partName = "panCard";
      } else if (docId.includes("aadhaar") || docId.includes("adhar")) {
        partName = "aadhaarCard";
      } else if (docId.includes("bank")) {
        partName = "bankStatements";
      } else if (docId.includes("financial") || docId.includes("statement")) {
        partName = "financialStatements";
      } else if (docId.includes("itr") || docId.includes("return")) {
        partName = "itrReturns";
      }

      if (partName) {
        appendFilePart(formData, partName, {
          uri: fileUri,
          name: fileName,
          type: mimeType,
        });
        hasFiles = true;
      }
    }

    if (!hasFiles) return;

    logger.info(`[MsmeLoanApi] Uploading documents for application ${msmeLoanId}...`);
    await uploadViaXhr(uploadUrl, "POST", formData);
  },

  async submitDraftApplication(msmeLoanId: string): Promise<string> {
    const baseUrl = await resolveBaseUrl();
    const url = `${baseUrl}/loan/msme/application/${encodeURIComponent(msmeLoanId)}/submit`;

    logger.info("[MsmeLoanApi] Submitting MSME loan application...", { url });
    const responseText = await authenticatedFetch(url, "POST");
    try {
      const parsed = JSON.parse(responseText);
      return parsed.id || responseText.replace(/^"|"$/g, "").trim() || msmeLoanId;
    } catch {
      return responseText.replace(/^"|"$/g, "").trim() || msmeLoanId;
    }
  },

  async submitApplication(
    payload: LoanSubmissionPayload,
    existingDraftId?: string | null
  ): Promise<LoanSubmissionResult> {
    const msmeLoanId = await this.saveDraftApplication(payload, existingDraftId);

    if (payload.documents && payload.documents.length > 0) {
      try {
        await this.uploadDocuments(msmeLoanId, payload.documents);
      } catch (uploadError) {
        logger.error("[MsmeLoanApi] Error uploading MSME documents:", { uploadError });
      }
    }

    const finalApplicationId = await this.submitDraftApplication(msmeLoanId);

    return {
      applicationId: finalApplicationId,
      submittedAt: new Date().toISOString(),
      isSyncedToServer: true,
    };
  },
};

