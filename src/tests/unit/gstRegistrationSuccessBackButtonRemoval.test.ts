import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "../../..");

const SCREEN_FILE = path.join(
  ROOT,
  "src/modules/gst/gst-registration/screens/GstRegistrationScreen/GstRegistrationScreen.tsx"
);
const STYLES_FILE = path.join(
  ROOT,
  "src/modules/gst/gst-registration/screens/GstRegistrationScreen/GstRegistrationScreen.styles.ts"
);

test("1. GST Registration Success Screen: No top-left back button or chevron icon in Application Status header", () => {
  const content = fs.readFileSync(SCREEN_FILE, "utf-8");

  // Extract the success header block (screenIndex >= 3 branch)
  const successHeaderMatch = content.match(/styles\.headerBar[\s\S]*?<\/View>/);
  assert.ok(successHeaderMatch, "Header bar for success screen must exist");
  const successHeader = successHeaderMatch[0];

  assert.ok(
    !successHeader.includes("backButton") &&
    !successHeader.includes("chevron-back") &&
    !successHeader.includes("onPress={handleBack}"),
    "Application Status header must NOT contain back button, chevron icon, or handleBack trigger"
  );
  assert.ok(
    successHeader.includes("Application Status"),
    "Application Status header title must be present"
  );
});

test("2. GST Registration Success Screen: No placeholderBox or empty space element in success header", () => {
  const content = fs.readFileSync(SCREEN_FILE, "utf-8");
  const successHeaderMatch = content.match(/styles\.headerBar[\s\S]*?<\/View>/);
  assert.ok(successHeaderMatch, "Header bar for success screen must exist");
  const successHeader = successHeaderMatch[0];

  assert.ok(
    !successHeader.includes("placeholderBox"),
    "Application Status header must NOT contain placeholderBox"
  );
});

test("3. GST Registration Success Screen: Header bar and title are centered", () => {
  const stylesContent = fs.readFileSync(STYLES_FILE, "utf-8");

  assert.ok(
    stylesContent.includes('justifyContent: "center"'),
    "styles.headerBar must have justifyContent: 'center' to center the title"
  );
  assert.ok(
    stylesContent.includes('textAlign: "center"'),
    "styles.headerTitle must have textAlign: 'center'"
  );
});

test("4. GST Registration Form: Earlier steps (0 & 1) retain back navigation", () => {
  const content = fs.readFileSync(SCREEN_FILE, "utf-8");

  assert.ok(
    content.includes("showBack={!isEditMode && screenIndex !== 2}"),
    "GstStepHeader must retain showBack for steps 0 and 1"
  );
  assert.ok(
    content.includes("onBack={isEditMode || screenIndex === 2 ? undefined : handleBack}"),
    "GstStepHeader must retain handleBack navigation for earlier steps"
  );
});

test("5. GST Registration Success Screen: GstApplicationStatusStep component and props are preserved", () => {
  const content = fs.readFileSync(SCREEN_FILE, "utf-8");

  assert.ok(
    content.includes("<GstApplicationStatusStep"),
    "GstApplicationStatusStep must be rendered"
  );
  assert.ok(
    content.includes('serviceName="GST Registration"'),
    "serviceName prop must be 'GST Registration'"
  );
  assert.ok(
    content.includes("appId={createdGstId || createdAppId || businessData.gstId}"),
    "appId prop must be preserved"
  );
  assert.ok(
    content.includes("appliedDate={appliedDate}"),
    "appliedDate prop must be preserved"
  );
});

test("6. Code Quality: GstRegistrationScreen and styles stay strictly under 400 lines", () => {
  const screenLines = fs.readFileSync(SCREEN_FILE, "utf-8").split("\n").length;
  assert.ok(screenLines < 400, `GstRegistrationScreen.tsx must be < 400 lines (current: ${screenLines})`);

  const stylesLines = fs.readFileSync(STYLES_FILE, "utf-8").split("\n").length;
  assert.ok(stylesLines < 400, `GstRegistrationScreen.styles.ts must be < 400 lines (current: ${stylesLines})`);
});
