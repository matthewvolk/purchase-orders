import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock fetch globally
const mockFetch = vi.fn();
vi.stubGlobal("fetch", mockFetch);

// Mock the db module so updateBoxTokens doesn't hit a real Drizzle instance
vi.mock("../db", () => ({
  updateBoxTokens: vi.fn().mockResolvedValue(undefined),
}));

import { refreshBoxTokenIfNeeded, uploadFileToBox } from "../services/box";
import type { Store } from "../schema";
import type { DrizzleD1Database } from "drizzle-orm/d1";

const mockDb = {} as unknown as DrizzleD1Database;

function makeStore(overrides: Partial<Store> = {}): Store {
  return {
    id: 1,
    hash: "testhash",
    accessToken: "bc_token",
    scope: "test",
    isInstalled: 1,
    enablePoFileUpload: 1,
    requirePoNumber: 0,
    requirePoFile: 0,
    poFormMessage: "",
    defaultOrderStatusId: 7,
    paymentMethodOverrideSelector: "radio-instore",
    settingsScriptUuid: null,
    checkoutScriptUuid: null,
    confirmScriptUuid: null,
    boxAccessToken: "box_access",
    boxRefreshToken: "box_refresh",
    boxAccessTokenTtlMs: 3600000,
    boxAcquiredAtMs: (Date.now() - 100000).toString(),
    boxFolderId: "folder123",
    createdAt: "",
    updatedAt: "",
    ...overrides,
  };
}

describe("refreshBoxTokenIfNeeded", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns existing token when not expired", async () => {
    const store = makeStore({
      boxAcquiredAtMs: Date.now().toString(),
      boxAccessTokenTtlMs: 3600000,
    });

    const token = await refreshBoxTokenIfNeeded(
      mockDb,
      store,
      "box_client",
      "box_secret"
    );

    expect(token).toBe("box_access");
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it("refreshes token when expired", async () => {
    const store = makeStore({
      boxAcquiredAtMs: "1000",
      boxAccessTokenTtlMs: 1000,
    });

    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        access_token: "new_access",
        refresh_token: "new_refresh",
        expires_in: 3600,
      }),
    });

    const token = await refreshBoxTokenIfNeeded(
      mockDb,
      store,
      "box_client",
      "box_secret"
    );

    expect(token).toBe("new_access");
    expect(mockFetch).toHaveBeenCalledWith(
      "https://api.box.com/oauth2/token",
      expect.objectContaining({ method: "POST" })
    );
  });

  it("throws when Box tokens not configured", async () => {
    const store = makeStore({ boxAccessToken: null });

    await expect(
      refreshBoxTokenIfNeeded(mockDb, store, "box_client", "box_secret")
    ).rejects.toThrow("Box tokens not configured");
  });
});

describe("uploadFileToBox", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("uploads file and returns file ID", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ entries: [{ id: "file_123" }] }),
    });

    const file = new Blob(["test content"], { type: "application/pdf" });
    const fileId = await uploadFileToBox(
      "access_token",
      "folder_id",
      "BIGCOM_ORDER_100_test.pdf",
      file
    );

    expect(fileId).toBe("file_123");
    expect(mockFetch).toHaveBeenCalledWith(
      "https://upload.box.com/api/2.0/files/content",
      expect.objectContaining({
        method: "POST",
        headers: { Authorization: "Bearer access_token" },
      })
    );
  });

  it("uses correct file naming pattern", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ entries: [{ id: "file_456" }] }),
    });

    const file = new Blob(["data"]);
    await uploadFileToBox(
      "token",
      "folder",
      "BIGCOM_ORDER_42_invoice.pdf",
      file
    );

    const call = mockFetch.mock.calls[0];
    const body = call[1].body as FormData;
    const attributes = JSON.parse(body.get("attributes") as string);
    expect(attributes.name).toBe("BIGCOM_ORDER_42_invoice.pdf");
    expect(attributes.parent.id).toBe("folder");
  });

  it("throws on upload failure", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 500,
      text: async () => "Internal Server Error",
    });

    const file = new Blob(["data"]);
    await expect(
      uploadFileToBox("token", "folder", "test.pdf", file)
    ).rejects.toThrow("Box upload failed: 500");
  });
});
