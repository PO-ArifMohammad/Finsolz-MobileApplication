/**
 * Test verifying that ITR Filing Review Uploaded Documents section
 * matches GST Registration Review document preview UI and functionality.
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const readSource = (relPath: string): string =>
  fs.readFileSync(path.join(__dirname, "..", "..", relPath), "utf-8").replace(/\r\n/g, "\n");

describe("ITR Filing Review Document Preview UI Standardization", () => {
  const gstReviewSrc = readSource(
    "modules/gst/gst-registration/components/GstReviewStep/GstReviewStep.tsx"
  );
  const itrReviewSrc = readSource(
    "modules/itr/itr-filing/components/Step5TaxSummaryReview/Step5TaxSummaryReview.tsx"
  );
  const itrReviewStyles = readSource(
    "modules/itr/itr-filing/components/Step5TaxSummaryReview/Step5TaxSummaryReview.styles.ts"
  );

  it("1. Step5TaxSummaryReview reuses GstViewDocumentModal for document preview", () => {
    assert.ok(
      itrReviewSrc.includes('import { GstViewDocumentModal } from "@/modules/gst/components/GstDocumentCard"'),
      "Step5TaxSummaryReview must import GstViewDocumentModal"
    );
    assert.ok(
      itrReviewSrc.includes("<GstViewDocumentModal"),
      "Step5TaxSummaryReview must render GstViewDocumentModal"
    );
    assert.ok(
      itrReviewSrc.includes("visible={Boolean(previewDoc)}"),
      "Modal visibility must be controlled by previewDoc state"
    );
    assert.ok(
      itrReviewSrc.includes("onClose={() => setPreviewDoc(null)}"),
      "Modal must close by resetting previewDoc state"
    );
  });

  it("2. Document images are hidden by default; eye icon opens preview for tapped document", () => {
    // Initial state must be null
    assert.ok(
      itrReviewSrc.includes("const [previewDoc, setPreviewDoc] = useState<ItrDocumentItem | null>(null);"),
      "previewDoc state must initialize to null (hidden by default)"
    );

    // Eye icon button triggers setPreviewDoc
    assert.ok(
      itrReviewSrc.includes("onPress={() => setPreviewDoc(doc)}"),
      "Tapping eye icon must set previewDoc for that specific document"
    );

    // Eye icon must be rendered with eye-outline and PRIMARY_BLUE color
    assert.ok(
      itrReviewSrc.includes('name="eye-outline"'),
      "Must render eye-outline icon"
    );
    assert.ok(
      itrReviewSrc.includes("color={BrandColors.PRIMARY_BLUE}"),
      "Eye icon color must match PRIMARY_BLUE"
    );
  });

  it("3. Row UI displays green check, document name, and eye icon; removes raw file-size/filename subtext", () => {
    assert.ok(
      itrReviewSrc.includes('name="checkmark-circle" size={18} color="#059669"'),
      "Uploaded document row must render green checkmark icon"
    );
    assert.ok(
      itrReviewSrc.includes("style={styles.docItemName}"),
      "Document name must be rendered with docItemName style"
    );
    assert.ok(
      !itrReviewSrc.includes("docItemFile"),
      "Raw file-size and filename subtext must be removed to match GST Registration Review"
    );
  });

  it("4. Eye icon styling in Step5TaxSummaryReview.styles.ts matches GST Review", () => {
    assert.ok(itrReviewStyles.includes("eyeIconBox: {"));
    assert.ok(itrReviewStyles.includes("width: 32"));
    assert.ok(itrReviewStyles.includes("height: 32"));
    assert.ok(itrReviewStyles.includes("borderRadius: 8"));
    assert.ok(itrReviewStyles.includes('backgroundColor: "#EAF1FE"'));
  });

  it("5. Strict Code Quality & Limits", () => {
    const componentLines = itrReviewSrc.split("\n").length;
    assert.ok(componentLines < 400, `Step5TaxSummaryReview.tsx line count (${componentLines}) must be < 400`);

    const styleLines = itrReviewStyles.split("\n").length;
    assert.ok(styleLines < 400, `Step5TaxSummaryReview.styles.ts line count (${styleLines}) must be < 400`);
  });
});
