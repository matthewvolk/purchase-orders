import bigrequest from "bigrequest";
import { Hono } from "hono";

import { createDb, getStoreByHash, updateStoreSettings } from "../db";
import type { Env } from "../env";
import { verifyJwt } from "../jwt";
import { updateSettingsScript } from "../services/scripts";
import { renderSettingsPage } from "../views/settings";

const app = new Hono<{ Bindings: Env }>();

interface OrderStatus {
  id: number;
  name: string;
  custom_label: string;
}

interface PaymentMethod {
  code: string;
  name: string;
}

// GET /admin — Settings Page
app.get("/", async (c) => {
  const env = c.env;
  const db = createDb(env.DB);
  const token = c.req.query("token");
  if (!token) return c.text("Missing token", 401);

  let claims: { storeHash: string };
  try {
    claims = await verifyJwt(token, env.BIGC_CLIENT_SECRET);
  } catch {
    return c.text("Invalid token", 401);
  }

  const store = await getStoreByHash(db, claims.storeHash);
  if (!store) return c.text("Store not found", 404);

  const client = bigrequest.rest({
    storeHash: store.hash,
    accessToken: store.accessToken,
  });

  const v2Headers = {
    params: { header: { Accept: "application/json" } },
  };

  const [orderStatusesRes, paymentMethodsRes] = await Promise.all([
    (client.v2 as any).GET("/order_statuses", v2Headers),
    (client.v2 as any).GET("/payments/methods", v2Headers),
  ]);

  const orderStatuses = (orderStatusesRes.data ??
    orderStatusesRes) as OrderStatus[];
  const allPaymentMethods = (paymentMethodsRes.data ??
    paymentMethodsRes) as PaymentMethod[];

  const offlineCodes = [
    "bankdeposit",
    "cheque",
    "cod",
    "instore",
    "moneyorder",
  ];
  const paymentMethods = allPaymentMethods
    .filter((m) => offlineCodes.includes(m.code))
    .map((m) => m.code);

  const boxOAuthUrl = `https://account.box.com/api/oauth2/authorize?response_type=code&client_id=${env.BOX_CLIENT_ID}&redirect_uri=${encodeURIComponent(env.APP_URL + "/box/callback")}&state=${store.hash}`;

  const html = renderSettingsPage({
    store,
    orderStatuses,
    paymentMethods,
    token,
    boxOAuthUrl,
    saved: c.req.query("saved") === "true",
    boxConnected: c.req.query("boxConnected") === "true",
  });

  return c.html(html);
});

// POST /admin/settings — Save Settings
app.post("/settings", async (c) => {
  const env = c.env;
  const db = createDb(env.DB);
  const formData = await c.req.formData();

  const token = formData.get("token") as string;
  if (!token) return c.text("Missing token", 401);

  let claims: { storeHash: string };
  try {
    claims = await verifyJwt(token, env.BIGC_CLIENT_SECRET);
  } catch {
    return c.text("Invalid token", 401);
  }

  const store = await getStoreByHash(db, claims.storeHash);
  if (!store) return c.text("Store not found", 404);

  await updateStoreSettings(db, claims.storeHash, {
    enablePoFileUpload: formData.get("enable_po_file_upload") ? 1 : 0,
    requirePoNumber: formData.get("require_po_number") ? 1 : 0,
    requirePoFile: formData.get("require_po_file") ? 1 : 0,
    poFormMessage: (formData.get("po_form_message") as string) || "",
    defaultOrderStatusId: parseInt(
      (formData.get("default_order_status_id") as string) || "7"
    ),
    paymentMethodOverrideSelector:
      (formData.get("payment_method_override_selector") as string) ||
      "radio-instore",
    boxFolderId: (formData.get("box_folder_id") as string) || "",
  });

  // Refresh store data and update the settings script on BigCommerce
  const updatedStore = await getStoreByHash(db, claims.storeHash);
  if (updatedStore) {
    await updateSettingsScript(updatedStore);
  }

  return c.redirect(`/admin?token=${token}&saved=true`);
});

export const adminRoutes = app;
