import { apiClient } from "../../../core/api/apiClient";
import { logger } from "../../../core/logging/logger";
import { getErrorMessage } from "@/core/error-handling/errorMessage";
import { getSubmittedIdeaDocuments } from "@/modules/ideaApplications/ideaDraftStorage";
import { fetchCompanyRegistrationDocumentDataUri } from "./companyRegistrationAppMapper";
import { fetchLoanDocumentDataUri } from "./loanDocUriHelper";
import { isLoanServiceId } from "../utils/applicationStatusUtils";

export const toDataUri = (val: unknown): string | null => {
  if (!val) return null;
  const str = String(val).trim();
  if (!str) return null;
  if (
    str.startsWith("data:") ||
    str.startsWith("http://") ||
    str.startsWith("https://") ||
    str.startsWith("file://") ||
    str.startsWith("content://")
  ) {
    return str;
  }
  if (str.length < 30) {
    return null;
  }
  let mime = "image/jpeg";
  if (str.startsWith("JVBERi0")) {
    mime = "application/pdf";
  } else if (str.startsWith("iVBORw0KGgo")) {
    mime = "image/png";
  } else if (str.startsWith("/9j/")) {
    mime = "image/jpeg";
  } else if (str.startsWith("R0lGOD")) {
    mime = "image/gif";
  } else if (str.startsWith("UklGR")) {
    mime = "image/webp";
  }
  return `data:${mime};base64,${str}`;
};

export const extractDocFromPayload = (
  payload: Record<string, any> | null | undefined,
  candidates: string[],
  normalizedDocName: string
): string | null => {
  if (!payload || typeof payload !== "object") return null;

  // 1. Direct key match (using find instead of loop)
  const directKey = candidates.find((key) => payload[key] && toDataUri(payload[key]));
  if (directKey) {
    return toDataUri(payload[directKey]);
  }

  // 2. Normalized key match
  const normCandidates = candidates.map((c) => c.toLowerCase().replace(/[^a-z0-9]/g, ""));
  const entries = Object.entries(payload).filter(([, v]) => Boolean(v));

  const normMatch = entries.find(([k]) => {
    const cleanK = k.toLowerCase().replace(/[^a-z0-9]/g, "");
    return normCandidates.includes(cleanK);
  });
  if (normMatch) {
    const uri = toDataUri(normMatch[1]);
    if (uri) return uri;
  }

  // 3. Substring match
  const subMatch = entries.find(([k]) => {
    const cleanK = k.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (cleanK.length <= 3) return false;
    const hasCandidateSubstring = normCandidates.some(
      (nc) => cleanK.includes(nc) || nc.includes(cleanK)
    );
    if (hasCandidateSubstring) return true;
    return cleanK.includes(normalizedDocName) || normalizedDocName.includes(cleanK);
  });
  if (subMatch) {
    const uri = toDataUri(subMatch[1]);
    if (uri) return uri;
  }

  return null;
};

export const getCandidateKeysForDoc = (normalized: string): string[] => {
  const candidateKeys: string[] = [];
  if (normalized.includes("pan") && !normalized.includes("company")) {
    candidateKeys.push("businessPanDocument", "panCard", "pan_card", "panDocument");
  }
  if (normalized.includes("aadhaar") || normalized.includes("aadhar")) {
    candidateKeys.push("aadhaarDocument", "aadhaarCard", "aadhaar_card", "aadharCard");
  }
  if (normalized.includes("businessreg") || normalized.includes("registrationproof")) {
    candidateKeys.push("businessRegistrationProof", "business_registration_proof");
  }
  if (normalized.includes("principalplace") || normalized.includes("addressproof") || normalized.includes("address")) {
    candidateKeys.push("principalPlaceAddressProof", "principal_place_address_proof", "addressProof");
  }
  if (normalized.includes("bankpassbook") || normalized.includes("cheque") || normalized.includes("passbook")) {
    candidateKeys.push("bankPassbookOrCancelledCheque", "bank_passbook_or_cancelled_cheque", "bankPassbook");
  }
  if (normalized.includes("photograph") || normalized.includes("passport") || normalized.includes("photo")) {
    candidateKeys.push("passportSizePhotograph", "passport_size_photograph", "photo");
  }
  if (normalized.includes("sales")) {
    candidateKeys.push("salesInvoice", "sales_invoice", "salesInvoices", "salesRegister");
  }
  if (normalized.includes("purchase")) {
    candidateKeys.push("purchaseInvoices", "purchase_invoices", "purchaseInvoice", "purchaseRegister");
  }
  if (normalized.includes("gstr2b") || normalized.includes("2b") || normalized.includes("itc")) {
    candidateKeys.push("gstr2bItcStatement", "gstr2b_itc_statement", "gstr2bStatement", "gstr2b");
  }
  if (normalized.includes("credit")) {
    candidateKeys.push("creditNotes", "credit_notes", "creditNote");
  }
  if (normalized.includes("debit")) {
    candidateKeys.push("debitNotes", "debit_notes", "debitNote");
  }
  if (normalized.includes("einvoice") || normalized.includes("irn")) {
    candidateKeys.push("eInvoiceData", "e_invoice_data", "einvoiceData", "EInvoiceData");
  }
  if (normalized.includes("eway")) {
    candidateKeys.push("eWayBillData", "e_way_bill_data", "ewayBillData", "EWayBillData");
  }
  if (normalized.includes("expense") || normalized.includes("voucher")) {
    candidateKeys.push("expenseInvoicesAndVouchers", "expense_invoices_and_vouchers", "expenseInvoices", "expenseBills");
  }
  if (normalized.includes("bank") && !normalized.includes("cheque") && !normalized.includes("passbook")) {
    candidateKeys.push("bankStatement", "bank_statement", "bankAccountStatement", "bankStatements");
  }
  if (normalized.includes("previous") && (normalized.includes("return") || normalized.includes("gst"))) {
    candidateKeys.push("previousGstReturns", "previous_gst_returns", "prevGstReturns");
  }
  if (normalized.includes("acknowledgement") || normalized.includes("ack") || (normalized.includes("previous") && normalized.includes("filing"))) {
    candidateKeys.push("previousFilingAcknowledgement", "previous_filing_acknowledgement", "prevGstAck");
  }
  if (normalized.includes("other") || normalized.includes("supporting")) {
    candidateKeys.push("otherSupportingDocuments", "other_supporting_documents", "otherDocs");
  }
  if (normalized.includes("form16") || normalized.includes("form16a")) {
    candidateKeys.push("form16PartAPartB", "form16_part_a_part_b", "form16Form16A", "form16");
  }
  if (normalized.includes("form26as") || normalized.includes("26as")) {
    candidateKeys.push("form26as", "form_26as");
  }
  if (normalized.includes("aistis") || normalized.includes("ais") || normalized.includes("tis")) {
    candidateKeys.push("aisTis", "ais_tis", "aisTisStatement");
  }
  if (normalized.includes("salary") || normalized.includes("payslip")) {
    candidateKeys.push("salaryPayslips", "salary_payslips", "payslips");
  }
  if (normalized.includes("capitalgain")) {
    candidateKeys.push("capitalGainsStatement", "capital_gains_statement", "capitalGains");
  }
  if (normalized.includes("turnover")) {
    candidateKeys.push("businessTurnover", "business_turnover", "turnoverProof");
  }
  if (normalized.includes("reconciliation") || normalized.includes("sheet")) {
    if (normalized.includes("2")) {
      candidateKeys.push("reconciliationFile2", "reconciliation_file_2");
    } else {
      candidateKeys.push("reconciliationFile1", "reconciliation_file_1");
    }
  }
  if (normalized.includes("notice")) {
    candidateKeys.push("noticeFile", "notice_file", "noticeDoc");
  }
  return candidateKeys;
};

/**
 * Fetches the document base64 payload from existing module endpoints on-demand for preview.
 */
export async function fetchDocumentDataUri(
  serviceId: string | undefined,
  formData: Record<string, any> | undefined,
  docName: string,
  explicitDocumentKey?: string
): Promise<string | null> {
  const fd = formData || {};
  const normalized = docName.toLowerCase().replace(/[^a-z0-9]/g, "");
  const candidateKeys = getCandidateKeysForDoc(normalized);
  const sId = (serviceId || "").toLowerCase();

  // 0. GST Amendment
  if (sId.includes("amendment") || (!sId && (fd.amendmentId || fd.section))) {
    const amendmentId = fd.amendmentId || fd.id || fd.arn;
    const section = String(fd.section || "").toLowerCase();
    if (amendmentId) {
      let secEndpoint = "signatory";
      if (section.includes("legal")) secEndpoint = "legal-name";
      else if (section.includes("principal")) secEndpoint = "principal-place";
      else if (section.includes("additional")) secEndpoint = "additional-place";
      else if (section.includes("bank")) secEndpoint = "bank-account";
      else if (section.includes("contact")) secEndpoint = "contact";

      try {
        const res = await apiClient.get<Record<string, any>>(
          `/api/v1/gst/amendment/${secEndpoint}/record/${encodeURIComponent(String(amendmentId).trim())}`
        );
        if (res?.imageData) {
          return toDataUri(res.imageData);
        }
      } catch (err) {
        logger.debug("[applicationService] GST Amendment document fetch error:", { error: getErrorMessage(err) });
      }
    }
  }

  // 1. GST Filing
  if (
    (sId.includes("filing") && sId.includes("gst")) ||
    (!sId && (fd.gstfilingId || fd.filingId))
  ) {
    const filingId = fd.filingId || fd.gstfilingId || fd.id || fd.documentId || fd.arn;
    if (filingId) {
      try {
        const res = await apiClient.get<Record<string, any>>(
          `/api/v1/gst/filing/documents/${encodeURIComponent(String(filingId).trim())}`
        );
        const match = extractDocFromPayload(res, candidateKeys, normalized);
        if (match) return match;
      } catch (err) {
        logger.debug("[applicationService] GST Filing document fetch error:", { error: getErrorMessage(err) });
      }
    }
  }

  // 2. GST Registration
  if (
    sId.includes("registration") ||
    sId === "gst-registration" ||
    (!sId && fd.gstId)
  ) {
    const docId = fd.documentId || fd.gstId || fd.id;
    if (docId) {
      try {
        const res = await apiClient.get<Record<string, any>>(
          `/api/v1/gst/documents/${encodeURIComponent(String(docId).trim())}`
        );
        const match = extractDocFromPayload(res, candidateKeys, normalized);
        if (match) return match;
      } catch (err) {
        logger.debug("[applicationService] GST Registration document fetch error:", { error: getErrorMessage(err) });
      }
    }
  }

  // 3. GST Compliance
  if (sId.includes("compliance") || (!sId && fd.complianceId)) {
    const gstin = fd.gstin || fd.gstNumber;
    const compId = fd.complianceId || fd.id;
    if (gstin && compId) {
      try {
        const res = await apiClient.get<Record<string, any>>(
          `/api/v1/gst/compliance/${encodeURIComponent(String(gstin).trim())}/${encodeURIComponent(String(compId).trim())}`
        );
        const match = extractDocFromPayload(res, candidateKeys, normalized);
        if (match) return match;
      } catch (err) {
        logger.debug("[applicationService] GST Compliance document fetch error:", { error: getErrorMessage(err) });
      }
    }
  }

  // 4. ITR Filing
  if (sId === "itr-filing" || sId === "itr" || (!sId && fd.itrId)) {
    const docId = fd.documentId || fd.itrId || fd.id;
    if (docId) {
      try {
        const res = await apiClient.get<Record<string, any>>(
          `/api/v1/itr/documents/${encodeURIComponent(String(docId).trim())}`
        );
        const match = extractDocFromPayload(res, candidateKeys, normalized);
        if (match) return match;
      } catch (err) {
        logger.debug("[applicationService] ITR Filing document fetch error:", { error: getErrorMessage(err) });
      }
    }
  }

  // 5. Revised ITR
  if (sId.includes("revised") || (!sId && fd.revisedItrId)) {
    const docId = fd.documentId || fd.revisedItrId || fd.id;
    if (docId) {
      try {
        const res = await apiClient.get<Record<string, any>>(
          `/api/v1/itr/revised/document/${encodeURIComponent(String(docId).trim())}`
        );
        const match = extractDocFromPayload(res, candidateKeys, normalized);
        if (match) return match;
      } catch (err) {
        logger.debug("[applicationService] Revised ITR document fetch error:", { error: getErrorMessage(err) });
      }
    }
  }

  // 6. TDS Refund
  if (sId.includes("tds") || (!sId && fd.tdsRefundId)) {
    const tdsId = fd.tdsRefundId || fd.id;
    if (tdsId) {
      try {
        const res = await apiClient.get<Record<string, any>>(
          `/tds-refund/get/${encodeURIComponent(String(tdsId).trim())}`
        );
        const match = extractDocFromPayload(res, candidateKeys, normalized);
        if (match) return match;
      } catch (err) {
        logger.debug("[applicationService] TDS Refund document fetch error:", { error: getErrorMessage(err) });
      }
    }
  }

  // 6.4 Company Registration V1 Document Content
  if (
    sId.includes("company") ||
    Boolean(fd.companyRegistrationId) ||
    /^CR\d+/i.test(String(fd.applicationNumber || fd.id || ""))
  ) {
    const crUri = await fetchCompanyRegistrationDocumentDataUri(fd, docName).catch((err: unknown) => {
      logger.debug("[applicationService] Company Registration document fetch error:", { error: getErrorMessage(err) });
      return null;
    });
    if (crUri) return crUri;
  }

  // 6.4b Loan Services Document Content
  if (isLoanServiceId(sId, typeof fd.category === "string" ? fd.category : undefined) || Boolean(fd.loanCategoryId)) {
    const loanUri = await fetchLoanDocumentDataUri(sId || undefined, fd, docName, explicitDocumentKey).catch(
      (err: unknown) => {
        logger.debug("[applicationService] Loan document fetch error:", { error: getErrorMessage(err) });
        return null;
      }
    );
    if (loanUri) return loanUri;
  }

  // 6.5 Business & Projects Applications
  if (sId.includes("business") || sId.includes("idea") || sId.includes("project") || fd.id) {
    const appId = String(fd.id || "").trim();
    const cached = appId ? await getSubmittedIdeaDocuments(appId).catch(() => null) : null;
    if (cached && typeof cached === "object") {
      const matchedFile = Object.entries(cached).find(([docKey, docFile]) => {
        const cleanKey = docKey.toLowerCase().replace(/[^a-z0-9]/g, "");
        const cleanName = (docFile?.fileName || "").toLowerCase().replace(/[^a-z0-9]/g, "");
        return cleanKey === normalized || cleanName.includes(normalized) || normalized.includes(cleanKey);
      });
      if (matchedFile?.[1]?.fileUri) return matchedFile[1].fileUri;
    }
  }

  // 7. Fallback: inspect formData itself
  const fdMatch = extractDocFromPayload(fd, candidateKeys, normalized);
  if (fdMatch) return fdMatch;

  const list = Array.isArray(fd.documents)
    ? fd.documents
    : Array.isArray(fd.uploadedDocuments)
    ? fd.uploadedDocuments
    : [];

  const matchedItem = list.find((item: any) => {
    if (!item || typeof item !== "object") return false;
    const itemNorm = (item.name || item.fileName || item.id || "")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");
    return (
      itemNorm === normalized ||
      (itemNorm.length > 3 && (normalized.includes(itemNorm) || itemNorm.includes(normalized)))
    );
  });

  if (matchedItem) {
    const candidateUri = matchedItem.fileUri || matchedItem.uri || matchedItem.url || matchedItem.fileUrl;
    if (candidateUri) {
      return toDataUri(candidateUri);
    }
  }

  return null;
}
