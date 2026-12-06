import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

describe("Common Green Review Information Banner for 4 GST Modules", () => {
  const cwd = process.cwd();
  const read = (rel: string) => fs.readFileSync(path.resolve(cwd, rel), "utf8");

  describe("1. Reusable Component Implementation (GstReviewInfoBanner)", () => {
    it("GstReviewInfoBanner component exists and renders checkmark-done icon and props", () => {
      const bannerComponent = read(
        "src/modules/gst/components/common/GstReviewInfoBanner.tsx"
      );
      assert.ok(bannerComponent.includes('name="checkmark-done"'), "Must use double-check icon (checkmark-done)");
      assert.ok(bannerComponent.includes('color="#16A34A"'), "Must use green icon color #16A34A");
      assert.ok(bannerComponent.includes("{title}"), "Must render title prop");
      assert.ok(bannerComponent.includes("{description}"), "Must render description prop");
      assert.ok(bannerComponent.includes("readyCard"), "Must use readyCard style");
      assert.ok(bannerComponent.includes("readyIconBox"), "Must use readyIconBox style");
    });

    it("GstReviewInfoBanner styles match reference design specifications", () => {
      const bannerStyles = read(
        "src/modules/gst/components/common/GstReviewInfoBanner.styles.ts"
      );
      // Light green background and thin green border
      assert.ok(bannerStyles.includes('backgroundColor: "#F0FDF4"'), "Must use #F0FDF4 light green background");
      assert.ok(bannerStyles.includes('borderColor: "#86EFAC"'), "Must use #86EFAC green border");
      assert.ok(bannerStyles.includes("borderRadius: 14"), "Must use borderRadius: 14");
      // Icon box
      assert.ok(bannerStyles.includes('backgroundColor: "#DCFCE7"'), "Icon container must use #DCFCE7");
      assert.ok(bannerStyles.includes("width: 32"), "Icon container width: 32");
      assert.ok(bannerStyles.includes("height: 32"), "Icon container height: 32");
      assert.ok(bannerStyles.includes("borderRadius: 8"), "Icon container borderRadius: 8");
      // Typography
      assert.ok(bannerStyles.includes('color: "#166534"'), "Heading must use #166534 dark green");
      assert.ok(bannerStyles.includes('fontWeight: "700"'), "Heading must be bold 700");
      assert.ok(bannerStyles.includes('color: "#15803D"'), "Subtext must use #15803D green");
      assert.ok(bannerStyles.includes("lineHeight: 18"), "Subtext must have lineHeight: 18");
    });

    it("exported from common GST components index", () => {
      const commonIndex = read("src/modules/gst/components/common/index.ts");
      assert.ok(
        commonIndex.includes('export * from "./GstReviewInfoBanner";'),
        "Must be exported from common index"
      );
    });
  });

  describe("2. Module 1: GST Registration Review Screen", () => {
    it("GstReviewStep has removed GstReviewInfoBanner green card as requested", () => {
      const regReview = read(
        "src/modules/gst/gst-registration/components/GstReviewStep/GstReviewStep.tsx"
      );
      assert.ok(!regReview.includes("GstReviewInfoBanner"), "GstReviewStep must not render GstReviewInfoBanner green card");
    });
  });

  describe("3. Module 2: GST Amendment Review Screen", () => {
    it("GstAmendmentReview renders GstReviewInfoBanner with exact module-specific content", () => {
      const amendReview = read(
        "src/modules/gst/gst-amendment/components/GstAmendmentReview/GstAmendmentReview.tsx"
      );
      assert.ok(amendReview.includes("GstReviewInfoBanner"), "GstAmendmentReview must import and render GstReviewInfoBanner");
      assert.ok(
        amendReview.includes('title="Review GST Amendment"'),
        'Heading must be "Review GST Amendment"'
      );
      assert.ok(
        amendReview.includes(
          'description="Verify your amendment details and uploaded documents before final submission to Finsolz."'
        ),
        "Description must match exact amendment copy"
      );
    });

    it("placed at top of scrollContent before summary cards", () => {
      const amendReview = read(
        "src/modules/gst/gst-amendment/components/GstAmendmentReview/GstAmendmentReview.tsx"
      );
      const bannerPos = amendReview.indexOf("<GstReviewInfoBanner");
      const metaCardPos = amendReview.indexOf("reviewMetaCard");
      assert.ok(bannerPos !== -1, "Banner must exist");
      assert.ok(bannerPos < metaCardPos, "Banner must be placed before reviewMetaCard");
    });
  });

  describe("4. Module 3: GST Filing Review Screen", () => {
    it("GstFilingReviewStep renders GstReviewInfoBanner with exact module-specific content", () => {
      const filingReview = read(
        "src/modules/gst/gst-filing/components/GstFilingReviewStep/GstFilingReviewStep.tsx"
      );
      assert.ok(filingReview.includes("GstReviewInfoBanner"), "GstFilingReviewStep must import and render GstReviewInfoBanner");
      assert.ok(
        filingReview.includes('title="Review GST Filing"'),
        'Heading must be "Review GST Filing"'
      );
      assert.ok(
        filingReview.includes(
          'description="Verify your filing period, return information, tax details, and uploaded documents before final submission to Finsolz."'
        ),
        "Description must match exact filing copy"
      );
    });

    it("replaces the old single-check readyCard banner", () => {
      const filingReview = read(
        "src/modules/gst/gst-filing/components/GstFilingReviewStep/GstFilingReviewStep.tsx"
      );
      assert.ok(!filingReview.includes('name="checkmark-sharp"'), "Old single-check icon must be removed");
      assert.ok(!filingReview.includes("Ready for Review"), "Old banner title must be replaced");
    });
  });

  describe("5. Module 4: GST Compliance Review Screen", () => {
    it("GstComplianceReviewStep uses the shared GstReviewInfoBanner component", () => {
      const complianceReview = read(
        "src/modules/gst/gst-compliance/components/GstComplianceReviewStep/GstComplianceReviewStep.tsx"
      );
      assert.ok(
        complianceReview.includes("GstReviewInfoBanner"),
        "GstComplianceReviewStep must import and render shared GstReviewInfoBanner"
      );
      assert.ok(
        complianceReview.includes('title="Review Compliance Request"'),
        'Heading must be "Review Compliance Request"'
      );
      assert.ok(
        complianceReview.includes(
          'description="Verify your filing information, parameters, and uploaded documents before final submission to Finsolz."'
        ),
        "Description must match exact compliance copy"
      );
    });
  });

  describe("6. Strict Isolation: GST Certificate is completely excluded", () => {
    it("GST Certificate contains NO references to GstReviewInfoBanner", () => {
      const certDir = path.resolve(cwd, "src/modules/gst/gst-certificate");
      const checkDir = (dir: string) => {
        const entries = fs.readdirSync(dir, { withFileTypes: true });
        entries.forEach((entry) => {
          const full = path.join(dir, entry.name);
          if (entry.isDirectory()) {
            checkDir(full);
          } else if (entry.name.endsWith(".ts") || entry.name.endsWith(".tsx")) {
            const content = fs.readFileSync(full, "utf8");
            assert.ok(
              !content.includes("GstReviewInfoBanner"),
              `GST Certificate file ${entry.name} must not reference GstReviewInfoBanner`
            );
          }
        });
      };
      checkDir(certDir);
    });
  });

  describe("7. Code Quality Constraints (under 400 lines, no loops, no any, no inline styles)", () => {
    const files = [
      "src/modules/gst/components/common/GstReviewInfoBanner.tsx",
      "src/modules/gst/components/common/GstReviewInfoBanner.styles.ts",
      "src/modules/gst/gst-registration/components/GstReviewStep/GstReviewStep.tsx",
      "src/modules/gst/gst-amendment/components/GstAmendmentReview/GstAmendmentReview.tsx",
      "src/modules/gst/gst-filing/components/GstFilingReviewStep/GstFilingReviewStep.tsx",
      "src/modules/gst/gst-compliance/components/GstComplianceReviewStep/GstComplianceReviewStep.tsx",
    ];

    files.forEach((file) => {
      it(`${file} is strictly under 400 lines`, () => {
        const lines = read(file).split(/\r\n|\n/).length;
        assert.ok(lines < 400, `File ${file} has ${lines} lines, which must be < 400`);
      });
    });

    it("GstReviewInfoBanner does not use any or loops", () => {
      const banner = read("src/modules/gst/components/common/GstReviewInfoBanner.tsx");
      assert.ok(!banner.includes(": any"), "No any types allowed");
      assert.ok(!banner.includes("for ("), "No for loops allowed");
      assert.ok(!banner.includes("while ("), "No while loops allowed");
    });
  });
});
