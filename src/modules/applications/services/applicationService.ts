import { apiClient } from "../../../core/api/apiClient";
import { tokenManager, JwtUtils } from "../../../core/authentication/tokenManager";
import { useAuthStore } from "../../authentication/store/authStore";
import { authStorage } from "../../authentication/services/authStorage";
import { logger } from "../../../core/logging/logger";
import { getErrorMessage } from "@/core/error-handling/errorMessage";
import type { Application, ServiceCategoryId } from "../../../types/domain";
import { extractApplicationsFromResponse } from "../utils/applicationResponseParser";
import { appendFilePart } from "@/shared/utils/formDataFile";
import { sanitizeMessageText } from "../utils/chatAttachmentUtils";
import { fetchDocumentDataUri } from "./applicationDocUriHelper";
import { getCompanyRegistrationDocumentsForApp } from "./companyRegistrationAppMapper";
import { fetchLoanDocumentsForApp } from "./loanDocumentMapper";

export interface MyApplicationItemDto {
  applicationId: string;
  service: string;
  submissionDate: string | null;
  status: string;
}

function getAuthHeaders(): Record<string, string> {
  const headers: Record<string, string> = {};
  const state = useAuthStore.getState();
  const customerId = state.customer?.customerId || state.authenticatedUser?.customerId;
  const mobile = state.customer?.mobile || state.authenticatedUser?.mobileNumber || state.mobileNumber;

  if (customerId && customerId.trim()) {
    headers["X-Customer-Id"] = customerId.trim();
  }
  if (mobile && mobile.trim()) {
    headers["X-Customer-Mobile"] = mobile.trim();
  }
  return headers;
}

async function resolveCustomerId(): Promise<string> {
  try {
    const authState = useAuthStore.getState();
    const custId =
      authState.customer?.customerId ||
      authState.authenticatedUser?.customerId ||
      authState.authenticatedUser?.custId ||
      (authState.customer as Record<string, unknown> | null)?.custId ||
      "";
    if (typeof custId === "string" && custId.trim() && custId.trim() !== "undefined") {
      return custId.trim();
    }
  } catch {
    // Cascade to authStorage / JWT
  }

  try {
    const user = authStorage.getUser();
    const session = authStorage.getSession();
    const custId = user?.customerId || user?.custId || session?.activeCustId || "";
    if (typeof custId === "string" && custId.trim() && custId.trim() !== "undefined") {
      return custId.trim();
    }
  } catch {
    // Cascade to JWT
  }

  try {
    const token = await tokenManager.getAccessToken();
    if (token) {
      const payload = JwtUtils.decodePayload(token);
      const sub = payload?.sub || payload?.customerId || payload?.custId || "";
      if (typeof sub === "string" && sub.trim() && sub.trim() !== "undefined") {
        return sub.trim();
      }
    }
  } catch {
    // ignore
  }

  return "";
}

function resolveServiceMeta(service: string): { category: ServiceCategoryId; serviceId: string } {
  const lower = (service || "").trim().toLowerCase();

  if (lower.includes("gst registration")) return { category: "GST", serviceId: "gst-registration" };
  if (lower.includes("gst filing")) return { category: "GST", serviceId: "gst-filing" };
  if (lower.includes("gst compliance")) return { category: "GST", serviceId: "gst-compliance" };
  if (lower.includes("gst amendment") || lower.includes("amendment")) return { category: "GST", serviceId: "gst-amendment" };
  if (lower.includes("gst certificate")) return { category: "GST", serviceId: "gst-certificate" };
  if (lower.includes("gst")) return { category: "GST", serviceId: "gst-registration" };

  if (lower.includes("revised itr")) return { category: "ITR", serviceId: "revised-itr" };
  if (lower.includes("tds")) return { category: "ITR", serviceId: "tds-refund" };
  if (lower.includes("itr") || lower.includes("income tax")) return { category: "ITR", serviceId: "itr-filing" };

  if (lower.includes("business idea")) return { category: "BUSINESS", serviceId: "business-idea" };
  if (lower.includes("project proposal") || lower === "projects") return { category: "BUSINESS", serviceId: "projects" };
  if (lower.includes("company") || lower.includes("incorporation")) {
    return { category: "BUSINESS", serviceId: "company-registration" };
  }

  if (lower.includes("personal loan")) return { category: "LOANS", serviceId: "personal-loan" };
  if (lower.includes("home loan")) return { category: "LOANS", serviceId: "home-loan" };
  if (lower.includes("business loan")) return { category: "LOANS", serviceId: "business-loan" };
  if (lower.includes("machinery loan")) return { category: "LOANS", serviceId: "machinery-loan" };
  if (lower.includes("msme loan")) return { category: "LOANS", serviceId: "msme-loan" };
  if (lower.includes("property loan")) return { category: "LOANS", serviceId: "property-loan" };
  if (lower.includes("vehicle loan")) return { category: "LOANS", serviceId: "vehicle-loan" };
  if (lower.includes("working capital")) return { category: "LOANS", serviceId: "business-loan" };
  if (lower.includes("project finance")) return { category: "LOANS", serviceId: "project-finance" };
  if (lower.includes("loan")) return { category: "LOANS", serviceId: "personal-loan" };

  return { category: "BUSINESS", serviceId: lower.replace(/\s+/g, "-") || "application" };
}

interface ServiceIdentity {
  category: ServiceCategoryId;
  serviceId: string;
  serviceName: string;
  section?: string;
}

/** Application-number prefixes the server issues. Checked in order: the longer ones come first. */
const SERVICE_BY_ID_PREFIX: readonly (readonly [RegExp, ServiceIdentity])[] = (
  [
    [/^GST-AMD-LNA/, "gst-amendment", "GST Amendment", "LEGAL_NAME"],
    [/^GST-AMD-APA/, "gst-amendment", "GST Amendment", "ADDITIONAL_PLACE"],
    [/^GST-AMD-PPA/, "gst-amendment", "GST Amendment", "PRINCIPAL_PLACE"],
    [/^GST-AMD-BANK/, "gst-amendment", "GST Amendment", "BANK_ACCOUNT"],
    [/^GST-AMD-(CONT|CA)/, "gst-amendment", "GST Amendment", "CONTACT"],
    [/^GST-AMD-(SIGN|SA)/, "gst-amendment", "GST Amendment", "SIGNATORY"],
    [/^GST-AMD/, "gst-amendment", "GST Amendment"],
    [/^GST-FIL/, "gst-filing", "GST Filing"],
    [/^GST-COMP/, "gst-compliance", "GST Compliance"],
    [/^GST-CERT/, "gst-certificate", "GST Certificate"],
    [/^GST-\d/, "gst-registration", "GST Registration"],
    [/^ITR-REV/, "revised-itr", "Revised ITR"],
    [/^ITR-TDS/, "tds-refund", "TDS Refund"],
    [/^ITR/, "itr-filing", "ITR Filing"],
    [/^INC-/, "company-registration", "Company Incorporation"],
  ] as const
).map(([pattern, serviceId, serviceName, section]: readonly [RegExp, string, string, string?]) => [
  pattern,
  {
    serviceId,
    serviceName,
    section,
    category: (serviceId.startsWith("gst") ? "GST" : serviceId === "company-registration" ? "BUSINESS" : "ITR") as ServiceCategoryId,
  },
]);

/**
 * Which service an application belongs to. The summary endpoint's `service` text is often the
 * applicant's own data (trade name, GSTIN, application number, assessment year), so the application
 * number decides; loans, business ideas and projects already send the service name.
 */
export function resolveServiceIdentity(applicationId: string, service: string): ServiceIdentity {
  const id = (applicationId || "").trim().toUpperCase();
  const label = (service || "").trim();
  const known = SERVICE_BY_ID_PREFIX.find(([pattern]) => pattern.test(id))?.[1];
  if (!known) {
    const serviceName = label || "Service Application";
    return { ...resolveServiceMeta(serviceName), serviceName };
  }
  const assessmentYear = /^\d{4}-\d{2}$/.test(label) ? ` (AY ${label})` : "";
  return { ...known, serviceName: `${known.serviceName}${assessmentYear}` };
}

function mapMyApplicationToDomain(item: MyApplicationItemDto): Application {
  const { category, serviceId, serviceName, section } = resolveServiceIdentity(item.applicationId, item.service);
  const submissionDate = item.submissionDate || "";
  const rawLabel = (item.service || "").trim();
  const isGstin = /^[0-9]{2}[A-Z0-9]{13}$/i.test(rawLabel);
  const isAy = /^\d{4}-\d{2}$/.test(rawLabel);

  return {
    id: item.applicationId,
    serviceId,
    serviceName,
    category,
    status: item.status || "Submitted",
    progress: 0,
    assignedExecutive: "",
    paymentAmount: 0,
    paymentStatus: "Pending",
    createdAt: submissionDate,
    documents: [],
    timeline: [],
    chatHistory: [],
    formData: {
      applicationId: item.applicationId,
      submissionDate,
      appliedDate: submissionDate,
      ...(section ? { section } : {}),
      ...(rawLabel ? { backendTitle: rawLabel } : {}),
      ...(serviceId === "gst-registration" && rawLabel ? { tradeName: rawLabel } : {}),
      ...(isGstin ? { gstin: rawLabel.toUpperCase() } : {}),
      ...(isAy ? { assessmentYear: rawLabel } : {}),
      ...(serviceId === "tds-refund" && rawLabel ? { legalBusinessName: rawLabel } : {}),
      ...(serviceId === "revised-itr" && rawLabel && !isAy ? { itrAcknowledgementNumber: rawLabel } : {}),
    },
  };
}

export { extractApplicationsFromResponse };

export const applicationService = {
  getApplications: async (): Promise<Application[]> => {
    const customerId = await resolveCustomerId();
    if (!customerId) {
      return [];
    }

    const items = await apiClient.get<MyApplicationItemDto[]>(
      `/api/v1/my-applications/${encodeURIComponent(customerId)}`
    );
    if (!Array.isArray(items)) {
      return [];
    }
    return items
      .filter((item) => Boolean(item?.applicationId))
      .map(mapMyApplicationToDomain);
  },

  getApplicationById: async (id: string): Promise<Application | null> => {
    const cleanId = String(id || "").trim();
    if (!cleanId) return null;

    const apps = await applicationService.getApplications();
    const target = cleanId.toLowerCase();
    return (
      apps.find(
        (app) =>
          app.id.toLowerCase() === target ||
          String(app.formData?.applicationId || "").trim().toLowerCase() === target
      ) || null
    );
  },

  /**
   * Fetches uploaded document metadata list for an application.
   */
  getApplicationDocuments: async (appId: string, serviceId?: string): Promise<any[]> => {
    if (!appId || !appId.trim()) return [];
    const cleanId = appId.trim();
    const headers = getAuthHeaders();
    try {
      const res = await apiClient.get<any>(`/applications/${encodeURIComponent(cleanId)}/documents`, { headers });
      if (Array.isArray(res) && res.length > 0) return res;
      if (res && Array.isArray(res.documents) && res.documents.length > 0) return res.documents;
      if (res && Array.isArray(res.data) && res.data.length > 0) return res.data;
    } catch {
      // Endpoint unavailable or 404
    }

    try {
      const sid = (serviceId || "").toLowerCase();
      const ideaEndpoint =
        sid === "business-idea" || /^BUS-/i.test(cleanId)
          ? `/business-idea/application/${encodeURIComponent(cleanId)}`
          : sid === "projects" || /^PRJ-/i.test(cleanId)
            ? `/projects/application/${encodeURIComponent(cleanId)}`
            : null;
      if (ideaEndpoint) {
        const res = await apiClient.get<{ documents?: unknown; createdAt?: string }>(ideaEndpoint);
        if (res && Array.isArray(res.documents) && res.documents.length > 0) {
          return res.documents.map((docName) => ({
            documentType: String(docName),
            fileName: String(docName),
            fileSize: "",
            uploadedAt: res.createdAt || "",
          }));
        }
      }
    } catch {
      // ignore
    }

    try {
      const crDocs = await getCompanyRegistrationDocumentsForApp(cleanId);
      if (crDocs.length > 0) return crDocs;
    } catch {
      // ignore
    }

    return fetchLoanDocumentsForApp(cleanId, serviceId).catch(() => []);
  },

  createApplication: async (app: Application): Promise<Application> => {
    const headers = getAuthHeaders();
    const state = useAuthStore.getState();
    const customerId = state.customer?.customerId || state.authenticatedUser?.customerId;
    const mobile = state.customer?.mobile || state.authenticatedUser?.mobileNumber || state.mobileNumber;

    const payload = {
      ...app,
      id: app.id && app.id.trim() ? app.id.trim() : `APP-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`,
      customerId: customerId || undefined,
      mobileNumber: mobile || undefined,
    };

    try {
      return await apiClient.post<Application>("/applications", payload, { headers });
    } catch (err) {
      logger.debug("[applicationService] Backend /applications endpoint unavailable, saved to local persistence", {
        error: getErrorMessage(err),
      });
      return payload as Application;
    }
  },

  updateApplication: async (app: Application): Promise<Application> => {
    try {
      const headers = getAuthHeaders();
      return await apiClient.post<Application>("/applications", app, { headers });
    } catch (err) {
      logger.debug("[applicationService] Backend /applications endpoint unavailable, saved to local persistence", {
        error: getErrorMessage(err),
      });
      return app;
    }
  },

  uploadChatAttachment: async (
    appId: string,
    file: { uri: string; name: string; type: string; size?: number }
  ): Promise<string | null> => {
    const formData = new FormData();
    appendFilePart(formData, "file", {
      uri: file.uri,
      name: file.name,
      type: file.type,
    });
    formData.append("applicationId", appId);

    const headers = getAuthHeaders();
    try {
      const res = await apiClient.post<{ url?: string; fileUrl?: string; attachmentUrl?: string }>(
        `/applications/${encodeURIComponent(appId)}/attachments`,
        formData,
        { headers }
      );
      const remoteUrl = res?.attachmentUrl || res?.fileUrl || res?.url;
      if (remoteUrl && typeof remoteUrl === "string") {
        return remoteUrl;
      }
    } catch (err) {
      logger.debug("[applicationService] Backend attachment upload endpoint unavailable, will handle via fallback", {
        error: getErrorMessage(err),
      });
    }
    return null;
  },

  sendChatMessage: async (
    appId: string,
    text: string,
    sender: "user" | "staff" = "user",
    attachment?: { uri: string; name: string; type: string; size?: number }
  ): Promise<boolean> => {
    try {
      const app = await applicationService.getApplicationById(appId);
      if (!app) return false;

      let remoteUrl: string | undefined;
      if (attachment) {
        remoteUrl = (await applicationService.uploadChatAttachment(appId, attachment)) || undefined;
      }

      const cleanText = sanitizeMessageText(text);
      const newMessage = {
        id: `msg-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        sender,
        text: cleanText,
        caption: cleanText || undefined,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        imageUrl: remoteUrl || attachment?.uri,
        attachmentUrl: remoteUrl || attachment?.uri,
        attachmentName: attachment?.name,
      };

      const updatedApp: Application = {
        ...app,
        chatHistory: [...(app.chatHistory || []), newMessage],
      };

      await applicationService.updateApplication(updatedApp);
      return true;
    } catch (e) {
      logger.warn("[applicationService] Failed to persist chat message to backend:", { error: e });
      return false;
    }
  },

  fetchDocumentDataUri,
};

export default applicationService;
