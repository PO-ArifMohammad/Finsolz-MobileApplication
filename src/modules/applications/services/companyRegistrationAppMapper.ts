import { resolveAsyncApiBaseUrl } from '@/modules/gst/services/gstUploadHelper';
import { tokenRefreshManager } from '@/core/authentication/tokenRefreshManager';
import type { Application, ApplicationDocument, TimelineStep } from '@/types/domain';
import {
  companyRegistrationV1Api,
  type CompanyRegistrationListItemV1,
} from '@/modules/company-registration/services/companyRegistrationV1Api';
import {
  COMPANY_DOC_DEFINITIONS_V1,
  toNumericBackendId,
  type CompanyRegistrationDocumentsDtoV1,
  type ReviewResponseV1,
} from '@/modules/company-registration/services/companyRegistrationV1Mappers';

const BASE64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

const normalizeKey = (val?: string | null): string =>
  (val || '').toLowerCase().replace(/[^a-z0-9]/g, '');

const formatProposedCompanyName = (
  proposedName1?: string | null,
  nameSuffix?: string | null,
): string | undefined => {
  const base = (proposedName1 || '').trim();
  if (!base) return undefined;
  const suffix = (nameSuffix || '').trim();
  if (!suffix || base.toLowerCase().endsWith(suffix.toLowerCase())) return base;
  return `${base} ${suffix}`;
};

const resolveSubmissionTimestamp = (
  item: CompanyRegistrationListItemV1,
  review: ReviewResponseV1 | null,
): string => {
  const tracking = Array.isArray(review?.tracking) ? review.tracking : [];
  const submittedStage = tracking.find(
    (t) => String(t?.stage || '').toUpperCase() === 'APPLICATION_SUBMITTED',
  );
  return (
    submittedStage?.completedAt ||
    submittedStage?.startedAt ||
    item.createdAt ||
    review?.application?.createdAt ||
    new Date().toISOString()
  );
};

const formatFileSizeLabel = (bytes?: number | null): string | undefined => {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes <= 0) return undefined;
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / 1024).toFixed(1)} KB`;
};

const base64ToDataUri = (raw?: string | null): string | null => {
  if (!raw) return null;
  const trimmed = String(raw).trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('data:')) return trimmed;
  let mime = 'image/jpeg';
  if (trimmed.startsWith('JVBERi0')) mime = 'application/pdf';
  else if (trimmed.startsWith('iVBORw0KGgo')) mime = 'image/png';
  else if (trimmed.startsWith('R0lGOD')) mime = 'image/gif';
  else if (trimmed.startsWith('UklGR')) mime = 'image/webp';
  return `data:${mime};base64,${trimmed}`;
};

const mimeFromBase64 = (raw?: string | null): string => {
  const trimmed = String(raw || '').trim();
  if (trimmed.startsWith('JVBERi0')) return 'application/pdf';
  if (trimmed.startsWith('iVBORw0KGgo')) return 'image/png';
  return 'image/jpeg';
};

const normalizeStatusLabel = (status?: string | null): Application['status'] => {
  const upper = (status || '').toUpperCase();
  if (upper === 'SUBMITTED' || upper === 'PAYMENT_SUCCESS') return 'Submitted';
  if (upper === 'UNDER_REVIEW' || upper === 'UNDER_VERIFICATION') return 'Under Verification';
  if (upper === 'APPROVED') return 'Approved';
  if (upper === 'COMPLETED') return 'Completed';
  if (upper === 'QUERY_RAISED') return 'Action Required';
  if (upper === 'REJECTED') return 'Rejected';
  return (status as Application['status']) || 'Submitted';
};

const isSubmittedCompanyRegistration = (
  item: CompanyRegistrationListItemV1,
  review: ReviewResponseV1 | null,
): boolean => {
  const upper = (review?.application?.status || item.status || '').toUpperCase();
  if (!upper || upper === 'DRAFT') return false;
  if (upper === 'IN_PROGRESS') {
    const currentStep = review?.application?.currentStep ?? item.currentStep ?? 0;
    const hasTracking = Array.isArray(review?.tracking) && review.tracking.length > 0;
    const hasPaidPayment =
      Array.isArray(review?.payments) &&
      review.payments.some((p: any) => String(p?.paymentStatus || '').toUpperCase() === 'PAID');
    return currentStep >= 9 || hasTracking || hasPaidPayment;
  }
  return true;
};

const encodeBytesToBase64 = (bytes: Uint8Array): string => {
  const NodeBuf = (globalThis as { Buffer?: { from: (arr: Uint8Array) => { toString: (enc: string) => string } } }).Buffer;
  if (NodeBuf) {
    return NodeBuf.from(bytes).toString('base64');
  }
  const chunkCount = Math.ceil(bytes.length / 3);
  return Array.from({ length: chunkCount }, (_, i) => {
    const offset = i * 3;
    const b0 = bytes[offset];
    const has1 = offset + 1 < bytes.length;
    const has2 = offset + 2 < bytes.length;
    const b1 = has1 ? bytes[offset + 1] : 0;
    const b2 = has2 ? bytes[offset + 2] : 0;
    const triplet = (b0 << 16) | (b1 << 8) | b2;
    const c0 = BASE64_CHARS[(triplet >> 18) & 0x3f];
    const c1 = BASE64_CHARS[(triplet >> 12) & 0x3f];
    const c2 = has1 ? BASE64_CHARS[(triplet >> 6) & 0x3f] : '=';
    const c3 = has2 ? BASE64_CHARS[triplet & 0x3f] : '=';
    return `${c0}${c1}${c2}${c3}`;
  }).join('');
};

const mapTrackingToTimeline = (review: ReviewResponseV1 | null): TimelineStep[] => {
  const raw = review?.tracking;
  if (!Array.isArray(raw) || raw.length === 0) {
    return [
      {
        title: 'Application Submitted',
        description: 'Your company incorporation application has been submitted for review.',
        status: 'completed',
      },
    ];
  }
  return raw.map((t) => {
    const upper = (t.status || '').toUpperCase();
    const stepStatus: TimelineStep['status'] =
      upper === 'COMPLETED' ? 'completed' : upper === 'IN_PROGRESS' ? 'current' : 'pending';
    return {
      title: t.stage,
      description: t.description || t.remarks || t.status,
      status: stepStatus,
      date: t.completedAt || t.startedAt || undefined,
    };
  });
};

/** Maps a V1 summary + ReviewResponse to the My Applications domain model. */
export const mapCompanyRegistrationToApplication = (
  item: CompanyRegistrationListItemV1,
  review: ReviewResponseV1 | null,
): Application => {
  const docs: ApplicationDocument[] = (review?.documents || [])
    .filter((d) => (d.status || '').toUpperCase() === 'UPLOADED')
    .map((d) => ({
      name: d.name || d.documentType,
      status: 'Uploaded',
      fileSize: formatFileSizeLabel(d.fileSize),
      mimeType: d.mimeType || undefined,
    }));

  const companyName = formatProposedCompanyName(
    review?.companyDetails?.proposedName1,
    review?.companyDetails?.nameSuffix,
  );
  const submittedTimestamp = resolveSubmissionTimestamp(item, review);

  return {
    id: item.applicationNumber || String(item.id),
    serviceId: 'company-registration',
    serviceName: 'Company Incorporation',
    category: 'BUSINESS',
    status: normalizeStatusLabel(review?.application?.status || item.status),
    progress: (review?.application?.status || item.status || '').toUpperCase() === 'COMPLETED' ? 100 : 40,
    assignedExecutive: 'Finsolz Compliance Team',
    paymentAmount: 0,
    paymentStatus: 'Pending',
    createdAt: submittedTimestamp,
    formData: {
      companyRegistrationId: String(item.id),
      applicationNumber: item.applicationNumber,
      arn: item.applicationNumber,
      companyType: item.companyType,
      constitutionType: item.constitutionType,
      companyName,
      proposedName: companyName || item.companyType,
      proposedName1: review?.companyDetails?.proposedName1,
      proposedName2: review?.companyDetails?.proposedName2,
      nameSuffix: review?.companyDetails?.nameSuffix,
      companyEmail: review?.registeredOffice?.companyEmail,
      companyMobile: review?.registeredOffice?.companyMobile,
      registeredOffice: review?.registeredOffice || undefined,
      capital: review?.capital || undefined,
      submissionDate: submittedTimestamp,
      appliedDate: submittedTimestamp,
    },
    documents: docs,
    timeline: mapTrackingToTimeline(review),
    chatHistory: [],
  };
};

const resolveNumericRegId = async (appIdOrNumber: string): Promise<number | null> => {
  const direct = toNumericBackendId(appIdOrNumber);
  if (direct) return direct;
  const clean = (appIdOrNumber || '').trim().toLowerCase();
  if (!clean) return null;
  const list = await companyRegistrationV1Api.listRegistrations().catch(() => []);
  const matched = list.find(
    (item) =>
      String(item.id) === clean ||
      (item.applicationNumber || '').trim().toLowerCase() === clean,
  );
  return matched ? matched.id : null;
};

/** Fetches submitted Company Registration applications with review details for My Applications. */
export const fetchCompanyRegistrationApplications = async (): Promise<Application[]> => {
  const list = await companyRegistrationV1Api.listRegistrations();
  if (!Array.isArray(list) || list.length === 0) return [];
  const active = list.filter((item) => (item.status || '').toUpperCase() !== 'DRAFT');
  const resolved = await Promise.all(
    active.map(async (item) => {
      const review = await companyRegistrationV1Api.getRegistration(item.id).catch(() => null);
      if (!isSubmittedCompanyRegistration(item, review)) return null;
      return mapCompanyRegistrationToApplication(item, review);
    }),
  );
  return resolved.filter((app): app is Application => app !== null);
};

/** Looks up a single Company Registration application by numeric ID or CR applicationNumber. */
export const getCompanyRegistrationById = async (id: string): Promise<Application | null> => {
  const regId = await resolveNumericRegId(id);
  if (!regId) return null;
  const review = await companyRegistrationV1Api.getRegistration(regId).catch(() => null);
  if (!review?.application) return null;
  return mapCompanyRegistrationToApplication(review.application, review);
};

/** Returns uploaded document items from the GST-style binary CompanyRegistrationDocumentsDtoV1. */
export const getCompanyRegistrationDocumentsForApp = async (
  appId: string,
): Promise<Record<string, unknown>[]> => {
  const regId = await resolveNumericRegId(appId);
  if (!regId) return [];
  const dto = await companyRegistrationV1Api
    .getDocuments(regId)
    .catch(() => null as CompanyRegistrationDocumentsDtoV1 | null);
  if (!dto) return [];

  return COMPANY_DOC_DEFINITIONS_V1.filter((def) => Boolean(dto[def.fieldKey])).map((def) => {
    const raw = dto[def.fieldKey] as string;
    const dataUri = base64ToDataUri(raw);
    return {
      id: dto.id,
      documentKey: def.fieldKey,
      companyRegistrationId: String(regId),
      documentType: def.displayName,
      rawDocumentType: def.docType,
      fileName: def.displayName,
      fileUrl: dataUri || undefined,
      fileType: mimeFromBase64(raw),
    };
  });
};

const fetchContentWithAuth = async (url: string, isRetry = false): Promise<Response> => {
  const token = await tokenRefreshManager.getValidAccessToken();
  const headers: Record<string, string> = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const response = await fetch(url, { method: 'GET', headers });
  if ((response.status === 401 || response.status === 403) && !isRetry && (await tokenRefreshManager.attemptRefresh())) {
    return fetchContentWithAuth(url, true);
  }
  return response;
};

/** Resolves Company Registration document data URI from GST-style DTO bytes or authenticated /content. */
export const fetchCompanyRegistrationDocumentDataUri = async (
  formData: Record<string, any>,
  docName: string,
): Promise<string | null> => {
  const idCandidate = String(
    formData.companyRegistrationId || formData.applicationNumber || formData.id || '',
  ).trim();
  if (!idCandidate) return null;

  const regId = await resolveNumericRegId(idCandidate);
  if (!regId) return null;

  const targetNorm = normalizeKey(docName);
  const matchedDef =
    COMPANY_DOC_DEFINITIONS_V1.find(
      (def) =>
        normalizeKey(def.displayName) === targetNorm ||
        normalizeKey(def.docType) === targetNorm ||
        normalizeKey(def.fieldKey) === targetNorm ||
        normalizeKey(def.uiId) === targetNorm ||
        (targetNorm.length > 3 && normalizeKey(def.displayName).includes(targetNorm)) ||
        (targetNorm.length > 3 && normalizeKey(def.docType).includes(targetNorm)),
    ) ||
    (formData.documentKey
      ? COMPANY_DOC_DEFINITIONS_V1.find((d) => d.fieldKey === String(formData.documentKey))
      : undefined);

  if (!matchedDef) return null;

  const dto = await companyRegistrationV1Api
    .getDocuments(regId)
    .catch(() => null as CompanyRegistrationDocumentsDtoV1 | null);
  const dtoUri = dto ? base64ToDataUri(dto[matchedDef.fieldKey]) : null;
  if (dtoUri) return dtoUri;

  const baseUrl = await resolveAsyncApiBaseUrl();
  const contentUrl = `${baseUrl}/api/v1/company-registrations/${encodeURIComponent(String(regId))}/documents/${encodeURIComponent(matchedDef.fieldKey)}/content`;
  const response = await fetchContentWithAuth(contentUrl);
  if (!response.ok) return null;

  const buffer = await response.arrayBuffer();
  const mime = response.headers.get('content-type') || 'application/octet-stream';
  const base64 = encodeBytesToBase64(new Uint8Array(buffer));
  return base64 ? `data:${mime};base64,${base64}` : null;
};
