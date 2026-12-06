import { apiClient } from "../../../core/api/apiClient";
import { tokenManager } from "../../../core/authentication/tokenManager";
import { tokenRefreshManager } from "@/core/authentication/tokenRefreshManager";
import { useAuthStore } from "@/modules/authentication/store/authStore";
import type { ItrFilingDraft } from "../types/itr.types";
import type { ItrFilingBackendDto } from "./itrFilingApplicationMapper";
import type { RevisedItrBackendDto } from "./revisedItrApplicationMapper";
import type { TdsRefundBackendDto } from "./tdsRefundApplicationMapper";

function getEffectiveCustId(): string {
  const auth = useAuthStore.getState();
  return (
    auth.customer?.customerId ||
    auth.authenticatedUser?.customerId ||
    ""
  ).trim();
}

async function getItrHeaders(id: string): Promise<Record<string, string>> {
  const headers: Record<string, string> = { "X-Customer-Id": id };
  const token = await tokenRefreshManager.getValidAccessToken();
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  return headers;
}

export const itrApi = {
  submitItr: async (draft: Partial<ItrFilingDraft>) => {
    return apiClient.post<{ applicationId: string; status: string }>("/itr/file", draft);
  },
  fetchStatus: async (applicationId: string) => {
    return apiClient.get<{ status: string; acknowledgementNumber: string }>(`/itr/status/${applicationId}`);
  },

  // ── ITR My Applications (Backend Endpoints) ──
  getMyItrFilingApplications: async (custId?: string): Promise<ItrFilingBackendDto[]> => {
    const id = (custId || getEffectiveCustId()).trim();
    if (!id) return [];
    const headers = await getItrHeaders(id);
    return apiClient.get<ItrFilingBackendDto[]>(`/api/v1/my-applications/itr-filing/${encodeURIComponent(id)}`, {
      headers,
    });
  },

  getMyRevisedItrApplications: async (custId?: string): Promise<RevisedItrBackendDto[]> => {
    const id = (custId || getEffectiveCustId()).trim();
    if (!id) return [];
    const headers = await getItrHeaders(id);
    return apiClient.get<RevisedItrBackendDto[]>(`/api/v1/my-applications/revised-itr/${encodeURIComponent(id)}`, {
      headers,
    });
  },

  getMyTdsRefundApplications: async (custId?: string): Promise<TdsRefundBackendDto[]> => {
    const id = (custId || getEffectiveCustId()).trim();
    if (!id) return [];
    const headers = await getItrHeaders(id);
    return apiClient.get<TdsRefundBackendDto[]>(`/api/v1/my-applications/tds-refund/${encodeURIComponent(id)}`, {
      headers,
    });
  },
};

export default itrApi;
