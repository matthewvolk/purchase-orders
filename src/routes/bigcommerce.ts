import bigrequest from "bigrequest";
import { Hono } from "hono";

import { getStoreByHash, markUninstalled, upsertStore } from "../db";
import type { Env } from "../env";
import { ensureScriptsInstalled } from "../services/scripts";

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

// GET /bigcommerce/auth — App Installation
app.get("/auth", async (c) => {
  const env = c.env;

  const oauth = bigrequest.oauth({
    clientId: env.BIGC_CLIENT_ID,
    clientSecret: env.BIGC_CLIENT_SECRET,
    authCallback: `${env.APP_URL}/bigcommerce/auth`,
  });

  const query = c.req.query();
  const result = await oauth.authorize(
    query as unknown as { code: string; scope: string; context: string }
  );

  const hash = result.context.split("/")[1];
  const store = await upsertStore(env.DB, hash, result.access_token, result.scope);
  await ensureScriptsInstalled(env.DB, store, env.APP_URL);

  const token = await signJwt({ storeHash: hash }, env.BIGC_CLIENT_SECRET);
  return c.redirect(`/admin?token=${token}`);
});

// GET /bigcommerce/load — App Load (iframe)
app.get("/load", async (c) => {
  const env = c.env;

  const oauth = bigrequest.oauth({
    clientId: env.BIGC_CLIENT_ID,
    clientSecret: env.BIGC_CLIENT_SECRET,
    authCallback: `${env.APP_URL}/bigcommerce/auth`,
  });

  const signedPayloadJwt = c.req.query("signed_payload_jwt");
  if (!signedPayloadJwt) {
    return c.text("Missing signed_payload_jwt", 400);
  }

  const payload = await oauth.verify(signedPayloadJwt);
  const hash = payload.sub.split("/")[1];
  const store = await getStoreByHash(env.DB, hash);

  if (!store) {
    return c.text("Store not found", 404);
  }

  await ensureScriptsInstalled(env.DB, store, env.APP_URL);

  const token = await signJwt({ storeHash: hash }, env.BIGC_CLIENT_SECRET);
  return c.redirect(`/admin?token=${token}`);
});

// POST /bigcommerce/uninstall — App Uninstall
app.post("/uninstall", async (c) => {
  const env = c.env;

  const oauth = bigrequest.oauth({
    clientId: env.BIGC_CLIENT_ID,
    clientSecret: env.BIGC_CLIENT_SECRET,
    authCallback: `${env.APP_URL}/bigcommerce/auth`,
  });

  const body = await c.req.json();
  const signedPayloadJwt = body.signed_payload_jwt;
  if (!signedPayloadJwt) {
    return c.text("Missing signed_payload_jwt", 400);
  }

  const payload = await oauth.verify(signedPayloadJwt);
  const hash = payload.sub.split("/")[1];
  await markUninstalled(env.DB, hash);

  return c.text("", 200);
});

export const bigcommerceRoutes = app;
