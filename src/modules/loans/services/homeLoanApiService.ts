import { roundToPaise } from "../utils/moneyInput";
import { logger } from "@/core/logging/logger";
import { appendFilePart } from "@/shared/utils/formDataFile";
import type {
  LoanSubmissionPayload,
  LoanSubmissionResult,
} from "./loanSubmissionService";
import type { HomeLoanRequirementFormData } from "../homeLoan/types/homeLoan.types";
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
 * Maps frontend Home Loan purpose to backend enum:
 * [PURCHASE_NEW_HOME, PURCHASE_RESALE_HOME, CONSTRUCT_HOUSE, HOME_RENOVATION, BALANCE_TRANSFER]
 */
function mapHomeLoanPurpose(purpose?: string): string {
  if (!purpose) return "PURCHASE_NEW_HOME";
  const norm = purpose.trim().toLowerCase();
  if (norm.includes("resale")) return "PURCHASE_RESALE_HOME";
  if (norm.includes("construct")) return "CONSTRUCT_HOUSE";
  if (norm.includes("renov")) return "HOME_RENOVATION";
  if (norm.includes("transfer") || norm.includes("balance")) return "BALANCE_TRANSFER";
  return "PURCHASE_NEW_HOME";
}

/**
 * Maps frontend Home Loan property status to backend enum:
 * [PROPERTY_IDENTIFIED, LOOKING_FOR_PROPERTY, UNDER_CONSTRUCTION, READY_TO_MOVE]
 */
function mapHomeLoanPropertyStatus(status?: string): string {
  if (!status) return "PROPERTY_IDENTIFIED";
  const norm = status.trim().toLowerCase();
  if (norm.includes("look")) return "LOOKING_FOR_PROPERTY";
  if (norm.includes("under") || norm.includes("construction")) return "UNDER_CONSTRUCTION";
  if (norm.includes("ready") || norm.includes("move")) return "READY_TO_MOVE";
  return "PROPERTY_IDENTIFIED";
}

/**
 * Home Loan API Service (aligned with GST & ITR service architecture).
 */
export const homeLoanApiService = {
  buildRequirementDto(payload: LoanSubmissionPayload, existingDraftId?: string | null) {
    const form = payload.homeLoanFormData as HomeLoanRequirementFormData | undefined;

    const rawLoanAmount = parseAmount(form?.loanAmount || form?.requestedAmount) || 2500000;
    const requestedLoanAmount = Math.max(10000, roundToPaise(rawLoanAmount));

    const rawPropValue = parseAmount(form?.approximatePropertyValue || form?.propertyValue) || 4000000;
    const approximatePropertyValue = Math.max(10000, roundToPaise(rawPropValue));

    return {
      homeLoanId: existingDraftId || undefined,
      requestedLoanAmount,
      loanPurpose: mapHomeLoanPurpose(form?.purpose),
      propertyStatus: mapHomeLoanPropertyStatus(form?.propertyStatus),
      approximatePropertyValue,
    };
  },

  async createDraftApplication(payload: LoanSubmissionPayload): Promise<string> {
    const baseUrl = await resolveBaseUrl();
    const url = `${baseUrl}/api/v1/loan/homeloan/requirements`;
    const dto = this.buildRequirementDto(payload, null);

    logger.info("[HomeLoanApi] Creating initial draft via POST...", { url, loanAmount: dto.requestedLoanAmount });
    const responseText = await authenticatedFetch(url, "POST", dto);

    try {
      const parsed = JSON.parse(responseText);
      return parsed.homeLoanId || responseText.replace(/^"|"$/g, "").trim();
    } catch {
      return responseText.replace(/^"|"$/g, "").trim();
    }
  },

  async updateDraftApplication(
    homeLoanId: string,
    payload: LoanSubmissionPayload
  ): Promise<string> {
    const baseUrl = await resolveBaseUrl();
    const url = `${baseUrl}/api/v1/loan/homeloan/requirements/${encodeURIComponent(homeLoanId)}`;
    const dto = this.buildRequirementDto(payload, homeLoanId);

    logger.info("[HomeLoanApi] Updating application via PUT...", { url });
    await authenticatedFetch(url, "PUT", dto);
    return homeLoanId;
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
          logger.warn(`[HomeLoanApi] Draft ${existingDraftId} not found (404). Falling back to POST...`);
          return await this.createDraftApplication(payload);
        }
        throw err;
      }
    }
    return this.createDraftApplication(payload);
  },

  async uploadDocuments(
    homeLoanId: string,
    documents: LoanDocumentUpload[]
  ): Promise<void> {
    if (!documents || documents.length === 0) return;

    const baseUrl = await resolveBaseUrl();
    const uploadUrl = `${baseUrl}/api/v1/loan/homeloan/${encodeURIComponent(homeLoanId)}/documents`;

    const formData = new FormData();
    let hasFiles = false;

    for (const doc of documents) {
      const docId = doc.documentId || doc.id;
      if (!doc.fileUri) continue;

      const fileUri = normalizeUri(doc.fileUri);
      const fileName = doc.fileName || `${docId}.pdf`;
      const mimeType = resolveMimeType(fileName, doc.mimeType);

      let partName: string | null = null;
      if (
        docId === "property_document" ||
        docId === "property_ownership" ||
        docId === "plot_ownership" ||
        docId === "plot_document"
      ) {
        partName = "propertyOwnershipDocument";
      } else if (docId === "bank_statement") {
        partName = "bankStatementIncomeDocument";
      } else if (docId === "property_quotation" || docId === "plot_quotation") {
        partName = "propertyQuotationBuilderDocument";
      } else if (docId === "additional_property_doc") {
        partName = "additionalPropertyDocument";
      } else if (docId === "construction_document") {
        partName = "constructionDocument";
      } else if (docId === "building_plan") {
        partName = "sanctionedBuildingPlan";
      } else if (docId === "construction_estimate") {
        partName = "constructionCostEstimate";
      } else if (docId === "renovation_estimate") {
        partName = "renovationCostEstimate";
      } else if (docId === "contractor_quotation") {
        partName = "contractorQuotation";
      } else if (docId === "existing_loan_statement") {
        partName = "existingLoanStatement";
      } else if (docId === "sale_agreement") {
        partName = "propertyDocumentCopy";
      } else if (docId === "foreclosure_statement") {
        partName = "foreclosureOutstandingStatement";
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

    logger.info(`[HomeLoanApi] Uploading documents for application ${homeLoanId}...`);
    try {
      await uploadViaXhr(uploadUrl, "POST", formData);
    } catch {
      await uploadViaXhr(uploadUrl, "PUT", formData);
    }
  },

  async submitDraftApplication(homeLoanId: string): Promise<string> {
    const baseUrl = await resolveBaseUrl();
    const url = `${baseUrl}/api/v1/loan/homeloan/requirements/${encodeURIComponent(homeLoanId)}/submit`;

    logger.info("[HomeLoanApi] Submitting home loan application...", { url });
    const responseText = await authenticatedFetch(url, "POST");
    try {
      const parsed = JSON.parse(responseText);
      return parsed.homeLoanId || responseText.replace(/^"|"$/g, "").trim() || homeLoanId;
    } catch {
      return responseText.replace(/^"|"$/g, "").trim() || homeLoanId;
    }
  },

  async submitApplication(
    payload: LoanSubmissionPayload,
    existingDraftId?: string | null
  ): Promise<LoanSubmissionResult> {
    const homeLoanId = await this.saveDraftApplication(payload, existingDraftId);

    if (payload.documents && payload.documents.length > 0) {
      try {
        await this.uploadDocuments(homeLoanId, payload.documents);
      } catch (uploadError) {
        logger.error("[HomeLoanApi] Error uploading home loan documents:", { uploadError });
      }
    }

    const finalApplicationId = await this.submitDraftApplication(homeLoanId);

    return {
      applicationId: finalApplicationId,
      submittedAt: new Date().toISOString(),
      isSyncedToServer: true,
    };
  },
};
