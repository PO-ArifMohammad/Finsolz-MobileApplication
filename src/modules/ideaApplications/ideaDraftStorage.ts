import AsyncStorage from "@react-native-async-storage/async-storage";
import { useApplicationStore } from "@/store/applicationStore";
import {
  getActiveCustomerMobile,
  persistDraftRecord,
  removeDraftRecord,
} from "@/store/applicationStorage";
import type { IdeaApplicationConfig } from "./config";

export interface IdeaDocumentFile {
  fileName: string;
  fileUri: string;
  fileSize: number;
  mimeType: string;
}

export interface IdeaFormState {
  values: Record<string, string>;
  documents: Record<string, IdeaDocumentFile>;
}

export const emptyIdeaForm = (): IdeaFormState => ({ values: {}, documents: {} });

const storageKey = (serviceKey: string) =>
  `@finsolz_draft_${getActiveCustomerMobile()}_${serviceKey}`;

/** One draft per module and customer: saving again updates it, never duplicates it. */
export async function saveIdeaDraft(
  config: IdeaApplicationConfig,
  form: IdeaFormState
): Promise<void> {
  const mobile = getActiveCustomerMobile();
  const documents = config.documents.flatMap((doc) => {
    const file = form.documents[doc.id];
    return file
      ? [
          {
            name: doc.name,
            category: doc.name,
            status: "Uploaded",
            fileUri: file.fileUri,
            fileName: file.fileName,
            fileSize: String(file.fileSize),
          },
        ]
      : [];
  });
  await persistDraftRecord(mobile, config.serviceKey, {
    id: `DRAFT-${config.serviceKey.toUpperCase()}-${mobile.slice(-4) || "USER"}`,
    serviceKey: config.serviceKey,
    serviceName: config.serviceName,
    category: "BUSINESS",
    step: 0,
    formData: { ideaForm: form },
    documents,
    updatedAt: new Date().toISOString(),
  });
  useApplicationStore.getState().loadApplications().catch(() => undefined);
}

export async function clearIdeaDraft(config: IdeaApplicationConfig): Promise<void> {
  await removeDraftRecord(getActiveCustomerMobile(), config.serviceKey);
  useApplicationStore.getState().loadApplications().catch(() => undefined);
}

export async function loadIdeaDraft(
  config: IdeaApplicationConfig
): Promise<IdeaFormState | null> {
  try {
    const raw = await AsyncStorage.getItem(storageKey(config.serviceKey));
    const form = raw ? JSON.parse(raw)?.formData?.ideaForm : null;
    return form && typeof form === "object"
      ? { values: form.values ?? {}, documents: form.documents ?? {} }
      : null;
  } catch {
    return null;
  }
}

const submittedDocsStorageKey = (appId: string) =>
  `@finsolz_submitted_idea_docs_${appId}`;

export async function saveSubmittedIdeaDocuments(
  applicationId: string,
  documents: Record<string, IdeaDocumentFile>
): Promise<void> {
  if (!applicationId || !documents) return;
  try {
    await AsyncStorage.setItem(submittedDocsStorageKey(applicationId), JSON.stringify(documents));
  } catch {
    // ignore
  }
}

export async function getSubmittedIdeaDocuments(
  applicationId: string
): Promise<Record<string, IdeaDocumentFile> | null> {
  if (!applicationId) return null;
  try {
    const raw = await AsyncStorage.getItem(submittedDocsStorageKey(applicationId));
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
