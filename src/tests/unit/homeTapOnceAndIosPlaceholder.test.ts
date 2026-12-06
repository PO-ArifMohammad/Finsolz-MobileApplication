/**
 * Home: repeated taps open a screen once. Change Passcode: letterSpacing is not applied to the placeholder (iOS).
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const CR = String.fromCharCode(13);
const read = (rel: string) => fs.readFileSync(new URL(`../../${rel}`, import.meta.url), "utf-8").split(CR).join("");

describe("Tap once navigation", () => {
  const guard = read("shared/hooks/useServiceAccessGuard.ts");
  it("accessService navigates through the one-shot lock", () => {
    assert.ok(guard.includes("export function useNavigateOnce"));
    assert.ok(guard.includes("return navigateOnce(() => {"));
    assert.ok(guard.includes("lockedAtRef.current = 0"), "lock is released when the screen is focused again");
  });
  it("home buttons that push directly use the lock too", () => {
    const home = read("app/(main)/home.tsx");
    for (const route of ["/chat/support", "/notifications", "/(auth)/createprofile"]) {
      assert.ok(home.includes(`navigateOnce(() => router.push("${route}"))`), route);
    }
  });
});

describe("iOS placeholder spacing", () => {
  it("letterSpacing only applies to typed passcode digits", () => {
    const styles = read("components/screens/profile/ChangePasswordModal.styles.ts");
    const base = styles.slice(styles.indexOf("textInput: {"), styles.indexOf("// iOS also applies"));
    assert.ok(!base.includes("letterSpacing"));
    assert.ok(styles.slice(styles.indexOf("textInputFilled")).includes("letterSpacing: 3"));
  });
});
