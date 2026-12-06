/** A file part for React Native's FormData: the native layer uploads the file at `uri`. */
export interface ReactNativeFilePart {
  uri: string;
  name: string;
  type: string;
}

/**
 * MIME type to send for an uploaded file. A picked file's own MIME type wins, except for .heic and
 * .heif: iOS and Android report those as image/heic, image/heif, a *-sequence type, or a generic
 * type, and the backend only accepts the HEIF family, so the extension decides.
 */
export const resolveUploadMimeType = (fileName: string | undefined, providedMime: string | undefined, fallback: string): string => {
  const lower = (fileName || "").trim().toLowerCase();
  if (lower.endsWith(".heic")) return "image/heic";
  if (lower.endsWith(".heif") || lower.endsWith(".hif")) return "image/heif";
  return providedMime || fallback;
};

/**
 * Appends a file to multipart form data. React Native's FormData accepts `{ uri, name, type }`
 * objects, which the DOM FormData typings do not model — this is the one place that cast lives.
 */
export const appendFilePart = (formData: FormData, field: string, file: ReactNativeFilePart): void => {
  formData.append(field, file as any);
};
