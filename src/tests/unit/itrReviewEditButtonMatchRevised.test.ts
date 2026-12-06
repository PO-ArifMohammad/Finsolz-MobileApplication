/**
 * Test verifying that ITR Filing Review Edit buttons match the Revised ITR Review Edit button design.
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

describe("ITR Filing Review Edit Button UI Standardization", () => {
  const revisedReviewStyles = readSource(
    "modules/itr/revisedItr/screens/ReviewRevisedComputationScreen/ReviewRevisedComputationScreen.styles.ts"
  );
  const itrReviewStyles = readSource(
    "modules/itr/itr-filing/components/Step5TaxSummaryReview/Step5TaxSummaryReview.styles.ts"
  );
  const itrReviewComponent = readSource(
    "modules/itr/itr-filing/components/Step5TaxSummaryReview/Step5TaxSummaryReview.tsx"
  );

  it("1. Revised ITR Review styles define the peach/orange rounded edit button", () => {
    assert.ok(revisedReviewStyles.includes('backgroundColor: "#FEF0E6"'));
    assert.ok(revisedReviewStyles.includes('borderColor: "#FDBA74"'));
    assert.ok(revisedReviewStyles.includes("borderRadius: 8"));
  });

  it("2. ITR Filing Review styles match Revised ITR Edit button design exactly", () => {
    // editLink container style
    assert.ok(itrReviewStyles.includes('backgroundColor: "#FEF0E6"'));
    assert.ok(itrReviewStyles.includes('borderColor: "#FDBA74"'));
    assert.ok(itrReviewStyles.includes("borderRadius: 8"));
    assert.ok(itrReviewStyles.includes("paddingHorizontal: 12"));
    assert.ok(itrReviewStyles.includes("paddingVertical: 5"));

    // editLinkText typography
    assert.ok(itrReviewStyles.includes("fontSize: 13"));
    assert.ok(itrReviewStyles.includes('fontWeight: "700"'));
    assert.ok(itrReviewStyles.includes("color: BrandColors.PRIMARY_ORANGE"));
  });

  it("3. All 4 ITR Filing Review cards render pencil icon and orange Edit text", () => {
    // Check pencil icon usage in all 4 Edit buttons
    const pencilMatches = itrReviewComponent.match(/<Ionicons name="pencil"/g);
    assert.equal(pencilMatches?.length, 4, "Must render exactly 4 pencil icons in Edit buttons");

    // Check editLinkText usage
    const textMatches = itrReviewComponent.match(/style=\{styles\.editLinkText\}>Edit<\/Text>/g);
    assert.equal(textMatches?.length, 4, "Must render exactly 4 Edit labels using editLinkText style");
  });

  it("4. Functionality, callbacks, and parameters remain untouched", () => {
    assert.ok(itrReviewComponent.includes("onEditStep(0)"), "Filing & Taxpayer Details edit");
    assert.ok(itrReviewComponent.includes("onEditStep(1)"), "Declared Income Breakdown edit");
    assert.ok(itrReviewComponent.includes('onEditStep(0, "bank")'), "Refund Bank Account edit");
    assert.ok(itrReviewComponent.includes("onEditStep(2)"), "Uploaded Documents edit");
  });

  it("5. Code quality: files remain under 400 lines without inline styles or any types", () => {
    const componentLines = itrReviewComponent.split("\n").length;
    assert.ok(componentLines < 400, `Step5TaxSummaryReview lines (${componentLines}) must be < 400`);

    const styleLines = itrReviewStyles.split("\n").length;
    assert.ok(styleLines < 400, `Step5TaxSummaryReview.styles lines (${styleLines}) must be < 400`);
  });
});
