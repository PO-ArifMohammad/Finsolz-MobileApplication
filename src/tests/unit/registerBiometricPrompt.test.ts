import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const harness = (globalThis as any).__authTest;

const { Platform } = require("react-native");
Platform.OS = "android";

let nextOtpConfig = { proof: "proof-default" };
let nextRegConfig = { customerId: "CUST-001", mobileNumber: "9876543210", name: "Asha Rao" };
const requests: Array<{ url: string; method: string; body: any; headers: Record<string, string> }> = [];

(globalThis as any).fetch = async (url: string, opts: any = {}) => {
  const headers: Record<string, string> = {};
  if (opts.headers && typeof opts.headers.forEach === "function") {
    opts.headers.forEach((v: string, k: string) => {
      headers[k] = v;
    });
  } else if (opts.headers && typeof opts.headers === "object") {
    Object.assign(headers, opts.headers);
  }
  const body = typeof opts.body === "string" ? JSON.parse(opts.body) : opts.body;
  requests.push({ url, method: opts.method || "GET", body, headers });

  let payload: any = { success: true };
  if (url.includes("/delete-account/is-blocked/")) {
    payload = false;
  } else if (url.includes("verify-otp")) {
    payload = {
      success: true,
      isExistingUser: false,
      customerExists: false,
      hasPasscode: false,
      message: "ok",
      registrationProof: nextOtpConfig.proof,
      registrationProofExpiresInSeconds: 1800,
    };
  } else if (url.includes("/register")) {
    payload = {
      success: true,
      user: { ...nextRegConfig },
      token: "jwt-access-token",
      refreshToken: "jwt-refresh-token",
    };
  } else if (url.includes("/customer")) {
    payload = {
      success: true,
      data: { ...nextRegConfig, profileCompleted: true },
    };
  }

  const text = JSON.stringify(payload);
  return {
    ok: true,
    status: 200,
    text: async () => text,
    json: async () => JSON.parse(text),
    headers: new Map(),
  };
};

function readSrc(rel: string): string {
  return fs.readFileSync(path.resolve(__dirname, "..", "..", "..", rel), "utf8");
}

function resetHarness() {
  requests.length = 0;
  harness.secureStore.clear();
  harness.asyncStore.clear();
  harness.userStore.clear();
  harness.tokens.access = null;
  harness.tokens.refresh = null;
  harness.calls.session = null;
  harness.calls.sessionCleared = false;
  harness.Keyboard.dismissCalls = 0;
}

function loadFreshAuthModules() {
  harness.freshLaunch();
  const { useAuthStore } = require("@/modules/authentication/store/authStore");
  const { biometricService } = require("@/modules/authentication/services/biometricService");
  const {
    checkAndPromptBiometrics,
    executeEnableBiometric,
    executeNotNowBiometric,
  } = require("@/components/screens/create-profile/createProfileBiometric");
  return {
    useAuthStore,
    biometricService,
    checkAndPromptBiometrics,
    executeEnableBiometric,
    executeNotNowBiometric,
  };
}

function buildTestProfile(mobileNumber: string, name: string) {
  return {
    mobileNumber,
    name,
    email: "asha@gmail.com",
    customerType: "Individual",
    dob: "1992-05-10",
    gender: "Female",
    fatherSpouseName: "Ramesh Rao",
    pan: "ABCDE1234F",
    aadhaar: "123456789012",
    address: "101 MG Road, Bengaluru",
    addressLine1: "101 MG Road",
    city: "Bengaluru",
    state: "Karnataka",
    pincode: "560001",
  };
}

function mockNewUserRegistration(mobile: string, proof: string, customerId: string) {
  nextOtpConfig = { proof };
  nextRegConfig = { customerId, mobileNumber: mobile, name: "Asha Rao" };
}

beforeEach(() => {
  resetHarness();
});

test("first-time registration opens biometric enable popup instead of auto-navigating", async () => {
  const { useAuthStore, biometricService, checkAndPromptBiometrics, executeEnableBiometric } =
    loadFreshAuthModules();

  const mobileA = "9876543210";
  mockNewUserRegistration(mobileA, "proof-user-a", "CUST-001");

  useAuthStore.getState().setMobileNumber(mobileA);
  const otpRes = await useAuthStore.getState().verifyOtp("123456");
  assert.equal(otpRes.success, true);

  const regRes = await useAuthStore.getState().register(buildTestProfile(mobileA, "Asha Rao"), "246810", true);
  assert.equal(regRes.success, true);

  let modalVisible = false;
  let biometricLabel = "";
  let pendingRoute = "";
  const navigated: string[] = [];

  await checkAndPromptBiometrics({
    destination: "/(main)/home",
    mobile: useAuthStore.getState().mobileNumber,
    setBiometricType: (label: string) => {
      biometricLabel = label;
    },
    setPendingRoute: (route: string) => {
      pendingRoute = route;
    },
    setShowModal: (show: boolean) => {
      modalVisible = show;
    },
    navigate: (href: string) => navigated.push(href),
  });

  assert.equal(modalVisible, true, "BiometricPromptModal must open after Create Account");
  assert.equal(navigated.length, 0, "Should wait for Enable or Not Now before navigating");
  assert.equal(pendingRoute, "/(main)/home");
  assert.ok(biometricLabel.length > 0);
  assert.equal(harness.Keyboard.dismissCalls >= 1, true, "Keyboard should dismiss before showing modal");

  await executeEnableBiometric(
    pendingRoute,
    (show: boolean) => {
      modalVisible = show;
    },
    (href: string) => navigated.push(href),
    mobileA
  );

  assert.equal(modalVisible, false);
  assert.equal(await biometricService.isBiometricEnabled(mobileA), true);
  assert.equal(useAuthStore.getState().isBiometricEnabled, true);
  assert.deepEqual(navigated, ["/(main)/home"]);
});

test("prior account biometric enrollment or same-number re-registration never suppresses Create Account prompt", async () => {
  const mod1 = loadFreshAuthModules();
  const mobileA = "9876543210";
  const mobileB = "9123456789";

  // Simulate User A already enabled biometrics on this device
  await mod1.biometricService.setBiometricEnabled(true, mobileA);
  assert.equal(await mod1.biometricService.isBiometricEnabled(mobileA), true);

  // Logout clears runtime store flag without breaking login checks
  await mod1.useAuthStore.getState().logout();
  assert.equal(mod1.useAuthStore.getState().isBiometricEnabled, false);

  // Different new user (mobileB) verifies OTP & creates account
  mockNewUserRegistration(mobileB, "proof-user-b", "CUST-002");
  mod1.useAuthStore.getState().setMobileNumber(mobileB);
  await mod1.useAuthStore.getState().verifyOtp("123456");
  const regB = await mod1.useAuthStore.getState().register(buildTestProfile(mobileB, "Bala Nair"), "246810", true);
  assert.equal(regB.success, true);

  let modalBVisible = false;
  const navB: string[] = [];
  await mod1.checkAndPromptBiometrics({
    destination: "/(main)/services",
    mobile: mobileB,
    setBiometricType: () => {},
    setPendingRoute: () => {},
    setShowModal: (show: boolean) => {
      modalBVisible = show;
    },
    navigate: (href: string) => navB.push(href),
  });

  assert.equal(modalBVisible, true, "New account mobileB must receive biometric popup");
  assert.equal(navB.length, 0);

  mod1.executeNotNowBiometric(
    "/(main)/services",
    (show: boolean) => {
      modalBVisible = show;
    },
    (href: string) => navB.push(href)
  );
  assert.equal(modalBVisible, false);
  assert.equal(await mod1.biometricService.isBiometricEnabled(mobileB), false);
  assert.deepEqual(navB, ["/(main)/services"]);

  // Enable biometric on mobileA, simulate DB reset / re-registration on SAME mobileA
  const mod2 = loadFreshAuthModules();
  await mod2.biometricService.setBiometricEnabled(true, mobileA);
  mockNewUserRegistration(mobileA, "proof-re-register", "CUST-003");
  mod2.useAuthStore.getState().setMobileNumber(mobileA);
  await mod2.useAuthStore.getState().verifyOtp("123456");
  const reRegA = await mod2.useAuthStore.getState().register(buildTestProfile(mobileA, "Asha Rao"), "246810", true);
  assert.equal(reRegA.success, true);

  let modalReRegVisible = false;
  await mod2.checkAndPromptBiometrics({
    destination: "/(main)/home",
    mobile: mobileA,
    setBiometricType: () => {},
    setPendingRoute: () => {},
    setShowModal: (show: boolean) => {
      modalReRegVisible = show;
    },
    navigate: () => {},
  });
  assert.equal(modalReRegVisible, true, "Re-registered account must be prompted for biometric enablement");
});

test("orphan biometric flag without registered mobile does not report enabled for another user", async () => {
  const { biometricService } = loadFreshAuthModules();
  harness.secureStore.set("finsolz_biometric_enabled", "true");

  assert.equal(await biometricService.isBiometricEnabled("9876543210"), false);
});

test("registration wiring and CTO code quality constraints stay intact", () => {
  const registerScreen = readSrc("src/modules/authentication/screens/Register/RegisterScreen.tsx");
  assert.ok(registerScreen.includes("<BiometricPromptModal"));

  const useCreateProfileSrc = readSrc("src/components/screens/create-profile/useCreateProfile.ts");
  assert.ok(useCreateProfileSrc.includes("mobile: registeredMobile"));

  const deleteModalSrc = readSrc("src/components/screens/profile/DeleteAccountModal.tsx");
  assert.ok(deleteModalSrc.includes("setBiometricEnabled(false)"));

  const touched = [
    "src/components/screens/create-profile/createProfileBiometric.ts",
    "src/components/screens/create-profile/useCreateProfile.ts",
    "src/modules/authentication/services/biometricService.ts",
    "src/modules/authentication/services/authService.ts",
    "src/modules/authentication/store/authSessionActions.ts",
    "src/modules/authentication/store/authStore.ts",
    "src/modules/authentication/types/auth.types.ts",
    "src/components/screens/profile/DeleteAccountModal.tsx",
    "src/modules/authentication/screens/AuthenticationScreen.tsx",
    "src/modules/customer/screens/Settings/SettingsScreen.tsx",
    "src/tests/unit/registerBiometricPrompt.test.ts",
  ];

  touched.map((rel) => {
    const content = readSrc(rel);
    const lineCount = content.split("\n").length;
    assert.ok(lineCount < 500, `${rel} has ${lineCount} lines (>= 500)`);
    assert.equal(/style=\{\{/.test(content), false, `${rel} must not contain inline styles`);
    const codeOnly = content.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "").replace(/(["'`])(?:\\.|(?!\1).)*\1/g, '""');
    assert.equal(/\b(for|while)\s*\(/.test(codeOnly), false, `${rel} must not contain loops`);
  });
});
