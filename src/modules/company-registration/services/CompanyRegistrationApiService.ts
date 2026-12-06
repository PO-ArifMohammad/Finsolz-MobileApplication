import { File as ExpoFile } from 'expo-file-system';
import type { CompanyRegistrationDraft } from "../types/registration.types";
import { tokenManager } from "@/core/authentication/tokenManager";
import { getActiveBaseUrl, getDefaultBaseUrl } from "@/core/api/apiConfig";
import { tokenRefreshManager } from "@/core/authentication/tokenRefreshManager";
import {
  TimeoutError,
  ConnectionError,
  isTimeoutError,
  isConnectionError,
} from "../utils/companyRegistrationError";
import {
  extractId,
  mapDraftToCompanyDetailsDto,
  mapDraftToOfficeDto,
  mapDraftToPromotersDto,
  mapDraftToCapitalDto,
  mapDraftDocumentsToFileMap,
  DOCUMENT_ID_TO_BACKEND_PARAM,
} from "./companyRegistrationDtoMappers";

export {
  extractId,
  mapDraftToCompanyDetailsDto,
  mapDraftToOfficeDto,
  mapDraftToPromotersDto,
  mapDraftToCapitalDto,
  mapDraftDocumentsToFileMap,
  DOCUMENT_ID_TO_BACKEND_PARAM,
};

const DEFAULT_TIMEOUT_MS = 15000;

export const getBaseUrl = async (): Promise<string> => {
  try {
    const base = await getActiveBaseUrl();
    return `${base}/api/v1`;
  } catch {
    return `${getDefaultBaseUrl()}/api/v1`;
  }
};

export const fetchApi = async (
  url: string,
  method: string,
  body?: unknown,
  isMultipart = false,
  isRetry = false,
  timeoutMs = DEFAULT_TIMEOUT_MS,
): Promise<string> => {
  const headers: Record<string, string> = {};
  if (!isMultipart) {
    headers["Content-Type"] = "application/json";
  }

  const token = (await tokenRefreshManager.getValidAccessToken()) || (await tokenManager.getAccessToken());
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  console.log(`[API REQUEST] ${method} ${url}`, !isMultipart ? JSON.stringify(body) : "[Multipart]");

  const controller = new AbortController();
  const timeoutId = setTimeout(() => {
    controller.abort();
  }, timeoutMs);

  let response: Response;
  try {
    const requestBody = isMultipart
      ? (body as BodyInit)
      : (body !== undefined ? JSON.stringify(body) : undefined);

    response = await fetch(url, {
      method,
      headers,
      body: requestBody,
      signal: controller.signal,
    });
  } catch (err: unknown) {
    clearTimeout(timeoutId);
    if (isTimeoutError(err)) {
      console.error(`[API TIMEOUT] ${method} ${url} timed out after ${timeoutMs}ms:`, err);
      throw new TimeoutError();
    }
    if (isConnectionError(err)) {
      console.error(`[API CONNECTION FAILED] ${method} ${url} connection failed:`, err);
      throw new ConnectionError();
    }
    console.error(`[API TRANSPORT ERROR] ${method} ${url}:`, err);
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }

  if (!response.ok) {
    if (response.status === 401 && !isRetry) {
      console.log(`[API 401] Access token expired on ${url}. Attempting silent token refresh...`);
      const refreshed = await tokenRefreshManager.attemptRefresh();
      if (refreshed) {
        console.log(`[API 401] Token refresh succeeded. Retrying ${method} ${url}...`);
        return fetchApi(url, method, body, isMultipart, true, timeoutMs);
      }
    }

    const errText = await response.text();
    console.error(`Backend Error Response (${response.status}) on ${url}:`, errText);
    throw new Error(`HTTP error! Status: ${response.status}. Details: ${errText}`);
  }

  const resText = await response.text();
  console.log(`[API SUCCESS] ${method} ${url} ->`, resText);
  return resText;
};

export const companyRegistrationApiService = {
  createRegistration: async (draft: CompanyRegistrationDraft) => {
    const baseUrl = await getBaseUrl();
    const payload = mapDraftToCompanyDetailsDto(draft);
    return fetchApi(`${baseUrl}/company-registration/register`, "POST", payload);
  },

  updateRegistration: async (
    companyRegistrationId: string,
    draft: CompanyRegistrationDraft,
  ) => {
    const baseUrl = await getBaseUrl();
    const payload = mapDraftToCompanyDetailsDto(draft, companyRegistrationId);
    return fetchApi(
      `${baseUrl}/company-registration/${companyRegistrationId}`,
      "PUT",
      payload,
    );
  },

  saveRegisteredOffice: async (
    companyRegistrationId: string,
    draft: CompanyRegistrationDraft,
  ) => {
    const baseUrl = await getBaseUrl();
    const payload = mapDraftToOfficeDto(draft, companyRegistrationId);
    return fetchApi(
      `${baseUrl}/registered-office-details/register`,
      "POST",
      payload,
    );
  },

  updateRegisteredOffice: async (
    registeredOfficeId: string,
    draft: CompanyRegistrationDraft,
    companyRegistrationId: string,
  ) => {
    const baseUrl = await getBaseUrl();
    const payload = mapDraftToOfficeDto(draft, companyRegistrationId, registeredOfficeId);
    return fetchApi(
      `${baseUrl}/registered-office-details/${registeredOfficeId}`,
      "PUT",
      payload,
    );
  },

  savePromoters: async (
    companyRegistrationId: string,
    draft: CompanyRegistrationDraft,
  ) => {
    const baseUrl = await getBaseUrl();
    const payload = mapDraftToPromotersDto(draft, companyRegistrationId);
    return fetchApi(
      `${baseUrl}/promoter-director-details/register`,
      "POST",
      payload,
    );
  },

  getPromoters: async (companyRegistrationId: string): Promise<Record<string, unknown>[]> => {
    try {
      const baseUrl = await getBaseUrl();
      const res = await fetchApi(
        `${baseUrl}/company-registration/${companyRegistrationId}/promoters`,
        "GET",
      );
      return typeof res === "string" ? JSON.parse(res) : (res as Record<string, unknown>[]);
    } catch {
      return [];
    }
  },

  saveShareholdingCapital: async (
    companyRegistrationId: string,
    draft: CompanyRegistrationDraft,
    promoterIds: string[],
  ) => {
    const baseUrl = await getBaseUrl();
    const payload = mapDraftToCapitalDto(draft, companyRegistrationId, promoterIds);
    return fetchApi(
      `${baseUrl}/register`,
      "POST",
      payload,
    );
  },

  uploadDocuments: async (
    companyRegistrationId: string,
    files: Record<string, { uri: string; name: string }>,
  ) => {
    const baseUrl = await getBaseUrl();
    const formData = new FormData();
    formData.append("companyRegistrationId", companyRegistrationId);

    await Promise.all(
      Object.entries(files).map(async ([fieldName, file]) => {
        if (!file?.uri) return;
        try {
          const res = await fetch(file.uri);
          const rawBlob = await res.blob();
          const cleanName = file.name || `${fieldName}.pdf`;
          const ext = cleanName.split(".").pop()?.toLowerCase();
          const mime =
            ext === "png"
              ? "image/png"
              : ext === "jpg" || ext === "jpeg"
                ? "image/jpeg"
                : "application/pdf";
          const blob = rawBlob.type && rawBlob.type !== "application/octet-stream"
            ? rawBlob
            : rawBlob.slice(0, rawBlob.size, mime);
          formData.append(fieldName, blob, cleanName);
        } catch (blobErr) {
          console.warn(`Failed to convert ${fieldName} to blob:`, blobErr);
          try {
            const expoFile = new ExpoFile(file.uri);
            formData.append(fieldName, expoFile as unknown as Blob);
          } catch {
            const cleanName = file.name || `${fieldName}.pdf`;
            const ext = cleanName.split(".").pop()?.toLowerCase();
            const mime =
              ext === "png"
                ? "image/png"
                : ext === "jpg" || ext === "jpeg"
                  ? "image/jpeg"
                  : "application/pdf";
            formData.append(fieldName, {
              uri: file.uri,
              name: cleanName,
              type: mime,
            } as unknown as Blob);
          }
        }
      })
    );

    return fetchApi(
      `${baseUrl}/documents-kyc-checklist/register`,
      "POST",
      formData,
      true,
    );
  },

  submitRegistration: async (companyRegistrationId: string) => {
    const baseUrl = await getBaseUrl();
    return fetchApi(
      `${baseUrl}/company-registration/${companyRegistrationId}`,
      "POST",
      {},
    );
  },
};

export default companyRegistrationApiService;
