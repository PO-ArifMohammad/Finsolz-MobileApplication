import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const readSource = (relPath: string): string =>
  fs.readFileSync(path.join(__dirname, "..", "..", relPath), "utf-8").replace(/\r\n/g, "\n");

describe("GST Registration Review Edit Button & Component Verification", () => {
  const reviewStepSrc = readSource(
    "modules/gst/gst-registration/components/GstReviewStep/GstReviewStep.tsx"
  );
  const commonIndexSrc = readSource("modules/gst/components/common/index.ts");
  const editButtonSrc = readSource("modules/gst/components/common/GstReviewEditButton.tsx");
  const editButtonStylesSrc = readSource("modules/gst/components/common/GstReviewEditButton.styles.ts");

  it("1. GstReviewStep imports GstReviewEditButton from common components", () => {
    assert.ok(
      reviewStepSrc.includes("GstReviewEditButton"),
      "GstReviewStep must import GstReviewEditButton"
    );
    assert.ok(
      /import\s*\{[^}]*GstReviewEditButton[^}]*\}\s*from\s*["']@\/modules\/gst\/components\/common["']/.test(
        reviewStepSrc
      ),
      "GstReviewStep must import GstReviewEditButton from '@/modules/gst/components/common'"
    );
  });

  it("2. GstReviewEditButton is properly exported from common index", () => {
    assert.ok(
      commonIndexSrc.includes('export * from "./GstReviewEditButton"'),
      "common/index.ts must export GstReviewEditButton"
    );
  });

  it("3. GstReviewEditButton component renders with pencil icon, label, and orange styling in separate .styles.ts", () => {
    // Component file must not contain StyleSheet.create
    assert.ok(
      !editButtonSrc.includes("StyleSheet.create"),
      "GstReviewEditButton.tsx must NOT contain StyleSheet.create (must use separate .styles.ts)"
    );
    assert.ok(
      editButtonSrc.includes('import { styles } from "./GstReviewEditButton.styles"'),
      "GstReviewEditButton.tsx must import styles from ./GstReviewEditButton.styles"
    );
    assert.ok(
      editButtonSrc.includes('name="pencil"'),
      "GstReviewEditButton must render pencil icon"
    );
    assert.ok(
      editButtonSrc.includes("BrandColors.PRIMARY_ORANGE"),
      "GstReviewEditButton must use PRIMARY_ORANGE"
    );

    // Styles file contains exact required styling
    assert.ok(
      editButtonStylesSrc.includes("#FEF0E6"),
      "GstReviewEditButton.styles.ts must have peach background #FEF0E6"
    );
    assert.ok(
      editButtonStylesSrc.includes("#FDBA74"),
      "GstReviewEditButton.styles.ts must have border color #FDBA74"
    );
    assert.ok(
      editButtonStylesSrc.includes("BrandColors.PRIMARY_ORANGE"),
      "GstReviewEditButton.styles.ts must have text color BrandColors.PRIMARY_ORANGE"
    );
  });

  it("4. GstReviewStep uses GstReviewEditButton for all editable sections", () => {
    // Check Business Details section
    assert.ok(
      reviewStepSrc.includes('<GstReviewEditButton onPress={() => onEditStep(0, "business")} />'),
      "Business Details section must have Edit button calling onEditStep(0, 'business')"
    );
    // Check Bank Details section
    assert.ok(
      reviewStepSrc.includes('<GstReviewEditButton onPress={() => onEditStep(0, "bank")} />'),
      "Bank Details section must have Edit button calling onEditStep(0, 'bank')"
    );
    // Check Authorised Signatory section
    assert.ok(
      reviewStepSrc.includes('<GstReviewEditButton onPress={() => onEditStep(0, "signatory")} />'),
      "Authorised Signatory section must have Edit button calling onEditStep(0, 'signatory')"
    );
    // Check Uploaded Documents section
    assert.ok(
      reviewStepSrc.includes('onEdit={() => onEditStep(1, "documents")}'),
      "Uploaded Documents card must have onEdit calling onEditStep(1, 'documents')"
    );
  });

  it("5. Code quality: all files strictly under 400 lines, zero loops, zero inline styles", () => {
    const reviewStepLines = reviewStepSrc.split("\n").length;
    assert.ok(reviewStepLines < 400, `GstReviewStep.tsx line count (${reviewStepLines}) must be < 400 lines`);

    const editBtnLines = editButtonSrc.split("\n").length;
    assert.ok(editBtnLines < 400, `GstReviewEditButton.tsx line count (${editBtnLines}) must be < 400 lines`);

    const editBtnStyleLines = editButtonStylesSrc.split("\n").length;
    assert.ok(editBtnStyleLines < 400, `GstReviewEditButton.styles.ts line count (${editBtnStyleLines}) must be < 400 lines`);

    assert.ok(!editButtonSrc.includes("style={{"), "GstReviewEditButton.tsx must not contain inline styles");
    assert.ok(!/for\s*\(|while\s*\(|\.forEach\(/.test(editButtonSrc), "GstReviewEditButton.tsx must not contain loops");
  });
});
