import { roundToPaise } from "../utils/moneyInput";
import { logger } from "@/core/logging/logger";
import { appendFilePart } from "@/shared/utils/formDataFile";
import type {
  LoanSubmissionPayload,
  LoanSubmissionResult,
} from "./loanSubmissionService";
import type { MachineryLoanFormData } from "../machinery/types/machinery.types";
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
 * Maps frontend Machinery Condition to backend enum.
 */
function mapMachineryCondition(condition?: string): string {
  if (!condition) return "NEW";
  const norm = condition.trim().toLowerCase();
  if (norm.includes("used") || norm.includes("pre-owned") || norm.includes("preowned")) {
    return "USED_PRE_OWNED";
  }
  return "NEW";
}

/**
 * Maps frontend Machinery Purchase Type to backend enum.
 */
function mapMachineryPurchaseType(purchaseType?: string): string {
  if (!purchaseType) return "AUTHORIZED_DEALER";
  const norm = purchaseType.trim().toLowerCase();
  if (norm.includes("direct") || norm.includes("manufacturer")) {
    return "DIRECT_FROM_MANUFACTURER";
  }
  if (norm.includes("other") || norm.includes("supplier")) {
    return "OTHER_SUPPLIER";
  }
  return "AUTHORIZED_DEALER";
}

/**
 * Maps frontend Machinery Type to backend enum.
 */
function mapMachineryType(type?: string): string {
  if (!type) return "MANUFACTURING_MACHINERY";
  const norm = type.trim().toLowerCase();
  if (norm.includes("cnc") || norm.includes("automation") || norm.includes("industrial")) {
    return "CNC_AUTOMATION_MACHINERY";
  }
  if (norm.includes("construct")) return "CONSTRUCTION_MACHINERY";
  if (norm.includes("agri")) return "AGRICULTURAL_MACHINERY";
  if (norm.includes("med")) return "MEDICAL_EQUIPMENT";
  if (norm.includes("print") && norm.includes("pack")) return "PRINTING_PACKAGING_MACHINERY";
  if (norm.includes("print")) return "PRINTING_MACHINERY";
  if (norm.includes("pack")) return "PACKAGING_MACHINERY";
  if (norm.includes("food")) return "FOOD_PROCESSING_MACHINERY";
  if (norm.includes("textile")) return "TEXTILE_MACHINERY";
  if (norm.includes("other")) return "OTHER";
  return "MANUFACTURING_MACHINERY";
}

/**
 * Machinery Loan API Service (aligned with Vehicle, Property, GST & ITR service architecture).
 */
export const machineryLoanApiService = {
  buildMachineryLoanDto(payload: LoanSubmissionPayload) {
    const form = payload.machineryFormData as MachineryLoanFormData | undefined;

    const rawLoanAmount = parseAmount(form?.requestedLoanAmount) || 500000;
    const loanAmount = Math.max(10000, roundToPaise(rawLoanAmount));

    const rawCost = parseAmount(form?.approximateMachineryCost) || 800000;
    const approximateMachineryCost = Math.max(10000, roundToPaise(rawCost));

    const machineryName = form?.machineryName?.trim() || "Industrial Machinery";
    const dealerName = form?.dealerName?.trim() || undefined;
    const machineryType = mapMachineryType(form?.machineryType);
    const machineryCondition = mapMachineryCondition(form?.machineryCondition);
    const purchaseType = mapMachineryPurchaseType(form?.purchaseType);

    const machineryTypeOther =
      form?.machineryType === "Other"
        ? form?.machineryTypeOther?.trim() || undefined
        : undefined;

    const purchaseTypeOther =
      form?.purchaseType === "Other Supplier"
        ? form?.purchaseTypeOther?.trim() || undefined
        : undefined;

    return {
      loanAmount,
      approximateMachineryCost,
      machineryName,
      dealerName,
      machineryType,
      machineryTypeOther,
      machineryCondition,
      purchaseType,
      purchaseTypeOther,
      businessName: payload.kycData?.fullName ? `${payload.kycData.fullName} Enterprise` : "Enterprise",
    };
  },

  async createDraftApplication(payload: LoanSubmissionPayload): Promise<string> {
    const baseUrl = await resolveBaseUrl();
    const url = `${baseUrl}/loan/machinery/save`;
    const dto = this.buildMachineryLoanDto(payload);

    logger.info("[MachineryLoanApi] Creating initial draft via POST...", { url });
    const responseText = await authenticatedFetch(url, "POST", dto);

    try {
      const parsed = JSON.parse(responseText);
      return parsed.machineryLoanId || parsed.id || responseText.replace(/^"|"$/g, "").trim();
    } catch {
      return responseText.replace(/^"|"$/g, "").trim();
    }
  },

  async updateDraftApplication(
    machineryLoanId: string,
    payload: LoanSubmissionPayload
  ): Promise<string> {
    const baseUrl = await resolveBaseUrl();
    const url = `${baseUrl}/loan/machinery/update/${encodeURIComponent(machineryLoanId)}`;
    const dto = this.buildMachineryLoanDto(payload);

    logger.info("[MachineryLoanApi] Updating application via PUT...", { url });
    await authenticatedFetch(url, "PUT", dto);
    return machineryLoanId;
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
          logger.warn(`[MachineryLoanApi] Draft ${existingDraftId} not found (404). Falling back to POST...`);
          return await this.createDraftApplication(payload);
        }
        throw err;
      }
    }
    return this.createDraftApplication(payload);
  },

  async uploadDocuments(
    machineryLoanId: string,
    documents: LoanDocumentUpload[]
  ): Promise<void> {
    if (!documents || documents.length === 0) return;

    const baseUrl = await resolveBaseUrl();
    const uploadUrl = `${baseUrl}/loan/machinery/application/${encodeURIComponent(machineryLoanId)}/documents`;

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
        docId === "machinery_new_quotation" ||
        docId === "machinery_used_purchase_document" ||
        docId.includes("quotation") ||
        docId.includes("purchase")
      ) {
        partName = "machineryQuotationFile";
      } else if (docId.includes("bank")) {
        partName = "bankStatementFile";
      } else if (docId.includes("gst")) {
        partName = "gstCertificateFile";
      } else if (docId.includes("udyam")) {
        partName = "udyamCertificateFile";
      } else if (docId.includes("business") || docId.includes("registration")) {
        partName = "businessRegistrationProofFile";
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

    logger.info(`[MachineryLoanApi] Uploading documents for application ${machineryLoanId}...`);
    try {
      await uploadViaXhr(uploadUrl, "POST", formData);
    } catch {
      await uploadViaXhr(uploadUrl, "PUT", formData);
    }
  },

  async submitDraftApplication(machineryLoanId: string): Promise<string> {
    const baseUrl = await resolveBaseUrl();
    const url = `${baseUrl}/loan/machinery/application/${encodeURIComponent(machineryLoanId)}/submit`;

    logger.info("[MachineryLoanApi] Submitting machinery loan application...", { url });
    const responseText = await authenticatedFetch(url, "POST");
    try {
      const parsed = JSON.parse(responseText);
      return parsed.machineryLoanId || parsed.id || responseText.replace(/^"|"$/g, "").trim() || machineryLoanId;
    } catch {
      return responseText.replace(/^"|"$/g, "").trim() || machineryLoanId;
    }
  },

  async submitApplication(
    payload: LoanSubmissionPayload,
    existingDraftId?: string | null
  ): Promise<LoanSubmissionResult> {
    const machineryLoanId = await this.saveDraftApplication(payload, existingDraftId);

    if (payload.documents && payload.documents.length > 0) {
      try {
        await this.uploadDocuments(machineryLoanId, payload.documents);
      } catch (uploadError) {
        logger.error("[MachineryLoanApi] Error uploading machinery documents:", { uploadError });
      }
    }

    const finalApplicationId = await this.submitDraftApplication(machineryLoanId);

    return {
      applicationId: finalApplicationId,
      submittedAt: new Date().toISOString(),
      isSyncedToServer: true,
    };
  },
};

