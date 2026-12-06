import { apiClient } from '@/core/api/apiClient';
import { logger } from '@/core/logging/logger';
import {
  executeXhrUpload,
  normalizeDocumentUri,
  resolveAsyncApiBaseUrl,
  resolveDocumentMimeType,
} from '@/modules/gst/services/gstUploadHelper';
import { appendFilePart, resolveUploadMimeType } from '@/shared/utils/formDataFile';
import type { CompanyDoc, CompanyRegistrationDraft } from '../types/registration.types';
import {
  BACKEND_DOC_FIELD_BY_UI_ID,
  COMPANY_DOC_DEFINITIONS_V1,
  isPendingBackendUploadDoc,
  type CompanyRegistrationDocFieldKeyV1,
  type CompanyRegistrationDocumentsDtoV1,
  type ReviewResponseV1,
  type SubmissionResponseV1,
  type TrackingResponseV1,
  type UpdateCompanyRegistrationV1Request,
  type CreateCompanyRegistrationV1Request,
} from './companyRegistrationV1Mappers';

export interface CompanyRegistrationListItemV1 {
  id: number;
  applicationNumber: string;
  companyType: string;
  constitutionType: string;
  status: string;
  currentStep?: number | null;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface UploadDocPartV1 {
  fieldKey: CompanyRegistrationDocFieldKeyV1;
  uri: string;
  name?: string;
  mimeType?: string;
}

export interface Step5DocumentSyncResult {
  uploadedUiIds: string[];
  documentsDto: CompanyRegistrationDocumentsDtoV1 | null;
  deletedKeys: CompanyRegistrationDocFieldKeyV1[];
  review: ReviewResponseV1;
}

const V1_BASE_PATH = '/api/v1/company-registrations';

const buildV1BaseUrl = async (): Promise<string> => {
  const root = await resolveAsyncApiBaseUrl();
  return `${root}${V1_BASE_PATH}`;
};

const parseXhrJson = <T>(raw: string, fallbackMessage: string): T => {
  try {
    return JSON.parse(raw) as T;
  } catch {
    throw new Error(fallbackMessage);
  }
};

/** Company Registration Backend V1 REST & GST-style binary multipart client. */
export const companyRegistrationV1Api = {
  /** POST /api/v1/company-registrations */
  createDraft: async (payload: CreateCompanyRegistrationV1Request): Promise<ReviewResponseV1> =>
    apiClient.post<ReviewResponseV1>(V1_BASE_PATH, payload, { timeoutMs: 15000 }),

  /** PUT /api/v1/company-registrations/{id} */
  updateSection: async (
    id: string | number,
    payload: UpdateCompanyRegistrationV1Request,
  ): Promise<ReviewResponseV1> =>
    apiClient.put<ReviewResponseV1>(`${V1_BASE_PATH}/${encodeURIComponent(String(id))}`, payload, {
      timeoutMs: 15000,
    }),

  /** GET /api/v1/company-registrations */
  listRegistrations: async (): Promise<CompanyRegistrationListItemV1[]> =>
    apiClient.get<CompanyRegistrationListItemV1[]>(V1_BASE_PATH),

  /** GET /api/v1/company-registrations/{id} */
  getRegistration: async (id: string | number): Promise<ReviewResponseV1> =>
    apiClient.get<ReviewResponseV1>(`${V1_BASE_PATH}/${encodeURIComponent(String(id))}`),

  /** GET /api/v1/company-registrations/{id}/documents (returns GST-style binary DTO) */
  getDocuments: async (id: string | number): Promise<CompanyRegistrationDocumentsDtoV1> =>
    apiClient.get<CompanyRegistrationDocumentsDtoV1>(`${V1_BASE_PATH}/${encodeURIComponent(String(id))}/documents`),

  /** GET /api/v1/company-registrations/{id}/tracking */
  getTracking: async (id: string | number): Promise<TrackingResponseV1[]> =>
    apiClient.get<TrackingResponseV1[]>(`${V1_BASE_PATH}/${encodeURIComponent(String(id))}/tracking`),

  /** POST/PUT /api/v1/company-registrations/{id}/documents uploading 1..8 files with mutual fallback */
  uploadDocuments: async (
    id: string | number,
    files: UploadDocPartV1[],
    preferPut = false,
  ): Promise<CompanyRegistrationDocumentsDtoV1> => {
    const baseUrl = await buildV1BaseUrl();
    const formData = new FormData();

    files.reduce((form, item) => {
      const safeName = (item.name || `${item.fieldKey}.pdf`).trim();
      const detectedMime = resolveDocumentMimeType(safeName, 'application/pdf');
      const finalMime = resolveUploadMimeType(safeName, item.mimeType || detectedMime, detectedMime);
      appendFilePart(form, item.fieldKey, {
        uri: normalizeDocumentUri(item.uri),
        name: safeName,
        type: finalMime,
      });
      return form;
    }, formData);

    const uploadUrl = `${baseUrl}/${encodeURIComponent(String(id))}/documents`;
    const primaryMethod = preferPut ? 'PUT' : 'POST';
    const fallbackMethod = preferPut ? 'POST' : 'PUT';

    const fallbackHandler = async (): Promise<string> => {
      logger.info(`[companyRegistrationV1Api] Fallback: uploading documents via ${fallbackMethod} for ID ${id}`);
      return executeXhrUpload(uploadUrl, fallbackMethod, formData);
    };

    const responseText = await executeXhrUpload(uploadUrl, primaryMethod, formData, fallbackHandler);
    return parseXhrJson<CompanyRegistrationDocumentsDtoV1>(responseText, 'Failed to parse document upload response.');
  },

  /** DELETE /api/v1/company-registrations/{id}/documents/{documentKey} */
  deleteDocument: async (
    id: string | number,
    documentKey: string,
  ): Promise<CompanyRegistrationDocumentsDtoV1 | void> =>
    apiClient.delete<CompanyRegistrationDocumentsDtoV1 | void>(
      `${V1_BASE_PATH}/${encodeURIComponent(String(id))}/documents/${encodeURIComponent(documentKey)}`,
    ),

  /** POST /api/v1/company-registrations/{id}/submit */
  submitRegistration: async (id: string | number): Promise<SubmissionResponseV1> =>
    apiClient.post<SubmissionResponseV1>(`${V1_BASE_PATH}/${encodeURIComponent(String(id))}/submit`, {}, { timeoutMs: 20000 }),

  /**
   * Synchronizes all 8 Step-5 documents to Backend V1 in GST-style binary DB storage:
   * deletes cleared document columns, uploads all newly added/changed files in one multipart
   * request with mutual POST<->PUT fallback, and persists currentStep via PUT.
   */
  syncStep5Documents: async (
    id: string | number,
    docs: CompanyDoc[],
    nextStep = 6,
  ): Promise<Step5DocumentSyncResult> => {
    const existingRemote = await companyRegistrationV1Api
      .getDocuments(id)
      .catch(() => null as CompanyRegistrationDocumentsDtoV1 | null);

    const deletedKeys = COMPANY_DOC_DEFINITIONS_V1.reduce<CompanyRegistrationDocFieldKeyV1[]>((acc, def) => {
      const localDoc = docs.find((d) => d.id === def.uiId);
      const isCleared = !localDoc || localDoc.status !== 'Uploaded' || !localDoc.fileUri;
      if (!isCleared) return acc;
      const remoteHasData = Boolean(existingRemote && existingRemote[def.fieldKey]);
      return remoteHasData ? [...acc, def.fieldKey] : acc;
    }, []);

    await deletedKeys.reduce<Promise<unknown>>(
      (chain, fieldKey) => chain.then(() => companyRegistrationV1Api.deleteDocument(id, fieldKey)),
      Promise.resolve(),
    );

    const pendingUploads = docs.filter(isPendingBackendUploadDoc);
    let documentsDto: CompanyRegistrationDocumentsDtoV1 | null = existingRemote;
    const uploadedUiIds = pendingUploads.map((d) => d.id);

    const hasExistingRemoteDocs = Boolean(
      existingRemote &&
      COMPANY_DOC_DEFINITIONS_V1.some((def) => Boolean(existingRemote[def.fieldKey]))
    );

    if (pendingUploads.length > 0) {
      const parts: UploadDocPartV1[] = pendingUploads.map((doc) => ({
        fieldKey: BACKEND_DOC_FIELD_BY_UI_ID[doc.id],
        uri: doc.fileUri as string,
        name: doc.fileName || `${doc.id}.pdf`,
        mimeType: doc.mimeType,
      }));
      documentsDto = await companyRegistrationV1Api.uploadDocuments(id, parts, hasExistingRemoteDocs);
    }

    const review = await companyRegistrationV1Api.updateSection(id, { currentStep: nextStep });
    return { uploadedUiIds, documentsDto, deletedKeys, review };
  },

  /** Looks up an existing registration on 409 conflict to recover submitted status and applicationNumber. */
  findExistingSubmittedMatch: async (
    draft: CompanyRegistrationDraft,
    currentRegId?: string | null,
  ): Promise<CompanyRegistrationListItemV1 | null> => {
    const items = await companyRegistrationV1Api.listRegistrations();
    if (!Array.isArray(items) || items.length === 0) return null;
    if (currentRegId) {
      const byId = items.find((item) => String(item.id) === String(currentRegId));
      if (byId) return byId;
    }
    const targetName = (draft.company.proposedName1 || '').trim().toLowerCase();
    const submitted = items.filter((item) => (item.status || '').toUpperCase() === 'SUBMITTED');
    if (submitted.length === 0) return items[0];
    if (!targetName) return submitted[0];
    return (
      submitted.find((item) => (item.companyType || '').toLowerCase() === (draft.company.companyType || '').toLowerCase()) ||
      submitted[0]
    );
  },
};
