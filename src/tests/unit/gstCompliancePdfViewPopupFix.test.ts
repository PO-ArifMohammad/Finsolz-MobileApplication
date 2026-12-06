import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

describe("GST Compliance PDF View Popup Fix", () => {
  const rootDir = path.resolve(__dirname, "../../..");

  const readComponent = (relPath: string) => {
    const fullPath = path.join(rootDir, relPath);
    assert.ok(fs.existsSync(fullPath), `Target file must exist: ${relPath}`);
    return fs.readFileSync(fullPath, "utf-8");
  };

  it("1. GstComplianceReviewStep wires GstViewDocumentModal and removes external PDF viewer", () => {
    const content = readComponent(
      "src/modules/gst/gst-compliance/components/GstComplianceReviewStep/GstComplianceReviewStep.tsx"
    );

    // Reuses in-app GstViewDocumentModal
    assert.match(
      content,
      /import\s*\{\s*GstViewDocumentModal\s*\}\s*from\s*["']@\/modules\/gst\/components\/GstDocumentCard["']/
    );
    assert.match(content, /<GstViewDocumentModal/);

    // Does not launch native or external PDF viewer
    assert.doesNotMatch(content, /PdfViewerModal/);
    assert.doesNotMatch(content, /expo-sharing/);
    assert.doesNotMatch(content, /Sharing\.shareAsync/);

    // Connects preview on eye icon
    assert.match(content, /onPreviewDoc=\{\(item\)\s*=>\s*setPreviewDoc\(item\)\}/);

    // Passes document title and uploaded filename
    assert.match(content, /title=\{previewDoc\?\.name\s*\|\|\s*["']Document Preview["']\}/);
    assert.match(content, /fileName=\{previewDoc\?\.fileName\s*\|\|\s*previewDoc\?\.name\}/);
    assert.match(content, /fileUri=\{previewDoc\?\.fileUri\}/);
    assert.match(content, /onClose=\{\(\)\s*=>\s*setPreviewDoc\(null\)\}/);
  });

  it("2. ComplianceDocPreviewModal delegates to in-app GstViewDocumentModal instead of PdfViewerModal", () => {
    const content = readComponent(
      "src/modules/gst/gst-compliance/components/GstComplianceReviewStep/ComplianceDocPreviewModal.tsx"
    );

    // Uses GstViewDocumentModal
    assert.match(content, /import\s*\{\s*GstViewDocumentModal\s*\}\s*from/);
    assert.match(content, /<GstViewDocumentModal/);

    // Removed direct PdfViewerModal and sharing launches
    assert.doesNotMatch(content, /import\s*\{\s*PdfViewerModal\s*\}\s*from/);
    assert.doesNotMatch(content, /<PdfViewerModal/);
    assert.doesNotMatch(content, /Sharing\.shareAsync/);
  });

  it("3. GstViewDocumentModal implements all expected design and UI requirements", () => {
    const modalContent = readComponent(
      "src/modules/gst/components/GstDocumentCard/GstViewDocumentModal.tsx"
    );

    // 1. Centered modal popup & dimmed background
    assert.match(modalContent, /<Modal[\s\S]*?visible=\{visible\}[\s\S]*?onRequestClose=\{handleClose\}/);
    assert.match(modalContent, /styles\.overlay/);
    assert.match(modalContent, /styles\.modalContainer/);

    // 2. Document title & 7. Close (X) icon at top-right
    assert.match(modalContent, /styles\.title/);
    assert.match(modalContent, /name="close"/);
    assert.match(modalContent, /styles\.closeButton/);

    // 3. Document/PDF icon in center
    assert.match(modalContent, /name=\{docType\.isSpreadsheet \? "grid-outline" : "document-text-outline"\}/);

    // 4. Uploaded filename & 5. Secure recording notice
    assert.match(modalContent, /\{activeFileName \|\| title\}/);
    assert.match(modalContent, /Document is uploaded and securely recorded for this application\./);

    // 6. Done button
    assert.match(modalContent, /styles\.doneButton/);
    assert.match(modalContent, /styles\.doneButtonText/);
    assert.match(modalContent, />Done<\/Text>/);
  });

  it("4. Non-interference: Other GST review modules remain untouched", () => {
    const registration = readComponent(
      "src/modules/gst/gst-registration/components/GstReviewStep/GstReviewStep.tsx"
    );
    const amendment = readComponent(
      "src/modules/gst/gst-amendment/components/GstAmendmentReview/GstAmendmentReview.tsx"
    );
    const filing = readComponent(
      "src/modules/gst/gst-filing/components/GstFilingReviewStep/GstFilingReviewStep.tsx"
    );
    const cancellation = readComponent(
      "src/modules/gst/gst-cancellation/components/GstCancellationReview/GstCancellationReview.tsx"
    );

    assert.ok(registration.includes("GstReviewUploadedDocsCard"));
    assert.ok(amendment.includes("GstReviewUploadedDocsCard"));
    assert.ok(filing.includes("GstReviewUploadedDocsCard"));
    assert.ok(cancellation.includes("GstReviewUploadedDocsCard"));
  });

  it("5. Code quality: all modified files are strictly under 400 lines", () => {
    const files = [
      "src/modules/gst/gst-compliance/components/GstComplianceReviewStep/GstComplianceReviewStep.tsx",
      "src/modules/gst/gst-compliance/components/GstComplianceReviewStep/ComplianceDocPreviewModal.tsx",
      "src/modules/gst/gst-compliance/components/GstComplianceReviewStep/GstComplianceReviewStep.styles.ts",
    ];

    for (const rel of files) {
      const content = readComponent(rel);
      const lines = content.split("\n").length;
      assert.ok(
        lines < 400,
        `File ${rel} has ${lines} lines, exceeding the 400-line requirement`
      );
    }
  });
});
