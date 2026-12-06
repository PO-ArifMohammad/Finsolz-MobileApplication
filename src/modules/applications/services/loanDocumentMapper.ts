import { apiClient } from '@/core/api/apiClient';
import type { LoanServiceId } from './loanApplicationMapper';
import { fetchLoanApplicationById, toLoanDataUri, unwrapLoanArray } from './loanApplicationMapper';

const formatFileSize = (bytes?: number | null): string | undefined => {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes <= 0) return undefined;
  return bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(2)} MB` : `${(bytes / 1024).toFixed(1)} KB`;
};

const PERSONAL_DOC_FIELDS = [
  { sizeKey: 'panCardFileSize', mimeKey: 'panCardFileContentType', docKey: 'pancardfile', label: 'PAN Card' },
  { sizeKey: 'aadhaarCardFileSize', mimeKey: 'aadhaarCardFileContentType', docKey: 'aadhaarcard', label: 'Aadhaar Card' },
  { sizeKey: 'addressProofFileSize', mimeKey: 'addressProofFileContentType', docKey: 'addressproof', label: 'Address Proof' },
  { sizeKey: 'photographFileSize', mimeKey: 'photographFileContentType', docKey: 'photograph', label: 'Passport Photograph' },
  { sizeKey: 'bankStatementsFileSize', mimeKey: 'bankStatementsFileContentType', docKey: 'bankstatements', label: 'Bank Statements' },
  { sizeKey: 'salarySlipsFileSize', mimeKey: 'salarySlipsFileContentType', docKey: 'salaryslips', label: 'Salary Slips' },
  { sizeKey: 'itrAcknowledgmentFileSize', mimeKey: 'itrAcknowledgmentFileContentType', docKey: 'itracknowledgment', label: 'ITR Acknowledgment' },
] as const;

const MACHINERY_DOC_FIELDS = [
  { field: 'machineryQuotationFile', label: 'Machinery Quotation' },
  { field: 'bankStatementFile', label: 'Bank Statement' },
  { field: 'gstCertificateFile', label: 'GST Certificate' },
  { field: 'businessRegistrationProofFile', label: 'Business Registration Proof' },
  { field: 'udyamCertificateFile', label: 'Udyam Certificate' },
] as const;

const BUSINESS_DOC_FIELDS = [
  { field: 'panCardFile', docKey: 'pan_card', label: 'PAN Card' },
  { field: 'aadhaarCardFile', docKey: 'aadhaar_card', label: 'Aadhaar Card' },
  { field: 'kycDirectorsFile', docKey: 'kyc_directors', label: 'Directors KYC' },
  { field: 'businessAddressProofFile', docKey: 'business_address_proof', label: 'Business Address Proof' },
  { field: 'bankStatementsFile', docKey: 'bank_statement', label: 'Bank Statements' },
  { field: 'gstCertificateFile', docKey: 'gst_certificate', label: 'GST Certificate' },
  { field: 'gstReturnsFile', docKey: 'gst_returns', label: 'GST Returns' },
  { field: 'businessItrFile', docKey: 'business_itr', label: 'Business ITR' },
  { field: 'auditedBalanceSheetFile', docKey: 'audited_balance_sheet', label: 'Audited Balance Sheet' },
  { field: 'profitLossStatementFile', docKey: 'financial_statements', label: 'Profit & Loss Statement' },
  { field: 'cashFlowStatementFile', docKey: 'cash_flow_statement', label: 'Cash Flow Statement' },
  { field: 'udyamCertificateFile', docKey: 'udyam_certificate', label: 'Udyam Certificate' },
  { field: 'businessRegistrationProofFile', docKey: 'business_proof', label: 'Business Registration Proof' },
  { field: 'businessExpansionDocumentFile', docKey: 'project_quotation', label: 'Project / Expansion Quotation' },
] as const;

const PROJECT_FINANCE_DOC_LABELS: Record<string, string> = {
  'id-proof': 'ID Proof',
  'address-proof': 'Address Proof',
  'project-report': 'Detailed Project Report',
  'cost-estimate': 'Project Cost Estimate',
  'bank-statements': 'Bank Statements',
  'business-registration': 'Business Registration Proof',
  'site-documents': 'Land / Site Documents',
};

const KNOWN_LOAN_IDS = new Set<string>([
  'personal-loan',
  'home-loan',
  'property-loan',
  'vehicle-loan',
  'machinery-loan',
  'msme-loan',
  'business-loan',
  'project-finance',
]);

const inferLoanCategoryFromId = (appId: string, explicitServiceId?: string): LoanServiceId | null => {
  const cleanSid = (explicitServiceId || '').toLowerCase().replace(/^loan-/, '');
  if (cleanSid && KNOWN_LOAN_IDS.has(cleanSid)) return cleanSid as LoanServiceId;
  const upper = appId.trim().toUpperCase();
  if (upper.startsWith('LOAN-PF') || upper.includes('PF')) return 'project-finance';
  if (upper.startsWith('LOAN-BIZ') || upper.startsWith('BL')) return 'business-loan';
  if (upper.startsWith('HL')) return 'home-loan';
  if (upper.startsWith('VL') || upper.startsWith('VEH')) return 'vehicle-loan';
  if (upper.startsWith('PL') || upper.startsWith('PER')) return 'personal-loan';
  if (upper.startsWith('PRL') || upper.startsWith('PROP')) return 'property-loan';
  if (upper.startsWith('ML') || upper.startsWith('MACH')) return 'machinery-loan';
  if (upper.startsWith('MSME')) return 'msme-loan';
  return null;
};

/** Fetches backend uploaded documents metadata (and inline bytes where available) for a loan application. */
export const fetchLoanDocumentsForApp = async (
  appId: string,
  explicitServiceId?: string,
): Promise<Record<string, unknown>[]> => {
  const cleanId = appId.trim();
  if (!cleanId) return [];
  const category =
    inferLoanCategoryFromId(cleanId, explicitServiceId) ||
    ((await fetchLoanApplicationById(cleanId))?.serviceId as LoanServiceId | undefined) ||
    null;
  if (!category) return [];
  const encId = encodeURIComponent(cleanId);

  if (category === 'personal-loan') {
    const dto = await apiClient.get<Record<string, unknown>>(`/loan/personal/documents/${encId}`).catch(() => null);
    if (!dto) return [];
    return PERSONAL_DOC_FIELDS.filter((f) => Number(dto[f.sizeKey] || 0) > 0).map((f) => ({
      documentKey: f.docKey,
      documentType: f.label,
      fileName: f.label,
      fileSize: formatFileSize(Number(dto[f.sizeKey])),
      fileType: typeof dto[f.mimeKey] === 'string' ? dto[f.mimeKey] : undefined,
      uploadedAt: dto.createdAt as string | undefined,
    }));
  }

  if (category === 'home-loan') {
    const dto = await apiClient.get<{ documents?: Record<string, unknown>[] }>(`/api/v1/loan/homeloan/${encId}/documents`).catch(() => null);
    return (dto?.documents || [])
      .filter((d) => Boolean(d.uploaded))
      .map((d) => ({
        documentKey: String(d.documentType || ''),
        documentType: String(d.documentName || d.documentType || 'Document'),
        fileName: String(d.documentName || d.documentType || 'Document'),
      }));
  }

  if (category === 'property-loan') {
    const items = unwrapLoanArray<Record<string, unknown>>(
      await apiClient.get<unknown>(`/api/v1/loan/property/application/${encId}/documents`).catch(() => []),
    );
    return items.filter((d) => Boolean(d.uploaded)).map((d) => ({
      documentKey: String(d.documentType || ''),
      documentType: String(d.displayName || d.documentType || 'Document'),
      fileName: String(d.fileName || d.displayName || d.documentType || 'Document'),
      fileSize: formatFileSize(Number(d.fileSize)),
      uploadedAt: d.uploadedAt as string | undefined,
    }));
  }

  if (category === 'vehicle-loan') {
    const items = unwrapLoanArray<Record<string, unknown>>(
      await apiClient.get<unknown>(`/loan/vehicle-loan/application/${encId}/documents`).catch(() => []),
    );
    const dto = items[0];
    if (!dto) return [];
    return [
      dto.vehicleQuotationUploaded ? { documentKey: 'VEHICLE_QUOTATION', documentType: 'Vehicle Quotation', fileName: 'Vehicle Quotation' } : null,
      dto.bookingReceiptUploaded ? { documentKey: 'BOOKING_RECEIPT', documentType: 'Booking Receipt', fileName: 'Booking Receipt' } : null,
      dto.rcCopyUploaded ? { documentKey: 'RC_COPY', documentType: 'RC Copy', fileName: 'RC Copy' } : null,
    ].filter((x): x is { documentKey: string; documentType: string; fileName: string } => x !== null);
  }

  if (category === 'machinery-loan') {
    const dto = await apiClient.get<Record<string, unknown>>(`/loan/machinery/documents/${encId}`).catch(() => null);
    if (!dto) return [];
    return MACHINERY_DOC_FIELDS.filter((f) => Boolean(dto[f.field])).map((f) => ({
      documentKey: f.field,
      documentType: f.label,
      fileName: f.label,
      fileUrl: toLoanDataUri(String(dto[f.field])),
      uploadedAt: dto.createdAt as string | undefined,
    }));
  }

  if (category === 'msme-loan') {
    const items = unwrapLoanArray<Record<string, unknown>>(
      await apiClient.get<unknown>(`/loan/msme/application/${encId}/documents`).catch(() => []),
    );
    return items.filter((d) => Boolean(d.uploaded)).map((d) => ({
      documentKey: String(d.documentType || ''),
      documentType: String(d.displayName || d.documentType || 'Document'),
      fileName: String(d.displayName || d.documentType || 'Document'),
      fileSize: formatFileSize(Number(d.fileSize)),
      uploadedAt: d.uploadedAt as string | undefined,
    }));
  }

  if (category === 'business-loan') {
    const dto = await apiClient.get<Record<string, unknown>>(`/loan/business/documents/${encId}`).catch(() => null);
    if (!dto) return [];
    return BUSINESS_DOC_FIELDS.filter((f) => Boolean(dto[f.field])).map((f) => ({
      documentKey: f.docKey,
      documentType: f.label,
      fileName: f.label,
      fileUrl: toLoanDataUri(String(dto[f.field])),
      uploadedAt: dto.createdAt as string | undefined,
    }));
  }

  const pfDocs = await apiClient.get<{ uploadedDocuments?: string[]; createdAt?: string }>(`/loan/project-finance/application/${encId}/documents`).catch(() => null);
  return (pfDocs?.uploadedDocuments || []).map((key) => ({
    documentKey: key,
    documentType: PROJECT_FINANCE_DOC_LABELS[key] || key,
    fileName: PROJECT_FINANCE_DOC_LABELS[key] || key,
    uploadedAt: pfDocs?.createdAt,
  }));
};
