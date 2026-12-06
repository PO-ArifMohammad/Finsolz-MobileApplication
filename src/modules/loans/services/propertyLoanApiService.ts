import { roundToPaise } from "../utils/moneyInput";
import { logger } from "@/core/logging/logger";
import { appendFilePart } from "@/shared/utils/formDataFile";
import type {
  LoanSubmissionPayload,
  LoanSubmissionResult,
} from "./loanSubmissionService";
import type { PropertyLoanFormData } from "../property/types/property.types";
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
 * Maps frontend Property Purpose to backend enum.
 */
function mapPropertyPurpose(purpose?: string): string {
  if (!purpose) return "HOME_PURCHASE";
  const norm = purpose.trim().toLowerCase();
  if (norm === "home purchase" || (norm.includes("purchase") && norm.includes("home"))) return "HOME_PURCHASE";
  if (norm === "home construction" || (norm.includes("construct") && norm.includes("home"))) return "HOME_CONSTRUCTION";
  if (norm === "home renovation" || norm.includes("renov")) return "HOME_RENOVATION";
  if (norm === "plot + construction" || (norm.includes("plot") && norm.includes("construct"))) return "PLOT_CONSTRUCTION";
  if (norm === "plot purchase" || norm.includes("plot")) return "PLOT_PURCHASE";
  if (norm === "balance transfer" || norm.includes("transfer") || norm.includes("balance")) return "BALANCE_TRANSFER";
  return "OTHER";
}

/**
 * Maps frontend Property Type to backend enum.
 */
function mapPropertyType(propType?: string): string {
  if (!propType) return "APARTMENT_FLAT";
  const norm = propType.trim().toLowerCase();
  if (norm.includes("apartment") || norm.includes("flat")) return "APARTMENT_FLAT";
  if (norm.includes("independent") || norm.includes("house")) return "INDEPENDENT_HOUSE";
  if (norm.includes("villa")) return "VILLA";
  if (norm.includes("plot")) return "PLOT";
  if (norm.includes("commercial")) return "COMMERCIAL_PROPERTY";
  return "OTHER";
}

/**
 * Maps frontend Property Ownership to backend enum.
 */
function mapPropertyOwnership(ownership?: string): string {
  if (!ownership) return "SELF";
  const norm = ownership.trim().toLowerCase();
  if (norm.includes("joint") || norm.includes("family")) return "JOINT_FAMILY";
  if (norm.includes("not yet") || norm.includes("unpurchased")) return "NOT_YET_PURCHASED";
  return "SELF";
}

function mapPropertyStatus(status?: string): string | null {
  if (!status) return null;
  const norm = status.trim().toLowerCase();
  if (norm.includes("not yet") || norm.includes("unidentified")) return "PROPERTY_NOT_YET_IDENTIFIED";
  if (norm.includes("identified")) return "IDENTIFIED_PROPERTY";
  return null;
}

function mapConstructionStage(stage?: string): string | null {
  if (!stage) return null;
  const norm = stage.trim().toLowerCase();
  if (norm.includes("started") || norm.includes("ongoing")) return "CONSTRUCTION_STARTED";
  if (norm.includes("planning")) return "PLANNING_STAGE";
  return null;
}

function mapRenovationStatus(status?: string): string | null {
  if (!status) return null;
  const norm = status.trim().toLowerCase();
  if (norm.includes("started") || norm.includes("ongoing")) return "RENOVATION_STARTED";
  if (norm.includes("planning")) return "PLANNING_STAGE";
  return null;
}

/**
 * Property Loan API Service (aligned with GST & ITR service architecture).
 */
export const propertyLoanApiService = {
  buildPropertyLoanDto(payload: LoanSubmissionPayload) {
    const form = payload.propertyFormData as PropertyLoanFormData | undefined;
    const kyc = payload.kycData;

    const rawLoanAmount = parseAmount(form?.requestedAmount) || 1000000;
    const requestedLoanAmount = Math.max(10000, roundToPaise(rawLoanAmount));

    const city = form?.city?.trim() || kyc?.currentAddress?.city?.trim() || "Hyderabad";
    const state = form?.state?.trim() || kyc?.currentAddress?.state?.trim() || "Telangana";
    const pinCode = form?.pinCode?.replace(/\D/g, "") || kyc?.currentAddress?.pincode?.replace(/\D/g, "") || "500001";

    return {
      requestedLoanAmount,
      purposeOfLoan: mapPropertyPurpose(form?.purpose),
      purposeOther: form?.purposeOther?.trim() || undefined,
      propertyStatus: mapPropertyStatus(form?.propertyStatus),
      constructionStage: mapConstructionStage(form?.constructionStage),
      renovationStatus: mapRenovationStatus(form?.renovationStatus),
      propertyType: mapPropertyType(form?.propertyType),
      city,
      state,
      pinCode,
      ownership: mapPropertyOwnership(form?.ownership),
    };
  },

  async createDraftApplication(payload: LoanSubmissionPayload): Promise<string> {
    const baseUrl = await resolveBaseUrl();
    const url = `${baseUrl}/api/v1/loan/property/application`;
    const dto = this.buildPropertyLoanDto(payload);

    logger.info("[PropertyLoanApi] Creating initial draft via POST...", { url });
    const responseText = await authenticatedFetch(url, "POST", dto);

    try {
      const parsed = JSON.parse(responseText);
      return parsed.id || responseText.replace(/^"|"$/g, "").trim();
    } catch {
      return responseText.replace(/^"|"$/g, "").trim();
    }
  },

  async updateDraftApplication(
    loanApplicationId: string,
    payload: LoanSubmissionPayload
  ): Promise<string> {
    const baseUrl = await resolveBaseUrl();
    const url = `${baseUrl}/api/v1/loan/property/application/${encodeURIComponent(loanApplicationId)}`;
    const dto = this.buildPropertyLoanDto(payload);

    logger.info("[PropertyLoanApi] Updating application via PUT...", { url });
    await authenticatedFetch(url, "PUT", dto);
    return loanApplicationId;
  },

  async saveDraftApplication(
    payload: LoanSubmissionPayload,
    existingDraftId?: string | null
  ): Promise<string> {
    if (existingDraftId && existingDraftId.trim()) {
      try {
        return await this.updateDraftApplication(existingDraftId.trim(), payload);
      } catch (err: any) {
        const msg = String(err?.message || "");
        if (msg.includes("404") || msg.toLowerCase().includes("not found")) {
          logger.warn(`[PropertyLoanApi] Draft ${existingDraftId} not found (404). Falling back to POST...`);
          return await this.createDraftApplication(payload);
        }
        throw err;
      }
    }
    return this.createDraftApplication(payload);
  },

  async uploadDocuments(
    loanApplicationId: string,
    documents: LoanDocumentUpload[],
    purpose?: string
  ): Promise<void> {
    if (!documents || documents.length === 0) return;

    const baseUrl = await resolveBaseUrl();
    const uploadUrl = `${baseUrl}/api/v1/loan/property/application/${encodeURIComponent(loanApplicationId)}/documents?sync=true`;

    const formData = new FormData();
    let hasFiles = false;
    const isBalanceTransfer = (purpose || "").toLowerCase().includes("transfer");
    const isPlotConstruction = (purpose || "").toLowerCase().includes("construct") && (purpose || "").toLowerCase().includes("plot");

    for (const doc of documents) {
      const docId = doc.documentId || doc.id;
      if (!doc.fileUri) continue;

      const fileUri = normalizeUri(doc.fileUri);
      const fileName = doc.fileName || `${docId}.pdf`;
      const mimeType = resolveMimeType(fileName, doc.mimeType);

      let partName: string | null = null;
      if (docId === "property_document") {
        partName = isBalanceTransfer ? "PROPERTY_DOCUMENT_COPY" : "PROPERTY_SALE_AGREEMENT_DOCUMENT";
      } else if (docId === "bank_statement") {
        partName = "BANK_STATEMENT_INCOME_DOCUMENT";
      } else if (docId === "property_quotation") {
        partName = "PROPERTY_QUOTATION_BUILDER_DOCUMENT";
      } else if (docId === "additional_property_doc") {
        partName = "ADDITIONAL_PROPERTY_DOCUMENT";
      } else if (docId === "property_ownership") {
        partName = "PROPERTY_OWNERSHIP_DOCUMENT";
      } else if (docId === "construction_document") {
        partName = "CONSTRUCTION_DOCUMENT";
      } else if (docId === "building_plan") {
        partName = "SANCTIONED_BUILDING_PLAN";
      } else if (docId === "construction_estimate") {
        partName = "CONSTRUCTION_COST_ESTIMATE";
      } else if (docId === "renovation_estimate") {
        partName = "RENOVATION_COST_ESTIMATE";
      } else if (docId === "contractor_quotation") {
        partName = "CONTRACTOR_QUOTATION";
      } else if (docId === "plot_document" || docId === "plot_ownership") {
        partName = "PLOT_PROPERTY_OWNERSHIP_DOCUMENT";
      } else if (docId === "sale_agreement") {
        partName = isPlotConstruction ? "SALE_AGREEMENT_ALLOTMENT_LETTER" : "SALE_AGREEMENT";
      } else if (docId === "plot_quotation") {
        partName = "PLOT_QUOTATION_COST_SHEET";
      } else if (docId === "existing_loan_statement") {
        partName = "EXISTING_LOAN_STATEMENT_ACCOUNT_DOCUMENT";
      } else if (docId === "foreclosure_statement") {
        partName = "FORECLOSURE_OUTSTANDING_STATEMENT";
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

    logger.info(`[PropertyLoanApi] Uploading documents for application ${loanApplicationId}...`);
    try {
      await uploadViaXhr(uploadUrl, "POST", formData);
    } catch {
      await uploadViaXhr(uploadUrl, "PUT", formData);
    }
  },

  async submitDraftApplication(loanApplicationId: string): Promise<string> {
    const baseUrl = await resolveBaseUrl();
    const url = `${baseUrl}/api/v1/loan/property/application/${encodeURIComponent(loanApplicationId)}/submit`;

    logger.info("[PropertyLoanApi] Submitting property loan application...", { url });
    const responseText = await authenticatedFetch(url, "POST");
    try {
      const parsed = JSON.parse(responseText);
      return parsed.id || responseText.replace(/^"|"$/g, "").trim() || loanApplicationId;
    } catch {
      return responseText.replace(/^"|"$/g, "").trim() || loanApplicationId;
    }
  },

  async submitApplication(
    payload: LoanSubmissionPayload,
    existingDraftId?: string | null
  ): Promise<LoanSubmissionResult> {
    const loanApplicationId = await this.saveDraftApplication(payload, existingDraftId);

    if (payload.documents && payload.documents.length > 0) {
      try {
        await this.uploadDocuments(
          loanApplicationId,
          payload.documents,
          payload.propertyFormData?.purpose
        );
      } catch (uploadError) {
        logger.error("[PropertyLoanApi] Error uploading documents:", { uploadError });
      }
    }

    const finalApplicationId = await this.submitDraftApplication(loanApplicationId);

    return {
      applicationId: finalApplicationId,
      submittedAt: new Date().toISOString(),
      isSyncedToServer: true,
    };
  },
};
