import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const MOBILE_ROOT = path.resolve(__dirname, "../../..");

const readSrc = (relPath: string) =>
  fs.readFileSync(path.join(MOBILE_ROOT, relPath), "utf-8");

describe("Business/Projects listIdeaApplications 403 & session restore guards", () => {
  it("listIdeaApplications requires a valid/restorable token and suppresses background LogBox errors", () => {
    const src = readSrc("src/modules/ideaApplications/ideaApplicationApi.ts");
    assert.ok(src.includes("getOrRestoreValidToken"), "Must import and check getOrRestoreValidToken");
    assert.ok(src.includes("if (!token) return [];"), "Must skip unauthenticated list GET requests");
    assert.ok(src.includes("suppressErrorLog: true"), "Background list fetch must suppress LogBox logger.error");
  });

  it("loanApiHelper avoids calling attemptRefresh without a refresh token and reuses restoreSessionIfPossible", () => {
    const src = readSrc("src/modules/loans/services/loanApiHelper.ts");
    assert.ok(src.includes("async function restoreSessionIfPossible()"));
    assert.ok(src.includes("await tokenManager.getRefreshToken()"), "Must check refresh token existence first");
    assert.ok(src.includes("options?.suppressErrorLog"), "Must support suppressErrorLog in authenticatedFetch");
  });

  it("passcodeService deduplicates concurrent restoreBackendSession calls", () => {
    const src = readSrc("src/modules/authentication/services/passcodeService.ts");
    assert.ok(src.includes("restoreInFlight"), "Must track in-flight session restores");
    assert.ok(src.includes("this.restoreInFlight.delete(cleanMobile)"), "Must clean up finished promises");
  });

  it("AuthenticationScreen restores backend JWT on biometric unlock when token is absent", () => {
    const src = readSrc("src/modules/authentication/screens/AuthenticationScreen.tsx");
    assert.ok(src.includes("completeBiometricUnlock"), "Must share one biometric unlock helper");
    assert.ok(src.includes("passcodeService.restoreBackendSession(activeMobile)"));
    assert.ok(src.split("\n").length < 500, "AuthenticationScreen must stay under 500 lines");
  });
});
