import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  extractNativeXhrError,
  findUnreadableFormDataPartWith,
  isLocalFilesystemUri,
  isNativeFileReadError,
  normalizeLocalDocumentUri,
  persistPickedFileUriWith,
  type LocalFileSystemAdapter,
} from "../../shared/utils/localDocumentDiagnostics";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const MOBILE_ROOT = path.resolve(__dirname, "../../..");

describe("GST upload local file persistence & XHR diagnostics", () => {
  it("preserves Expo Go %25 sequences while still decoding %20 spaces in local file URIs", () => {
    const expoGoUri =
      "file:///data/user/0/host.exp.exponent/files/ExperienceData/%2540shashiprakash833%252Ffinsolz/5651806e.jpg";
    assert.equal(normalizeLocalDocumentUri(expoGoUri), expoGoUri);

    const expoGoWithSpace =
      "file:///data/user/0/host.exp.exponent/files/ExperienceData/%2540shashiprakash833%252Ffinsolz/Likhil%20Resume.pdf";
    assert.equal(
      normalizeLocalDocumentUri(expoGoWithSpace),
      "file:///data/user/0/host.exp.exponent/files/ExperienceData/%2540shashiprakash833%252Ffinsolz/Likhil Resume.pdf"
    );

    assert.equal(
      normalizeLocalDocumentUri("/storage/emulated/0/Download/pan%20card.pdf"),
      "file:///storage/emulated/0/Download/pan card.pdf"
    );
    assert.equal(
      normalizeLocalDocumentUri("file:///data/user/0/cache/report%231%3Fv=2.pdf"),
      "file:///data/user/0/cache/report%231%3Fv=2.pdf"
    );
    assert.equal(
      normalizeLocalDocumentUri("content://com.android.providers.media.documents/document/image%3A123"),
      "content://com.android.providers.media.documents/document/image%3A123"
    );
  });

  it("identifies checkable local filesystem URIs and excludes content/remote URIs", () => {
    assert.equal(isLocalFilesystemUri("file:///data/user/0/cache/1000225024.jpg"), true);
    assert.equal(isLocalFilesystemUri("/storage/emulated/0/Download/Likhil Resume.pdf"), true);
    assert.equal(isLocalFilesystemUri("content://media/picker/0/com.android.providers.media.photopicker/media/1"), false);
    assert.equal(isLocalFilesystemUri("https://example.com/file.pdf"), false);
    assert.equal(isLocalFilesystemUri(""), false);
  });

  it("extracts native XHR error strings and detects local file read failures", () => {
    assert.equal(
      extractNativeXhrError({ _response: "  Could not retrieve file for uri file:///cache/1000225024.jpg  " }),
      "Could not retrieve file for uri file:///cache/1000225024.jpg"
    );
    assert.equal(
      isNativeFileReadError("Could not retrieve file for uri file:///cache/1000225024.jpg"),
      true
    );
    assert.equal(isNativeFileReadError("java.io.FileNotFoundException: open failed: ENOENT"), true);
    assert.equal(isNativeFileReadError("failed to connect to /192.168.88.86 (port 8086)"), false);
  });

  it("persists ImagePicker cache URIs into persistent documentDirectory", async () => {
    const copiedCalls: Array<{ from: string; to: string }> = [];
    const mockFs: LocalFileSystemAdapter = {
      documentDirectory: "file:///data/user/0/app/files/",
      cacheDirectory: "file:///data/user/0/app/cache/",
      async getInfoAsync(uri: string) {
        if (uri.startsWith("file:///data/user/0/app/files/")) {
          return { exists: true, isDirectory: false, size: 390144 };
        }
        return { exists: false };
      },
      async copyAsync(opts) {
        copiedCalls.push(opts);
      },
    };

    const result = await persistPickedFileUriWith(
      "file:///data/user/0/app/cache/ImagePicker/1000225024.jpg",
      "1000225024.jpg",
      "bank_statement_gallery",
      mockFs
    );

    assert.equal(copiedCalls.length, 1);
    assert.ok(result.uri.startsWith("file:///data/user/0/app/files/bank_statement_gallery_"));
    assert.ok(result.uri.endsWith("_1000225024.jpg"));
    assert.equal(result.sizeBytes, 390144);
  });

  it("flags missing or empty local FormData file parts before dispatching XHR", async () => {
    const mockFs: LocalFileSystemAdapter = {
      async getInfoAsync(uri: string) {
        if (uri.includes("missing.jpg")) return { exists: false };
        if (uri.includes("empty.pdf")) return { exists: true, isDirectory: false, size: 0 };
        return { exists: true, isDirectory: false, size: 61440 };
      },
      async copyAsync() {},
    };

    const fakeFormData = {
      getParts: () => [
        { fieldName: "principalPlaceAddressProof", name: "Likhil Resume.pdf", uri: "file:///files/Likhil_Resume.pdf" },
        { fieldName: "bankPassbookOrCancelledCheque", name: "missing.jpg", uri: "file:///cache/ImagePicker/missing.jpg" },
      ],
    };

    const issue = await findUnreadableFormDataPartWith(fakeFormData, mockFs);
    assert.deepEqual(issue, {
      fieldName: "bankPassbookOrCancelledCheque",
      name: "missing.jpg",
      uri: "file:///cache/ImagePicker/missing.jpg",
      reason: "missing",
    });

    const contentOnlyFormData = {
      getParts: () => [
        { fieldName: "panCard", name: "pan.jpg", uri: "content://media/picker/123" },
      ],
    };
    assert.equal(await findUnreadableFormDataPartWith(contentOnlyFormData, mockFs), null);
  });

  it("wires GstDocumentCard and gstUploadHelper to persistence and diagnostics", () => {
    const cardSrc = fs.readFileSync(
      path.join(MOBILE_ROOT, "src/modules/gst/components/GstDocumentCard/GstDocumentCard.tsx"),
      "utf-8"
    );
    const helperSrc = fs.readFileSync(
      path.join(MOBILE_ROOT, "src/modules/gst/services/gstUploadHelper.ts"),
      "utf-8"
    );

    assert.ok(cardSrc.includes("persistPickedFileUri"), "GstDocumentCard must persist picked images");
    assert.ok(helperSrc.includes("findUnreadableFormDataPart"), "gstUploadHelper must pre-check FormData files");
    assert.ok(helperSrc.includes("extractNativeXhrError"), "gstUploadHelper must extract native XHR error");
    assert.ok(helperSrc.includes("isNativeFileReadError"), "gstUploadHelper must distinguish file read errors");
    assert.ok(helperSrc.split("\n").length < 400, "gstUploadHelper must stay under 400 lines");
  });
});
