import { Hono } from "hono";

import { createDb, getStoreByHash, updateBoxTokens } from "../db";
import type { Env } from "../env";
import { signJwt } from "../jwt";
import { exchangeBoxCode } from "../services/box";

const app = new Hono<{ Bindings: Env }>();

// GET /box/callback — Box OAuth
app.get("/callback", async (c) => {
  const env = c.env;
  const db = createDb(env.DB);
  const code = c.req.query("code");
  const storeHash = c.req.query("state");

  if (!code || !storeHash) {
    return c.text("Missing code or state", 400);
  }

  const store = await getStoreByHash(db, storeHash);
  if (!store) {
    return c.text("Store not found", 404);
  }

  const tokens = await exchangeBoxCode(
    code,
    env.BOX_CLIENT_ID,
    env.BOX_CLIENT_SECRET
  );

  await updateBoxTokens(db, storeHash, {
    boxAccessToken: tokens.access_token,
    boxRefreshToken: tokens.refresh_token,
    boxAccessTokenTtlMs: tokens.expires_in * 1000,
    boxAcquiredAtMs: Date.now().toString(),
  });

  const token = await signJwt({ storeHash }, env.BIGC_CLIENT_SECRET);
  return c.redirect(`/admin?token=${token}&boxConnected=true`);
});

export const boxRoutes = app;
