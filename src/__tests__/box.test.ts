import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock fetch globally
const mockFetch = vi.fn();
vi.stubGlobal("fetch", mockFetch);

import { refreshBoxTokenIfNeeded, uploadFileToBox } from "../services/box";
import type { Store } from "../db";

const mockDb = {
  prepare: vi.fn().mockReturnThis(),
  bind: vi.fn().mockReturnThis(),
  run: vi.fn().mockResolvedValue({}),
  first: vi.fn(),
} as unknown as D1Database;

function makeStore(overrides: Partial<Store> = {}): Store {
  return {
    id: 1,
    hash: "testhash",
    access_token: "bc_token",
    scope: "test",
    is_installed: 1,
    enable_po_file_upload: 1,
    require_po_number: 0,
    require_po_file: 0,
    po_form_message: "",
    default_order_status_id: 7,
    payment_method_override_selector: "radio-instore",
    settings_script_uuid: null,
    checkout_script_uuid: null,
    confirm_script_uuid: null,
    box_access_token: "box_access",
    box_refresh_token: "box_refresh",
    box_access_token_ttl_ms: 3600000,
    box_acquired_at_ms: (Date.now() - 100000).toString(),
    box_folder_id: "folder123",
    created_at: "",
    updated_at: "",
    ...overrides,
  };
}

describe("refreshBoxTokenIfNeeded", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns existing token when not expired", async () => {
    const store = makeStore({
      box_acquired_at_ms: Date.now().toString(),
      box_access_token_ttl_ms: 3600000,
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
      box_acquired_at_ms: "1000",
      box_access_token_ttl_ms: 1000,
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
    const store = makeStore({ box_access_token: null });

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
