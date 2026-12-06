import { logger } from "@/core/logging/logger";
import { appendFilePart } from "@/shared/utils/formDataFile";
import type {
  LoanSubmissionPayload,
  LoanSubmissionResult,
} from "./loanSubmissionService";
import type { LoanDocumentUpload } from "../types/loanReview.types";
import {
  authenticatedFetch,
  normalizeUri,
  parseAmount,
  resolveBaseUrl,
  resolveMimeType,
  uploadViaXhr,
} from "./loanApiHelper";

const BASE_PATH = "/loan/project-finance/application";

/** "project_finance_id_proof" -> "id-proof": the type the backend stores the file under. */
const toBackendDocumentType = (documentId: string): string =>
  documentId.replace(/^project_finance_/, "").replace(/_/g, "-");

const readId = (responseText: string): string => {
  try {
    return JSON.parse(responseText).id;
  } catch {
    return responseText.replace(/^"|"$/g, "").trim();
  }
};

/** Project Finance backend calls: draft save/update, documents and submission. */
export const projectFinanceLoanApiService = {
  buildDto(payload: LoanSubmissionPayload) {
    const form = payload.projectFinanceFormData;
    const isBusiness = form?.applicantType === "Business";
    return {
      projectName: form?.projectName,
      projectCategory: form?.projectCategory,
      projectCategoryOther: form?.projectCategoryOther || undefined,
      projectDescription: form?.projectDescription,
      projectStatus: form?.projectStatus,
      projectStage: form?.projectStage,
      projectLocation: form?.projectLocation,
      totalProjectCost: parseAmount(form?.totalProjectCost),
      requiredFundingAmount: parseAmount(form?.requiredFundingAmount),
      ownInvestment: parseAmount(form?.ownInvestment),
      fundingPurpose: form?.fundingPurpose,
      fundingPurposeOther: form?.fundingPurposeOther || undefined,
      fundUtilization: form?.fundUtilization,
      fundingTimeline: form?.fundingTimeline,
      applicantType: form?.applicantType,
      companyName: isBusiness ? form?.companyName : undefined,
      companyConstitution: isBusiness ? form?.companyConstitution : undefined,
      companyRegistrationNumber: isBusiness
        ? form?.companyRegistrationNumber || undefined
        : undefined,
    };
  },

  /** Creates the draft on the server, or updates it when it already exists there. */
  async saveDraftApplication(
    payload: LoanSubmissionPayload,
    existingDraftId?: string | null
  ): Promise<string> {
    const baseUrl = await resolveBaseUrl();
    const dto = this.buildDto(payload);
    // A reference made on the device before the backend existed is not a server id.
    if (existingDraftId && !existingDraftId.startsWith("local-")) {
      logger.info("[ProjectFinanceApi] Updating draft...", { existingDraftId });
      await authenticatedFetch(
        `${baseUrl}${BASE_PATH}/${encodeURIComponent(existingDraftId)}`,
        "PUT",
        dto
      );
      return existingDraftId;
    }
    logger.info("[ProjectFinanceApi] Saving draft...");
    return readId(await authenticatedFetch(`${baseUrl}${BASE_PATH}`, "POST", dto));
  },

  /** Makes the server's documents match the ones currently attached. */
  async uploadDocuments(
    applicationId: string,
    documents: LoanDocumentUpload[]
  ): Promise<void> {
    const baseUrl = await resolveBaseUrl();
    const docsUrl = `${baseUrl}${BASE_PATH}/${encodeURIComponent(applicationId)}/documents`;

    const attached = new Map<string, LoanDocumentUpload>();
    for (const doc of documents) {
      if (doc.fileUri) attached.set(toBackendDocumentType(doc.documentId || doc.id), doc);
    }

    // Documents removed in the app are removed on the server too.
    try {
      const existing = JSON.parse(await authenticatedFetch(docsUrl, "GET"));
      for (const type of (existing?.uploadedDocuments ?? []) as string[]) {
        if (!attached.has(type)) {
          await authenticatedFetch(`${docsUrl}/${encodeURIComponent(type)}`, "DELETE");
        }
      }
    } catch (err) {
      logger.warn("[ProjectFinanceApi] Could not sync removed documents", { err });
    }

    for (const [type, doc] of attached) {
      const fileName = doc.fileName || `${type}.pdf`;
      const formData = new FormData();
      appendFilePart(formData, "file", {
        uri: normalizeUri(doc.fileUri),
        name: fileName,
        type: resolveMimeType(fileName, doc.mimeType),
      });
      await uploadViaXhr(`${docsUrl}/${encodeURIComponent(type)}`, "POST", formData);
    }
  },

  async submitDraftApplication(applicationId: string): Promise<string> {
    const baseUrl = await resolveBaseUrl();
    const text = await authenticatedFetch(
      `${baseUrl}${BASE_PATH}/${encodeURIComponent(applicationId)}/submit`,
      "POST"
    );
    return readId(text) || applicationId;
  },

  async submitApplication(
    payload: LoanSubmissionPayload,
    existingDraftId?: string | null
  ): Promise<LoanSubmissionResult> {
    const id = await this.saveDraftApplication(payload, existingDraftId);
    await this.uploadDocuments(id, payload.documents ?? []);
    const applicationId = await this.submitDraftApplication(id);
    return {
      applicationId,
      submittedAt: new Date().toISOString(),
      isSyncedToServer: true,
    };
  },
};
