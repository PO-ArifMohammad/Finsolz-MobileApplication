/**
 * HEIC / HEIF support in the GST and ITR upload validation.
 *
 * Both iOS photo formats must be accepted by the existing extension and MIME checks, while every
 * format that was supported before, and the rejection of unsupported types, stays unchanged.
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  ITR_ALLOWED_EXTENSIONS,
  ITR_MIME_TYPES,
  isItrSupportedFile,
  resolveItrMimeType,
  getItrAcceptedFormatsString,
  resolveExtensionFromMime,
  BACKEND_ALLOWED_CONTENT_TYPES,
} from "../../modules/itr/utils/itrDocumentUploadHelper";
import {
  REVISED_ITR_ALLOWED_EXTENSIONS,
  REVISED_ITR_MIME_TYPES,
  isSupportedFileType,
  validateRevisedDocument,
} from "../../modules/itr/revisedItr/utils/revisedDocumentUploadHelper";
import {
  DRIVE_EXTENSION_MIME_MAP,
  resolveDriveDocumentMimeType,
} from "../../shared/utils/driveDocumentMime";
import {
  isFileTypeAllowed,
  RECONCILIATION_ALLOWED_EXTENSIONS,
  NOTICE_ALLOWED_EXTENSIONS,
} from "../../modules/gst/utils/gstValidation";
import {
  isFileTypeAllowed as isTdsFileTypeAllowed,
  ALLOWED_EXTENSIONS as TDS_ALLOWED_EXTENSIONS,
} from "../../modules/itr/tds/utils/tdsValidation";
import { resolveUploadMimeType } from "../../shared/utils/formDataFile";
import fs from "node:fs";

const PREVIOUS_ITR_FORMATS = ["pdf", "jpg", "jpeg", "png", "xlsx", "xls"];

describe("ITR document upload accepts HEIC and HEIF", () => {
  it("lists both extensions and keeps every previous format", () => {
    for (const ext of ["heic", "heif", ...PREVIOUS_ITR_FORMATS]) {
      assert.ok((ITR_ALLOWED_EXTENSIONS as readonly string[]).includes(ext), ext);
    }
    assert.equal(ITR_MIME_TYPES["heic"], "image/heic");
    assert.equal(ITR_MIME_TYPES["heif"], "image/heif");
  });

  it("accepts .heic and .heif files, with the right, the other HEIF, or a generic MIME type", () => {
    assert.equal(isItrSupportedFile("IMG_0001.HEIC", "image/heic"), true);
    assert.equal(isItrSupportedFile("IMG_0001.heif", "image/heif"), true);
    assert.equal(isItrSupportedFile("IMG_0001.heic", "image/heif"), true);
    assert.equal(isItrSupportedFile("IMG_0001.heif", "image/heic"), true);
    assert.equal(isItrSupportedFile("IMG_0001.heic", "application/octet-stream"), true);
    assert.equal(isItrSupportedFile("IMG_0001.heic", undefined), true);
  });

  it("still rejects a HEIC file that claims another type, and other unsupported files", () => {
    assert.equal(isItrSupportedFile("IMG_0001.heic", "application/pdf"), false);
    assert.equal(isItrSupportedFile("IMG_0001.heic", "image/png"), false);
    assert.equal(isItrSupportedFile("notes.docx"), false);
    assert.equal(isItrSupportedFile("photo.gif", "image/gif"), false);
    assert.equal(isItrSupportedFile("run.exe", "application/pdf"), false);
  });

  it("resolves the canonical MIME type for HEIC and HEIF", () => {
    assert.equal(resolveItrMimeType("a.heic", "application/octet-stream"), "image/heic");
    assert.equal(resolveItrMimeType("a.heif", undefined), "image/heif");
    assert.equal(resolveItrMimeType("a.heic", "image/heif"), "image/heic");
    assert.equal(resolveItrMimeType("a.heic", "application/pdf"), "application/octet-stream");
  });

  it("keeps the existing formats and their MIME types unchanged", () => {
    assert.equal(isItrSupportedFile("a.pdf", "application/pdf"), true);
    assert.equal(isItrSupportedFile("a.jpg", "image/jpeg"), true);
    assert.equal(isItrSupportedFile("a.png", "image/png"), true);
    assert.equal(isItrSupportedFile("a.xlsx"), true);
    assert.equal(isItrSupportedFile("a.pdf", "image/jpeg"), false);
    assert.equal(resolveItrMimeType("a.png", undefined), "image/png");
    assert.equal(
      getItrAcceptedFormatsString(),
      "PDF, JPG, JPEG, PNG, HEIC, HEIF, HIF, XLSX, XLS"
    );
  });
});

describe("Revised ITR document upload accepts HEIC and HEIF", () => {
  it("lists both extensions and keeps every previous format", () => {
    for (const ext of ["heic", "heif", ...PREVIOUS_ITR_FORMATS]) {
      assert.ok((REVISED_ITR_ALLOWED_EXTENSIONS as readonly string[]).includes(ext), ext);
    }
    assert.equal(REVISED_ITR_MIME_TYPES["heic"], "image/heic");
    assert.equal(REVISED_ITR_MIME_TYPES["heif"], "image/heif");
  });

  it("validates HEIC and HEIF files and keeps the 10 MB limit", () => {
    assert.equal(isSupportedFileType("a.heic"), true);
    assert.equal(isSupportedFileType("a.heif"), true);
    assert.equal(
      validateRevisedDocument({ name: "a.heic", uri: "file:///a.heic", sizeBytes: 1024 * 1024 }).isValid,
      true
    );
    assert.equal(
      validateRevisedDocument({ name: "a.heif", uri: "file:///a.heif", sizeBytes: 11 * 1024 * 1024 }).isValid,
      false
    );
    assert.equal(
      validateRevisedDocument({ name: "a.docx", uri: "file:///a.docx", sizeBytes: 1024 }).isValid,
      false
    );
  });
});

describe("Shared drive picker accepts HEIC and HEIF", () => {
  it("maps both extensions and tolerates either HEIF MIME type", () => {
    assert.equal(DRIVE_EXTENSION_MIME_MAP["heic"], "image/heic");
    assert.equal(DRIVE_EXTENSION_MIME_MAP["heif"], "image/heif");
    assert.equal(resolveDriveDocumentMimeType("heic", "image/heic"), "image/heic");
    assert.equal(resolveDriveDocumentMimeType("heic", "image/heif"), "image/heic");
    assert.equal(resolveDriveDocumentMimeType("heif", undefined), "image/heif");
    assert.equal(resolveDriveDocumentMimeType("heic", "application/octet-stream"), "image/heic");
  });

  it("still rejects mismatches and unknown extensions, and keeps existing mappings", () => {
    assert.equal(resolveDriveDocumentMimeType("heic", "application/pdf"), null);
    assert.equal(resolveDriveDocumentMimeType("exe", undefined), null);
    assert.equal(resolveDriveDocumentMimeType("pdf", "image/jpeg"), null);
    assert.equal(resolveDriveDocumentMimeType("jpg", "image/jpeg"), "image/jpeg");
    assert.equal(resolveDriveDocumentMimeType("png", undefined), "image/png");
  });
});

describe("GST upload validation accepts HEIC and HEIF", () => {
  it("allows both extensions for reconciliation and notice uploads", () => {
    for (const list of [RECONCILIATION_ALLOWED_EXTENSIONS, NOTICE_ALLOWED_EXTENSIONS]) {
      assert.equal(isFileTypeAllowed("photo.HEIC", list), true);
      assert.equal(isFileTypeAllowed("photo.heif", list), true);
      for (const old of [".pdf", ".xls", ".xlsx", ".csv", ".jpg", ".jpeg", ".png"]) {
        assert.ok(list.includes(old), old);
      }
      assert.equal(isFileTypeAllowed("virus.exe", list), false);
      assert.equal(isFileTypeAllowed("photo.gif", list), false);
    }
  });

  it("maps HEIC and HEIF to their MIME types in every GST upload service, keeping the existing ones", () => {
    // These services import native modules, so their source is checked instead of executing them.
    for (const file of ["gstUploadHelper.ts", "gstComplianceApi.ts", "gstCancellationApi.ts"]) {
      const source = fs.readFileSync(new URL(`../../modules/gst/services/${file}`, import.meta.url), "utf-8");
      assert.ok(source.includes('lower.endsWith(".heic")) return "image/heic"'), `${file} heic`);
      assert.ok(source.includes('lower.endsWith(".heif") || lower.endsWith(".hif")) return "image/heif"'), `${file} heif`);
      assert.ok(source.includes('lower.endsWith(".png")) return "image/png"'), `${file} png`);
      assert.ok(source.includes('lower.endsWith(".pdf")) return "application/pdf"'), `${file} pdf`);
    }
  });
});

describe("TDS Refund (ITR module) upload validation accepts HEIC and HEIF", () => {
  it("allows both extensions and keeps the previous ones", () => {
    assert.equal(isTdsFileTypeAllowed("pan.heic"), true);
    assert.equal(isTdsFileTypeAllowed("pan.HEIF"), true);
    for (const old of [".pdf", ".jpg", ".jpeg", ".png"]) {
      assert.ok(TDS_ALLOWED_EXTENSIONS.includes(old), old);
    }
    assert.equal(isTdsFileTypeAllowed("pan.gif"), false);
  });
});

describe("HEIC / HEIF MIME variants and multipart content type", () => {
  const HEIF_FAMILY = ["image/heic", "image/heif", "image/heic-sequence", "image/heif-sequence"];

  it("accepts every HEIF-family MIME type for .heic and .heif files", () => {
    for (const mime of HEIF_FAMILY) {
      assert.equal(isItrSupportedFile("a.heic", mime), true, mime);
      assert.equal(isItrSupportedFile("a.heif", mime), true, mime);
      assert.equal(resolveDriveDocumentMimeType("heic", mime), "image/heic", mime);
      assert.equal(resolveDriveDocumentMimeType("heif", mime), "image/heif", mime);
      assert.equal(resolveItrMimeType("a.heic", mime), "image/heic", mime);
      assert.equal(isSupportedFileType("noext", mime), true, mime);
    }
  });

  it("names an extension-less HEIC/HEIF file with a HEIF extension, not .pdf", () => {
    assert.equal(resolveExtensionFromMime("image/heic"), "heic");
    assert.equal(resolveExtensionFromMime("image/heif-sequence"), "heif");
    assert.equal(resolveExtensionFromMime("image/jpeg"), "jpg");
    assert.equal(resolveExtensionFromMime(undefined), "pdf");
  });

  it("multipart content type: extension decides for HEIC/HEIF, the picker type for everything else", () => {
    assert.equal(resolveUploadMimeType("IMG_1.HEIC", "application/octet-stream", "image/jpeg"), "image/heic");
    assert.equal(resolveUploadMimeType("IMG_1.heif", undefined, "image/jpeg"), "image/heif");
    assert.equal(resolveUploadMimeType("IMG_1.heic", "image/heif-sequence", "image/jpeg"), "image/heic");
    assert.equal(resolveUploadMimeType("a.png", "image/png", "image/jpeg"), "image/png");
    assert.equal(resolveUploadMimeType("a.pdf", undefined, "application/pdf"), "application/pdf");
    assert.equal(resolveUploadMimeType(undefined, undefined, "image/jpeg"), "image/jpeg");
  });

  it("every upload service sends the extension-resolved content type (source check)", () => {
    const compliance = fs.readFileSync(new URL("../../modules/gst/services/gstComplianceApi.ts", import.meta.url), "utf-8");
    assert.equal((compliance.match(/resolveUploadMimeType\(/g) || []).length, 6);
    assert.ok(!/type: data\.\w+\.mimeType \|\|/.test(compliance), "no picker-type-first fallthrough left");
    const cancel = fs.readFileSync(new URL("../../modules/gst/services/gstCancellationApi.ts", import.meta.url), "utf-8");
    assert.ok(cancel.includes("resolveUploadMimeType(data.supportingDoc.name"));
    const amend = fs.readFileSync(new URL("../../modules/gst/services/gstAmendment/gstAmendmentTransport.ts", import.meta.url), "utf-8");
    assert.ok(amend.includes('"image/heic"') && amend.includes('"image/heif"'));
  });

  it("the app's allowed content types match the backend GstFileUploadValidator", () => {
    const javaPath = new URL(
      "../../../../taxedge-backend/src/main/java/com/taxedge/validator/GstFileUploadValidator.java",
      import.meta.url
    );
    if (!fs.existsSync(javaPath)) return; // backend not checked out next to the app
    const java = fs.readFileSync(javaPath, "utf-8");
    const block = java.match(/ALLOWED_CONTENT_TYPES = Set\.of\(([\s\S]*?)\);/)![1];
    const backend = new Set([...block.matchAll(/"([^"]+)"/g)].map((m) => m[1]));
    assert.deepEqual([...backend].sort(), [...BACKEND_ALLOWED_CONTENT_TYPES].sort());
  });
});

describe(".hif and upper-case HEIF names", () => {
  it("accepts .hif and any letter case across ITR, drive picker, GST and TDS checks", () => {
    for (const name of ["a.HEIF", "A.Heic", "a.hif", "A.HIF"]) {
      assert.equal(isItrSupportedFile(name, "image/heif"), true, name);
      assert.equal(isItrSupportedFile(name, undefined), true, name);
      assert.equal(isFileTypeAllowed(name, NOTICE_ALLOWED_EXTENSIONS), true, name);
      assert.equal(isFileTypeAllowed(name, RECONCILIATION_ALLOWED_EXTENSIONS), true, name);
      assert.equal(isTdsFileTypeAllowed(name), true, name);
    }
    assert.equal(isSupportedFileType("a.HIF"), true);
    assert.equal(resolveDriveDocumentMimeType("hif", "image/heic"), "image/heif");
    assert.equal(resolveDriveDocumentMimeType("HEIF", undefined), "image/heif");
    assert.equal(resolveItrMimeType("a.hif", undefined), "image/heif");
    assert.equal(resolveUploadMimeType("PHOTO.HEIF", "application/octet-stream", "image/jpeg"), "image/heif");
    assert.equal(resolveUploadMimeType("photo.hif", undefined, "image/jpeg"), "image/heif");
  });
});

describe("ITR documents step: save failures", () => {
  it("maps upload failures to plain messages", async () => {
    const { describeItrDocumentSaveError } = await import("../../modules/itr/utils/itrDocumentUploadHelper");
    const err = (m: string, statusCode?: number) => Object.assign(new Error(m), { statusCode });
    assert.match(describeItrDocumentSaveError(err("Upload failed with status 413: x", 413)), /10 MB/);
    assert.match(describeItrDocumentSaveError(err("Upload failed with status 400: Unsupported file type for FORM_26AS", 400)), /valid PDF, JPG, PNG, HEIC/);
    assert.match(describeItrDocumentSaveError(err("Upload failed with status 404: ITR Filing not found with ID: X")), /go back to Step 1/);
    assert.match(describeItrDocumentSaveError(err("Upload failed with status 500: NullPointerException")), /try again later/);
    assert.match(describeItrDocumentSaveError(new Error("Network error during XHR POST upload")), /internet connection/);
    assert.equal(describeItrDocumentSaveError(undefined), "Failed to save document information to the server.");
  });

  it("registering documents that already exist on the server falls back to updating them (source check)", () => {
    const src = fs.readFileSync(new URL("../../modules/itr/itr-filing/services/ItrApiService.ts", import.meta.url), "utf-8");
    assert.ok(src.includes("/already exist/i.test(registerError.message)"));
    assert.ok(src.includes("/documents/update/${cleanItrId}"));
    const hook = fs.readFileSync(new URL("../../modules/itr/itr-filing/hooks/useItrFilingWorkflow.ts", import.meta.url), "utf-8");
    assert.ok(hook.includes("describeItrDocumentSaveError(error)"));
  });
});
