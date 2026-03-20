import bigrequest from "bigrequest";
import { Hono } from "hono";

import { getStoreByHash } from "../db";
import type { Env } from "../env";
import { refreshBoxTokenIfNeeded, uploadFileToBox } from "../services/box";

const app = new Hono<{ Bindings: Env }>();

// POST /checkout — Process Purchase Order
app.post("/", async (c) => {
  const env = c.env;
  const formData = await c.req.formData();

  const orderId = formData.get("orderId") as string | null;
  const storeHash = formData.get("storeHash") as string | null;
  const poNumber = formData.get("poNumber") as string | null;
  const poFile = formData.get("poFile") as File | null;

  if (!orderId || !storeHash) {
    return c.json({ error: "Missing orderId or storeHash" }, 400);
  }

  const store = await getStoreByHash(env.DB, storeHash);
  if (!store) {
    return c.json({ error: "Store not found" }, 404);
  }

  let staffNotes = "";
  if (poNumber) {
    staffNotes = `PO Number: ${poNumber}\n\n`;
  }

  // Upload file to Box if applicable
  if (
    poFile &&
    poFile.size > 0 &&
    store.enable_po_file_upload &&
    store.box_access_token &&
    store.box_folder_id
  ) {
    try {
      const accessToken = await refreshBoxTokenIfNeeded(
        env.DB,
        store,
        env.BOX_CLIENT_ID,
        env.BOX_CLIENT_SECRET
      );

      const boxFileName = `BIGCOM_ORDER_${orderId}_${poFile.name}`;
      const fileId = await uploadFileToBox(
        accessToken,
        store.box_folder_id,
        boxFileName,
        poFile
      );

      staffNotes += `PO File: https://app.box.com/file/${fileId}`;
    } catch (err) {
      console.error(
        `[checkout] Box upload failed for order ${orderId}:`,
        err instanceof Error ? err.message : err
      );
      // Graceful degradation — continue without file link
    }
  }

  // Update BigCommerce order
  const client = bigrequest.rest({
    storeHash: store.hash,
    accessToken: store.access_token,
  });

  await (client.v2 as any).PUT(`/orders/${orderId}`, {
    body: {
      staff_notes: staffNotes,
      status_id: store.default_order_status_id,
    },
  });

  return c.text("", 200);
});

export const checkoutRoutes = app;
