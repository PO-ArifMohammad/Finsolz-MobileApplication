/* eslint-disable @typescript-eslint/no-require-imports */
import type { Customer } from "../../types/domain";
import type { StoredUser } from "../../modules/authentication/types/auth.types";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");

(globalThis as Record<string, unknown>).__DEV__ = true;
(globalThis as Record<string, unknown>).ErrorUtils = {
  setGlobalHandler: () => {},
  getGlobalHandler: () => () => {},
};
process.env.EXPO_PUBLIC_API_URL = process.env.EXPO_PUBLIC_API_URL || "http://backend.test";

const srcRoot = path.resolve(__dirname, "../..");
for (const ext of [".ts", ".tsx"]) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (require.extensions as Record<string, any>)[ext] = (
    mod: { _compile: (code: string, f: string) => void },
    filename: string
  ) => {
    const out = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
      fileName: filename,
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2020,
        esModuleInterop: true,
        jsx: ts.JsxEmit.ReactJSX,
      },
    });
    mod._compile(out.outputText, filename);
  };
}

const originalRequire = Module.prototype.require;
const originalResolve = Module._resolveFilename;

let mockChannelCalls = 0;
let mockFcmTokenToReturn: string | null = "fcm-live-device-token-123";
let mockExpoTokenToReturn: string | null = "ExponentPushToken[live-expo-token-456]";
const mockPermissionStatus = "granted";
const mockIsDevice = true;
const mockAppOwnership = "standalone";

Module._resolveFilename = function (
  request: string,
  parent: unknown,
  isMain: boolean,
  options: unknown
) {
  if (request.startsWith("@/")) {
    return originalResolve.call(this, path.join(srcRoot, request.slice(2)), parent, isMain, options);
  }
  return originalResolve.call(this, request, parent, isMain, options);
};

const asyncStore = new Map<string, string>();
const secStore = new Map<string, string>();

Module.prototype.require = function (id: string, ...args: unknown[]) {
  if (id === "react-native") {
    return {
      Platform: { OS: "android", select: (obj: Record<string, unknown>) => obj.android || obj.default },
      AppState: { addEventListener: () => ({ remove: () => {} }) },
      NativeModules: {},
    };
  }
  if (id === "expo-modules-core") {
    return {
      requireNativeModule: () => ({}),
      requireOptionalNativeModule: () => null,
      EventEmitter: class {
        addListener() { return { remove: () => {} }; }
        removeListener() {}
      },
      Platform: { OS: "android" },
      __esModule: true,
    };
  }
  if (id === "expo-local-authentication") {
    return {
      AuthenticationType: { FINGERPRINT: 1, FACIAL_RECOGNITION: 2, IRIS: 3 },
      hasHardwareAsync: async () => true,
      isEnrolledAsync: async () => true,
      supportedAuthenticationTypesAsync: async () => [1],
      authenticateAsync: async () => ({ success: true }),
      __esModule: true,
    };
  }
  if (id === "expo-device") {
    return { isDevice: mockIsDevice };
  }
  if (id === "expo-constants") {
    return {
      default: {
        appOwnership: mockAppOwnership,
        executionEnvironment: "standalone",
        expoConfig: { extra: { eas: { projectId: "903596d2-48e5-4d35-ae72-3f34cba67b4a" } } },
      },
      ExecutionEnvironment: { Bare: "bare", Standalone: "standalone", StoreClient: "storeClient" },
      __esModule: true,
    };
  }
  if (id === "expo-notifications") {
    return {
      AndroidImportance: { MAX: 5 },
      setNotificationHandler: () => {},
      setNotificationChannelAsync: async () => {
        mockChannelCalls++;
      },
      getPermissionsAsync: async () => ({ status: mockPermissionStatus }),
      requestPermissionsAsync: async () => ({ status: mockPermissionStatus }),
      getDevicePushTokenAsync: async () => {
        if (!mockFcmTokenToReturn) throw new Error("FCM unavailable");
        return { data: mockFcmTokenToReturn };
      },
      getExpoPushTokenAsync: async () => {
        if (!mockExpoTokenToReturn) throw new Error("Expo unavailable");
        return { data: mockExpoTokenToReturn };
      },
      addNotificationReceivedListener: () => ({ remove: () => {} }),
      addNotificationResponseReceivedListener: () => ({ remove: () => {} }),
      getLastNotificationResponseAsync: async () => null,
    };
  }
  if (id === "@react-native-async-storage/async-storage") {
    return {
      default: {
        getItem: async (k: string) => asyncStore.get(k) || null,
        setItem: async (k: string, v: string) => {
          asyncStore.set(k, String(v));
        },
        removeItem: async (k: string) => {
          asyncStore.delete(k);
        },
      },
      __esModule: true,
    };
  }
  if (id === "expo-secure-store") {
    return {
      getItemAsync: async (k: string) => secStore.get(k) || null,
      setItemAsync: async (k: string, v: string) => {
        secStore.set(k, String(v));
      },
      deleteItemAsync: async (k: string) => {
        secStore.delete(k);
      },
      __esModule: true,
    };
  }
  return originalRequire.apply(this, [id, ...args]);
};

const pushService = require("../../utils/pushNotificationService") as typeof import("../../utils/pushNotificationService");
const pushSync = require("../../modules/authentication/services/pushTokenSync") as typeof import("../../modules/authentication/services/pushTokenSync");
const authHelpers = require("../../modules/authentication/store/authStore.helpers") as {
  toCustomer: (u: StoredUser) => Customer;
};
const { authStorage } = require("../../modules/authentication/services/authStorage") as typeof import("../../modules/authentication/services/authStorage");
const { authApi } = require("../../modules/authentication/services/authApi") as typeof import("../../modules/authentication/services/authApi");
const { useAuthStore } = require("../../modules/authentication/store/authStore") as typeof import("../../modules/authentication/store/authStore");

test("isRealPushToken rejects dev synthetic tokens and blank strings", () => {
  assert.equal(pushService.isRealPushToken(null), false);
  assert.equal(pushService.isRealPushToken(""), false);
  assert.equal(pushService.isRealPushToken("ExponentPushToken[dev-fallback-token-123]"), false);
  assert.equal(pushService.isRealPushToken("ExponentPushToken[dev-expo-go-token-123]"), false);
  assert.equal(pushService.isRealPushToken("fcm-live-device-token-123"), true);
  assert.equal(pushService.isRealPushToken("ExponentPushToken[abc123]"), true);
});

test("registerForPushNotificationsAsync returns null (never fake dev-fallback) when both FCM and Expo fail", async () => {
  mockFcmTokenToReturn = null;
  mockExpoTokenToReturn = null;
  const token = await pushService.registerForPushNotificationsAsync();
  assert.equal(token, null);
  assert.ok(mockChannelCalls >= 1);
});

test("toCustomer preserves real pushToken and drops synthetic dev tokens", () => {
  const withReal = authHelpers.toCustomer({
    customerId: "CI-1",
    mobileNumber: "9876543210",
    name: "Ravi",
    email: "ravi@example.com",
    pushToken: "fcm-real-123",
  });
  assert.equal(withReal.pushToken, "fcm-real-123");

  const withFake = authHelpers.toCustomer({
    customerId: "CI-1",
    mobileNumber: "9876543210",
    name: "Ravi",
    email: "ravi@example.com",
    pushToken: "ExponentPushToken[dev-expo-go-token-999]",
  });
  assert.equal(withFake.pushToken, undefined);
});

test("syncCustomerPushToken updates local auth store and backend once per session", async () => {
  mockFcmTokenToReturn = "fcm-fresh-apk-token-777";
  mockExpoTokenToReturn = "ExponentPushToken[fallback]";
  pushSync.resetPushTokenSyncCache();

  const updatedPayloads: Record<string, unknown>[] = [];
  const origUpdate = authApi.updateCustomerProfile;
  authApi.updateCustomerProfile = async (payload) => {
    updatedPayloads.push(payload);
    return { success: true, message: "Updated Successfully" };
  };

  try {
    authStorage.saveUser({
      customerId: "CI-2026-0001",
      mobileNumber: "9876543210",
      name: "Ravi",
      email: "ravi@example.com",
    });
    authStorage.saveSession({ isLoggedIn: true, activeMobile: "9876543210" });
    useAuthStore.setState({
      isLoggedIn: true,
      customer: authHelpers.toCustomer({
        customerId: "CI-2026-0001",
        mobileNumber: "9876543210",
        name: "Ravi",
        email: "ravi@example.com",
      }),
      authenticatedUser: {
        customerId: "CI-2026-0001",
        mobileNumber: "9876543210",
        name: "Ravi",
        email: "ravi@example.com",
      },
    });

    const first = await pushSync.syncCustomerPushToken({
      customerId: "CI-2026-0001",
      mobileNumber: "9876543210",
      currentPushToken: null,
    });
    assert.equal(first, "fcm-fresh-apk-token-777");
    assert.equal(updatedPayloads.length, 1);
    assert.equal(updatedPayloads[0].pushToken, "fcm-fresh-apk-token-777");
    assert.equal(useAuthStore.getState().customer?.pushToken, "fcm-fresh-apk-token-777");
    assert.equal(authStorage.getUserByMobile("9876543210")?.pushToken, "fcm-fresh-apk-token-777");

    const second = await pushSync.syncCustomerPushToken({
      customerId: "CI-2026-0001",
      mobileNumber: "9876543210",
      currentPushToken: "fcm-fresh-apk-token-777",
    });
    assert.equal(second, "fcm-fresh-apk-token-777");
    assert.equal(updatedPayloads.length, 1);
  } finally {
    authApi.updateCustomerProfile = origUpdate;
  }
});
