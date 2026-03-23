import * as Sentry from "@sentry/cloudflare";
import { Hono } from "hono";
import { cors } from "hono/cors";

import type { Env } from "./env";
import { adminRoutes } from "./routes/admin";
import { bigcommerceRoutes } from "./routes/bigcommerce";
import { boxRoutes } from "./routes/box";
import { checkoutRoutes } from "./routes/checkout";

const app = new Hono<{ Bindings: Env }>();

app.onError((err, c) => {
  console.error(`[${c.req.method}] ${c.req.path}:`, err.message);
  return c.json({ error: "Internal Server Error" }, 500);
});

app.use(
  "/checkout",
  cors({
    origin: "*",
    allowMethods: ["POST"],
  })
);

app.get("/health", async (c) => {
  try {
    await c.env.DB.prepare("SELECT 1").first();
    return c.json({ status: "ok" });
  } catch {
    return c.json({ status: "error", detail: "D1 unreachable" }, 503);
  }
});

app.route("/bigcommerce", bigcommerceRoutes);
app.route("/checkout", checkoutRoutes);
app.route("/box", boxRoutes);
app.route("/admin", adminRoutes);

export default Sentry.withSentry(
  (env: Env) => ({
    dsn: env.SENTRY_DSN,
    tracesSampleRate: 1.0,
  }),
  app
);
