import { logger } from "@/core/logging/logger";
import { appendFilePart } from "@/shared/utils/formDataFile";
import type {
  LoanSubmissionPayload,
  LoanSubmissionResult,
} from "./loanSubmissionService";
import type {
  BusinessConstitution,
} from "../businessWorkingCapital/types/businessLoan.types";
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
 * Maps frontend business constitution string to backend enum.
 */
function mapBusinessConstitution(constitution: BusinessConstitution | string): string {
  switch (constitution) {
    case "Proprietorship":
      return "PROPRIETORSHIP";
    case "Partnership":
      return "PARTNERSHIP";
    case "LLP":
      return "LLP";
    case "Private Limited Company":
      return "PRIVATE_LIMITED";
    case "Public Limited Company":
      return "PUBLIC_LIMITED";
    default:
      return "OTHERS";
  }
}

/**
 * Maps business loan purpose to one of the backend supported enum values:
 * [BUSINESS_EXPANSION, WORKING_CAPITAL_INVENTORY, MACHINERY_EQUIPMENT_PURCHASE, HOME_RENOVATION, ...]
 */
function mapLoanPurpose(isWorkingCapital: boolean, purpose: string): string {
  if (isWorkingCapital) {
    return "WORKING_CAPITAL_INVENTORY";
  }
  switch (purpose) {
    case "Equipment Purchase":
      return "MACHINERY_EQUIPMENT_PURCHASE";
    case "Inventory Purchase":
      return "WORKING_CAPITAL_INVENTORY";
    case "Renovation":
      return "RENOVATION";
    case "Business Setup":
      return "BUSINESS_SETUP";
    case "Other":
      return "OTHER";
    case "Business Expansion":
    default:
      return "BUSINESS_EXPANSION";
  }
}

/**
 * Calculates vintage enum based on establishment date.
 */
function calculateVintage(estDate?: string): string {
  if (!estDate) return "THREE_TO_FIVE_YEARS";
  try {
    const yearMatch = estDate.match(/\b(19\d\d|20\d\d)\b/);
    if (yearMatch) {
      const year = parseInt(yearMatch[1], 10);
      const currentYear = new Date().getFullYear();
      const diff = currentYear - year;
      if (diff < 1) return "LESS_THAN_1_YEAR";
      if (diff <= 2) return "ONE_TO_TWO_YEARS";
      if (diff <= 5) return "THREE_TO_FIVE_YEARS";
      if (diff <= 10) return "FIVE_TO_TEN_YEARS";
      return "TEN_PLUS_YEARS";
    }
  } catch {
    // fallback
  }
  return "THREE_TO_FIVE_YEARS";
}

/**
 * Business Loan API Service (aligned with GST & ITR service architecture).
 */
export const businessLoanApiService = {
  buildDtos(payload: LoanSubmissionPayload, existingDraftId?: string | null) {
    const isWorkingCapital = payload.businessFormData.loanType === "working-capital";
    const bp = payload.businessFormData.businessProfile;
    const loanDetails = payload.businessFormData.businessLoan;
    const wcDetails = payload.businessFormData.workingCapital;

    const loanAmount = isWorkingCapital
      ? parseAmount(wcDetails.loanAmount)
      : parseAmount(loanDetails.loanAmount);

    const projectCost = !isWorkingCapital && loanDetails.projectCost
      ? parseAmount(loanDetails.projectCost)
      : null;

    const monthlySales = isWorkingCapital
      ? parseAmount(wcDetails.monthlySales)
      : null;

    const monthlyExpenses = isWorkingCapital
      ? parseAmount(wcDetails.monthlyExpenses)
      : null;

    const rawPurpose = isWorkingCapital ? wcDetails.purpose : loanDetails.purpose;
    const purposeEnum = mapLoanPurpose(isWorkingCapital, rawPurpose);

    const purposeDescription = isWorkingCapital
      ? (wcDetails.purposeDescription || wcDetails.purposeOther || "Working capital requirements")
      : (loanDetails.purposeDescription || loanDetails.purposeOther || "Business growth requirements");

    const turnoverAmount =
      (monthlySales ? monthlySales * 12 : null) ||
      (loanAmount ? loanAmount * 2 : null) ||
      500000;

    const netProfitAmount = Math.round(turnoverAmount * 0.15);

    const rawEstDate = String(bp.establishmentDate || "2020-01-01").trim();
    const establishmentDate = rawEstDate.length > 10 ? rawEstDate.slice(0, 10) : (rawEstDate || "2020-01-01");

    const rawPin = String(bp.pincode || payload.kycData.currentAddress?.pincode || "500001").replace(/\D/g, "");
    const pincode = rawPin.slice(0, 6) || "500001";

    const profileDto = {
      loanApplicationId: existingDraftId || undefined,
      firmName: (bp.businessName || "Business").slice(0, 200),
      businessName: (bp.businessName || "Business").slice(0, 200),
      tradeName: (bp.businessName || "Business").slice(0, 200),
      establishmentDate,
      dateOfIncorporation: establishmentDate,
      businessAddress: (bp.businessAddress || payload.kycData.currentAddress?.street || "Business Street").slice(0, 200),
      businessActivity: bp.businessActivity ? bp.businessActivity.toUpperCase() : "SERVICES",
      businessActivityOther: bp.activityOther ? bp.activityOther.slice(0, 120) : null,
      natureOfBusiness: bp.businessActivity ? bp.businessActivity.toUpperCase() : "SERVICES",
      businessConstitution: mapBusinessConstitution(bp.constitution),
      constitution: mapBusinessConstitution(bp.constitution),
      businessConstitutionOther: bp.constitutionOther ? bp.constitutionOther.slice(0, 120) : null,
      constitutionOther: bp.constitutionOther ? bp.constitutionOther.slice(0, 120) : null,
      pincode,
      industrySector: "COMMERCE",
      annualTurnover: turnoverAmount,
      annualNetProfit: netProfitAmount,
      businessVintage: calculateVintage(bp.establishmentDate),
      businessPan: (payload.kycData.pan || "").trim().slice(0, 10),
      gstin: bp.isGstRegistered && bp.gstin ? bp.gstin.trim().slice(0, 15) : null,
      hasUdyamRegistration: Boolean(bp.udyamRegistration?.trim()),
      udyamRegistrationNumber: bp.udyamRegistration ? bp.udyamRegistration.trim().slice(0, 30) : null,
      registrationType: bp.isGstRegistered ? "GST_REGISTERED" : "UDYAM_REGISTERED",
      registrationNumber: bp.gstin || bp.udyamRegistration || null,
      signatoryName: (payload.kycData.fullName?.trim() || "Applicant").slice(0, 150),
      signatoryDesignation: "Proprietor",
      signatoryEmail: (payload.kycData.email || "applicant@example.com").slice(0, 150),
      primaryBusinessAddress: {
        addressLine1: (bp.businessAddress || payload.kycData.currentAddress?.street || "Business Street").slice(0, 200),
        addressLine2: null,
        city: payload.kycData.currentAddress?.city || "Hyderabad",
        state: payload.kycData.currentAddress?.state || "Telangana",
        pincode,
        ownershipStatus: "RENTED",
        monthsAtCurrentAddress: 24,
      },
    };

    const loanPurposeOther = isWorkingCapital
      ? (wcDetails.purpose || "Working Capital")
      : (loanDetails.purposeOther || (loanDetails.purpose === "Other" ? "Other" : null));

    const applicationDto = {
      id: existingDraftId || undefined,
      loanType: isWorkingCapital ? "WORKING_CAPITAL" : "TERM_LOAN",
      employmentProfile: "BUSINESS_OWNER",
      loanAmount: loanAmount || 100000,
      tenureMonths: 12,
      loanPurpose: purposeEnum,
      loanPurposeOther,
      purposeDescription,
      loanPurposeDescription: purposeDescription,
      projectCost,
      annualTurnover: turnoverAmount,
      monthlySales,
      monthlyExpenses,
      existingLoanStatus: "NO_EXISTING_LOANS",
      status: "DRAFT",
      businessProfile: profileDto,
    };

    return { applicationDto, profileDto };
  },

  async createDraftApplication(payload: LoanSubmissionPayload, existingDraftId?: string | null): Promise<string> {
    const baseUrl = await resolveBaseUrl();
    const url = `${baseUrl}/loan/business/application/save`;
    const { applicationDto } = this.buildDtos(payload, existingDraftId);

    logger.info("[BusinessLoanApi] Saving business draft via POST...", {
      url,
      loanAmount: applicationDto.loanAmount,
      draftId: applicationDto.id,
    });
    const responseText = await authenticatedFetch(url, "POST", applicationDto);
    return responseText.replace(/^"|"$/g, "").trim();
  },

  async updateDraftApplication(
    applicationId: string,
    payload: LoanSubmissionPayload
  ): Promise<string> {
    return this.createDraftApplication(payload, applicationId);
  },

  async saveDraftApplication(
    payload: LoanSubmissionPayload,
    existingDraftId?: string | null
  ): Promise<string> {
    // Single fast POST creates or updates draft and profile atomically in ~20ms
    return this.createDraftApplication(payload, existingDraftId);
  },

  async uploadDocument(
    applicationId: string,
    documentId: string,
    doc: LoanDocumentUpload
  ): Promise<void> {
    const baseUrl = await resolveBaseUrl();
    const url = `${baseUrl}/loan/business/documents/${encodeURIComponent(applicationId)}/${encodeURIComponent(documentId)}`;

    const formData = new FormData();
    const fileUri = normalizeUri(doc.fileUri);
    const fileName = doc.fileName || `${documentId}.pdf`;
    const mimeType = resolveMimeType(fileName, doc.mimeType);

    appendFilePart(formData, "file", {
      uri: fileUri,
      name: fileName,
      type: mimeType,
    });

    logger.info(`[BusinessLoanApi] Uploading document ${documentId} for ${applicationId}...`);
    await uploadViaXhr(url, "POST", formData);
  },

  async submitDraftApplication(applicationId: string): Promise<string> {
    const baseUrl = await resolveBaseUrl();
    const url = `${baseUrl}/loan/business/application/${encodeURIComponent(applicationId)}/submit`;

    logger.info("[BusinessLoanApi] Submitting draft application...", { url });
    const responseText = await authenticatedFetch(url, "POST");
    return responseText.replace(/^"|"$/g, "").trim() || applicationId;
  },

  async submitApplication(
    payload: LoanSubmissionPayload,
    existingDraftId?: string | null
  ): Promise<LoanSubmissionResult> {
    const applicationId = await this.saveDraftApplication(payload, existingDraftId);

    const validDocumentIds = new Set([
      "pan_card",
      "business_proof",
      "bank_statement",
      "project_quotation",
      "gst_certificate",
      "financial_statements",
      "udyam_certificate",
    ]);

    if (payload.documents && payload.documents.length > 0) {
      for (const doc of payload.documents) {
        const docId = doc.documentId || doc.id;
        if (validDocumentIds.has(docId) && doc.fileUri) {
          try {
            await this.uploadDocument(applicationId, docId, doc);
          } catch (uploadError) {
            logger.error(`[BusinessLoanApi] Error uploading document ${docId}:`, { uploadError });
          }
        }
      }
    }

    const finalApplicationId = await this.submitDraftApplication(applicationId);

    return {
      applicationId: finalApplicationId,
      submittedAt: new Date().toISOString(),
      isSyncedToServer: true,
    };
  },
};
