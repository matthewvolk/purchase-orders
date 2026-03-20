import { Hono } from "hono";

import { getStoreByHash, updateBoxTokens } from "../db";
import type { Env } from "../env";
import { exchangeBoxCode } from "../services/box";

const app = new Hono<{ Bindings: Env }>();

function signJwt(payload: object, secret: string): Promise<string> {
  const header = btoa(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const body = btoa(JSON.stringify(payload));
  const data = `${header}.${body}`;

  return crypto.subtle
    .importKey(
      "raw",
      new TextEncoder().encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"]
    )
    .then((key) => crypto.subtle.sign("HMAC", key, new TextEncoder().encode(data)))
    .then((sig) => {
      const sigStr = btoa(String.fromCharCode(...new Uint8Array(sig)))
        .replace(/\+/g, "-")
        .replace(/\//g, "_")
        .replace(/=+$/, "");
      return `${data}.${sigStr}`;
    });
}

// GET /box/callback — Box OAuth
app.get("/callback", async (c) => {
  const env = c.env;
  const code = c.req.query("code");
  const storeHash = c.req.query("state");

  if (!code || !storeHash) {
    return c.text("Missing code or state", 400);
  }

  const store = await getStoreByHash(env.DB, storeHash);
  if (!store) {
    return c.text("Store not found", 404);
  }

  const tokens = await exchangeBoxCode(
    code,
    env.BOX_CLIENT_ID,
    env.BOX_CLIENT_SECRET
  );

  await updateBoxTokens(env.DB, storeHash, {
    box_access_token: tokens.access_token,
    box_refresh_token: tokens.refresh_token,
    box_access_token_ttl_ms: tokens.expires_in * 1000,
    box_acquired_at_ms: Date.now().toString(),
  });

  const token = await signJwt(
    { storeHash },
    env.BIGC_CLIENT_SECRET
  );
  return c.redirect(`/admin?token=${token}&boxConnected=true`);
});

export const boxRoutes = app;
