export const MAX_DOCUMENT_FILE_SIZE_MB = 10;
export const MAX_DOCUMENT_FILE_SIZE_BYTES = MAX_DOCUMENT_FILE_SIZE_MB * 1024 * 1024; // 10,485,760 bytes
export const MAX_DOCUMENT_FILE_SIZE_TEXT = `${MAX_DOCUMENT_FILE_SIZE_MB} MB`;

export const FILE_SIZE_EXCEEDED_ERROR_MSG = `File size must not exceed ${MAX_DOCUMENT_FILE_SIZE_MB} MB.`;
export const UNSUPPORTED_DOCUMENT_FORMAT_MSG = 'Please upload a PDF, JPG, or PNG document.';

export const SUPPORTED_DOCUMENT_EXTENSIONS = ['pdf', 'jpg', 'jpeg', 'png'] as const;
export type SupportedDocumentExtension = typeof SUPPORTED_DOCUMENT_EXTENSIONS[number];

export const SUPPORTED_DOCUMENT_MIME_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/jpg',
] as const;

export interface DocumentFileCandidate {
  name?: string | null;
  uri?: string | null;
  size?: number | null;
  fileSize?: number | null;
  mimeType?: string | null;
}

export interface DocumentFileValidationResult {
  valid: boolean;
  error: string | null;
}

/**
 * Validates a document file candidate against size and format constraints.
 * - Files <= 10 MB are allowed.
 * - Files > 10 MB are rejected with "File size must not exceed 10 MB."
 * - Formats: PDF, JPG, JPEG, PNG are supported.
 */
export function validateDocumentFile(
  file: DocumentFileCandidate | null | undefined,
  maxSizeBytes = MAX_DOCUMENT_FILE_SIZE_BYTES
): DocumentFileValidationResult {
  if (!file) {
    return { valid: false, error: 'Please select a valid document.' };
  }

  // 1. File size check (checks both `size` from DocumentPicker and `fileSize` from ImagePicker)
  const effectiveSize = file.size ?? file.fileSize;
  if (effectiveSize !== undefined && effectiveSize !== null && Number.isFinite(effectiveSize)) {
    if (effectiveSize <= 0) {
      return { valid: false, error: 'The selected file is empty. Please choose another file.' };
    }
    if (effectiveSize > maxSizeBytes) {
      return { valid: false, error: FILE_SIZE_EXCEEDED_ERROR_MSG };
    }
  }

  // 2. File extension check
  const filename = file.name || (file.uri ? file.uri.split('?')[0].split('/').pop() : '') || '';
  if (filename.includes('.')) {
    const ext = (filename.split('.').pop() || '').toLowerCase();
    const isSupportedExt = SUPPORTED_DOCUMENT_EXTENSIONS.some((supported) => supported === ext);
    if (!isSupportedExt) {
      return { valid: false, error: UNSUPPORTED_DOCUMENT_FORMAT_MSG };
    }
  }

  // 3. MIME type check if explicitly present
  if (file.mimeType && file.mimeType !== '*/*' && file.mimeType !== 'application/octet-stream') {
    const normMime = file.mimeType.toLowerCase();
    const isSupportedMime = SUPPORTED_DOCUMENT_MIME_TYPES.some((mime) => normMime.startsWith(mime));
    if (!isSupportedMime && !filename.includes('.')) {
      return { valid: false, error: UNSUPPORTED_DOCUMENT_FORMAT_MSG };
    }
  }

  return { valid: true, error: null };
}

/**
 * Helper to check if a byte size is within the approved 10 MB limit.
 */
export function isDocumentSizeAllowed(
  sizeInBytes: number,
  maxSizeBytes = MAX_DOCUMENT_FILE_SIZE_BYTES
): boolean {
  if (!Number.isFinite(sizeInBytes) || sizeInBytes <= 0) return false;
  return sizeInBytes <= maxSizeBytes;
}
