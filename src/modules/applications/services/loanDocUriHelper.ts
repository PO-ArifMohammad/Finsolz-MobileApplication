import { apiClient } from '@/core/api/apiClient';
import { tokenRefreshManager } from '@/core/authentication/tokenRefreshManager';
import { resolveAsyncApiBaseUrl } from '@/modules/gst/services/gstUploadHelper';
import { isLoanServiceId } from '../utils/applicationStatusUtils';

const BASE64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

const normalizeDocKey = (val?: string | null): string =>
  (val || '').toLowerCase().replace(/[^a-z0-9]/g, '');

const encodeBytesToBase64 = (bytes: Uint8Array): string => {
  const NodeBuf = (globalThis as { Buffer?: { from: (arr: Uint8Array) => { toString: (enc: string) => string } } }).Buffer;
  if (NodeBuf) return NodeBuf.from(bytes).toString('base64');
  const chunkCount = Math.ceil(bytes.length / 3);
  return Array.from({ length: chunkCount }, (_, i) => {
    const offset = i * 3;
    const b0 = bytes[offset];
    const has1 = offset + 1 < bytes.length;
    const has2 = offset + 2 < bytes.length;
    const b1 = has1 ? bytes[offset + 1] : 0;
    const b2 = has2 ? bytes[offset + 2] : 0;
    const triplet = (b0 << 16) | (b1 << 8) | b2;
    return `${BASE64_CHARS[(triplet >> 18) & 0x3f]}${BASE64_CHARS[(triplet >> 12) & 0x3f]}${has1 ? BASE64_CHARS[(triplet >> 6) & 0x3f] : '='}${has2 ? BASE64_CHARS[triplet & 0x3f] : '='}`;
  }).join('');
};

const base64ToDataUri = (raw?: string | null): string | null => {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('data:')) return trimmed;
  let mime = 'image/jpeg';
  if (trimmed.startsWith('JVBERi0')) mime = 'application/pdf';
  else if (trimmed.startsWith('iVBORw0KGgo')) mime = 'image/png';
  else if (trimmed.startsWith('R0lGOD')) mime = 'image/gif';
  else if (trimmed.startsWith('UklGR')) mime = 'image/webp';
  return `data:${mime};base64,${trimmed}`;
};

const inferMimeFromBytes = (bytes: Uint8Array, headerMime?: string | null): string => {
  if (headerMime && headerMime !== 'application/octet-stream') return headerMime;
  if (bytes.length >= 4 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) {
    return 'application/pdf';
  }
  if (bytes.length >= 4 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return 'image/png';
  }
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xd8) {
    return 'image/jpeg';
  }
  return 'application/pdf';
};

const fetchBinaryAsDataUri = async (url: string, isRetry = false): Promise<string | null> => {
  const token = await tokenRefreshManager.getValidAccessToken();
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(url, { method: 'GET', headers });
  if ((response.status === 401 || response.status === 403) && !isRetry && (await tokenRefreshManager.attemptRefresh())) {
    return fetchBinaryAsDataUri(url, true);
  }
  if (!response.ok) return null;

  const buffer = await response.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  if (bytes.length === 0) return null;
  const base64 = encodeBytesToBase64(bytes);
  const mime = inferMimeFromBytes(bytes, response.headers.get('content-type'));
  return base64 ? `data:${mime};base64,${base64}` : null;
};

const PERSONAL_DOC_KEY_MAP: Record<string, string> = {
  pancard: 'pancardfile',
  pancardfile: 'pancardfile',
  aadhaar: 'aadhaarcard',
  aadhaarcard: 'aadhaarcard',
  addressproof: 'addressproof',
  photograph: 'photograph',
  passportphotograph: 'photograph',
  photo: 'photograph',
  bankstatements: 'bankstatements',
  bankstatement: 'bankstatements',
  salaryslips: 'salaryslips',
  salaryslip: 'salaryslips',
  itracknowledgment: 'itracknowledgment',
};

const VEHICLE_DOC_KEY_MAP: Record<string, string> = {
  vehiclequotation: 'VEHICLE_QUOTATION',
  bookingreceipt: 'BOOKING_RECEIPT',
  rccopy: 'RC_COPY',
};

const resolvePersonalDocKey = (docName: string, explicitKey?: string): string | null => {
  if (explicitKey) {
    const clean = explicitKey.trim().toLowerCase();
    if (Object.values(PERSONAL_DOC_KEY_MAP).includes(clean)) return clean;
  }
  const norm = normalizeDocKey(docName);
  return PERSONAL_DOC_KEY_MAP[norm] || null;
};

const resolveVehicleDocKey = (docName: string, explicitKey?: string): string | null => {
  if (explicitKey && ['VEHICLE_QUOTATION', 'BOOKING_RECEIPT', 'RC_COPY'].includes(explicitKey)) {
    return explicitKey;
  }
  const norm = normalizeDocKey(docName);
  return VEHICLE_DOC_KEY_MAP[norm] || null;
};

const resolveEnumDocKey = async (
  docsPath: string,
  docName: string,
  explicitKey?: string,
): Promise<string | null> => {
  if (explicitKey && /^[A-Z0-9_]+$/.test(explicitKey)) return explicitKey;
  const items = await apiClient.get<Record<string, unknown>[]>(docsPath).catch(() => []);
  const normTarget = normalizeDocKey(docName);
  const matched = (Array.isArray(items) ? items : []).find(
    (item) =>
      normalizeDocKey(String(item.documentType || '')) === normTarget ||
      normalizeDocKey(String(item.displayName || '')) === normTarget ||
      normalizeDocKey(String(item.fileName || '')) === normTarget,
  );
  return matched?.documentType ? String(matched.documentType) : null;
};

/** Resolves a data URI for uploaded backend loan documents across supported loan endpoints. */
export const fetchLoanDocumentDataUri = async (
  serviceId: string | undefined,
  formData: Record<string, unknown>,
  docName: string,
  explicitDocumentKey?: string,
): Promise<string | null> => {
  const sid = String(formData.loanCategoryId || serviceId || '').toLowerCase().replace(/^loan-/, '');
  if (!isLoanServiceId(sid, typeof formData.category === 'string' ? formData.category : undefined)) {
    return null;
  }

  const loanId = String(formData.loanBackendId || formData.applicationId || formData.id || '').trim();
  if (!loanId) return null;

  const baseUrl = await resolveAsyncApiBaseUrl();
  const encId = encodeURIComponent(loanId);

  if (sid === 'personal-loan') {
    const key = resolvePersonalDocKey(docName, explicitDocumentKey);
    if (!key) return null;
    return fetchBinaryAsDataUri(`${baseUrl}/loan/personal/documents/${encId}/download/${encodeURIComponent(key)}`);
  }

  if (sid === 'vehicle-loan') {
    const key = resolveVehicleDocKey(docName, explicitDocumentKey);
    if (!key) return null;
    return fetchBinaryAsDataUri(`${baseUrl}/loan/vehicle-loan/application/${encId}/documents/${encodeURIComponent(key)}/download`);
  }

  if (sid === 'property-loan') {
    const key = await resolveEnumDocKey(`/api/v1/loan/property/application/${encId}/documents`, docName, explicitDocumentKey);
    if (!key) return null;
    return fetchBinaryAsDataUri(`${baseUrl}/api/v1/loan/property/application/${encId}/documents/${encodeURIComponent(key)}/download`);
  }

  if (sid === 'msme-loan') {
    const key = await resolveEnumDocKey(`/loan/msme/application/${encId}/documents`, docName, explicitDocumentKey);
    if (!key) return null;
    return fetchBinaryAsDataUri(`${baseUrl}/loan/msme/application/${encId}/documents/${encodeURIComponent(key)}/download`);
  }

const BUSINESS_DOC_FIELD_BY_KEY: Record<string, string> = {
  pan_card: 'panCardFile',
  aadhaar_card: 'aadhaarCardFile',
  kyc_directors: 'kycDirectorsFile',
  business_address_proof: 'businessAddressProofFile',
  bank_statement: 'bankStatementsFile',
  gst_certificate: 'gstCertificateFile',
  gst_returns: 'gstReturnsFile',
  business_itr: 'businessItrFile',
  audited_balance_sheet: 'auditedBalanceSheetFile',
  financial_statements: 'profitLossStatementFile',
  cash_flow_statement: 'cashFlowStatementFile',
  udyam_certificate: 'udyamCertificateFile',
  business_proof: 'businessRegistrationProofFile',
  project_quotation: 'businessExpansionDocumentFile',
};

  if (sid === 'machinery-loan') {
    const dto = await apiClient.get<Record<string, unknown>>(`/loan/machinery/documents/${encId}`).catch(() => null);
    if (!dto) return null;
    if (explicitDocumentKey && typeof dto[explicitDocumentKey] === 'string') {
      return base64ToDataUri(String(dto[explicitDocumentKey]));
    }
    const normTarget = normalizeDocKey(explicitDocumentKey || docName);
    const matchEntry = Object.entries(dto).find(([k, v]) => typeof v === 'string' && normalizeDocKey(k).includes(normTarget));
    return matchEntry ? base64ToDataUri(String(matchEntry[1])) : null;
  }

  if (sid === 'business-loan') {
    const dto = await apiClient.get<Record<string, unknown>>(`/loan/business/documents/${encId}`).catch(() => null);
    if (dto) {
      const mappedField = explicitDocumentKey ? BUSINESS_DOC_FIELD_BY_KEY[explicitDocumentKey] : undefined;
      if (mappedField && typeof dto[mappedField] === 'string') {
        const uri = base64ToDataUri(String(dto[mappedField]));
        if (uri) return uri;
      }
      const normTarget = normalizeDocKey(explicitDocumentKey || docName);
      const matchEntry = Object.entries(dto).find(
        ([k, v]) => typeof v === 'string' && (normalizeDocKey(k) === normTarget || normalizeDocKey(k).includes(normTarget)),
      );
      if (matchEntry) {
        const uri = base64ToDataUri(String(matchEntry[1]));
        if (uri) return uri;
      }
    }
    if (explicitDocumentKey) {
      return fetchBinaryAsDataUri(`${baseUrl}/loan/business/documents/${encId}/${encodeURIComponent(explicitDocumentKey)}`);
    }
    return null;
  }

  // Home Loan & Project Finance expose document upload status metadata only (no binary download endpoint).
  return null;
};
