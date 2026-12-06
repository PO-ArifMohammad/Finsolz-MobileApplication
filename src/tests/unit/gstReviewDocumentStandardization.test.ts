import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

describe("Global GST Review Document UI Standardization", () => {
  const commonCardPath = path.resolve(
    __dirname,
    "../../modules/gst/components/common/GstReviewUploadedDocsCard.tsx"
  );
  const registrationReviewPath = path.resolve(
    __dirname,
    "../../modules/gst/gst-registration/components/GstReviewStep/GstReviewStep.tsx"
  );
  const amendmentReviewPath = path.resolve(
    __dirname,
    "../../modules/gst/gst-amendment/components/GstAmendmentReview/GstAmendmentReview.tsx"
  );
  const filingReviewPath = path.resolve(
    __dirname,
    "../../modules/gst/gst-filing/components/GstFilingReviewStep/GstFilingReviewStep.tsx"
  );
  const complianceReviewPath = path.resolve(
    __dirname,
    "../../modules/gst/gst-compliance/components/GstComplianceReviewStep/GstComplianceReviewStep.tsx"
  );
  const cancellationReviewPath = path.resolve(
    __dirname,
    "../../modules/gst/gst-cancellation/components/GstCancellationReview/GstCancellationReview.tsx"
  );

  it("ensures GstReviewUploadedDocsCard renders doc row as non-clickable View and eye icon as TouchableOpacity", () => {
    const content = fs.readFileSync(commonCardPath, "utf-8");
    // Row must be a View
    assert.match(content, /<View key=\{doc\.id\} style=\{styles\.uploadedDocItem\}>/);
    // Row itself must not be a TouchableOpacity
    assert.doesNotMatch(content, /<TouchableOpacity[^>]*style=\{styles\.uploadedDocItem\}/);

    // Eye icon must be TouchableOpacity calling onPreviewDoc
    assert.match(content, /<TouchableOpacity[\s\S]*?style=\{styles\.eyeIconBox\}[\s\S]*?onPress=\{\(\) => onPreviewDoc\(doc\)\}/);
    // Green checkmark present
    assert.match(content, /name="checkmark-circle"/);
    assert.match(content, /color="#059669"/);
    // Eye icon present
    assert.match(content, /name="eye-outline"/);
    // Only document name is displayed, no subtitles or filenames
    assert.doesNotMatch(content, /doc\.subtitle/);
    assert.doesNotMatch(content, /uploadedDocSubtitle/);
  });

  it("ensures GST Registration reuses GstReviewUploadedDocsCard with preview on eye icon only", () => {
    const content = fs.readFileSync(registrationReviewPath, "utf-8");
    assert.match(content, /<GstReviewUploadedDocsCard/);
    assert.match(content, /onEdit=\{\(\) => onEditStep\(1, "documents"\)\}/);
    assert.match(content, /onPreviewDoc=\{/);
  });

  it("ensures GST Amendment reuses GstReviewUploadedDocsCard without filenames or subtitles", () => {
    const content = fs.readFileSync(amendmentReviewPath, "utf-8");
    assert.match(content, /<GstReviewUploadedDocsCard/);
    assert.match(content, /name: supportingDoc\.name/);
    assert.doesNotMatch(content, /subtitle: supportingDoc\.size/);
  });

  it("ensures GST Filing reuses GstReviewUploadedDocsCard without filenames or subtitles", () => {
    const content = fs.readFileSync(filingReviewPath, "utf-8");
    assert.match(content, /<GstReviewUploadedDocsCard/);
    assert.doesNotMatch(content, /subtitle: d\.fileName/);
  });

  it("ensures GST Compliance reuses GstReviewUploadedDocsCard without filenames or subtitles", () => {
    const content = fs.readFileSync(complianceReviewPath, "utf-8");
    assert.match(content, /<GstReviewUploadedDocsCard/);
    assert.doesNotMatch(content, /subtitle: formData\./);
  });

  it("ensures GST Cancellation reuses GstReviewUploadedDocsCard with GstViewDocumentModal preview", () => {
    const content = fs.readFileSync(cancellationReviewPath, "utf-8");
    assert.match(content, /<GstReviewUploadedDocsCard/);
    assert.match(content, /<GstViewDocumentModal/);
  });

  it("keeps all modified review files strictly under 500 lines", () => {
    const files = [
      commonCardPath,
      registrationReviewPath,
      amendmentReviewPath,
      filingReviewPath,
      complianceReviewPath,
      cancellationReviewPath,
    ];
    files.forEach((f) => {
      const lineCount = fs.readFileSync(f, "utf-8").split("\n").length;
      assert.ok(lineCount < 500, `${f} exceeded 500 lines (${lineCount})`);
    });
  });
});
