import { logger } from "@/core/logging/logger";
import { appendFilePart } from "@/shared/utils/formDataFile";
import { useAuthStore } from "@/modules/authentication/store/authStore";
import { authStorage } from "@/modules/authentication/services/authStorage";
import type {
  LoanSubmissionPayload,
  LoanSubmissionResult,
} from "./loanSubmissionService";
import type { PersonalLoanFormData } from "../personalLoan/types/personalLoan.types";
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
 * Maps frontend job type to backend enum:
 * [PRIVATE, GOVERNMENT, PUBLIC_SECTOR, SELF_EMPLOYED, PROFESSIONAL, OTHER]
 */
function mapJobType(jobType?: string): string {
  if (!jobType) return "OTHER";
  const norm = jobType.trim().toLowerCase();
  if (norm.includes("gov")) return "GOVERNMENT";
  if (norm.includes("public")) return "PUBLIC_SECTOR";
  if (norm.includes("professional") || norm.includes("self-employed professional")) return "PROFESSIONAL";
  if (norm.includes("self")) return "SELF_EMPLOYED";
  if (norm.includes("priv")) return "PRIVATE";
  return "OTHER";
}

/**
 * Maps frontend nature of business to backend enum:
 * [TRADING, SERVICES, MANUFACTURING, RETAIL, PROFESSIONAL, OTHER]
 */
function mapNatureOfBusiness(nature?: string): string {
  if (!nature) return "SERVICES";
  const norm = nature.trim().toUpperCase();
  if (norm.includes("TRAD")) return "TRADING";
  if (norm.includes("SERV")) return "SERVICES";
  if (norm.includes("MANUF")) return "MANUFACTURING";
  if (norm.includes("RETAIL")) return "RETAIL";
  if (norm.includes("PROF")) return "PROFESSIONAL";
  return "OTHER";
}

/**
 * Maps frontend personal loan purpose to backend enum:
 * [PERSONAL_EXPENSES, MEDICAL_EMERGENCY, HOME_RENOVATION, DEBT_CONSOLIDATION,
 *  TRAVEL_AND_VACATION, WEDDING_FAMILY_EVENT, HIGHER_EDUCATION, OTHER]
 */
function mapLoanPurpose(purpose?: string): string {
  if (!purpose) return "PERSONAL_EXPENSES";
  const norm = purpose.trim().toLowerCase();
  if (norm.includes("med")) return "MEDICAL_EMERGENCY";
  if (norm.includes("edu")) return "HIGHER_EDUCATION";
  if (norm.includes("wed") || norm.includes("family")) return "WEDDING_FAMILY_EVENT";
  if (norm.includes("renov") || norm.includes("home")) return "HOME_RENOVATION";
  if (norm.includes("trav") || norm.includes("vacation")) return "TRAVEL_AND_VACATION";
  if (norm.includes("debt") || norm.includes("consolid")) return "DEBT_CONSOLIDATION";
  return "PERSONAL_EXPENSES";
}

/**
 * Personal Loan API Service (aligned with GST & ITR service architecture).
 */
export const personalLoanApiService = {
  buildApplicationDto(payload: LoanSubmissionPayload, existingDraftId?: string | null) {
    const form = payload.personalFormData as PersonalLoanFormData | undefined;
    const isSalaried = form?.employmentType === "salaried";

    const rawAmount = parseAmount(form?.loanAmount || form?.requestedAmount) || 50000;
    const loanAmount = Math.max(10000, Math.min(100000000, Math.round(rawAmount)));

    const rawSalary = parseAmount(form?.monthlySalary || form?.monthlyNetSalary);
    const rawIncome = parseAmount(form?.monthlyIncome || form?.averageMonthlyIncome);

    const authState = useAuthStore.getState();
    const custId =
      (payload.kycData as any)?.customerId ||
      authState.customer?.customerId ||
      authState.authenticatedUser?.customerId ||
      (authState.customer as any)?.custId ||
      authStorage.getUser()?.customerId ||
      undefined;

    return {
      id: existingDraftId || undefined,
      custId: custId || undefined,
      loanAmount,
      employmentType: isSalaried ? "SALARIED" : "SELF_EMPLOYED",
      employerName: isSalaried ? (form?.companyName || form?.employerName || "Employer").slice(0, 100) : null,
      jobType: isSalaried ? mapJobType(form?.jobType) : null,
      workExperience: isSalaried ? (form?.workExperience || "1 - 3 years").slice(0, 50) : null,
      salaryCreditMethod: isSalaried ? (form?.salaryCreditMethod || "Bank Account").slice(0, 30) : null,
      monthlyNetSalary: isSalaried ? (rawSalary || 25000) : null,
      businessOrProfessionName: !isSalaried ? (form?.professionName || form?.businessOrProfessionName || "Self Employed").slice(0, 150) : null,
      natureOfBusiness: !isSalaried ? mapNatureOfBusiness(form?.natureOfBusiness) : null,
      averageMonthlyIncome: !isSalaried ? (rawIncome || 35000) : null,
      yearsInBusiness: !isSalaried ? (form?.yearsInBusiness || "1 - 2 years").slice(0, 50) : null,
      loanPurpose: mapLoanPurpose(form?.purpose),
      tenureMonths: 24,
      purpose: (form?.purpose || "Personal Expenses").slice(0, 100),
      purposeOther: form?.purposeOther ? form?.purposeOther.slice(0, 255) : null,
      existingLoanStatus: "NO_EXISTING_LOANS",
      primaryBankName: "State Bank of India",
      accountNumber: null,
      ifscCode: null,
    };
  },

  async createDraftApplication(payload: LoanSubmissionPayload): Promise<string> {
    const baseUrl = await resolveBaseUrl();
    const url = `${baseUrl}/loan/personal/application/save`;
    const dto = this.buildApplicationDto(payload, null);

    logger.info("[PersonalLoanApi] Creating initial draft via POST...", { url, loanAmount: dto.loanAmount });
    const responseText = await authenticatedFetch(url, "POST", dto);

    try {
      const parsed = JSON.parse(responseText);
      return parsed.id || responseText.replace(/^"|"$/g, "").trim();
    } catch {
      return responseText.replace(/^"|"$/g, "").trim();
    }
  },

  async updateDraftApplication(
    applicationId: string,
    payload: LoanSubmissionPayload
  ): Promise<string> {
    const baseUrl = await resolveBaseUrl();
    const url = `${baseUrl}/loan/personal/application/update/${encodeURIComponent(applicationId)}`;
    const dto = this.buildApplicationDto(payload, applicationId);

    logger.info("[PersonalLoanApi] Updating application via PUT...", { url });
    await authenticatedFetch(url, "PUT", dto);
    return applicationId;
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
          logger.warn(`[PersonalLoanApi] Draft ${existingDraftId} not found (404). Falling back to POST...`);
          return await this.createDraftApplication(payload);
        }
        throw err;
      }
    }
    return this.createDraftApplication(payload);
  },

  async uploadDocuments(
    applicationId: string,
    documents: LoanDocumentUpload[]
  ): Promise<void> {
    if (!documents || documents.length === 0) return;

    const baseUrl = await resolveBaseUrl();
    const updateUrl = `${baseUrl}/loan/personal/documents/update/${encodeURIComponent(applicationId)}`;
    const saveUrl = `${baseUrl}/loan/personal/documents/save?loanApplicationId=${encodeURIComponent(applicationId)}`;

    const formData = new FormData();
    let hasFiles = false;

    for (const doc of documents) {
      const docId = doc.documentId || doc.id;
      if (!doc.fileUri) continue;

      const fileUri = normalizeUri(doc.fileUri);
      const fileName = doc.fileName || `${docId}.pdf`;
      const mimeType = resolveMimeType(fileName, doc.mimeType);

      let partName: string | null = null;
      if (docId === "pan_card") {
        partName = "panCardFile";
      } else if (docId === "bank_statement") {
        partName = "bankStatementsFile";
      } else if (docId === "itr_acknowledgment") {
        partName = "itrAcknowledgmentFile";
      } else if (docId === "aadhaar_card") {
        partName = "aadhaarCardFile";
      } else if (docId === "salary_slips") {
        partName = "salarySlipsFile";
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

    logger.info(`[PersonalLoanApi] Uploading documents for application ${applicationId}...`);
    try {
      await uploadViaXhr(updateUrl, "PUT", formData);
    } catch {
      await uploadViaXhr(saveUrl, "POST", formData);
    }
  },

  async submitDraftApplication(applicationId: string): Promise<string> {
    const baseUrl = await resolveBaseUrl();
    const url = `${baseUrl}/loan/personal/application/${encodeURIComponent(applicationId)}/submit`;

    logger.info("[PersonalLoanApi] Submitting personal loan application...", { url });
    const responseText = await authenticatedFetch(url, "POST");
    try {
      const parsed = JSON.parse(responseText);
      return parsed.id || responseText.replace(/^"|"$/g, "").trim() || applicationId;
    } catch {
      return responseText.replace(/^"|"$/g, "").trim() || applicationId;
    }
  },

  async submitApplication(
    payload: LoanSubmissionPayload,
    existingDraftId?: string | null
  ): Promise<LoanSubmissionResult> {
    const applicationId = await this.saveDraftApplication(payload, existingDraftId);

    if (payload.documents && payload.documents.length > 0) {
      try {
        await this.uploadDocuments(applicationId, payload.documents);
      } catch (uploadError) {
        logger.error("[PersonalLoanApi] Error uploading documents:", { uploadError });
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
