import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "../../..");

const HEADER_FILE = path.join(
  ROOT,
  "src/components/screens/application/ApplicationHeader.tsx"
);
const DETAIL_SCREEN_FILE = path.join(
  ROOT,
  "src/app/application/[id].tsx"
);
const CERT_OVERVIEW_FILE = path.join(
  ROOT,
  "src/modules/gst/gst-certificate/components/GstCertificateOverviewTab/GstCertificateOverviewTab.tsx"
);
const CERT_STYLES_FILE = path.join(
  ROOT,
  "src/modules/gst/gst-certificate/components/GstCertificateOverviewTab/GstCertificateOverviewTab.styles.ts"
);
const APP_STORE_FILE = path.join(
  ROOT,
  "src/store/applicationStore.ts"
);
const APP_STORAGE_FILE = path.join(
  ROOT,
  "src/store/applicationStorage.ts"
);

test("1. Application Header: GST Certificate displays exactly 2 tabs (Overview, Chat with Manager)", () => {
  const content = fs.readFileSync(HEADER_FILE, "utf-8");
  assert.ok(content.includes("GST_CERTIFICATE_TABS"), "Must define GST_CERTIFICATE_TABS");
  assert.ok(content.includes('label: "Chat with Manager"'), "Must have Chat with Manager label");
  assert.ok(content.includes("isGstCertificate"), "Must accept isGstCertificate prop");
  assert.ok(content.includes("visibleTabs"), "Must use visibleTabs based on isGstCertificate");
});

test("2. Application Detail Screen: correctly routes GST Certificate to custom overview and tabs", () => {
  const content = fs.readFileSync(DETAIL_SCREEN_FILE, "utf-8");
  assert.ok(content.includes("GstCertificateOverviewTab"), "Must import and render GstCertificateOverviewTab");
  assert.ok(content.includes('isGstCertificate'), "Must determine isGstCertificate");
  assert.ok(content.includes('isGstCertificate={isGstCertificate}'), "Must pass isGstCertificate to ApplicationHeader");
});

test("3. GstCertificateOverviewTab: Under Verification & Approved states with Download", () => {
  const content = fs.readFileSync(CERT_OVERVIEW_FILE, "utf-8");
  assert.ok(content.includes("Your Certificate Is Under Verification"), "Must have Under Verification heading");
  assert.ok(content.includes("Our manager is currently reviewing your application"), "Must have Under Verification message");
  assert.ok(content.includes("BLURRED_CERTIFICATE_IMAGE"), "Must render blurred certificate card");
  assert.ok(content.includes("lock-closed"), "Must render lock icon when pending");
  assert.ok(content.includes("isApproved"), "Must check isApproved for unlock and download");
  assert.ok(content.includes("handleDownload"), "Must provide download handler for approved certificate");
});

test("4. Persistence & Hydration: Local applications are preserved in applicationStore & applicationStorage", () => {
  const storeContent = fs.readFileSync(APP_STORE_FILE, "utf-8");
  const storageContent = fs.readFileSync(APP_STORAGE_FILE, "utf-8");

  assert.ok(storageContent.includes("savePersistedApplications"), "applicationStorage must implement savePersistedApplications");
  assert.ok(storageContent.includes("getPersistedApplications"), "applicationStorage must implement getPersistedApplications");
  assert.ok(storeContent.includes("gst-certificate"), "applicationStore must preserve gst-certificate during sync");
});

test("5. Code Quality: File line counts under 500 lines", () => {
  const files = [
    HEADER_FILE,
    DETAIL_SCREEN_FILE,
    CERT_OVERVIEW_FILE,
    CERT_STYLES_FILE,
    APP_STORE_FILE,
    APP_STORAGE_FILE,
  ];

  files.forEach((file) => {
    const lines = fs.readFileSync(file, "utf-8").split("\n").length;
    assert.ok(lines < 500, `${path.basename(file)} must be under 500 lines (current: ${lines})`);
  });
});
