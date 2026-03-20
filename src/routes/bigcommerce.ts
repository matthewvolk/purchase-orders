import bigrequest from "bigrequest";
import { Hono } from "hono";

import { createDb, getStoreByHash, markUninstalled, upsertStore } from "../db";
import type { Env } from "../env";
import { signJwt } from "../jwt";
import { ensureScriptsInstalled } from "../services/scripts";

const app = new Hono<{ Bindings: Env }>();

// GET /bigcommerce/auth — App Installation
app.get("/auth", async (c) => {
  const env = c.env;
  const db = createDb(env.DB);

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
  const store = await upsertStore(db, hash, result.access_token, result.scope);
  await ensureScriptsInstalled(db, store, env.APP_URL);

  const token = await signJwt({ storeHash: hash }, env.BIGC_CLIENT_SECRET);
  return c.redirect(`/admin?token=${token}`);
});

// GET /bigcommerce/load — App Load (iframe)
app.get("/load", async (c) => {
  const env = c.env;
  const db = createDb(env.DB);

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
  const store = await getStoreByHash(db, hash);

  if (!store) {
    return c.text("Store not found", 404);
  }

  await ensureScriptsInstalled(db, store, env.APP_URL);

  const token = await signJwt({ storeHash: hash }, env.BIGC_CLIENT_SECRET);
  return c.redirect(`/admin?token=${token}`);
});

// POST /bigcommerce/uninstall — App Uninstall
app.post("/uninstall", async (c) => {
  const env = c.env;
  const db = createDb(env.DB);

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
  await markUninstalled(db, hash);

  return c.text("", 200);
});

export const bigcommerceRoutes = app;
