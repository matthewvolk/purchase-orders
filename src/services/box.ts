import type { DrizzleD1Database } from "drizzle-orm/d1";

import type { Store } from "../db";
import { updateBoxTokens } from "../db";

interface BoxTokenResponse {
  access_token: string;
  refresh_token: string;
  expires_in: number;
}

interface BoxUploadResponse {
  entries: Array<{ id: string }>;
}

export async function refreshBoxTokenIfNeeded(
  db: DrizzleD1Database,
  store: Store,
  boxClientId: string,
  boxClientSecret: string
): Promise<string> {
  if (!store.boxAccessToken || !store.boxRefreshToken) {
    throw new Error("Box tokens not configured for store " + store.hash);
  }

  const acquiredAt = parseInt(store.boxAcquiredAtMs || "0");
  const ttl = store.boxAccessTokenTtlMs || 0;
  const now = Date.now();

  if (acquiredAt + ttl > now) {
    return store.boxAccessToken;
  }

  const res = await fetch("https://api.box.com/oauth2/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: store.boxRefreshToken,
      client_id: boxClientId,
      client_secret: boxClientSecret,
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Box token refresh failed: ${res.status} ${text}`);
  }

  const data = (await res.json()) as BoxTokenResponse;

  await updateBoxTokens(db, store.hash, {
    boxAccessToken: data.access_token,
    boxRefreshToken: data.refresh_token,
    boxAccessTokenTtlMs: data.expires_in * 1000,
    boxAcquiredAtMs: now.toString(),
  });

  return data.access_token;
}

export async function uploadFileToBox(
  accessToken: string,
  folderId: string,
  fileName: string,
  file: Blob
): Promise<string> {
  const attributes = JSON.stringify({
    name: fileName,
    parent: { id: folderId },
  });

  const formData = new FormData();
  formData.append("attributes", attributes);
  formData.append("file", file, fileName);

  const res = await fetch("https://upload.box.com/api/2.0/files/content", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    body: formData,
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Box upload failed: ${res.status} ${text}`);
  }

  const data = (await res.json()) as BoxUploadResponse;
  return data.entries[0].id;
}

export async function exchangeBoxCode(
  code: string,
  boxClientId: string,
  boxClientSecret: string
): Promise<BoxTokenResponse> {
  const res = await fetch("https://api.box.com/oauth2/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      client_id: boxClientId,
      client_secret: boxClientSecret,
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Box OAuth exchange failed: ${res.status} ${text}`);
  }

  return (await res.json()) as BoxTokenResponse;
}
