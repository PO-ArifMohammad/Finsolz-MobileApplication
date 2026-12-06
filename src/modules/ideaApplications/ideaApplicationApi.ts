import {
  authenticatedFetch,
  getOrRestoreValidToken,
  normalizeUri,
  resolveBaseUrl,
  resolveMimeType,
  uploadViaXhr,
} from "@/modules/loans/services/loanApiHelper";
import type { Application, ApplicationDocument } from "@/types/domain";
import { BUSINESS_IDEA_CONFIG, PROJECTS_CONFIG, type IdeaApplicationConfig } from "./config";
import type { IdeaFormState } from "./ideaDraftStorage";


/** Backend endpoints (multipart: `application` JSON + one file part per document id). */
const SUBMIT_PATH: Record<IdeaApplicationConfig["serviceKey"], string> = {
  "business-idea": "/business-idea/application/submit",
  projects: "/projects/application/submit",
};

export interface IdeaSubmissionResult {
  /** Application id issued by the backend, or null when it has not been sent / returned none. */
  applicationId: string | null;
  /** True only when the backend accepted the application. */
  sent: boolean;
}

const extractApplicationId = (responseText: string): string | null => {
  try {
    const parsed = JSON.parse(responseText);
    const id =
      parsed?.applicationId ?? parsed?.data?.applicationId ?? parsed?.id ?? parsed?.data?.id;
    return id != null && String(id).trim() ? String(id) : null;
  } catch {
    return null;
  }
};

export async function submitIdeaApplication(
  config: IdeaApplicationConfig,
  form: IdeaFormState
): Promise<IdeaSubmissionResult> {
  const baseUrl = await resolveBaseUrl();
  const url = `${baseUrl}${SUBMIT_PATH[config.serviceKey]}`;
  const body = new FormData();
  body.append("application", JSON.stringify(form.values));

  let hasFiles = false;
  config.documents.forEach((doc) => {
    const file = form.documents[doc.id];
    if (file?.fileUri) {
      body.append(doc.id, {
        uri: normalizeUri(file.fileUri),
        name: file.fileName,
        type: resolveMimeType(file.fileName, file.mimeType),
      } as unknown as Blob);
      hasFiles = true;
    }
  });

  const responseText = hasFiles
    ? await uploadViaXhr(url, "POST", body)
    : await authenticatedFetch(url, "POST", body, true);
  return { applicationId: extractApplicationId(responseText), sent: true };
}

interface IdeaBackendDto {
  id: string;
  status?: string;
  createdAt?: string;
  documents?: string[];
  [field: string]: unknown;
}

/** Submitted applications of one module, newest first. */
export async function listIdeaApplications(
  config: IdeaApplicationConfig
): Promise<IdeaBackendDto[]> {
  const token = await getOrRestoreValidToken();
  if (!token) return [];
  const baseUrl = await resolveBaseUrl();
  const path = SUBMIT_PATH[config.serviceKey].replace("/application/submit", "/applications");
  const text = await authenticatedFetch(`${baseUrl}${path}`, "GET", undefined, false, false, {
    suppressErrorLog: true,
  });
  const parsed = JSON.parse(text);
  return Array.isArray(parsed) ? parsed : [];
}

export function mapIdeaBackendToApplication(
  config: IdeaApplicationConfig,
  dto: IdeaBackendDto
): Application {
  const uploaded = new Set(dto.documents ?? []);
  const documents: ApplicationDocument[] = config.documents.map((doc) => ({
    name: doc.name,
    status: uploaded.has(doc.id) ? "Uploaded" : "Pending",
  }));
  const createdAt = dto.createdAt || new Date().toISOString();
  return {
    id: dto.id,
    serviceId: config.serviceKey,
    serviceName: config.serviceName,
    category: "BUSINESS",
    status: dto.status || "SUBMITTED",
    progress: 25,
    assignedExecutive: "Under Assignment",
    paymentAmount: 0,
    paymentStatus: "Pending",
    createdAt,
    formData: { ...dto, appliedDate: createdAt, submissionDate: createdAt },
    documents,
    timeline: [
      {
        title: "Application Submitted",
        description: "Our team will review your application and contact you.",
        status: "completed",
        date: createdAt,
      },
      { title: "Under Review", description: "Our team is reviewing your details.", status: "current" },
      { title: "Completed", description: "Our team has completed the review.", status: "pending" },
    ],
    chatHistory: [],
  };
}

export const IDEA_CONFIGS = [BUSINESS_IDEA_CONFIG, PROJECTS_CONFIG];
