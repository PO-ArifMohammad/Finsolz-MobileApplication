import * as FileSystem from "expo-file-system/legacy";
import {
  findUnreadableFormDataPartWith,
  persistPickedFileUriWith,
  type LocalFileSystemAdapter,
  type PersistedPickedFile,
  type UnreadableFormDataPart,
} from "./localDocumentDiagnostics";

export type { PersistedPickedFile, UnreadableFormDataPart };

const expoLegacyFsAdapter: LocalFileSystemAdapter = {
  get documentDirectory() {
    return FileSystem.documentDirectory;
  },
  get cacheDirectory() {
    return FileSystem.cacheDirectory;
  },
  getInfoAsync: (uri: string) => FileSystem.getInfoAsync(uri),
  copyAsync: (options: { from: string; to: string }) => FileSystem.copyAsync(options),
};

/** Copies a picked local file into persistent app documentDirectory when available. */
export async function persistPickedFileUri(
  sourceUri: string,
  fileName?: string,
  prefix = "doc"
): Promise<PersistedPickedFile> {
  return persistPickedFileUriWith(sourceUri, fileName, prefix, expoLegacyFsAdapter);
}

/** Verifies local file:// FormData parts exist and are non-empty prior to XHR dispatch. */
export async function findUnreadableFormDataPart(
  formData: FormData
): Promise<UnreadableFormDataPart | null> {
  return findUnreadableFormDataPartWith(formData, expoLegacyFsAdapter);
}
