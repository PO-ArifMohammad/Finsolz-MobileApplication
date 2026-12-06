/**
 * A passcode unlock on the device must leave a usable backend session, and TDS saves must restore one
 * before sending a request (the server treats a request without a token as "anonymousUser").
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = (rel: string) =>
  fs.readFileSync(new URL(rel, import.meta.url), "utf-8").split(String.fromCharCode(13)).join("");

describe("passcode unlock", () => {
  const src = read("../../modules/authentication/services/passcodeService.ts");
  const local = src.slice(src.indexOf("// 2. Check local SecureStore passcode"), src.indexOf("// 3. If not matched locally"));

  it("waits for the backend login when there is no valid token, and does not block when there is one", () => {
    assert.ok(local.includes("if (!(await tokenManager.hasValidToken())) {\n        await this.reloginWithBackend(cleanMobile, cleanPasscode);"));
    assert.ok(local.includes("void this.reloginWithBackend(cleanMobile, cleanPasscode);"));
  });

  it("returns the token that is stored after the relogin", () => {
    assert.ok(local.indexOf("reloginWithBackend") < local.indexOf("token: (await tokenManager.getAccessToken())"));
  });

  it("a failed relogin is swallowed (offline unlock still works) and never logs the passcode", () => {
    const relogin = src.slice(src.indexOf("private async reloginWithBackend"), src.indexOf("async restoreBackendSession"));
    assert.ok(relogin.includes("return false;"));
    assert.ok(!/logger\.\w+\([^)]*(cleanPasscode|password)/.test(relogin));
  });

  it("can restore a session from the stored passcode", () => {
    assert.ok(src.includes("async restoreBackendSession(mobile: string)"));
  });
});

describe("TDS sign-in check", () => {
  const src = read("../../modules/itr/tds/services/tdsSession.ts");

  it("tries the stored token, a refresh, then a stored-passcode login, in that order, before failing", () => {
    const iToken = src.indexOf("hasValidToken()");
    const iRefresh = src.indexOf("attemptRefresh()");
    const iRestore = src.indexOf("restoreBackendSession(");
    const iThrow = src.indexOf("throw new ApiError");
    assert.ok(iToken > 0 && iToken < iRefresh && iRefresh < iRestore && iRestore < iThrow);
  });

  it("only refreshes when a refresh token exists (a failed refresh would log the user out)", () => {
    assert.ok(src.includes("(await tokenManager.getRefreshToken()) && (await tokenRefreshManager.attemptRefresh())"));
  });
});
