/// <reference types="node" />
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const read = (relPath: string) => fs.readFileSync(path.join(process.cwd(), relPath), "utf8");

test("HomeScreen locks only Insurance and CIBIL cards with glassmorphism overlay and Coming Soon modal", () => {
  const home = read("src/app/(main)/home.tsx");
  const grid = read("src/components/screens/home/ServicesGrid.tsx");
  const cibil = read("src/components/screens/cibil/CibilHomeCard.tsx");
  const overlay = read("src/components/screens/home/GlassLockOverlay.tsx");
  const modal = read("src/components/screens/home/ComingSoonModal.tsx");

  assert.ok(home.includes('new Set(["insurance"])'), "Only insurance tile ID is locked in ServicesGrid");
  for (const unlocked of ["incorporation", "gst", "itr", "projects", "loans", "business"]) {
    assert.equal(home.includes(`new Set(["${unlocked}"`), false, `${unlocked} must remain unlocked`);
  }
  assert.ok(home.includes("lockedIds={LOCKED_SERVICE_IDS}"), "home passes lockedIds to ServicesGrid");
  assert.ok(home.includes("<CibilHomeCard") && home.includes("locked={true}"), "home locks CibilHomeCard");
  assert.ok(home.includes('setComingSoonService("CIBIL Score")'), "CIBIL card opens ComingSoonModal");
  assert.ok(home.includes("<ComingSoonModal"), "home renders ComingSoonModal");

  assert.ok(grid.includes("<GlassLockOverlay"), "ServicesGrid uses GlassLockOverlay for locked cards");
  assert.ok(cibil.includes("<GlassLockOverlay"), "CibilHomeCard uses GlassLockOverlay when locked");
  assert.ok(overlay.includes("LinearGradient") && overlay.includes('lock-closed-outline'), "GlassLockOverlay uses gradient frost and lock icon");
  assert.ok(overlay.includes('label = "Coming Soon"'), "GlassLockOverlay defaults pill label to Coming Soon");
  assert.ok(modal.includes("— Coming Soon"), "ComingSoonModal renders Coming Soon title");
  assert.ok(
    modal.includes("We are working hard to bring this service to you. It will be available in an upcoming update."),
    "ComingSoonModal renders Coming Soon copy",
  );
  assert.ok(modal.includes("Got It"), "ComingSoonModal renders Got It CTA");
});

test("Login screen removes backend IP config trigger, hint, and modal", () => {
  const auth = read("src/modules/authentication/screens/AuthenticationScreen.tsx");
  const header = read("src/modules/authentication/components/AuthBrandHeader/AuthBrandHeader.tsx");
  const index = read("src/modules/authentication/components/index.ts");

  assert.equal(auth.includes("ServerConfigModal"), false, "AuthenticationScreen removes ServerConfigModal");
  assert.equal(auth.includes("ServerConfigHint"), false, "AuthenticationScreen removes ServerConfigHint");
  assert.equal(auth.includes("showServerModal"), false, "AuthenticationScreen removes showServerModal state");
  assert.equal(header.includes("onLongPress"), false, "AuthBrandHeader removes long-press server config trigger");
  assert.equal(index.includes("ServerConfigHint"), false, "Auth components barrel removes ServerConfigHint");
  assert.equal(
    fs.existsSync(path.join(process.cwd(), "src/modules/authentication/components/ServerConfigHint")),
    false,
    "ServerConfigHint folder is deleted",
  );
});

test("Home and auth edited files obey inline-style and line-limit rules", () => {
  const files = [
    "src/components/screens/home/GlassLockOverlay.tsx",
    "src/components/screens/home/ComingSoonModal.tsx",
    "src/components/screens/home/ComingSoonModal.styles.ts",
    "src/components/screens/home/ServicesGrid.tsx",
    "src/components/screens/cibil/CibilHomeCard.tsx",
    "src/modules/authentication/screens/AuthenticationScreen.tsx",
    "src/modules/authentication/components/AuthBrandHeader/AuthBrandHeader.tsx",
  ];
  for (const rel of files) {
    const src = read(rel);
    assert.equal(src.includes("style={{"), false, `${rel} must avoid inline styles`);
    assert.ok(src.split("\n").length < 500, `${rel} must remain under 500 lines`);
  }
});
