import { apiClient } from "@/core/api/apiClient";

export interface DeleteAccountRequest {
  custId?: string;
  mobileNumber?: string;
  reason?: string;
}

export interface DeleteAccountResponse {
  message: string;
  custId: string;
  mobileNumber: string;
  status: string;
  requestedAt: string;
  scheduledDeletionDate: string;
  blockedUntil: string;
  daysRemaining: number;
}

export const deleteAccountApi = {
  requestDeletion: async (payload: DeleteAccountRequest): Promise<DeleteAccountResponse> => {
    try {
      return await apiClient.post<DeleteAccountResponse>("/api/v1/delete-account/request", payload);
    } catch (err: any) {
      if (err?.statusCode === 404 || err?.response?.status === 404) {
        return await apiClient.post<DeleteAccountResponse>("/customer/delete-account/request", payload);
      }
      throw err;
    }
  },

  getStatus: async (identifier: string): Promise<DeleteAccountResponse> => {
    try {
      return await apiClient.get<DeleteAccountResponse>(`/api/v1/delete-account/status/${encodeURIComponent(identifier)}`);
    } catch (err: any) {
      if (err?.statusCode === 404 || err?.response?.status === 404) {
        return await apiClient.get<DeleteAccountResponse>(`/customer/delete-account/status/${encodeURIComponent(identifier)}`);
      }
      throw err;
    }
  },

  isMobileBlocked: async (mobileNumber: string): Promise<boolean> => {
    try {
      return await apiClient.get<boolean>(`/api/v1/delete-account/is-blocked/${encodeURIComponent(mobileNumber)}`);
    } catch (err: any) {
      if (err?.statusCode === 404 || err?.response?.status === 404) {
        return await apiClient.get<boolean>(`/customer/delete-account/is-blocked/${encodeURIComponent(mobileNumber)}`);
      }
      return false;
    }
  },
};
