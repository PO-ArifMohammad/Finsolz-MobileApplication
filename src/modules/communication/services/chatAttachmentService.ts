import { File as ExpoFile } from "expo-file-system";
import { apiClient } from "@/core/api/apiClient";
import { logger } from "@/core/logging/logger";

export interface ChatAttachmentResponse {
  attachmentKey: string;
  attachmentUrl: string;
  attachmentName: string;
  attachmentMime: string;
  sizeBytes: number;
  messageType: "IMAGE" | "DOCUMENT";
}

export interface AttachmentUploadInput {
  uri: string;
  name: string;
  type: string;
  /** The size the picker reported, used to be sure the whole file was read. */
  size?: number;
}

const UPLOAD_PATH = "/api/v1/chat/attachments/upload";

/** Enough of the picked file was read: not empty, not an error text, and about the size the picker reported. */
const looksComplete = (readSize: number, readType: string, input: AttachmentUploadInput): boolean => {
  if (!(readSize > 0)) return false;
  const textFile = /\.(txt|csv)$/i.test(input.name);
  if (readType.startsWith("text/") && !textFile && !input.type.startsWith("text/")) return false;
  return !input.size || readSize >= input.size * 0.9;
};

/**
 * Puts the picked file into the form. A picker's local path is read in three ways, the first that returns the whole
 * file wins: as a Blob (how the app's other uploads read theirs), as an Expo file, and by path. A path that cannot be
 * read can come back from the Blob read as a short "File not found" text, so every read is checked against the size
 * the picker reported before it is used.
 */
async function attachPickedFile(form: FormData, input: AttachmentUploadInput): Promise<void> {
  const type = input.type || "application/octet-stream";
  try {
    const blob = await (await fetch(input.uri)).blob();
    if (looksComplete(blob.size, blob.type, input)) {
      form.append("file", blob.type && blob.type !== "application/octet-stream" ? blob : blob.slice(0, blob.size, type), input.name);
      return;
    }
    logger.warn("[chatAttachmentService] Blob read was incomplete", { read: blob.size, expected: input.size, readType: blob.type });
  } catch (readError) {
    logger.warn("[chatAttachmentService] Could not read the picked file as a blob", { error: readError });
  }
  try {
    const expoFile = new ExpoFile(input.uri);
    if (expoFile.exists && looksComplete(expoFile.size, "", input)) {
      form.append("file", expoFile as unknown as Blob, input.name);
      return;
    }
  } catch (readError) {
    logger.warn("[chatAttachmentService] Could not read the picked file with expo-file-system", { error: readError });
  }
  form.append("file", { uri: input.uri, name: input.name, type } as unknown as Blob);
}

/**
 * Uploads a chat attachment (image, PDF, Excel sheet, Word doc) to the backend and returns the stored attachment
 * metadata. The request goes through apiClient, so the sign-in and its renewal are handled there. What the server
 * stored is compared with what was picked, so a file that was not read completely is never sent in a message.
 */
export async function uploadChatAttachment(
  file: AttachmentUploadInput
): Promise<ChatAttachmentResponse> {
  const formData = new FormData();
  await attachPickedFile(formData, file);

  try {
    const response = await apiClient.post<ChatAttachmentResponse>(UPLOAD_PATH, formData, { timeoutMs: 60_000 });
    if (file.size && response.sizeBytes < file.size * 0.9) {
      throw new Error("The file could not be read from your phone. Please attach it again.");
    }
    logger.info("[chatAttachmentService] Attachment uploaded successfully", { key: response.attachmentKey, name: response.attachmentName });
    // The conversation shows the name the person knows the file by.
    return { ...response, attachmentName: file.name };
  } catch (error) {
    logger.error("[chatAttachmentService] Attachment upload failed", { error });
    throw error instanceof Error ? error : new Error("The file could not be uploaded. Check your connection and try again.");
  }
}
