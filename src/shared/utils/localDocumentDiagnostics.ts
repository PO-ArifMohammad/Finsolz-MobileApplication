/**
 * Pure diagnostics and persistence helpers for locally picked mobile documents.
 * Kept free of native runtime imports so unit tests can exercise all logic directly.
 */

export interface LocalFileInfo {
  exists: boolean;
  isDirectory?: boolean;
  size?: number;
}

export interface LocalFileSystemAdapter {
  documentDirectory?: string | null;
  cacheDirectory?: string | null;
  getInfoAsync: (uri: string) => Promise<LocalFileInfo>;
  copyAsync: (options: { from: string; to: string }) => Promise<void>;
}

export interface PersistedPickedFile {
  uri: string;
  sizeBytes?: number;
}

export interface UnreadableFormDataPart {
  fieldName: string;
  name: string;
  uri: string;
  reason: "missing" | "directory" | "empty";
}

const REMOTE_OR_VIRTUAL_PREFIXES = [
  "http://",
  "https://",
  "blob:",
  "data:",
] as const;

const NATIVE_FILE_ERROR_PATTERNS = [
  "could not retrieve file",
  "enoent",
  "no such file",
  "filenotfound",
  "open failed",
  "permission denial",
  "cannot open file",
] as const;

function safeDecodeUriSegment(segment: string): string {
  if (!segment.includes("%")) return segment;
  try {
    return decodeURI(segment);
  } catch {
    return segment;
  }
}

/**
 * Normalizes file URIs across iOS and Android without double-decoding `%25`, `%23`, or `%3F`
 * sequences (e.g. Expo Go's Android `ExperienceData/%2540user%252Fapp/` storage path).
 */
export function normalizeLocalDocumentUri(uri: string): string {
  if (!uri) return "";
  let clean = uri.trim();
  if ((clean.startsWith("/") || clean.startsWith("file://")) && clean.includes("%")) {
    clean = clean
      .split(/(%25|%23|%3[Ff])/g)
      .map((part, index) => (index % 2 === 1 ? part : safeDecodeUriSegment(part)))
      .join("");
  }
  if (
    clean.startsWith("/") &&
    !clean.startsWith("file://") &&
    !clean.startsWith("content://") &&
    !clean.startsWith("ph://")
  ) {
    return `file://${clean}`;
  }
  return clean;
}

/** Returns true when a URI points to a local filesystem path checkable by FileSystem.getInfoAsync. */
export function isLocalFilesystemUri(uri?: string | null): boolean {
  if (!uri || typeof uri !== "string") return false;
  const clean = uri.trim();
  const lower = clean.toLowerCase();
  if (!clean) return false;
  if (lower.startsWith("content://") || lower.startsWith("ph://") || lower.startsWith("assets-library://")) {
    return false;
  }
  if (REMOTE_OR_VIRTUAL_PREFIXES.some((prefix) => lower.startsWith(prefix))) {
    return false;
  }
  return lower.startsWith("file://") || clean.startsWith("/");
}

/** Extracts the native error string recorded on React Native XMLHttpRequest on failure. */
export function extractNativeXhrError(xhr: unknown): string {
  if (!xhr || typeof xhr !== "object") return "";
  const candidate = xhr as { _response?: unknown; responseText?: unknown };
  const raw = typeof candidate._response === "string"
    ? candidate._response
    : typeof candidate.responseText === "string"
    ? candidate.responseText
    : "";
  return raw.trim();
}

/** Returns true when React Native NetworkingModule/OkHttp failed reading a local file URI rather than the network. */
export function isNativeFileReadError(nativeError?: string | null): boolean {
  if (!nativeError || typeof nativeError !== "string") return false;
  const lower = nativeError.toLowerCase();
  return NATIVE_FILE_ERROR_PATTERNS.some((pattern) => lower.includes(pattern));
}

async function readLocalFileSize(
  uri: string,
  fsAdapter: LocalFileSystemAdapter
): Promise<number | undefined> {
  try {
    const info = await fsAdapter.getInfoAsync(uri);
    if (info.exists && !info.isDirectory && typeof info.size === "number" && Number.isFinite(info.size)) {
      return info.size;
    }
  } catch {
    // Best-effort stat only
  }
  return undefined;
}

/**
 * Copies a newly picked local file (e.g. ImagePicker cache URI) into persistent app storage
 * so OS cache cleanup or draft restoration does not invalidate the file before upload.
 */
export async function persistPickedFileUriWith(
  sourceUri: string,
  fileName: string | undefined,
  prefix: string,
  fsAdapter: LocalFileSystemAdapter
): Promise<PersistedPickedFile> {
  if (!sourceUri) {
    return { uri: sourceUri };
  }

  const lower = sourceUri.trim().toLowerCase();
  if (REMOTE_OR_VIRTUAL_PREFIXES.some((p) => lower.startsWith(p))) {
    return { uri: sourceUri };
  }

  const docDir = fsAdapter.documentDirectory || undefined;
  if (docDir && sourceUri.startsWith(docDir)) {
    const sizeBytes = await readLocalFileSize(sourceUri, fsAdapter);
    return { uri: sourceUri, sizeBytes };
  }

  const targetDir = docDir || fsAdapter.cacheDirectory;
  if (targetDir && !sourceUri.startsWith(targetDir)) {
    const rawName = (fileName || "document.jpg").trim();
    const sanitizedName = rawName.replace(/[^a-zA-Z0-9._-]/g, "_") || "document";
    const safePrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, "_") || "doc";
    const destinationUri = `${targetDir}${safePrefix}_${Date.now()}_${sanitizedName}`;

    try {
      await fsAdapter.copyAsync({ from: sourceUri, to: destinationUri });
      const copiedSize = await readLocalFileSize(destinationUri, fsAdapter);
      return { uri: destinationUri, sizeBytes: copiedSize };
    } catch {
      // Fall back to source URI if persistent copy fails
    }
  }

  const fallbackSize = await readLocalFileSize(sourceUri, fsAdapter);
  return { uri: sourceUri, sizeBytes: fallbackSize };
}

interface RawFormDataPart {
  uri?: unknown;
  name?: unknown;
  fieldName?: unknown;
}

/**
 * Inspects React Native FormData parts before dispatching XHR so missing or evicted
 * local files fail immediately with a clear re-upload prompt instead of a false network error.
 */
export async function findUnreadableFormDataPartWith(
  formData: unknown,
  fsAdapter: LocalFileSystemAdapter
): Promise<UnreadableFormDataPart | null> {
  const getter = (formData as { getParts?: () => RawFormDataPart[] } | null)?.getParts;
  if (typeof getter !== "function") {
    return null;
  }

  const parts = getter.call(formData);
  if (!Array.isArray(parts)) {
    return null;
  }

  for (const part of parts) {
    const uri = typeof part?.uri === "string" ? part.uri.trim() : "";
    if (!uri || !isLocalFilesystemUri(uri)) {
      continue;
    }

    const fieldName = typeof part?.fieldName === "string" && part.fieldName.trim()
      ? part.fieldName.trim()
      : "document";
    const name = typeof part?.name === "string" && part.name.trim()
      ? part.name.trim()
      : fieldName;

    try {
      const info = await fsAdapter.getInfoAsync(uri);
      if (!info.exists) {
        return { fieldName, name, uri, reason: "missing" };
      }
      if (info.isDirectory) {
        return { fieldName, name, uri, reason: "directory" };
      }
      if (typeof info.size === "number" && info.size <= 0) {
        return { fieldName, name, uri, reason: "empty" };
      }
    } catch {
      // Ignore unexpected stat errors and allow native layer to attempt read
    }
  }

  return null;
}
