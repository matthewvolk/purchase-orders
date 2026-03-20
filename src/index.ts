import { Hono } from "hono";
import { cors } from "hono/cors";

import type { Env } from "./env";
import { adminRoutes } from "./routes/admin";
import { bigcommerceRoutes } from "./routes/bigcommerce";
import { boxRoutes } from "./routes/box";
import { checkoutRoutes } from "./routes/checkout";

const app = new Hono<{ Bindings: Env }>();

app.use(
  "/checkout",
  cors({
    origin: "*",
    allowMethods: ["POST"],
  })
);

app.route("/bigcommerce", bigcommerceRoutes);
app.route("/checkout", checkoutRoutes);
app.route("/box", boxRoutes);
app.route("/admin", adminRoutes);

export default app;
