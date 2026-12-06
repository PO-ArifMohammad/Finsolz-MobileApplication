/**
 * Change Passcode applies the same passcode rules as registration.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { validatePasscode } from "../../modules/authentication/validation/authSchema.ts";

const CR = String.fromCharCode(13);
const modal = fs
  .readFileSync(new URL("../../components/screens/profile/ChangePasswordModal.tsx", import.meta.url), "utf-8")
  .split(CR)
  .join("");

describe("Change Passcode validation", () => {
  it("the modal validates the new passcode with validatePasscode and the mobile number", () => {
    assert.ok(modal.includes("validatePasscode(newPasscode, activeMobile)"));
    assert.ok(modal.includes("newErrors.new = strength.error"));
  });
  it("the shared rules reject the weak passcodes", () => {
    for (const weak of ["123456", "654321", "111111", "121212", "123123"]) {
      assert.equal(validatePasscode(weak, "9876543210").valid, false, weak);
    }
    assert.equal(validatePasscode("987654", "1234567890").valid, false);
    assert.equal(validatePasscode("427452", "9876543210").valid, true);
  });
});
