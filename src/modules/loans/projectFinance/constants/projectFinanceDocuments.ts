import {
  ALL_UPLOAD_SOURCES,
  DEFAULT_ALLOWED_MIME_TYPES,
  MAX_DOCUMENT_SIZE_BYTES,
} from "../../constants/loanDocuments";
import type { LoanDocumentRequirement } from "../../types/loanReview.types";
import type { ProjectFinanceFormData } from "../types/projectFinance.types";

export const PROJECT_FINANCE_DOCUMENT_IDS = {
  idProof: "project_finance_id_proof",
  addressProof: "project_finance_address_proof",
  projectReport: "project_finance_project_report",
  costEstimate: "project_finance_cost_estimate",
  bankStatements: "project_finance_bank_statements",
  businessRegistration: "project_finance_business_registration",
  siteDocuments: "project_finance_site_documents",
} as const;

const doc = (
  id: string,
  icon: LoanDocumentRequirement["icon"],
  name: string,
  description: string,
  isMandatory: boolean
): LoanDocumentRequirement => ({
  id,
  icon,
  name,
  description,
  isMandatory,
  allowedMimeTypes: DEFAULT_ALLOWED_MIME_TYPES,
  maxSizeBytes: MAX_DOCUMENT_SIZE_BYTES,
  uploadSources: ALL_UPLOAD_SOURCES,
});

/** Documents for a funding request; the business registration is asked of businesses only. */
export function getProjectFinanceDocuments(
  formData?: ProjectFinanceFormData
): LoanDocumentRequirement[] {
  const ids = PROJECT_FINANCE_DOCUMENT_IDS;
  const documents = [
    doc(ids.idProof, "card-outline", "ID Proof", "PAN or Aadhaar of the applicant", true),
    doc(
      ids.addressProof,
      "home-outline",
      "Address Proof",
      "Aadhaar, utility bill, rent agreement or similar",
      true
    ),
    doc(
      ids.projectReport,
      "document-text-outline",
      "Project Report / Proposal",
      "Detailed project report, business plan or proposal",
      true
    ),
    doc(
      ids.costEstimate,
      "calculator-outline",
      "Cost Estimate / Quotations",
      "Estimates or quotations supporting the project cost",
      false
    ),
    doc(
      ids.bankStatements,
      "wallet-outline",
      "Bank Statements (6 months)",
      "Recent bank statements of the applicant or business",
      false
    ),
  ];

  if (formData?.applicantType === "Business") {
    documents.push(
      doc(
        ids.businessRegistration,
        "business-outline",
        "Business Registration / GST",
        "Incorporation certificate, Udyam or GST registration",
        false
      )
    );
  }

  documents.push(
    doc(
      ids.siteDocuments,
      "map-outline",
      "Land / Site Documents",
      "Ownership, lease or approval documents for the project site",
      false
    )
  );

  return documents;
}
