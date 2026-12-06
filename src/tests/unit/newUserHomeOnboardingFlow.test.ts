/// <reference types="node" />
/**
 * Regression tests for the browse-first new-user onboarding flow:
 * Mobile + OTP -> Home (incomplete profile banner above carousel) -> GST/ITR hubs list services
 * -> opening a specific service prompts CompleteProfileModal -> cancelling clears pending route.
 *
 * Run with: node scripts/run-auth-lockout-tests.cjs src/tests/unit/newUserHomeOnboardingFlow.test.ts
 */
import test, { beforeEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import { decideServiceAccess, isProfileComplete } from "../../shared/guards/serviceAccess";

interface Harness {
  secureStore: Map<string, string>;
  userStore: Map<string, unknown>;
  calls: { sessionCleared: boolean; session: unknown };
  freshLaunch: () => void;
}
const harness = (globalThis as unknown as { __authTest: Harness }).__authTest;

const MOBILE = "9876543210";
const PROOF = "proof-browse-first-1234567890";

const readSrc = (rel: string) =>
  fs.readFileSync(path.join(process.cwd(), rel), "utf8").replace(/\r\n/g, "\n");

let isCustomerBlocked = false;
let otpCustomerExists = false;
let registerRefusesProof = false;

globalThis.fetch = (async (url: string) => {
  const jsonResponse = (status: number, body: unknown) => ({
    ok: status >= 200 && status < 300,
    status,
    statusText: String(status),
    headers: { get: () => null },
    text: async () => (typeof body === "string" ? body : JSON.stringify(body)),
  });

  if (url.includes("/is-blocked/")) {
    return jsonResponse(200, isCustomerBlocked);
  }
  if (url.includes("/otp/verify")) {
    return jsonResponse(200, {
      success: true,
      isExistingUser: otpCustomerExists,
      customerExists: otpCustomerExists,
      hasPasscode: otpCustomerExists,
      message: "OTP verified successfully",
      ...(otpCustomerExists
        ? {}
        : { registrationProof: PROOF, registrationProofExpiresInSeconds: 1800 }),
    });
  }
  if (url.includes("/customer/register")) {
    if (registerRefusesProof) {
      return jsonResponse(403, {
        status: 403,
        error: "Forbidden",
        message: "Verification expired",
        code: "REGISTRATION_PROOF_EXPIRED",
      });
    }
    return jsonResponse(201, {
      accessToken: "acc",
      refreshToken: "ref",
      custId: "CUST-NEW-1",
      name: "Asha Rao",
      mobileNumber: MOBILE,
    });
  }
  return jsonResponse(404, { message: `Unhandled URL: ${url}` });
}) as unknown as typeof fetch;

let useAuthStore: typeof import("../../modules/authentication/store/authStore").useAuthStore;

beforeEach(async () => {
  isCustomerBlocked = false;
  otpCustomerExists = false;
  registerRefusesProof = false;
  harness.secureStore.clear();
  harness.userStore.clear();
  harness.calls.sessionCleared = false;
  harness.calls.session = null;
  harness.freshLaunch();
  useAuthStore = (await import("../../modules/authentication/store/authStore")).useAuthStore;
});

test("new user OTP verification logs in as incomplete placeholder user ready for Home screen", async () => {
  useAuthStore.getState().setMobileNumber(MOBILE);
  const res = await useAuthStore.getState().verifyOtp("123456");

  assert.equal(res.success, true);
  assert.equal(res.requiresPasscode, false);
  assert.equal(res.isExistingUser, false);
  assert.equal(res.profileCompleted, false);

  const state = useAuthStore.getState();
  assert.equal(state.isLoggedIn, true);
  assert.equal(state.profileCompleted, false);
  assert.equal(state.customerExists, false);
  assert.equal(state.authenticatedUser?.registrationCompleted, false);
  assert.equal(state.customer?.customerId, "");
  assert.equal(
    isProfileComplete({
      profileCompleted: state.profileCompleted,
      isExistingUser: state.isExistingUser,
      customerExists: state.customerExists,
      customer: state.customer,
      authenticatedUser: state.authenticatedUser,
    }),
    false
  );
});

test("existing user OTP verification still requires passcode login", async () => {
  otpCustomerExists = true;
  useAuthStore.getState().setMobileNumber(MOBILE);
  const res = await useAuthStore.getState().verifyOtp("123456");

  assert.equal(res.success, true);
  assert.equal(res.requiresPasscode, true);
  assert.equal(useAuthStore.getState().authFlowState, "PASSCODE_LOGIN");
  assert.equal(useAuthStore.getState().isLoggedIn, false);
});

test("incomplete user can open GST and ITR hubs while individual services request Complete Profile", async () => {
  useAuthStore.getState().setMobileNumber(MOBILE);
  await useAuthStore.getState().verifyOtp("123456");
  const state = useAuthStore.getState();
  const accessInput = {
    profileCompleted: state.profileCompleted,
    isExistingUser: state.isExistingUser,
    customerExists: state.customerExists,
    customer: state.customer,
    authenticatedUser: state.authenticatedUser,
  };
  const accessState = {
    isLoggedIn: state.isLoggedIn,
    isProfileComplete: isProfileComplete(accessInput),
  };

  assert.equal(accessState.isProfileComplete, false);
  assert.equal(decideServiceAccess("/service/gst", accessState), "allow");
  assert.equal(decideServiceAccess("/service/itr", accessState), "allow");
  assert.equal(decideServiceAccess("/service/loans", accessState), "allow");

  const gatedServices = [
    "/service/gst-registration",
    "/service/gst-filing",
    "/service/gst-compliance",
    "/service/gst-amendment",
    "/service/gst-certificate",
    "/service/itr-filing",
    "/service/tds-refund",
    "/service/revised-itr",
    "/service/company-registration",
  ];
  gatedServices.map((route) =>
    assert.equal(decideServiceAccess(route, accessState), "complete-profile", route)
  );
});

test("AuthenticationScreen routes new OTP users to Home instead of Create Account", () => {
  const src = readSrc("src/modules/authentication/screens/AuthenticationScreen.tsx");
  const start = src.indexOf("const handleOtpVerify");
  const end = src.indexOf("const handleLoginSubmit");
  const block = src.slice(start, end);

  assert.ok(block.includes('setAuthFlowState("PASSCODE_LOGIN")'));
  assert.ok(block.includes("navigateHomeOnce()"));
  assert.equal(block.includes("/(auth)/createprofile"), false);
  assert.ok(src.includes('router.replace("/(main)/home")'));
});

test("HomeScreen shows HomeProfileSetupCard above ApplyBannerCarousel when profile is incomplete", () => {
  const src = readSrc("src/app/(main)/home.tsx");
  const cardIdx = src.indexOf("<HomeProfileSetupCard");
  const bannerIdx = src.indexOf("<ApplyBannerCarousel");

  assert.ok(cardIdx !== -1 && bannerIdx !== -1 && cardIdx < bannerIdx);
  assert.ok(src.includes("!isProfileCompleted"));
});

test("index.tsx preserves active incomplete browse-first session on relaunch unless customer now exists", () => {
  const src = readSrc("src/app/index.tsx");
  const incompleteBranch = src.slice(
    src.indexOf("if (isAuthed && user && user.registrationCompleted === false)"),
    src.indexOf("const recovery = await recoverIncompleteRegistration")
  );

  assert.ok(incompleteBranch.includes("authService.checkUser(user.mobileNumber)"));
  assert.ok(incompleteBranch.includes('authFlowState: "PASSCODE_LOGIN"'));
  assert.ok(incompleteBranch.includes('router.replace("/(auth)/login")'));
  assert.ok(incompleteBranch.includes("syncFromDevAuth()"));
  assert.ok(incompleteBranch.includes('router.replace("/(main)/home")'));
});

test("CompleteProfileModal clears pendingServiceRoute on cancel and RegisterScreen supports Step 1 back", () => {
  const modalSrc = readSrc("src/shared/components/CompleteProfileModal/CompleteProfileModal.tsx");
  const cancelBlock = modalSrc.slice(modalSrc.indexOf("const handleCancel"), modalSrc.indexOf("const handleCompleteProfile"));
  assert.ok(cancelBlock.includes("setPendingServiceRoute(null)"));
  assert.ok(cancelBlock.includes("closeCompleteProfileModal()"));

  const regSrc = readSrc("src/modules/authentication/screens/Register/RegisterScreen.tsx");
  assert.ok(regSrc.includes("const canGoBack = router.canGoBack()"));
  assert.ok(regSrc.includes("(currentStep === 2 || canGoBack)"));
});

test("expired registration proof clears active placeholder session so login screen does not bounce back", async () => {
  useAuthStore.getState().setMobileNumber(MOBILE);
  await useAuthStore.getState().verifyOtp("123456");
  registerRefusesProof = true;

  const res = await useAuthStore.getState().register(
    {
      name: "Asha Rao",
      email: "asha@example.com",
      customerType: "Individual",
      dob: "1990-01-01",
      gender: "Female",
      fatherSpouseName: "X",
      pan: "ABCDE1234F",
      aadhaar: "123456789012",
      address: "1 Street",
      addressLine1: "1 Street",
      city: "Pune",
      state: "Maharashtra",
      pincode: "411001",
    },
    "246810",
    true
  );

  assert.equal(res.success, false);
  assert.equal(res.requiresReverification, true);
  assert.equal(useAuthStore.getState().isLoggedIn, false);
  assert.equal(useAuthStore.getState().authFlowState, "ENTER_MOBILE");
  assert.equal(harness.calls.sessionCleared, true);
});

test("CTO rules: modified files stay below 500 lines with zero loops and zero inline styles", () => {
  const touched = [
    "src/modules/authentication/screens/AuthenticationScreen.tsx",
    "src/app/index.tsx",
    "src/shared/components/CompleteProfileModal/CompleteProfileModal.tsx",
    "src/modules/authentication/screens/Register/RegisterScreen.tsx",
    "src/modules/authentication/store/authSessionActions.ts",
    "src/tests/unit/newUserHomeOnboardingFlow.test.ts",
  ];

  touched.map((rel) => {
    const content = readSrc(rel);
    const lineCount = content.split("\n").length;
    assert.ok(lineCount < 500, `${rel} has ${lineCount} lines (>= 500)`);
    assert.equal(/style=\{\{/.test(content), false, `${rel} must not have inline styles`);
    const codeOnly = content.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "").replace(/(["'`])(?:\\.|(?!\1).)*\1/g, '""');
    assert.equal(/\b(for|while)\s*\(/.test(codeOnly), false, `${rel} must not contain loops`);
  });
});
