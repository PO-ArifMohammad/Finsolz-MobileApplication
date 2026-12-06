import { describe, it } from "node:test";
import assert from "node:assert";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

describe("GST Registration Document Upload Network Error Fix", () => {
  const rootDir = path.resolve(__dirname, "../../..");

  const readComponent = (relPath: string) => {
    const fullPath = path.join(rootDir, relPath);
    assert.ok(fs.existsSync(fullPath), `Target file must exist: ${relPath}`);
    return fs.readFileSync(fullPath, "utf-8");
  };

  it("gstUploadHelper does not leak raw IP addresses or stack traces to user messages", () => {
    const helper = readComponent("src/modules/gst/services/gstUploadHelper.ts");
    assert.ok(helper.includes("class GstApiUploadError"), "Must declare GstApiUploadError");
    assert.ok(helper.includes("technicalDetails"), "Must separate technicalDetails from user message");
    assert.ok(helper.includes("replace(/https?:\\/\\/[^\\s]+/gi, \"\")"), "Must strip raw URLs from user messages");
    assert.ok(helper.includes("xhr.status === 409"), "Must handle 409 Conflict with onFallback");
    assert.ok(helper.includes("xhr.ontimeout"), "Must handle upload timeout gracefully");
  });

  it("gstApi implements mutual fallback between POST /register and PUT /update", () => {
    const api = readComponent("src/modules/gst/services/gstApi.ts");
    assert.ok(api.includes("fallbackToUpdate"), "uploadAllDocuments must fallback to update on conflict/error");
    assert.ok(api.includes("fallbackToRegister"), "updateAllDocuments must fallback to register if not found");
    assert.ok(api.includes("/api/v1/gst/documents/${cleanGstId}/register"), "Must use register endpoint");
    assert.ok(api.includes("/api/v1/gst/documents/${cleanGstId}/update"), "Must use update endpoint");
  });

  it("useGstRegistrationFlow pre-checks existing documents and handles conflict fallback", () => {
    const flow = readComponent("src/modules/gst/gst-registration/hooks/useGstRegistrationFlow.ts");
    assert.ok(flow.includes("gstApi.getRegistrationDocuments(activeGstId)"), "Must check for existing documents");
    assert.ok(flow.includes("gstApi.updateAllDocuments"), "Must call update endpoint when documentId exists");
    assert.ok(flow.includes("uploadErrMsg.includes(\"409\")"), "Must catch 409 conflict");
    assert.ok(flow.includes("Unable to connect to the server"), "Must present friendly connection error");
    assert.ok(!flow.includes("192.168.88.28"), "Must not hardcode IP in hook");
  });

  it("useGstRegistrationDraftGuard restores documentId for existing applications", () => {
    const draftGuard = readComponent("src/modules/gst/gst-registration/hooks/useGstRegistrationDraftGuard.ts");
    assert.ok(draftGuard.includes("gstApi.getRegistrationDocuments(routeGstId)"), "Must fetch existing documents on restore");
    assert.ok(draftGuard.includes("setDocumentId(dbDocs.documentId)"), "Must set documentId when found");
  });

  it("apiConfig and apiClient preserve user-configured and dynamic IP addresses", () => {
    const config = readComponent("src/core/api/apiConfig.ts");
    const client = readComponent("src/core/api/apiClient.ts");
    assert.ok(!config.includes("clean.replace(/192\\.168\\.88\\.\\d+/"), "apiConfig must not forcefully overwrite custom IP addresses");
    assert.ok(!client.includes("clean.replace(/192\\.168\\.88\\.\\d+/"), "apiClient must not forcefully overwrite custom IP addresses");
  });

  it("all modified source files are strictly under 400 lines", () => {
    const files = [
      "src/modules/gst/services/gstUploadHelper.ts",
      "src/modules/gst/services/gstApi.ts",
      "src/modules/gst/gst-registration/hooks/useGstRegistrationFlow.ts",
      "src/modules/gst/gst-registration/hooks/useGstRegistrationDraftGuard.ts",
    ];
    for (const rel of files) {
      const content = readComponent(rel);
      const lines = content.split("\n").length;
      assert.ok(lines < 400, `${rel} has ${lines} lines, which exceeds the 400-line limit`);
    }
  });
});
