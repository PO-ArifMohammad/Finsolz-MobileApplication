/// <reference types="node" />
/**
 * Unit tests for profile photo upload (`PUT /customer/{custId}/profile-photo`),
 * base64 `CustomerDto.image` hydration, and ProfileScreen/useProfileManager UI integration.
 * Run with: node scripts/run-auth-lockout-tests.cjs src/tests/unit/profilePhotoUpload.test.ts
 */
import test, { beforeEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const queue: { status: number; body: unknown }[] = [];
const requests: {
  url: string;
  method?: string;
  body: unknown;
  headers: Record<string, string>;
}[] = [];

globalThis.fetch = (async (
  url: string,
  init?: { method?: string; body?: unknown; headers?: Record<string, string> },
) => {
  requests.push({
    url,
    method: init?.method,
    body: init?.body,
    headers: init?.headers ?? {},
  });
  const next = queue.shift();
  if (!next) throw new Error(`Unscripted request to ${url}`);
  const text = typeof next.body === "string" ? next.body : JSON.stringify(next.body);
  return {
    ok: next.status >= 200 && next.status < 300,
    status: next.status,
    statusText: String(next.status),
    headers: { get: () => null },
    text: async () => text,
  };
}) as unknown as typeof fetch;

const reply = (status: number, body: unknown) => void queue.push({ status, body });

const authApiModule = require("../../modules/authentication/services/authApi") as typeof import("../../modules/authentication/services/authApi");
const { authApi, resolveCustomerAvatarUri } = authApiModule;
const { useAuthStore } = require("../../modules/authentication/store/authStore") as typeof import("../../modules/authentication/store/authStore");

const MOBILE = "9876543210";
const CUST_ID = "CIT3FMDVEQ";
const SAMPLE_PNG_B64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk";
const SAMPLE_JPEG_B64 = "/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAAgGBgcGBQgHBwcJCQgK";

beforeEach(() => {
  queue.length = 0;
  requests.length = 0;
});

test("resolveCustomerAvatarUri decodes PNG/JPEG base64 strings and falls back to avatarUri", () => {
  assert.equal(
    resolveCustomerAvatarUri({ image: SAMPLE_PNG_B64 }),
    `data:image/png;base64,${SAMPLE_PNG_B64}`,
  );
  assert.equal(
    resolveCustomerAvatarUri({ image: SAMPLE_JPEG_B64 }),
    `data:image/jpeg;base64,${SAMPLE_JPEG_B64}`,
  );
  assert.equal(
    resolveCustomerAvatarUri({ image: null, avatarUri: "file:///local/avatar.jpg" }),
    "file:///local/avatar.jpg",
  );
  assert.equal(resolveCustomerAvatarUri(null), null);
});

test("uploadProfilePhoto sends PUT /customer/{custId}/profile-photo multipart FormData with image part", async () => {
  const appendedParts: { key: string; value: unknown }[] = [];
  const OriginalFormData = globalThis.FormData;
  globalThis.FormData = class {
    append(key: string, value: unknown) {
      appendedParts.push({ key, value });
    }
  } as unknown as typeof FormData;

  try {
    reply(200, {
      custId: CUST_ID,
      name: "Haha",
      mobileNumber: MOBILE,
      image: SAMPLE_PNG_B64,
    });

    const result = await authApi.uploadProfilePhoto(CUST_ID, {
      uri: "file:///cache/ImagePicker/avatar.png",
      fileName: "avatar.png",
      mimeType: "image/png",
      fileSize: 2048,
    });

    assert.equal(result.success, true);
    assert.equal(requests.length, 1);
    assert.equal(requests[0].method, "PUT");
    assert.ok(requests[0].url.endsWith(`/customer/${CUST_ID}/profile-photo`));
    assert.equal(requests[0].headers["Content-Type"], undefined, "Multipart FormData must omit Content-Type so boundary is auto-set");
    assert.ok(requests[0].body instanceof globalThis.FormData, "Request body must be FormData");
    assert.equal(appendedParts.length, 1);
    assert.equal(appendedParts[0].key, "image");
    assert.deepEqual(appendedParts[0].value, {
      uri: "file:///cache/ImagePicker/avatar.png",
      name: "avatar.png",
      type: "image/png",
    });
    if (result.success) {
      assert.equal(result.avatarUri, `data:image/png;base64,${SAMPLE_PNG_B64}`);
    }
  } finally {
    globalThis.FormData = OriginalFormData;
  }
});

test("uploadProfilePhoto uses XMLHttpRequest when available so React Native file parts never hit Unsupported FormDataPart implementation", async () => {
  const OriginalFormData = globalThis.FormData;
  const OriginalXhr = (globalThis as { XMLHttpRequest?: typeof XMLHttpRequest }).XMLHttpRequest;
  const xhrCalls: { method?: string; url?: string; headers: Record<string, string>; body?: unknown }[] = [];

  globalThis.FormData = class {
    append(_key: string, _value: unknown) {}
  } as unknown as typeof FormData;

  (globalThis as { XMLHttpRequest?: unknown }).XMLHttpRequest = class {
    status = 200;
    statusText = "OK";
    timeout = 0;
    responseText = JSON.stringify({
      custId: CUST_ID,
      name: "Haha",
      mobileNumber: MOBILE,
      image: SAMPLE_PNG_B64,
    });
    private reqHeaders: Record<string, string> = {};
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    ontimeout: (() => void) | null = null;
    onabort: (() => void) | null = null;
    open(method: string, url: string) {
      xhrCalls.push({ method, url, headers: this.reqHeaders });
    }
    setRequestHeader(name: string, value: string) {
      this.reqHeaders[name] = value;
    }
    getResponseHeader() {
      return null;
    }
    send(body: unknown) {
      xhrCalls[xhrCalls.length - 1].body = body;
      this.onload?.();
    }
    abort() {
      this.onabort?.();
    }
  };

  try {
    const result = await authApi.uploadProfilePhoto(CUST_ID, {
      uri: "/data/user/0/app/cache/ImagePicker/photo.png",
      fileName: "photo.png",
      mimeType: "image/png",
      fileSize: 1024,
    });

    assert.equal(result.success, true);
    assert.equal(requests.length, 0, "fetch must not be called for FormData when XMLHttpRequest is available");
    assert.equal(xhrCalls.length, 1);
    assert.equal(xhrCalls[0].method, "PUT");
    assert.ok(xhrCalls[0].url?.endsWith(`/customer/${CUST_ID}/profile-photo`));
    assert.equal(xhrCalls[0].headers["Content-Type"], undefined);
    assert.ok(xhrCalls[0].body instanceof globalThis.FormData);
  } finally {
    globalThis.FormData = OriginalFormData;
    (globalThis as { XMLHttpRequest?: typeof XMLHttpRequest }).XMLHttpRequest = OriginalXhr;
  }
});

test("uploadProfilePhoto validates missing custId, oversized files, and unsupported MIME types client-side", async () => {
  const missingId = await authApi.uploadProfilePhoto("", { uri: "file:///a.jpg" });
  assert.equal(missingId.success, false);

  const oversized = await authApi.uploadProfilePhoto(CUST_ID, {
    uri: "file:///a.jpg",
    fileSize: 6 * 1024 * 1024,
  });
  assert.equal(oversized.success, false);

  const unsupported = await authApi.uploadProfilePhoto(CUST_ID, {
    uri: "file:///a.pdf",
    fileName: "a.pdf",
    mimeType: "application/pdf",
  });
  assert.equal(unsupported.success, false);
  assert.equal(requests.length, 0);
});

test("uploadProfilePhoto surfaces backend errors cleanly", async () => {
  reply(400, { message: "Profile photo size cannot exceed 5 MB" });

  const result = await authApi.uploadProfilePhoto(CUST_ID, {
    uri: "file:///a.jpg",
    fileName: "a.jpg",
    mimeType: "image/jpeg",
  });

  assert.equal(result.success, false);
  if (!result.success) {
    assert.match(result.message, /5 MB/i);
  }
});

test("fetchAndSyncProfile hydrates customer.avatarUri from backend CustomerDto.image", async () => {
  reply(200, {
    custId: CUST_ID,
    name: "Haha",
    mobileNumber: MOBILE,
    email: "haha@example.com",
    image: SAMPLE_JPEG_B64,
  });

  const syncRes = await useAuthStore.getState().fetchAndSyncProfile(MOBILE);
  assert.equal(syncRes.success, true);
  assert.equal(syncRes.customer?.avatarUri, `data:image/jpeg;base64,${SAMPLE_JPEG_B64}`);
});

test("ProfileScreen, ProfilePhotoModal, and useProfileManager wire modal UI cleanly under 500 lines", () => {
  const files = [
    "src/components/screens/profile/ProfilePhotoModal.tsx",
    "src/components/screens/profile/useProfileManager.ts",
    "src/modules/customer/screens/Profile/ProfileScreen.tsx",
    "src/modules/customer/screens/Profile/ProfileScreen.styles.ts",
  ];
  for (const rel of files) {
    const content = fs.readFileSync(path.resolve(process.cwd(), rel), "utf8");
    const lines = content.split("\n").length;
    assert.ok(lines < 500, `${rel} must be < 500 lines (got ${lines})`);
  }

  const hookCode = fs.readFileSync(path.resolve(process.cwd(), "src/components/screens/profile/useProfileManager.ts"), "utf8");
  assert.ok(hookCode.includes("authApi.uploadProfilePhoto"), "useProfileManager must call authApi.uploadProfilePhoto");
  assert.ok(hookCode.includes("resolveCustomerAvatarUri"), "useProfileManager must hydrate backend CustomerDto.image");

  const screenCode = fs.readFileSync(path.resolve(process.cwd(), "src/modules/customer/screens/Profile/ProfileScreen.tsx"), "utf8");
  assert.ok(screenCode.includes("ProfilePhotoModal"), "ProfileScreen must render ProfilePhotoModal");
});
