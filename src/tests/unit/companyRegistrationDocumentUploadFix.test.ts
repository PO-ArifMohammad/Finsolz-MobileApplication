const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const repoRoot = path.resolve(__dirname, "../../../../");
const readFile = (rel) => fs.readFileSync(path.resolve(__dirname, rel), "utf8");

test("1. normalizeDocumentUri handles percent-encoded spaces and ensures proper scheme", () => {
  const { normalizeDocumentUri } = require("../../modules/gst/services/gstUploadHelper");
  assert.equal(normalizeDocumentUri(""), "");
  assert.equal(
    normalizeDocumentUri("/storage/emulated/0/Download/pan%20card.pdf"),
    "file:///storage/emulated/0/Download/pan card.pdf"
  );
  assert.equal(
    normalizeDocumentUri("content://com.android.providers.media.documents/document/image%3A123"),
    "content://com.android.providers.media.documents/document/image%3A123"
  );
  assert.equal(
    normalizeDocumentUri("file:///data/user/0/cache/my%20doc.pdf"),
    "file:///data/user/0/cache/my doc.pdf"
  );
});

test("2. isPendingBackendUploadDoc only accepts valid local URIs and excludes remote/dummy paths", () => {
  const { isPendingBackendUploadDoc } = require("../../modules/company-registration/services/companyRegistrationV1Mappers");

  assert.strictEqual(
    isPendingBackendUploadDoc({
      id: "doc-pan",
      name: "PAN",
      status: "Uploaded",
      fileUri: "file:///data/user/0/cache/doc.pdf",
    }),
    true
  );

  assert.strictEqual(
    isPendingBackendUploadDoc({
      id: "doc-pan",
      name: "PAN",
      status: "Uploaded",
      fileUri: "content://media/external/images/media/123",
    }),
    true
  );

  assert.strictEqual(
    isPendingBackendUploadDoc({
      id: "doc-pan",
      name: "PAN",
      status: "Uploaded",
      fileUri: "https://example.com/pan.pdf",
    }),
    false,
    "Must not upload remote http/https URIs as local files"
  );

  assert.strictEqual(
    isPendingBackendUploadDoc({
      id: "doc-pan",
      name: "PAN",
      status: "Uploaded",
      fileUri: "/api/v1/company-registrations/19/documents/panCard/content",
    }),
    false,
    "Must not re-upload backend relative content endpoints"
  );

  assert.strictEqual(
    isPendingBackendUploadDoc({
      id: "doc-pan",
      name: "PAN",
      status: "Uploaded",
      fileUri: "file:///data/user/0/cache/doc.pdf",
      backendDocumentId: 19,
    }),
    false,
    "Must not re-upload documents that already have a backendDocumentId"
  );
});

test("3. companyRegistrationV1Api supports mutual POST<->PUT fallback matching GST Registration", () => {
  const code = readFile("../../modules/company-registration/services/companyRegistrationV1Api.ts");
  assert.ok(code.includes("uploadDocuments: async ("), "uploadDocuments method must exist");
  assert.ok(code.includes("preferPut = false"), "uploadDocuments must support preferPut parameter");
  assert.ok(code.includes("fallbackHandler"), "Must define fallback handler for executeXhrUpload");
  assert.ok(code.includes("hasExistingRemoteDocs"), "syncStep5Documents must detect existing remote documents");
  assert.ok(!code.includes("files.forEach"), "Must eliminate forEach loop in favor of reduce");
});

test("4. companyRegistrationError recognizes GstApiUploadError network failures and timeouts", () => {
  const {
    isConnectionError,
    isTimeoutError,
    getCompanyRegistrationErrorInfo,
  } = require("../../modules/company-registration/utils/companyRegistrationError");

  const netErr = { name: "GstApiUploadError", message: "Network error during XHR POST upload", statusCode: 0 };
  assert.strictEqual(isConnectionError(netErr), true);

  const timeoutErr = { name: "GstApiUploadError", message: "Timeout during XHR POST upload", statusCode: 408 };
  assert.strictEqual(isTimeoutError(timeoutErr), true);

  const netInfo = getCompanyRegistrationErrorInfo(netErr);
  assert.strictEqual(netInfo.title, "Connection Error");
  assert.strictEqual(
    netInfo.message,
    "Unable to connect to the server. Please check your network connection and try again."
  );
});

test("5. CTO file length and clean architecture verification", () => {
  const files = [
    "mobile-app/src/modules/gst/services/gstUploadHelper.ts",
    "mobile-app/src/modules/company-registration/services/companyRegistrationV1Mappers.ts",
    "mobile-app/src/modules/company-registration/services/companyRegistrationV1Api.ts",
    "mobile-app/src/modules/company-registration/utils/companyRegistrationError.ts",
  ];

  files.forEach((rel) => {
    const full = path.join(repoRoot, "Final-Tax-main", rel);
    if (fs.existsSync(full)) {
      const lines = fs.readFileSync(full, "utf8").split("\n").length;
      assert.ok(lines < 400, `${rel} has ${lines} lines, exceeding the 400-line ceiling`);
    }
  });
});
